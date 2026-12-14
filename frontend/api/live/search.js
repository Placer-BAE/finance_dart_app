import { readFileSync } from 'node:fs';

let companiesCache = null;

// 주요 영문/약칭 상장사 한글 별칭 매핑
export const COMPANY_ALIASES = {
  '네이버': ['NAVER', '035420'],
  'naver': ['NAVER', '035420'],
  '현대차': ['현대자동차', '005380'],
  '기아차': ['기아', '000270'],
  '하이닉스': ['SK하이닉스', '000660'],
  'sk하이닉스': ['SK하이닉스', '000660'],
  '엘지엔솔': ['LG에너지솔루션', '373220'],
  'lg엔솔': ['LG에너지솔루션', '373220'],
  '포스코': ['POSCO홀딩스', '005490'],
  '포스코홀딩스': ['POSCO홀딩스', '005490'],
  '케이티': ['KT', '030200'],
  '케이티앤지': ['KT&G', '033780'],
  '에스케이': ['SK', '034730'],
  '엘지': ['LG', '003550'],
  '엘지전자': ['LG전자', '066570'],
  '엘지화학': ['LG화학', '051910'],
  '씨제이': ['CJ', '001040'],
  '에이치엘비': ['HLB', '028300'],
  '삼바': ['삼성바이오로직스', '207940'],
  '삼전': ['삼성전자', '005930'],
  '카카오뱅크': ['카카오뱅크', '323410'],
  '카뱅': ['카카오뱅크', '323410'],
  '크래프톤': ['크래프톤', '259960'],
  '엔씨': ['엔씨소프트', '036570'],
  '에코프로': ['에코프로', '086520'],
  '에코프로비엠': ['에코프로비엠', '247540']
};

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

export function searchCompanies(rawQuery, limit = 15) {
  const companies = loadCompanies();
  const q = (rawQuery || '').trim().toLowerCase();
  if (!q) return [];

  const aliasTargets = COMPANY_ALIASES[q] || [];
  const aliasLower = aliasTargets.map((t) => t.toLowerCase());

  const exact = [];
  const partial = [];
  const seen = new Set();

  for (const c of companies) {
    const nameLower = (c.corp_name || '').toLowerCase();
    const stock = c.stock_code || '';
    const isAliasMatch = aliasLower.some((t) => nameLower === t || stock === t);

    if (stock === q || nameLower === q || isAliasMatch) {
      if (!seen.has(c.corp_code)) {
        seen.add(c.corp_code);
        exact.push(c);
      }
    } else if (nameLower.includes(q) || stock.includes(q)) {
      if (!seen.has(c.corp_code)) {
        seen.add(c.corp_code);
        partial.push(c);
      }
    }
  }

  return [...exact, ...partial].slice(0, limit);
}

export default function handler(req, res) {
  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
  const q = req.query?.q || '';
  if (!String(q).trim()) {
    return res.status(200).json({ query: q, total: 0, companies: [] });
  }
  const matches = searchCompanies(String(q), 15);
  return res.status(200).json({
    query: q,
    total: matches.length,
    companies: matches
  });
}
