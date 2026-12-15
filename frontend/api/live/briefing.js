import { readFileSync } from 'node:fs';
import { COMPANY_ALIASES } from './search.js';

let companiesCache = null;

function loadCompanies() {
  if (companiesCache) return companiesCache;
  try {
    const raw = readFileSync(new URL('../../src/data/listedCompanies.json', import.meta.url), 'utf8');
    const parsed = JSON.parse(raw);
    companiesCache = parsed.map((c) => ({
      corp_code: c.corp_code || c.corp,
      corp_name: c.corp_name || c.name,
      stock_code: c.stock_code || c.code
    }));
    return companiesCache;
  } catch (err) {
    return [];
  }
}

function findCompany(query, corpCodeParam) {
  const companies = loadCompanies();
  if (corpCodeParam) {
    const exactCorp = companies.find((c) => c.corp_code === corpCodeParam);
    if (exactCorp) return exactCorp;
  }
  const q = (query || '').trim();
  if (!q) return null;
  const qLower = q.toLowerCase();

  const aliasTargets = (COMPANY_ALIASES[qLower] || []).map((t) => t.toLowerCase());
  if (aliasTargets.length > 0) {
    const byAlias = companies.find(
      (c) => aliasTargets.includes((c.corp_name || '').toLowerCase()) || aliasTargets.includes(c.stock_code || '')
    );
    if (byAlias) return byAlias;
  }

  const byStock = companies.find((c) => c.stock_code === q);
  if (byStock) return byStock;

  const byExactName = companies.find((c) => (c.corp_name || '').toLowerCase() === qLower);
  if (byExactName) return byExactName;

  const byPartial = companies.find((c) => c.corp_name && c.corp_name.toLowerCase().includes(qLower));
  if (byPartial) return byPartial;

  return null;
}

function cleanNum(valStr) {
  if (!valStr || valStr === '-') return 0;
  const cleaned = String(valStr).replace(/,/g, '').trim();
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

function calcGrowth(curr, prior) {
  if (!prior) return 0.0;
  return Number((((curr - prior) / Math.abs(prior)) * 100).toFixed(2));
}

function fmtKRW(val) {
  const abs = Math.abs(val || 0);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1e12) return `${sign}${(abs / 1e12).toFixed(1)}조원`;
  return `${sign}${Math.round(abs / 1e8).toLocaleString('ko-KR')}억원`;
}

