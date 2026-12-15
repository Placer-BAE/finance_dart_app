export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ status: 'error', detail: 'Method Not Allowed' });
  }

  const {
    question = '',
    companyName = '',
    companyCode = '',
    briefingYear = 2025,
    financials = null,
    history5y = [],
    reasons = [],
    segments = [],
    summary = ''
  } = req.body || {};

  const q = String(question || '').trim();
  if (!q) {
    return res.status(400).json({ status: 'error', detail: '질문을 입력해 주세요.' });
  }

  // 1. Pre-check Guardrail: Investment advice / stock price prediction
  if (/사도|살까|팔까|매수|매도|전망|오를까|내릴까|목표가|주가|주식\s*추천|투자\s*추천|들어가도/.test(q)) {
    return res.status(200).json({
      label: '답변하지 않음',
      type: 'blocked',
      answer: '매수·매도 판단이나 주가 전망에는 답하지 않습니다. 이 브리핑의 실적 변화와 공시 근거에 대해 물어봐 주세요.',
      hasQuote: false,
      quote: '',
      src: '',
      model: 'guardrail'
    });
  }

  // 2. Pre-check Guardrail: Other company mentioned
  const otherCorpKeywords = ['삼성전자', '하이닉스', 'SK하이닉스', 'LG에너지솔루션', '현대차', '기아', '카카오', '네이버', 'NAVER', '신한지주', '셀트리온', '알테오젠', '에코프로', '하이브', 'POSCO', '포스코'];
  const mentionsOtherCorp = otherCorpKeywords.some(
    (kw) => q.toLowerCase().includes(kw.toLowerCase()) && !companyName.toLowerCase().includes(kw.toLowerCase())
  );
  if (mentionsOtherCorp) {
    return res.status(200).json({
      label: '범위 밖 질문',
      type: 'out_of_scope',
      answer: `이 질의응답은 ${companyName} 사업보고서 범위에서만 답합니다. 다른 기업은 해당 기업 브리핑에서 확인해 주세요.`,
      hasQuote: false,
      quote: '',
      src: '',
      model: 'guardrail'
    });
  }

  const fmtKRW = (val) => {
    if (val === null || val === undefined) return '-';
    const abs = Math.abs(val);
    const sign = val < 0 ? '-' : '';
    if (abs >= 1e12) return `${sign}${(abs / 1e12).toFixed(1)}조원`;
    return `${sign}${Math.round(abs / 1e8).toLocaleString('ko-KR')}억원`;
  };

  // Build verified context from OpenDART 5-year history + current briefing
  const historyLines = (Array.isArray(history5y) ? history5y : []).map(
    (h) => `- FY${h.year}: 매출액 ${fmtKRW(h.revenue)}, 영업이익 ${fmtKRW(h.operating_profit)}, 영업이익률 ${h.operating_margin}%`
  );

  const finLines = financials
    ? [
        `- 기준 연도: FY${briefingYear} (${financials.fs_div === 'CFS' ? '연결' : '개별'})`,
        `- ${financials.revenue_label || '매출액'}: ${fmtKRW(financials.revenue?.current)} (전기 ${fmtKRW(financials.revenue?.prior)}, 증감률 ${financials.revenue?.growth_rate > 0 ? '+' : ''}${financials.revenue?.growth_rate}%)`,
        `- 영업이익: ${fmtKRW(financials.operating_profit?.current)} (전기 ${fmtKRW(financials.operating_profit?.prior)}, 증감률 ${financials.operating_profit?.growth_rate > 0 ? '+' : ''}${financials.operating_profit?.growth_rate}%)`,
        `- 영업이익률: ${financials.operating_margin?.current}% (전기 ${financials.operating_margin?.prior}%, 변동 ${financials.operating_margin?.diff_pp > 0 ? '+' : ''}${financials.operating_margin?.diff_pp}%p)`
      ]
    : [];

  const reasonLines = (Array.isArray(reasons) ? reasons : []).map(
    (r, i) => `- [문장 ${r.sid || `s${i + 1}`}] ${r.factor || r.quote}: "${r.quote || r.factor}"`
  );

  const segLines = (Array.isArray(segments) ? segments : [])
    .filter((s) => s && (s.factor || s.quote))
    .map((s) => `- ${s.name}(${s.biz || '사업부문'}): ${s.factor || s.quote}`);

  const geminiKey = process.env.GEMINI_API_KEY || '';
  if (geminiKey) {
    try {
      const prompt = `당신은 금융감독원 DART 사업보고서 기반 실적 브리핑 전용 Q&A 어시스턴트입니다.
아래 [검증된 공시 데이터]만 근거로 사용자 질문에 답하세요. 데이터에 없는 사실·숫자는 절대 지어내지 마세요.

[대상 기업]
${companyName} (${companyCode})

[FY${briefingYear} 확정 재무제표]
${finLines.join('\n') || '정보 없음'}

[최근 5개년 OpenDART 확정 재무 추이]
${historyLines.join('\n') || '5개년 세부 추이 없음'}

[FY${briefingYear} 공시 요약]
${summary || '정보 없음'}

[사업보고서 MD&A 공시 원문 발췌]
${reasonLines.join('\n') || '직접 원인 원문 없음'}

[사업부문 정보]
${segLines.join('\n') || '정보 없음'}

[판정 규칙 - 매우 중요]
1. 일상 대화, 감정 표현(예: "배고프다", "안녕"), 단어 하나("질문"), 날씨, 기업 실적/공시와 무관한 질문이면 반드시 type="out_of_scope", label="범위 밖 질문"으로 거절하세요.
2. 주가 전망, 매수/매도, 목표가, 미래 투자 판단 질문이면 반드시 type="blocked", label="답변하지 않음"으로 거절하세요.
3. 질문한 연도(예: 2022년, 2023년)의 수치가 [최근 5개년 OpenDART 확정 재무 추이]에 있으면 type="calc", label="계산 결과"로 해당 연도의 정확한 숫자를 답하세요. 만약 요청한 연도가 데이터에 없으면 type="out_of_scope", label="범위 밖 질문"으로 해당 연도 데이터가 없다고 답하세요.
4. "영업이익률이 왜 올랐어/변했어?"처럼 이익률 변동의 직접 원인을 묻는 질문은, 공시 원문에 이익률 자체의 직접 원인이 별도로 적혀 있지 않으므로 type="unverified", label="근거 미확인"으로 답하세요.
5. 매출액·영업이익·환율·사업부문 등 공시 원문에 근거가 있는 질문은 type="verified", label="근거 확인 · 자동 검증"으로 답하고, 원문 문장을 quote에 그대로 인용하세요.

[사용자 질문]
${q}

반드시 아래 JSON 형식만 반환하세요:
{
  "type": "verified | calc | unverified | out_of_scope | blocked",
  "label": "근거 확인 · 자동 검증 | 계산 결과 | 근거 미확인 | 범위 밖 질문 | 답변하지 않음",
  "answer": "한국어 1~2문장의 간결하고 정확한 답변",
  "hasQuote": true 또는 false,
  "quote": "인용할 공시 원문 문장 (없으면 빈 문자열)",
  "src": "출처 문자열 (예: FY${briefingYear} 사업보고서 · IV. 이사의 경영진단 및 분석의견, 없으면 빈 문자열)"
}`;

      const models = ['gemini-flash-lite-latest', 'gemini-flash-latest'];
      for (const model of models) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`;
        const resp = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(7000),
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json', temperature: 0.1 }
          })
        });
        if (resp.ok) {
          const data = await resp.json();
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) {
            const parsed = JSON.parse(text);
            return res.status(200).json({
              label: parsed.label || '근거 확인 · 자동 검증',
              type: parsed.type || 'verified',
              answer: parsed.answer || '답변을 생성하지 못했습니다.',
              hasQuote: Boolean(parsed.hasQuote && parsed.quote),
              quote: parsed.quote || '',
              src: parsed.src || '',
              model
            });
          }
        }
      }
    } catch (e) {
      // Fall through to deterministic grounded fallback below
    }
  }

  // Deterministic grounded fallback (also checks real 5-year OpenDART history!)
  const yearMatch = q.match(/(20\d{2})/);
  if (yearMatch) {
    const askedYear = Number(yearMatch[1]);
    const rec = (Array.isArray(history5y) ? history5y : []).find((h) => Number(h.year) === askedYear);
    if (rec) {
      const metricText = /영업이익률|이익률|마진/.test(q)
        ? `영업이익률은 ${rec.operating_margin}%`
        : /영업이익/.test(q)
          ? `영업이익은 ${fmtKRW(rec.operating_profit)}`
          : `매출액은 ${fmtKRW(rec.revenue)}`;
      return res.status(200).json({
        label: '계산 결과',
        type: 'calc',
        answer: `${companyName}의 FY${askedYear} OpenDART 확정 ${metricText}입니다. (매출 ${fmtKRW(rec.revenue)} · 영업이익 ${fmtKRW(rec.operating_profit)} · 영업이익률 ${rec.operating_margin}%)`,
        hasQuote: false,
        quote: '',
        src: '',
        model: 'grounded_fallback'
      });
    }
    return res.status(200).json({
      label: '범위 밖 질문',
      type: 'out_of_scope',
      answer: `${companyName}의 FY${askedYear} 데이터는 현재 조회 범위에 포함되어 있지 않습니다.`,
      hasQuote: false,
      quote: '',
      src: '',
      model: 'grounded_fallback'
    });
  }

  const hasDomainTerm = /매출|이자수익|순이자|수수료|영업이익|순이익|이익률|마진|실적|손익|원가|판관비|비용|환율|사업부문|부문|공시|보고서|재무|흑자|적자|증감|증가율|감소율|요약|핵심|브리핑|HBM|메모리|반도체|모바일|갤럭시|관세|배터리|ESS|마일스톤|플랫폼|연구개발|R&D/.test(q);
  if (!hasDomainTerm) {
    return res.status(200).json({
      label: '범위 밖 질문',
      type: 'out_of_scope',
      answer: `${companyName} 사업보고서 실적·공시와 관련 없는 질문에는 답하지 않습니다. 매출액·영업이익·영업이익률 변화나 사업부문, 공시 근거에 대해 물어봐 주세요.`,
      hasQuote: false,
      quote: '',
      src: '',
      model: 'grounded_fallback'
    });
  }

  if (/이익률|마진/.test(q) && /왜|이유|원인/.test(q)) {
    return res.status(200).json({
      label: '근거 미확인',
      type: 'unverified',
      answer: '검토한 공시 범위(이사의 경영진단 및 분석의견, 사업의 내용)에서 영업이익률 변화의 직접적인 설명을 확인하지 못했습니다.',
      hasQuote: false,
      quote: '',
      src: '',
      model: 'grounded_fallback'
    });
  }

  const firstReason = reasons[0];
  if (firstReason) {
    return res.status(200).json({
      label: '근거 확인 · 자동 검증',
      type: 'verified',
      answer: `${companyName} FY${briefingYear} 공시 주요 요인: ${firstReason.factor || firstReason.quote}`,
      hasQuote: true,
      quote: firstReason.quote || firstReason.factor,
      src: `FY${briefingYear} 사업보고서 · IV. 이사의 경영진단 및 분석의견`,
      model: 'grounded_fallback'
    });
  }

  return res.status(200).json({
    label: '브리핑 요약',
    type: 'calc',
    answer: summary || `${companyName} FY${briefingYear} 확정 실적 브리핑을 참고해 주세요.`,
    hasQuote: false,
    quote: '',
    src: '',
    model: 'grounded_fallback'
  });
}
