import React, { useState, useEffect } from 'react';
import syncedDartData from '../../data/syncedDartData.json';
import { COMPANY_TIMELINES, CORE_TIMELINE_CODES } from '../../data/companyTimelines';

export default function TimelineView({ company, onGoBriefing, onSelectCompany }) {
  const initialCode = company?.code && (COMPANY_TIMELINES[company.code] || syncedDartData?.companies?.[company.code]?.history_5y?.length)
    ? company.code
    : '005930';

  const [activeCode, setActiveCode] = useState(initialCode);
  const timeline = COMPANY_TIMELINES[activeCode] || null;
  const [focus, setFocus] = useState(timeline ? timeline.defaultFocus : 'none');

  useEffect(() => {
    if (company?.code && (COMPANY_TIMELINES[company.code] || syncedDartData?.companies?.[company.code]?.history_5y?.length)) {
      setActiveCode(company.code);
    }
  }, [company?.code]);

  useEffect(() => {
    const tl = COMPANY_TIMELINES[activeCode];
    setFocus(tl ? tl.defaultFocus : 'none');
  }, [activeCode]);

  const synced = syncedDartData?.companies?.[activeCode];
  const compName = timeline?.name || synced?.name || company?.name || '삼성전자';
  const hasFullTimeline = Boolean(timeline);

  // Build real 5-year OpenDART series (fallback to Samsung 5y only if synced missing)
  const rawHistory = (synced?.history_5y && synced.history_5y.length > 0)
    ? synced.history_5y
    : [
        { year: 2021, revenue: 279604800000000, operating_profit: 51633900000000, operating_margin: 18.47, rev_growth: 18.1, margin_diff: 3.3 },
        { year: 2022, revenue: 302231400000000, operating_profit: 43376600000000, operating_margin: 14.35, rev_growth: 8.1, margin_diff: -4.1 },
        { year: 2023, revenue: 258935500000000, operating_profit: 6567000000000, operating_margin: 2.54, rev_growth: -14.3, margin_diff: -11.9 },
        { year: 2024, revenue: 300870900000000, operating_profit: 32726000000000, operating_margin: 10.88, rev_growth: 16.2, margin_diff: 8.4 },
        { year: 2025, revenue: 333605900000000, operating_profit: 43601100000000, operating_margin: 13.07, rev_growth: 10.9, margin_diff: 2.2 }
      ];

  const maxRawRev = Math.max(...rawHistory.map((h) => Math.abs(h.revenue || 0)), 1);
  const useJo = maxRawRev >= 1e12;
  const scale = useJo ? 1e12 : 1e8;
  const unitLabel = useJo ? '조원' : '억원';
  const unitShort = useJo ? '조' : '억';
  const fmtRevNum = (raw) => useJo ? (raw / scale).toFixed(1) : Math.round(raw / scale).toLocaleString('ko-KR');

  const YEARS = rawHistory.map((h) => ({
    year: h.year,
    revRaw: h.revenue,
    revScaled: h.revenue / scale,
    revText: fmtRevNum(h.revenue),
    revChg: h.rev_growth,
    opRaw: h.operating_profit,
    opText: fmtRevNum(h.operating_profit),
    margin: Number(h.operating_margin ?? 0),
    mChg: h.margin_diff
  }));

  const UP = '#D9293F', DOWN = '#2459D6';
  const TH = timeline ? timeline.themes : null;
  const theme = TH && TH[focus] ? TH[focus] : null;

  // Dynamic SVG coordinates supporting 3~5 years and negative operating margins
  const count = YEARS.length;
  const xStep = count > 1 ? Math.round(800 / (count - 1)) : 200;
  const xStart = count > 1 ? 170 : 570;
  const X = (i) => xStart + i * xStep;
  const BASE = 228;
  const maxScaled = Math.max(...YEARS.map((y) => Math.abs(y.revScaled)), 1);

  const margins = YEARS.map((y) => y.margin);
  const minM = Math.min(...margins, 0);
  const maxM = Math.max(...margins, 10);
  const spanM = Math.max(maxM - minM, 10);
  const marginToY = (m) => {
    const topY = 48;
    const botY = 204;
    return Math.round(botY - ((m - minM) / spanM) * (botY - topY));
  };
  const zeroLineY = minM < 0 ? marginToY(0) : null;

  const cols = YEARS.map((y, i) => {
    const rh = Math.max(10, Math.round((145 * Math.abs(y.revScaled)) / maxScaled));
    const my = marginToY(y.margin);
    const themeIdx = y.year - 2021;
    const on = theme && themeIdx >= 0 && themeIdx < theme.lv.length && theme.lv[themeIdx] > 0;
    return {
      year: 'FY' + y.year,
      cx: X(i),
      bx: X(i) - Math.min(90, Math.floor(xStep / 2) - 6),
      bw: Math.min(180, xStep - 12),
      rx: X(i) - 36,
      ry: BASE - rh,
      rh,
      ty: Math.abs(BASE - rh - 8 - my) < 22 ? Math.min(BASE - 8, BASE - rh + 20) : BASE - rh - 8,
      rev: y.revText,
      my,
      mly: my < 66 ? my + 20 : my - 14,
      margin: y.margin.toFixed(1) + '%',
      tint: on ? 'rgba(52,224,200,0.12)' : 'transparent',
      yc: on ? '#34E0C8' : '#93A6B8'
    };
  });

  const line = cols.map((c, i) => (i ? 'L' : 'M') + c.cx + ' ' + c.my).join(' ');
  const sign = (v, u) => {
    if (v === null || v === undefined || Number.isNaN(v)) return '—';
    return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + u;
  };

  const cell = (v) =>
    v === 3 ? { bg: '#0B7A70', bd: '0', label: '구체적' }
    : v === 2 ? { bg: 'transparent', bd: '2px solid #0B7A70', label: '보통' }
    : v === 1 ? { bg: '#C27413', bd: '0', label: '전망' }
    : { bg: 'transparent', bd: '1px dashed #C9D0D8', label: '' };

  const lvl = (v) =>
    v === 3 ? { level: '구체적', lvBg: '#E3F5F2', lvFg: '#075F57' }
    : v === 2 ? { level: '보통', lvBg: '#EEF1F4', lvFg: '#26303C' }
    : { level: '전망 · 원인 아님', lvBg: '#FBEBD4', lvFg: '#8A4B05' };

  const details = hasFullTimeline
    ? YEARS.slice().reverse().map((y) => {
        const yearItems = timeline.items[y.year] || [];
        const items = yearItems.map((it) => ({
          theme: TH[it[0]]?.name || '',
          title: it[2],
          quote: it[3],
          bg: it[0] === focus ? '#F0FAF8' : '#F6F7F9',
          ...lvl(it[1])
        }));
        const has = yearItems.some((it) => it[0] === focus);
        return {
          year: y.year,
          rev: y.revText + unitShort,
          revChg: sign(y.revChg, '%'),
          revC: (y.revChg ?? 0) >= 0 ? UP : DOWN,
          margin: y.margin.toFixed(1) + '%',
          mChg: sign(y.mChg, '%p'),
          mC: (y.mChg ?? 0) >= 0 ? UP : DOWN,
          items,
          border: has ? '1.5px solid #9ED9D0' : '1px solid #E3E7EC'
        };
      })
    : [];

  const handlePickCompany = (code) => {
    setActiveCode(code);
    const tl = COMPANY_TIMELINES[code];
    const sd = syncedDartData?.companies?.[code];
    if (onSelectCompany && (tl || sd)) {
      onSelectCompany({
        name: tl?.name || sd?.name,
        code,
        corp_code: sd?.corp_code
      });
    }
  };

  const extraActiveCompany = !CORE_TIMELINE_CODES.includes(activeCode) && synced
    ? { code: activeCode, name: synced.name }
    : null;

  return (
    <main style={{ maxWidth: '1240px', margin: '0 auto', padding: '28px 24px 56px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Company Switcher Bar */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px', background: '#FFFFFF', border: '1px solid #E3E7EC', borderRadius: '16px', padding: '12px 16px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '13px', fontWeight: 700, color: '#4A5563', marginRight: '4px' }}>기업 선택</span>
          {CORE_TIMELINE_CODES.map((code) => {
            const on = activeCode === code;
            return (
              <button
                key={code}
                type="button"
                className="btn"
                onClick={() => handlePickCompany(code)}
                style={{
                  minHeight: '36px', padding: '0 14px', borderRadius: '999px', fontFamily: 'inherit',
                  fontSize: '13px', fontWeight: 600, cursor: 'pointer',
                  border: on ? '1px solid #0C1622' : '1px solid #D5DBE1',
                  background: on ? '#0C1622' : '#FFFFFF',
                  color: on ? '#FFFFFF' : '#26303C'
                }}
              >
                {COMPANY_TIMELINES[code].name}
              </button>
            );
          })}
          {extraActiveCompany && (
            <button
              type="button"
              className="btn"
              onClick={() => handlePickCompany(extraActiveCompany.code)}
              style={{
                minHeight: '36px', padding: '0 14px', borderRadius: '999px', fontFamily: 'inherit',
                fontSize: '13px', fontWeight: 600, cursor: 'pointer',
                border: '1px solid #0B7A70',
                background: '#E3F5F2',
                color: '#075F57'
              }}
            >
              {extraActiveCompany.name} (5개년 실적)
            </button>
          )}
        </div>
        <span style={{ fontSize: '12px', color: '#6B7380' }}>
          핵심 5개사 풀 연대기 · 시총 TOP 20 5개년 실데이터 지원
        </span>
      </div>

      {/* Header */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: '16px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <button
            onClick={onGoBriefing}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#4A5563', background: 'none', border: 0, fontSize: '14px', minHeight: '32px', width: 'fit-content', cursor: 'pointer', padding: 0, fontFamily: 'inherit' }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
            {compName} FY{YEARS[YEARS.length - 1]?.year || 2025} 브리핑으로 가기
          </button>
          <h1 style={{ margin: 0, fontSize: '34px', letterSpacing: '-0.03em', fontWeight: 700 }}>
            {compName} {hasFullTimeline ? '설명 연대기' : '5개년 실적 추이'}
          </h1>
          <p style={{ margin: 0, fontSize: '15px', color: '#4A5563' }}>
            {hasFullTimeline
              ? `FY${YEARS[0]?.year}–FY${YEARS[YEARS.length - 1]?.year} 사업보고서에서 회사가 매년 든 실적 변화 이유와 DART 확정 수치를 나란히 놓았습니다. 주제를 고르면 그 이유가 등장한 해가 강조됩니다.`
              : `OpenDART 사업보고서에서 자동 동기화된 ${compName}의 FY${YEARS[0]?.year}–FY${YEARS[YEARS.length - 1]?.year} 확정 실적 추이입니다.`}
          </p>
        </div>
        <span style={{ fontSize: '12px', fontWeight: 600, padding: '6px 12px', borderRadius: '999px', background: '#FBF1E3', color: '#8A4B05' }}>
          실적 수치: OpenDART {YEARS.length}개년 연결 확정치
        </span>
      </div>

      {/* 5-Year Dual-Axis Chart */}
      <section aria-label="5개년 실적 추이" style={{ background: 'radial-gradient(120% 160% at 85% 0%, #17304A 0%, #0C1622 60%)', color: '#EAF1F7', borderRadius: '22px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px' }}>
          <h2 style={{ margin: 0, fontSize: '19px', fontWeight: 700 }}>
            {theme
              ? <>매출액과 영업이익률, 그리고 <span style={{ color: '#34E0C8' }}>{theme.name}</span>이 등장한 해</>
              : <>{compName} 최근 {YEARS.length}개년 매출액 · 영업이익률 추이</>}
          </h2>
          <span style={{ display: 'flex', gap: '14px', fontSize: '12px', color: '#93A6B8' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: 'rgba(255,255,255,0.28)' }} />
              매출액({unitLabel})
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ width: '16px', height: '3px', borderRadius: '2px', background: '#34E0C8' }} />
              영업이익률
            </span>
          </span>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <svg width="100%" height="280" viewBox="0 0 1140 280" role="img" aria-label={`${compName} ${YEARS.length}개년 실적 차트`} style={{ minWidth: '640px' }}>
            <defs>
              <filter id="lg" x="-20%" y="-50%" width="140%" height="200%">
                <feGaussianBlur stdDeviation="5" />
              </filter>
              <linearGradient id="bar" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.38" />
                <stop offset="1" stopColor="#FFFFFF" stopOpacity="0.12" />
              </linearGradient>
            </defs>

            {zeroLineY !== null && (
              <g>
                <line x1="80" x2="1060" y1={zeroLineY} y2={zeroLineY} stroke="rgba(255,255,255,0.22)" strokeDasharray="4 4" />
                <text x="72" y={zeroLineY + 4} textAnchor="end" fontSize="11" fill="#93A6B8">0%</text>
              </g>
            )}

            {cols.map((c, i) => (
              <g key={i}>
                <rect x={c.bx} y="24" width={c.bw} height="214" rx="14" fill={c.tint} />
                <rect x={c.rx} y={c.ry} width="72" height={c.rh} rx="8" fill="url(#bar)" />
                <text x={c.cx} y={c.ty} textAnchor="middle" fontSize="13" fill="#D6E1EA">
                  {c.rev}
                </text>
                <text x={c.cx} y="262" textAnchor="middle" fontSize="14" fontWeight="600" fill={c.yc}>
                  {c.year}
                </text>
              </g>
            ))}

            <path d={line} fill="none" stroke="#34E0C8" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" filter="url(#lg)" opacity="0.7" />
            <path d={line} fill="none" stroke="#34E0C8" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

            {cols.map((c, i) => (
              <g key={i}>
                <circle cx={c.cx} cy={c.my} r="6" fill="#0C1622" stroke="#34E0C8" strokeWidth="3" />
                <text x={c.cx} y={c.mly} textAnchor="middle" fontSize="13" fontWeight="700" fill="#7FF0DF">
                  {c.margin}
                </text>
              </g>
            ))}
          </svg>
        </div>
      </section>

      {hasFullTimeline ? (
        <>
          {/* 3 Insight Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px' }}>
            {timeline.insights.map((i) => {
              const on = i.k === focus;
              return (
                <button
                  key={i.k}
                  type="button"
                  className="btn ins"
                  onClick={() => setFocus(i.k)}
                  style={{
                    textAlign: 'left', fontFamily: 'inherit', color: '#10161E', background: '#FFFFFF',
                    border: on ? '1.5px solid #34C3AF' : '1px solid #E3E7EC',
                    boxShadow: on ? '0 0 0 3px rgba(52,224,200,0.15)' : 'none',
                    borderRadius: '20px', padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '8px', cursor: 'pointer'
                  }}
                >
                  <span style={{ fontSize: '12px', fontWeight: 700, color: i.kc }}>{i.kind}</span>
                  <span style={{ fontSize: '18px', fontWeight: 700, letterSpacing: '-0.02em' }}>{i.title}</span>
                  <span style={{ fontSize: '14px', lineHeight: 1.6, color: '#26303C' }}>{i.text}</span>
                </button>
              );
            })}
          </div>

          {/* Track by Themes Matrix */}
          <section aria-label="주제로 추적하기" style={{ background: '#FFFFFF', border: '1px solid #E3E7EC', borderRadius: '20px', padding: '22px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
              <h2 style={{ margin: 0, fontSize: '19px', fontWeight: 700 }}>주제로 추적하기</h2>
              <div role="group" aria-label="주제" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {Object.keys(TH).map((k) => {
                  const on = k === focus;
                  return (
                    <button
                      key={k}
                      type="button"
                      className="btn"
                      onClick={() => setFocus(k)}
                      style={{
                        minHeight: '40px', padding: '0 14px', borderRadius: '999px',
                        fontFamily: 'inherit', fontSize: '14px', fontWeight: 600, cursor: 'pointer',
                        border: on ? '1px solid #10161E' : '1px solid #D5DBE1',
                        background: on ? '#10161E' : '#FFFFFF',
                        color: on ? '#FFFFFF' : '#26303C'
                      }}
                    >
                      {TH[k].name}
                    </button>
                  );
                })}
              </div>
            </div>

            {theme && (
              <p style={{ margin: 0, fontSize: '15px', lineHeight: 1.6, background: '#F0FAF8', borderRadius: '12px', padding: '12px 14px' }}>
                {theme.text}
              </p>
            )}

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', minWidth: '640px', borderCollapse: 'collapse', fontSize: '14px' }}>
                <thead>
                  <tr>
                    <th scope="col" style={{ textAlign: 'left', fontWeight: 500, color: '#4A5563', padding: '10px 8px', borderBottom: '1px solid #E3E7EC' }}>주제</th>
                    {['FY2021', 'FY2022', 'FY2023', 'FY2024', 'FY2025'].map((y) => (
                      <th key={y} scope="col" style={{ fontWeight: 600, padding: '10px 8px', borderBottom: '1px solid #E3E7EC', textAlign: 'center' }}>{y}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Object.keys(TH).map((k) => {
                    const item = TH[k];
                    const on = k === focus;
                    return (
                      <tr key={k} style={{ background: on ? '#F0FAF8' : 'transparent' }}>
                        <th scope="row" style={{ textAlign: 'left', fontWeight: 600, padding: '12px 8px', borderBottom: '1px solid #EEF1F4' }}>
                          {item.name}
                        </th>
                        {item.lv.map((v, ci) => {
                          const c = cell(v);
                          return (
                            <td key={ci} style={{ textAlign: 'center', padding: '12px 8px', borderBottom: '1px solid #EEF1F4' }}>
                              <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                                <span style={{ display: 'inline-block', width: '16px', height: '16px', borderRadius: '50%', background: c.bg, border: c.bd, boxSizing: 'border-box' }} />
                                <span style={{ fontSize: '11px', color: '#4A5563' }}>{c.label}</span>
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', fontSize: '12px', color: '#4A5563' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#0B7A70' }} />
                구체적 원인
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '12px', height: '12px', borderRadius: '50%', border: '2px solid #0B7A70', boxSizing: 'border-box' }} />
                보통
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#C27413' }} />
                전망으로만 언급(원인 아님)
              </span>
              <span>빈칸 = 언급 없음</span>
            </div>
          </section>

          {/* Yearly Details Section */}
          <section aria-label="연도별 상세" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <h2 style={{ margin: 0, fontSize: '19px', fontWeight: 700 }}>연도별 상세</h2>
            {details.map((d) => (
              <article key={d.year} style={{ background: '#FFFFFF', border: d.border, borderRadius: '20px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px' }}>
                  <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 700 }}>FY{d.year}</h3>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', fontSize: '14px', fontVariantNumeric: 'tabular-nums' }}>
                    <span>
                      매출액 <strong>{d.rev}</strong>{' '}
                      <span style={{ fontWeight: 700, color: d.revC }}>{d.revChg}</span>
                    </span>
                    <span>
                      영업이익률 <strong>{d.margin}</strong>{' '}
                      <span style={{ fontWeight: 700, color: d.mC }}>{d.mChg}</span>
                    </span>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '10px' }}>
                  {d.items.map((it, idx) => (
                    <div key={idx} style={{ background: it.bg, borderRadius: '14px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '12px', fontWeight: 600, color: '#075F57' }}>{it.theme}</span>
                        <span style={{ fontSize: '11px', fontWeight: 600, padding: '2px 8px', borderRadius: '999px', background: it.lvBg, color: it.lvFg }}>
                          {it.level}
                        </span>
                      </div>
                      <strong style={{ fontSize: '15px', color: '#10161E' }}>{it.title}</strong>
                      <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.6, color: '#4A5563' }}>“{it.quote}”</p>
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </section>
        </>
      ) : (
        /* Numeric 5-Year Summary for Other TOP 20 Companies */
        <>
          <section aria-label="연도별 확정 실적 표" style={{ background: '#FFFFFF', border: '1px solid #E3E7EC', borderRadius: '20px', padding: '22px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <h2 style={{ margin: 0, fontSize: '19px', fontWeight: 700 }}>{compName} 연도별 DART 확정 실적 ({unitLabel})</h2>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', minWidth: '580px', borderCollapse: 'collapse', fontSize: '14px' }}>
                <thead>
                  <tr style={{ color: '#4A5563', fontSize: '13px' }}>
                    <th scope="col" style={{ textAlign: 'left', padding: '10px 8px', borderBottom: '1px solid #E3E7EC' }}>사업연도</th>
                    <th scope="col" style={{ textAlign: 'right', padding: '10px 8px', borderBottom: '1px solid #E3E7EC' }}>매출액 ({unitLabel})</th>
                    <th scope="col" style={{ textAlign: 'right', padding: '10px 8px', borderBottom: '1px solid #E3E7EC' }}>매출 증감률</th>
                    <th scope="col" style={{ textAlign: 'right', padding: '10px 8px', borderBottom: '1px solid #E3E7EC' }}>영업이익 ({unitLabel})</th>
                    <th scope="col" style={{ textAlign: 'right', padding: '10px 8px', borderBottom: '1px solid #E3E7EC' }}>영업이익률</th>
                  </tr>
                </thead>
                <tbody>
                  {YEARS.slice().reverse().map((y) => (
                    <tr key={y.year}>
                      <th scope="row" style={{ textAlign: 'left', padding: '12px 8px', borderBottom: '1px solid #EEF1F4', fontWeight: 700 }}>FY{y.year}</th>
                      <td style={{ textAlign: 'right', padding: '12px 8px', borderBottom: '1px solid #EEF1F4', fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>{y.revText}{unitShort}</td>
                      <td style={{ textAlign: 'right', padding: '12px 8px', borderBottom: '1px solid #EEF1F4', fontVariantNumeric: 'tabular-nums', fontWeight: 700, color: (y.revChg ?? 0) >= 0 ? UP : DOWN }}>{sign(y.revChg, '%')}</td>
                      <td style={{ textAlign: 'right', padding: '12px 8px', borderBottom: '1px solid #EEF1F4', fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>{y.opText}{unitShort}</td>
                      <td style={{ textAlign: 'right', padding: '12px 8px', borderBottom: '1px solid #EEF1F4', fontVariantNumeric: 'tabular-nums', fontWeight: 700, color: y.margin >= 0 ? '#075F57' : DOWN }}>{y.margin.toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section style={{ background: '#F8FAFC', border: '1px solid #E3E7EC', borderRadius: '18px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <strong style={{ fontSize: '15px', color: '#10161E' }}>5개년 공시 원문 키워드 추적 안내</strong>
            <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.65, color: '#4A5563' }}>
              {compName}의 5개년 재무 확정 수치는 OpenDART에서 자동 동기화되어 표시됩니다. 사업보고서 원문 기반의 연도별 주제 추적(설명 연대기)은 현재 핵심 5개사(삼성전자·SK하이닉스·현대차·LG에너지솔루션·알테오젠)에 우선 구축되어 있으며, 상단 기업 선택 버튼에서 바로 전환해 보실 수 있습니다.
            </p>
          </section>
        </>
      )}
    </main>
  );
}