async function fetchDartFinancials(apiKey, corpCode, year) {
  try {
    const url = `https://opendart.fss.or.kr/api/fnlttSinglAcnt.json?crtfc_key=${encodeURIComponent(apiKey)}&corp_code=${encodeURIComponent(corpCode)}&bsns_year=${year}&reprt_code=11011`;
    const resp = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(6500)
    });
    if (!resp.ok) return { status: String(resp.status), financials: null };
    const data = await resp.json();
    if (data.status !== '000' || !Array.isArray(data.list)) {
      return { status: data.status || 'ERR', message: data.message, financials: null };
    }

    const rows = data.list;
    const cfsRows = rows.filter((r) => r.fs_div === 'CFS');
    const targetRows = cfsRows.length > 0 ? cfsRows : rows;
    const fsDiv = cfsRows.length > 0 ? 'CFS' : 'OFS';

    const result = {
      bsns_year: year,
      corp_code: corpCode,
      fs_div: fsDiv,
      revenue_label: '매출액',
      is_financial: false,
      revenue: { current: 0, prior: 0, growth_rate: 0.0 },
      operating_profit: { current: 0, prior: 0, growth_rate: 0.0 },
      net_profit: { current: 0, prior: 0, growth_rate: 0.0 },
      operating_margin: { current: 0.0, prior: 0.0, diff_pp: 0.0 }
    };

    // 금융업(은행·금융지주·보험) 전용 수익·비용 계정 후보
    const finAccounts = {
      interest_income: { current: 0, prior: 0 },
      interest_expense: { current: 0, prior: 0 },
      net_interest: { current: 0, prior: 0 },
      net_fee: { current: 0, prior: 0 },
      insurance_income: { current: 0, prior: 0 }
    };

    for (const r of targetRows) {
      const nm = (r.account_nm || '').trim();
      const thstrm = cleanNum(r.thstrm_amount);
      const frmtrm = cleanNum(r.frmtrm_amount);

      if ((nm.includes('매출액') || nm.includes('수익(매출액)') || nm === '영업수익') && result.revenue.current === 0) {
        result.revenue.current = thstrm;
        result.revenue.prior = frmtrm;
      } else if (nm === '이자수익' && finAccounts.interest_income.current === 0) {
        finAccounts.interest_income.current = thstrm;
        finAccounts.interest_income.prior = frmtrm;
      } else if (nm === '이자비용' && finAccounts.interest_expense.current === 0) {
        finAccounts.interest_expense.current = thstrm;
        finAccounts.interest_expense.prior = frmtrm;
      } else if (nm.includes('순이자손익') && finAccounts.net_interest.current === 0) {
        finAccounts.net_interest.current = thstrm;
        finAccounts.net_interest.prior = frmtrm;
      } else if (nm.includes('순수수료손익') && finAccounts.net_fee.current === 0) {
        finAccounts.net_fee.current = thstrm;
        finAccounts.net_fee.prior = frmtrm;
      } else if (nm.includes('보험료수익') && finAccounts.insurance_income.current === 0) {
        finAccounts.insurance_income.current = thstrm;
        finAccounts.insurance_income.prior = frmtrm;
      } else if (nm.includes('영업이익') && result.operating_profit.current === 0) {
        result.operating_profit.current = thstrm;
        result.operating_profit.prior = frmtrm;
      } else if (nm.includes('당기순이익') && result.net_profit.current === 0) {
        result.net_profit.current = thstrm;
        result.net_profit.prior = frmtrm;
      }
    }

    // 일반 매출액 계정이 없는 금융업(은행·금융지주·보험) 자동 매핑
    if (result.revenue.current === 0) {
      if (finAccounts.interest_income.current !== 0) {
        result.revenue.current = finAccounts.interest_income.current;
        result.revenue.prior = finAccounts.interest_income.prior;
        result.revenue_label = '이자수익';
        result.is_financial = true;
      } else if (finAccounts.net_interest.current !== 0) {
        result.revenue.current = finAccounts.net_interest.current;
        result.revenue.prior = finAccounts.net_interest.prior;
        result.revenue_label = '순이자손익';
        result.is_financial = true;
      } else if (finAccounts.insurance_income.current !== 0) {
        result.revenue.current = finAccounts.insurance_income.current;
        result.revenue.prior = finAccounts.insurance_income.prior;
        result.revenue_label = '보험료수익';
        result.is_financial = true;
      }
    }

    if (result.is_financial) {
      result.financial_details = {
        interest_income: finAccounts.interest_income.current,
        interest_expense: finAccounts.interest_expense.current,
        net_interest_income: finAccounts.net_interest.current,
        net_fee_income: finAccounts.net_fee.current
      };
    }

    result.revenue.growth_rate = calcGrowth(result.revenue.current, result.revenue.prior);
    result.operating_profit.growth_rate = calcGrowth(result.operating_profit.current, result.operating_profit.prior);
    result.net_profit.growth_rate = calcGrowth(result.net_profit.current, result.net_profit.prior);

    if (result.revenue.current > 0) {
      result.operating_margin.current = Number(((result.operating_profit.current / result.revenue.current) * 100).toFixed(2));
    }
    if (result.revenue.prior > 0) {
      result.operating_margin.prior = Number(((result.operating_profit.prior / result.revenue.prior) * 100).toFixed(2));
    }
    result.operating_margin.diff_pp = Number((result.operating_margin.current - result.operating_margin.prior).toFixed(2));

    return { status: '000', financials: result };
  } catch (e) {
    return { status: 'TIMEOUT', message: e.message, financials: null };
  }
}

async function fetchLatestFilingInfo(apiKey, corpCode, year) {
  try {
    const url = `https://opendart.fss.or.kr/api/list.json?crtfc_key=${encodeURIComponent(apiKey)}&corp_code=${encodeURIComponent(corpCode)}&bgn_de=${year}0101&pblntf_ty=A`;
    const resp = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(4500)
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    if (data.status !== '000' || !Array.isArray(data.list) || data.list.length === 0) return null;

    const annual = data.list.find((item) => (item.report_nm || '').includes('사업보고서')) || data.list[0];
    return {
      rcept_no: annual.rcept_no,
      report_nm: annual.report_nm,
      rcept_dt: annual.rcept_dt
    };
  } catch (e) {
    return null;
  }
}

async function callGeminiSummary(geminiKey, comp, year, fin, filingInfo) {
  if (!geminiKey) return null;
  try {
    const prompt = `당신은 기업 공시 및 재무제표 분석 애널리스트입니다. 아래 금융감독원 DART 확정 재무제표 수치를 기반으로 객관적인 실적 브리핑을 JSON으로만 작성하세요. 숫자는 절대 변경하거나 지어내지 마세요.

- 기업명: ${comp.corp_name} (${comp.stock_code})
- 사업연도: FY${year} (${fin.fs_div === 'CFS' ? '연결' : '개별'}재무제표)
- 매출액: ${fmtKRW(fin.revenue.current)} (전기 ${fmtKRW(fin.revenue.prior)}, 전년 대비 ${fin.revenue.growth_rate > 0 ? '+' : ''}${fin.revenue.growth_rate}%)
- 영업이익: ${fmtKRW(fin.operating_profit.current)} (전기 ${fmtKRW(fin.operating_profit.prior)}, 전년 대비 ${fin.operating_profit.growth_rate > 0 ? '+' : ''}${fin.operating_profit.growth_rate}%)
- 당기순이익: ${fmtKRW(fin.net_profit.current)}
- 영업이익률: ${fin.operating_margin.current}% (전기 ${fin.operating_margin.prior}%, 변동 ${fin.operating_margin.diff_pp > 0 ? '+' : ''}${fin.operating_margin.diff_pp}%p)
- 공시 보고서: ${filingInfo?.report_nm || `FY${year} 사업보고서`}

반드시 다음 JSON 형식만 반환하세요:
{
  "headline": "한 줄 핵심 실적 요약",
  "summary": "2~3문장의 객관적 실적 총평",
  "reasons": ["재무제표 수치 기반 핵심 변동 요인 1", "변동 요인 2"],
  "segment_analysis": ["주요 사업부문 요약 1"],
  "outlook": "향후 확인이 필요한 공시 포인트"
}`;

    const models = ['gemini-flash-lite-latest', 'gemini-flash-latest'];
    for (const model of models) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(4500),
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.2 }
        })
      });
      if (!resp.ok) continue;
      const data = await resp.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) return JSON.parse(text);
    }
    return null;
  } catch (e) {
    return null;
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');

  const query = req.query?.query || '';
  const corpCodeParam = req.query?.corp_code || '';
  const requestedYear = Number(req.query?.year) || 2025;

  const comp = findCompany(query, corpCodeParam);
  if (!comp) {
    return res.status(404).json({
      status: 'error',
      detail: `'${query}'에 해당하는 상장사를 찾을 수 없습니다.`
    });
  }

  const dartApiKey = process.env.OPENDART_API_KEY || '';
  const geminiApiKey = process.env.GEMINI_API_KEY || '';

  if (!dartApiKey) {
    return res.status(500).json({
      status: 'error',
      detail: '서버에 OPENDART_API_KEY 환경변수가 설정되지 않았습니다.'
    });
  }

  // Fetch requested year financials and filing list in parallel to stay well under Vercel 10s limit
  let [finRes, filingInfo] = await Promise.all([
    fetchDartFinancials(dartApiKey, comp.corp_code, requestedYear),
    fetchLatestFilingInfo(dartApiKey, comp.corp_code, requestedYear)
  ]);
  let actualYear = requestedYear;

  if (!finRes || finRes.status !== '000' || !finRes.financials || (finRes.financials.revenue.current === 0 && finRes.financials.operating_profit.current === 0)) {
    const fallbackYear = requestedYear === 2025 ? 2024 : 2023;
    const attempt = await fetchDartFinancials(dartApiKey, comp.corp_code, fallbackYear);
    if (attempt.status === '000' && attempt.financials && (attempt.financials.revenue.current !== 0 || attempt.financials.operating_profit.current !== 0)) {
      finRes = attempt;
      actualYear = fallbackYear;
    }
  }

  if (!finRes || !finRes.financials) {
    return res.status(404).json({
      status: 'error',
      detail: `DART에서 ${comp.corp_name}의 확정 재무제표를 조회할 수 없습니다.`
    });
  }

  const fin = finRes.financials;

  let analysis = await callGeminiSummary(geminiApiKey, comp, actualYear, fin, filingInfo);
  let llmModel = 'Gemini Flash';

  if (!analysis) {
    llmModel = 'DART Grounded Engine';
    const revLabel = fin.revenue_label || '매출액';
    const revDir = fin.revenue.growth_rate >= 0 ? '증가' : '감소';
    const opDir = fin.operating_profit.growth_rate >= 0 ? '개선' : '감소';
    const finExtra = fin.is_financial && fin.financial_details?.net_interest_income
      ? ` 순이자손익은 ${fmtKRW(fin.financial_details.net_interest_income)}${fin.financial_details.net_fee_income ? `, 순수수료손익은 ${fmtKRW(fin.financial_details.net_fee_income)}` : ''}입니다.`
      : '';
    analysis = {
      headline: `${comp.corp_name} FY${actualYear} ${revLabel} ${fmtKRW(fin.revenue.current)}(${fin.revenue.growth_rate > 0 ? '+' : ''}${fin.revenue.growth_rate}%), 영업이익 ${fmtKRW(fin.operating_profit.current)}`,
      summary: `${comp.corp_name}의 FY${actualYear} ${fin.fs_div === 'CFS' ? '연결' : '개별'} 기준 ${revLabel}은 전기 ${fmtKRW(fin.revenue.prior)}에서 ${fmtKRW(fin.revenue.current)}으로 ${fin.revenue.growth_rate > 0 ? '+' : ''}${fin.revenue.growth_rate}% ${revDir}했습니다. 영업이익은 ${fmtKRW(fin.operating_profit.current)}(${fin.operating_profit.growth_rate > 0 ? '+' : ''}${fin.operating_profit.growth_rate}%)으로 ${opDir}되었으며, 영업이익률은 ${fin.operating_margin.current}%입니다.${finExtra}`,
      reasons: [
        `DART 확정 ${fin.fs_div === 'CFS' ? '연결' : '개별'} 손익계산서 기준 ${revLabel} ${fmtKRW(fin.revenue.current)} (${fin.revenue.growth_rate > 0 ? '+' : ''}${fin.revenue.growth_rate}%) 기록`,
        ...(fin.is_financial && fin.financial_details?.net_interest_income
          ? [`금융업 손익 기준 순이자손익 ${fmtKRW(fin.financial_details.net_interest_income)}${fin.financial_details.net_fee_income ? ` · 순수수료손익 ${fmtKRW(fin.financial_details.net_fee_income)}` : ''} 달성`]
          : []),
        `영업이익 ${fmtKRW(fin.operating_profit.current)} 달성 및 영업이익률 ${fin.operating_margin.current}% (전기 대비 ${fin.operating_margin.diff_pp > 0 ? '+' : ''}${fin.operating_margin.diff_pp}%p)`
      ],
      segment_analysis: [
        `공시 기준: ${filingInfo?.report_nm || `FY${actualYear} 사업보고서`} (${fin.fs_div === 'CFS' ? '연결재무제표' : '개별재무제표'})`
      ],
      outlook: `세부 사업부문별 변동 요인은 금융감독원 전자공시시스템(접수번호 ${filingInfo?.rcept_no || '-'}) 원문에서 확인할 수 있습니다.`
    };
  }

  return res.status(200).json({
    status: 'success',
    source: 'opendart_live',
    company: comp,
    year: actualYear,
    financials: fin,
    filing_info: filingInfo || {
      rcept_no: null,
      report_nm: `FY${actualYear} 사업보고서`
    },
    analysis,
    llm_model: llmModel
  });
}
