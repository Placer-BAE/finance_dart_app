import React, { useState } from 'react';

// Verified Income Statement Flow Data (hand-checked against the FY2025 business report)
// Only companies whose segment/cost breakdown was verified against DART source text are listed here.
// Every other company is derived automatically from OpenDART totals (see getCompanySankeyData).
export const SANKEY_DATA = {
  // 삼성전자 (005930) - FY2025 연결 사업보고서 기준 (단위: 조원)
  '005930': {
    company: '삼성전자',
    code: '005930',
    period: 'FY2025 연결 결산',
    unit: '조원',
    revenue: 333.6,
    revGrowth: '+10.9%',
    grossProfit: 131.4,
    grossMargin: '39.4%',
    costOfRevenue: 202.2,
    costPercent: '60.6%',
    operatingProfit: 43.6,
    opMargin: '13.1%',
    opGrowth: '+33.2%',
    operatingExpenses: 87.8,
    netProfit: 45.2,
    netMargin: '13.5%',
    // 순이익(45.2)이 영업이익(43.6)보다 큼: 영업외손익 +5.9, 법인세비용 -4.3 (순효과 +1.6)
    netExceedsOp: true,
    nonOpIncome: 5.9,
    taxExpense: 4.3,
    taxAndOther: 4.3,
    segmentNote: '부문 합계 363.7조 − 내부거래 제거 30.1조 = 연결 매출액 333.6조',
    segments: [
      { name: 'DX 부문 (MX·네트워크, VD·DA 포함)', val: 188.0, growth: '+7.5%', color: '#8B5CF6', desc: '모바일(MX)·네트워크와 TV·가전(VD·DA) 사업을 포함한 DX 부문 매출' },
      { name: 'DS 부문 (반도체/HBM)', val: 130.1, growth: '+17.2%', color: '#3B82F6', desc: 'HBM 등 고부가 메모리 판매 확대와 메모리 가격 상승' },
      { name: 'SDC (디스플레이)', val: 29.8, growth: '', color: '#F59E0B', desc: '스마트폰용 OLED 패널 중심 디스플레이 사업' },
      { name: 'Harman (전장/오디오)', val: 15.8, growth: '', color: '#10B981', desc: '디지털 콕핏·카오디오 등 전장 사업' }
    ],
    expenses: [
      { name: '판매비와관리비 (R&D 포함)', val: 87.8, pct: '26.3%', color: '#EF4444', desc: '연결 손익계산서 판매비와관리비 합계 (세부 항목은 사업보고서 주석 참조)' }
    ]
  }
};

// Signed amount formatter: keeps + / - so losses are never drawn as profits
export function fmtSignedKRW(v, forceSign = true) {
  if (v === null || v === undefined || Number.isNaN(v)) return '-';
  const abs = Math.abs(v);
  const sign = v < 0 ? '-' : (forceSign && v > 0 ? '+' : '');
  if (abs >= 1e12) return `${sign}${(abs / 1e12).toFixed(abs >= 1e13 ? 1 : 2)}조원`;
  return `${sign}${Math.round(abs / 1e8).toLocaleString('ko-KR')}억원`;
}

function SignedSummaryCard({ data }) {
  const tone = (v) => (v < 0 ? '#B91C1C' : '#047857');
  const items = [
    { label: data.revLabel, value: data.rawRev, growth: data.revGrowth, signed: false },
    { label: '영업이익', value: data.rawOp, growth: data.opGrowth, signed: true },
    { label: '당기순이익', value: data.rawNp, growth: data.npGrowth, signed: true }
  ];
  return (
    <div style={{ background: '#FFFFFF', border: '1px solid #E3E7EC', borderRadius: '24px', padding: '28px 24px', boxShadow: '0 4px 20px rgba(0,0,0,0.03)', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '13px', fontWeight: 700, padding: '3px 10px', borderRadius: '6px', background: '#0C1622', color: '#34E0C8' }}>
            손익 요약
          </span>
          <span style={{ fontSize: '13px', color: '#6B7380' }}>
            {data.period} · {data.company} ({data.code})
          </span>
        </div>
        <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 800, color: '#10161E', letterSpacing: '-0.02em' }}>
          {data.company} 손익 요약
        </h2>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
        {items.map((it) => (
          <div key={it.label} style={{ background: '#F8FAFC', border: '1px solid #E3E7EC', borderRadius: '16px', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={{ fontSize: '13px', color: '#4A5563' }}>{it.label}</span>
            <span style={{ fontSize: '26px', fontWeight: 800, letterSpacing: '-0.02em', color: it.signed ? tone(it.value) : '#10161E', fontVariantNumeric: 'tabular-nums' }}>
              {fmtSignedKRW(it.value, it.signed)}
            </span>
            {it.growth && (
              <span style={{ fontSize: '12px', color: '#6B7380' }}>전기 대비 {it.growth}</span>
            )}
          </div>
        ))}
        <div style={{ background: '#F8FAFC', border: '1px solid #E3E7EC', borderRadius: '16px', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <span style={{ fontSize: '13px', color: '#4A5563' }}>영업이익률</span>
          <span style={{ fontSize: '26px', fontWeight: 800, letterSpacing: '-0.02em', color: tone(data.opMarginValue), fontVariantNumeric: 'tabular-nums' }}>
            {data.opMarginValue > 0 ? '+' : ''}{data.opMarginValue}%
          </span>
        </div>
      </div>

      <div style={{ background: '#FFF8EB', border: '1px solid #F5D59C', borderRadius: '14px', padding: '14px 16px', fontSize: '13px', lineHeight: 1.65, color: '#7A4304' }}>
        <strong>손익 흐름도 대신 확정 수치로 표시합니다.</strong>
        <ul style={{ margin: '6px 0 0', paddingLeft: '18px' }}>
          {data.reasons.map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ul>
        <span style={{ display: 'block', marginTop: '6px', color: '#9A6A2B' }}>
          부호가 있는 확정 금액을 그대로 보여주기 위해 일반적인 매출 → 비용 → 이익 흐름도는 생략했습니다.
        </span>
      </div>
    </div>
  );
}

// Get verified company Sankey breakdown first, then derive honest totals from live OpenDART data
export function getCompanySankeyData(company, liveData) {
  const code = company ? (company.code || company.stock_code) : (liveData?.company?.stock_code || '005930');
  if (SANKEY_DATA[code]) return SANKEY_DATA[code];

  if (liveData && liveData.financials) {
    const fin = liveData.financials;
    const name = liveData.company?.corp_name || company?.name || '기업';
    const revLabel = fin.revenue_label || '매출액';
    const isJo = Math.abs(fin.revenue.current) >= 1e12;
    const scale = isJo ? 1e12 : 1e8;
    const unit = isJo ? '조원' : '억원';

    // 부호 왜곡 방지: 적자·순이익>영업이익·영업이익>매출 같은 비정형 손익은 흐름도 대신 부호 있는 요약으로 표시
    const rawRev = fin.revenue.current;
    const rawOp = fin.operating_profit.current;
    const rawNp = fin.net_profit.current;
    const irregularReasons = [];
    if (rawOp < 0) irregularReasons.push(`영업손실 ${fmtSignedKRW(rawOp)}이 발생했습니다.`);
    if (rawNp < 0) irregularReasons.push(`당기순손실 ${fmtSignedKRW(rawNp)}이 발생했습니다.`);
    if (!fin.is_financial) {
      if (rawOp >= 0 && rawNp > rawOp) {
        irregularReasons.push(`영업외손익(지분법·금융수익 등)이 법인세를 상회해 당기순이익(${fmtSignedKRW(rawNp, false)})이 영업이익(${fmtSignedKRW(rawOp, false)})보다 큽니다.`);
      }
      if (rawRev > 0 && rawOp > rawRev) {
        irregularReasons.push(`영업이익(${fmtSignedKRW(rawOp, false)})이 ${revLabel}(${fmtSignedKRW(rawRev, false)})보다 큽니다. 지분법이익 등을 영업수익으로 인식하는 지주사 구조로, 일반적인 매출→비용→이익 흐름으로 나타낼 수 없습니다.`);
      }
    }
    if (irregularReasons.length > 0) {
      return {
        irregular: true,
        company: name,
        code: code || '000000',
        period: `FY${liveData.year} 사업보고서 확정`,
        revLabel,
        rawRev,
        rawOp,
        rawNp,
        revGrowth: `${fin.revenue.growth_rate > 0 ? '+' : ''}${fin.revenue.growth_rate}%`,
        opGrowth: fin.operating_profit.prior < 0 || rawOp < 0 ? '' : `${fin.operating_profit.growth_rate > 0 ? '+' : ''}${fin.operating_profit.growth_rate}%`,
        npGrowth: fin.net_profit.prior < 0 || rawNp < 0 ? '' : `${fin.net_profit.growth_rate > 0 ? '+' : ''}${fin.net_profit.growth_rate}%`,
        opMarginValue: fin.operating_margin.current,
        reasons: irregularReasons
      };
    }

    const rev = Math.max(0.1, parseFloat((fin.revenue.current / scale).toFixed(1)));
    const op = parseFloat((fin.operating_profit.current / scale).toFixed(1));
    const np = parseFloat((fin.net_profit.current / scale).toFixed(1));
    const opAbs = Math.max(0.1, Math.abs(op));
    const tax = parseFloat(Math.max(0.05, Math.abs(op - np)).toFixed(1));

    // 금융지주·은행 전용 회계 구조 (이자수익 + 순수수료손익 -> 이자비용 / 순이자·수수료이익 -> 영업이익 / 판관비·충당금 -> 당기순이익)
    if (fin.is_financial && fin.financial_details) {
      const intInc = parseFloat(((fin.financial_details.interest_income || fin.revenue.current) / scale).toFixed(1));
      const intExp = parseFloat((Math.abs(fin.financial_details.interest_expense || 0) / scale).toFixed(1));
      const netInt = parseFloat(((fin.financial_details.net_interest_income || Math.max(0.1, intInc - intExp)) / scale).toFixed(1));
      const netFee = parseFloat((Math.max(0, fin.financial_details.net_fee_income || 0) / scale).toFixed(1));

      const totalInflow = parseFloat(Math.max(0.1, intInc + netFee).toFixed(1));
      const netOperatingRev = parseFloat(Math.max(opAbs + 0.1, netInt + netFee).toFixed(1));
      const costOfFunding = intExp > 0 ? intExp : parseFloat(Math.max(0.1, totalInflow - netOperatingRev).toFixed(1));
      const sgnaAndProv = parseFloat(Math.max(0.1, netOperatingRev - opAbs).toFixed(1));

      const segments = [
        {
          name: '이자수익',
          val: Math.max(0.1, intInc),
          growth: `${fin.revenue.growth_rate > 0 ? '+' : ''}${fin.revenue.growth_rate}%`,
          color: '#3B82F6',
          desc: '대출채권·유가증권 등에서 발생한 금융 이자수익'
        }
      ];
      if (netFee > 0) {
        segments.push({
          name: '순수수료손익',
          val: netFee,
          growth: '비이자 핵심',
          color: '#8B5CF6',
          desc: '신용카드·신탁·증권·IB 등 수수료 순수익'
        });
      }

      return {
        company: name,
        code: code || '000000',
        period: `FY${liveData.year} 사업보고서 확정 (금융업)`,
        unit: unit,
        isFinancial: true,
        labels: {
          rev: '총 영업수익 (이자+수수료)',
          gross: '순이자·수수료이익',
          cost: '이자비용',
          exp: '판관비·충당금'
        },
        revenue: totalInflow,
        revGrowth: `${fin.revenue.growth_rate > 0 ? '+' : ''}${fin.revenue.growth_rate}%`,
        grossProfit: netOperatingRev,
        grossMargin: `${((netOperatingRev / totalInflow) * 100).toFixed(1)}%`,
        costOfRevenue: costOfFunding,
        costPercent: `${((costOfFunding / totalInflow) * 100).toFixed(1)}%`,
        operatingProfit: opAbs,
        opMargin: `${fin.operating_margin.current}%`,
        opGrowth: `${fin.operating_profit.growth_rate > 0 ? '+' : ''}${fin.operating_profit.growth_rate}%`,
        operatingExpenses: sgnaAndProv,
        netProfit: Math.max(0.1, Math.abs(np)),
        netMargin: `${((np / totalInflow) * 100).toFixed(1)}%`,
        taxAndOther: tax,
        segments,
        expenses: [
          {
            name: '판관비·대손충당금·기타비용',
            val: sgnaAndProv,
            pct: `${((sgnaAndProv / totalInflow) * 100).toFixed(1)}%`,
            color: '#EF4444',
            desc: '인건비·일반관리비, 대손충당금 전입액 및 기타영업비용'
          }
        ]
      };
    }

    const totalCost = Math.max(0.1, parseFloat(Math.abs(rev - op).toFixed(1)));
    // OpenDART fnlttSinglAcnt.json provides total revenue, operating profit, and net profit only
    const grossProfit = rev;
    const costOfRev = 0.01;
    const opExp = totalCost;
    const costPct = rev > 0 ? `${((totalCost / rev) * 100).toFixed(1)}%` : '-';

    return {
      company: name,
      code: code || '000000',
      period: `FY${liveData.year} 사업보고서 확정`,
      unit: unit,
      isSummaryOnly: true,
      labels: {
        gross: `전사 ${revLabel} 기준`,
        exp: '총 영업비용'
      },
      revenue: rev,
      revGrowth: `${fin.revenue.growth_rate > 0 ? '+' : ''}${fin.revenue.growth_rate}%`,
      grossProfit: grossProfit,
      grossMargin: '100%',
      costOfRevenue: costOfRev,
      costPercent: '-',
      operatingProfit: opAbs,
      opMargin: `${fin.operating_margin.current}%`,
      opGrowth: `${fin.operating_profit.growth_rate > 0 ? '+' : ''}${fin.operating_profit.growth_rate}%`,
      operatingExpenses: opExp,
      netProfit: Math.max(0.1, Math.abs(np)),
      netMargin: rev > 0 ? `${((np / rev) * 100).toFixed(1)}%` : '-',
      taxAndOther: tax,
      segments: [
        {
          name: `${name} 전사 ${revLabel}`,
          val: rev,
          growth: `${fin.revenue.growth_rate > 0 ? '+' : ''}${fin.revenue.growth_rate}%`,
          color: '#3B82F6',
          desc: 'OpenDART 주요계정 API는 전사 합계 기준 제공 (세부 사업부문 매출은 사업보고서 주석 참조)'
        }
      ],
      expenses: [
        {
          name: '총 영업비용 (원가·판관비 합계)',
          val: opExp,
          pct: costPct,
          color: '#EF4444',
          desc: `전사 ${revLabel}에서 영업이익을 차감한 총 영업비용`
        }
      ]
    };
  }

  return null;
}

export default function IncomeStatementSankey({ company, liveData }) {
  const [hoveredNode, setHoveredNode] = useState(null);
  const [viewMode, setViewMode] = useState('amount'); // 'amount' or 'percent'

  const data = getCompanySankeyData(company, liveData);
  if (!data) {
    return (
      <div style={{ background: '#FFFFFF', border: '1px solid #E3E7EC', borderRadius: '20px', padding: '28px', color: '#4A5563', fontSize: '14px' }}>
        {company?.name || '기업'}의 확정 손익계산서 흐름 데이터를 불러오는 중입니다...
      </div>
    );
  }

  if (data.irregular) {
    return <SignedSummaryCard data={data} />;
  }

  // SVG Geometry Settings
  const width = 1220;

  // X Coordinates of Column Stages
  const X_SEGMENTS = 40;
  const X_REV = 310;
  const X_GROSS_COST = 540;
  const X_OP_EXP = 770;
  const X_NET_TAX = 960;

  const barWidth = 22;

  // Left Segment Flow Calculations
  const totalRev = data.revenue;
  let curSegY = 40;
  const segHeightTotal = 380;

  const segSum = data.segments.reduce((acc, seg) => acc + seg.val, 0) || totalRev;

  const segmentsWithCoords = data.segments.map((seg) => {
    const h = Math.max(28, (seg.val / segSum) * segHeightTotal);
    const item = {
      ...seg,
      y: curSegY,
      h: h
    };
    curSegY += h + 14;
    return item;
  });

  // Center Nodes Calculations
  const revH = 260;
  const revY = 110;

  // Gross vs Cost split
  const costH = data.isSummaryOnly ? 0 : (data.costOfRevenue / totalRev) * revH;
  const grossH = data.isSummaryOnly ? revH : (data.grossProfit / totalRev) * revH;
  const grossY = revY;
  const costY = grossY + grossH + 20;

  // Op Profit vs Op Expenses split
  const opExpH = (data.operatingExpenses / data.grossProfit) * grossH;
  const opProfitH = (data.operatingProfit / data.grossProfit) * grossH;
  const opProfitY = grossY;
  const opExpY = opProfitY + opProfitH + 18;

  // Net Profit vs Tax split (computed BEFORE expenses to guarantee zero label overlap)
  const netH = Math.max(18, (data.netProfit / data.operatingProfit) * opProfitH);
  const taxH = data.netExceedsOp ? 0 : Math.max(10, (data.taxAndOther / data.operatingProfit) * opProfitH);
  const netY = opProfitY;
  const taxY = netY + netH + 16;

  // Expense sub-items breakdown: always placed below the entire Tax label block
  const taxBlockBottom = taxY + Math.max(taxH, 36) + 24;
  let curExpY = Math.max(opExpY, taxBlockBottom);
  const expVisualTotal = Math.min(opExpH, 165);
  const expItemsWithCoords = data.expenses.map((exp) => {
    const h = Math.max(24, (exp.val / data.operatingExpenses) * expVisualTotal);
    const item = {
      ...exp,
      y: curExpY,
      h: h
    };
    curExpY += Math.max(h, 36) + 14;
    return item;
  });

  const height = Math.max(510, curExpY + 24, opExpY + opExpH + 44, costY + costH + 56);

  // Helper to generate SVG smooth Bezier Ribbon Path
  const makeRibbon = (x0, y0, h0, x1, y1, h1) => {
    const cX0 = x0 + (x1 - x0) * 0.5;
    const cX1 = x0 + (x1 - x0) * 0.5;
    return `
      M ${x0} ${y0}
      C ${cX0} ${y0}, ${cX1} ${y1}, ${x1} ${y1}
      v ${h1}
      C ${cX1} ${y1 + h1}, ${cX0} ${y0 + h0}, ${x0} ${y0 + h0}
      Z
    `;
  };

  const fmtVal = (val) => {
    if (viewMode === 'percent') {
      const pct = ((val / totalRev) * 100).toFixed(1);
      return `${pct}%`;
    }
    return `${val} ${data.unit}`;
  };

  return (
    <div style={{ background: '#FFFFFF', border: '1px solid #E3E7EC', borderRadius: '24px', padding: '28px 24px', boxShadow: '0 4px 20px rgba(0,0,0,0.03)' }}>
      {/* Title & Control Header */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '16px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '13px', fontWeight: 700, padding: '3px 10px', borderRadius: '6px', background: '#0C1622', color: '#34E0C8' }}>
              Sankey Flow
            </span>
            <span style={{ fontSize: '13px', color: '#6B7380' }}>
              {data.period} · {data.company} ({data.code})
            </span>
          </div>
          <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 800, color: '#10161E', letterSpacing: '-0.02em' }}>
            {data.company} 손익 흐름도
          </h2>
          <p style={{ margin: 0, fontSize: '13px', color: '#4A5563' }}>
            {data.isSummaryOnly
              ? `OpenDART 확정 합계 기준으로 ${data.labels?.gross ? '전사 수익' : '매출'}에서 영업이익, 당기순이익에 이르는 손익 흐름을 보여줍니다. 세부 원가·판관비 구성은 제공하지 않습니다.`
              : '매출이 부문별로 유입된 뒤 매출원가·판관비를 거쳐 영업이익, 당기순이익에 이르는 손익 구조를 한눈에 파악합니다.'}
          </p>
        </div>

        {/* View Mode Toggle */}
        <div style={{ display: 'inline-flex', background: '#F0F3F6', borderRadius: '12px', padding: '4px' }}>
          <button
            type="button"
            onClick={() => setViewMode('amount')}
            style={{
              padding: '6px 14px', border: 0, borderRadius: '8px',
              fontFamily: 'inherit', fontSize: '13px', fontWeight: 600, cursor: 'pointer',
              background: viewMode === 'amount' ? '#FFFFFF' : 'transparent',
              color: viewMode === 'amount' ? '#10161E' : '#6B7380',
              boxShadow: viewMode === 'amount' ? '0 2px 6px rgba(0,0,0,0.08)' : 'none'
            }}
          >
            금액 기준 ({data.unit})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('percent')}
            style={{
              padding: '6px 14px', border: 0, borderRadius: '8px',
              fontFamily: 'inherit', fontSize: '13px', fontWeight: 600, cursor: 'pointer',
              background: viewMode === 'percent' ? '#FFFFFF' : 'transparent',
              color: viewMode === 'percent' ? '#10161E' : '#6B7380',
              boxShadow: viewMode === 'percent' ? '0 2px 6px rgba(0,0,0,0.08)' : 'none'
            }}
          >
            비율 기준 (%)
          </button>
        </div>
      </div>

      {/* Sankey Flow Diagram Canvas */}
      <div style={{ overflowX: 'auto', width: '100%', position: 'relative' }}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          style={{ width: '100%', minWidth: '720px', height: 'auto', display: 'block' }}
        >
          <defs>
            {/* Gradients for ribbons */}
            <linearGradient id="flow-rev" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#94A3B8" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#475569" stopOpacity="0.6" />
            </linearGradient>

            <linearGradient id="flow-gross" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#475569" stopOpacity="0.5" />
              <stop offset="100%" stopColor="#10B981" stopOpacity="0.55" />
            </linearGradient>

            <linearGradient id="flow-cost" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#475569" stopOpacity="0.5" />
              <stop offset="100%" stopColor="#F87171" stopOpacity="0.55" />
            </linearGradient>

            <linearGradient id="flow-op" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#10B981" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#059669" stopOpacity="0.75" />
            </linearGradient>

            <linearGradient id="flow-exp" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#10B981" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#DC2626" stopOpacity="0.55" />
            </linearGradient>

            <linearGradient id="flow-net" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#059669" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#047857" stopOpacity="0.85" />
            </linearGradient>

            <linearGradient id="flow-tax" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#059669" stopOpacity="0.5" />
              <stop offset="100%" stopColor="#EF4444" stopOpacity="0.6" />
            </linearGradient>
          </defs>

          {/* 1. RIBBONS: Segment -> Revenue */}
          {segmentsWithCoords.map((seg, i) => {
            const segRevH = (seg.val / segSum) * revH;
            const segRevY = revY + (segmentsWithCoords.slice(0, i).reduce((acc, curr) => acc + (curr.val / segSum) * revH, 0));
            const path = makeRibbon(X_SEGMENTS + 120, seg.y, seg.h, X_REV, segRevY, segRevH);
            return (
              <path
                key={`seg-ribbon-${i}`}
                d={path}
                fill={seg.color}
                opacity={hoveredNode === seg.name ? 0.85 : 0.35}
                onMouseEnter={() => setHoveredNode(seg.name)}
                onMouseLeave={() => setHoveredNode(null)}
                style={{ transition: 'opacity 0.2s', cursor: 'pointer' }}
              />
            );
          })}

          {/* 2. RIBBONS: Revenue -> Gross Profit (Up) & Cost of Revenue (Down) */}
          {/* Gross Profit Ribbon */}
          <path
            d={makeRibbon(X_REV + barWidth, revY, grossH, X_GROSS_COST, grossY, grossH)}
            fill="url(#flow-gross)"
            opacity={hoveredNode === 'gross' ? 0.9 : 0.6}
            onMouseEnter={() => setHoveredNode('gross')}
            onMouseLeave={() => setHoveredNode(null)}
            style={{ transition: 'opacity 0.2s', cursor: 'pointer' }}
          />

          {/* Cost of Revenue Ribbon */}
          {!data.isSummaryOnly && (
            <path
              d={makeRibbon(X_REV + barWidth, revY + grossH, costH, X_GROSS_COST, costY, costH)}
              fill="url(#flow-cost)"
              opacity={hoveredNode === 'cost' ? 0.9 : 0.6}
              onMouseEnter={() => setHoveredNode('cost')}
              onMouseLeave={() => setHoveredNode(null)}
              style={{ transition: 'opacity 0.2s', cursor: 'pointer' }}
            />
          )}

          {/* 3. RIBBONS: Gross Profit -> Operating Profit (Up) & Operating Expenses (Down) */}
          <path
            d={makeRibbon(X_GROSS_COST + barWidth, grossY, opProfitH, X_OP_EXP, opProfitY, opProfitH)}
            fill="url(#flow-op)"
            opacity={hoveredNode === 'op' ? 0.9 : 0.65}
            onMouseEnter={() => setHoveredNode('op')}
            onMouseLeave={() => setHoveredNode(null)}
            style={{ transition: 'opacity 0.2s', cursor: 'pointer' }}
          />

          <path
            d={makeRibbon(X_GROSS_COST + barWidth, grossY + opProfitH, opExpH, X_OP_EXP, opExpY, opExpH)}
            fill="url(#flow-exp)"
            opacity={hoveredNode === 'exp' ? 0.9 : 0.6}
            onMouseEnter={() => setHoveredNode('exp')}
            onMouseLeave={() => setHoveredNode(null)}
            style={{ transition: 'opacity 0.2s', cursor: 'pointer' }}
          />

          {/* Expense Sub-Ribbons -> Individual Expenses */}
          {expItemsWithCoords.map((exp, i) => {
            const expPartH = (exp.val / data.operatingExpenses) * opExpH;
            const expStartY = opExpY + (expItemsWithCoords.slice(0, i).reduce((acc, curr) => acc + (curr.val / data.operatingExpenses) * opExpH, 0));
            const path = makeRibbon(X_OP_EXP + barWidth, expStartY, expPartH, X_NET_TAX, exp.y, exp.h);
            return (
              <path
                key={`exp-ribbon-${i}`}
                d={path}
                fill={exp.color}
                opacity={hoveredNode === exp.name ? 0.85 : 0.4}
                onMouseEnter={() => setHoveredNode(exp.name)}
                onMouseLeave={() => setHoveredNode(null)}
                style={{ transition: 'opacity 0.2s', cursor: 'pointer' }}
              />
            );
          })}

          {/* 4. RIBBONS: Operating Profit -> Net Profit (Up) & Tax (Down) */}
          <path
            d={makeRibbon(X_OP_EXP + barWidth, opProfitY, netH, X_NET_TAX, netY, netH)}
            fill="url(#flow-net)"
            opacity={hoveredNode === 'net' ? 0.95 : 0.75}
            onMouseEnter={() => setHoveredNode('net')}
            onMouseLeave={() => setHoveredNode(null)}
            style={{ transition: 'opacity 0.2s', cursor: 'pointer' }}
          />

          {!data.netExceedsOp && (
            <path
              d={makeRibbon(X_OP_EXP + barWidth, opProfitY + netH, taxH, X_NET_TAX, taxY, taxH)}
              fill="url(#flow-tax)"
              opacity={hoveredNode === 'tax' ? 0.9 : 0.6}
              onMouseEnter={() => setHoveredNode('tax')}
              onMouseLeave={() => setHoveredNode(null)}
              style={{ transition: 'opacity 0.2s', cursor: 'pointer' }}
            />
          )}

          {/* ===================== NODES & LABELS ===================== */}

          {/* Left Segment Labels & Node Bars */}
          {segmentsWithCoords.map((seg, i) => (
            <g key={`seg-node-${i}`} style={{ cursor: 'pointer' }} onMouseEnter={() => setHoveredNode(seg.name)} onMouseLeave={() => setHoveredNode(null)}>
              <rect
                x={X_SEGMENTS + 120 - 6}
                y={seg.y}
                width="6"
                height={seg.h}
                rx="3"
                fill={seg.color}
              />
              <text x={X_SEGMENTS + 105} y={seg.y + 12} textAnchor="end" fontSize="12" fontWeight="700" fill="#1E293B">
                {seg.name}
              </text>
              <text x={X_SEGMENTS + 105} y={seg.y + 26} textAnchor="end" fontSize="13" fontWeight="800" fill="#0F172A">
                {fmtVal(seg.val)}{seg.growth ? <tspan fontSize="11" fontWeight="600" fill="#10B981"> ({seg.growth})</tspan> : null}
              </text>
            </g>
          ))}

          {/* Node 1: Revenue (매출액) Bar */}
          <g>
            <rect
              x={X_REV}
              y={revY}
              width={barWidth}
              height={revH}
              rx="4"
              fill="#0F172A"
            />
            <text x={X_REV + barWidth / 2} y={revY - 32} textAnchor="middle" fontSize="14" fontWeight="800" fill="#0F172A">
              {data.labels?.rev || '매출액 (Revenue)'}
            </text>
            <text x={X_REV + barWidth / 2} y={revY - 14} textAnchor="middle" fontSize="16" fontWeight="900" fill="#2563EB">
              {fmtVal(totalRev)} <tspan fontSize="12" fontWeight="700" fill="#10B981">({data.revGrowth})</tspan>
            </text>
          </g>

          {/* Node 2: Gross Profit (매출총이익) Bar */}
          <g>
            <rect
              x={X_GROSS_COST}
              y={grossY}
              width={barWidth}
              height={grossH}
              rx="4"
              fill="#10B981"
            />
            <text x={X_GROSS_COST + barWidth / 2} y={grossY - 32} textAnchor="middle" fontSize="13" fontWeight="700" fill="#065F46">
              {data.labels?.gross || '매출총이익 (Gross Profit)'}
            </text>
            <text x={X_GROSS_COST + barWidth / 2} y={grossY - 14} textAnchor="middle" fontSize="15" fontWeight="800" fill="#047857">
              {fmtVal(data.grossProfit)} <tspan fontSize="11" fontWeight="600" fill="#4B5563">({data.grossMargin})</tspan>
            </text>
          </g>

          {/* Node 3: Cost of Revenue (매출원가 / 이자비용) */}
          {!data.isSummaryOnly && (
            <g>
              <rect
                x={X_GROSS_COST}
                y={costY}
                width={barWidth}
                height={costH}
                rx="4"
                fill="#F87171"
              />
              <text x={X_GROSS_COST + barWidth / 2} y={costY + costH + 18} textAnchor="middle" fontSize="13" fontWeight="700" fill="#991B1B">
                {data.labels?.cost || '매출원가 (Cost of Revenue)'}
              </text>
              <text x={X_GROSS_COST + barWidth / 2} y={costY + costH + 35} textAnchor="middle" fontSize="14" fontWeight="800" fill="#DC2626">
                -{fmtVal(data.costOfRevenue)} <tspan fontSize="11" fontWeight="600" fill="#6B7380">({data.costPercent})</tspan>
              </text>
            </g>
          )}

          {/* Node 4: Operating Profit (영업이익) Bar */}
          <g>
            <rect
              x={X_OP_EXP}
              y={opProfitY}
              width={barWidth}
              height={opProfitH}
              rx="4"
              fill="#059669"
            />
            <text x={X_OP_EXP + barWidth / 2} y={opProfitY - 32} textAnchor="middle" fontSize="13" fontWeight="700" fill="#065F46">
              영업이익 (Operating Profit)
            </text>
            <text x={X_OP_EXP + barWidth / 2} y={opProfitY - 14} textAnchor="middle" fontSize="15" fontWeight="900" fill="#047857">
              {fmtVal(data.operatingProfit)} <tspan fontSize="11" fontWeight="700" fill="#2563EB">({data.opGrowth})</tspan>
            </text>
          </g>

          {/* Node 5: Operating Expenses (판관비) Total Bar */}
          <g>
            <rect
              x={X_OP_EXP}
              y={opExpY}
              width={barWidth}
              height={opExpH}
              rx="4"
              fill="#EF4444"
            />
            <text x={X_OP_EXP + barWidth / 2} y={opExpY + opExpH + 20} textAnchor="middle" fontSize="12" fontWeight="700" fill="#991B1B">
              {data.labels?.exp || '판관비'} ({fmtVal(data.operatingExpenses)})
            </text>
          </g>

          {/* Expense Sub-Items Labels */}
          {expItemsWithCoords.map((exp, i) => (
            <g key={`exp-node-${i}`} style={{ cursor: 'pointer' }} onMouseEnter={() => setHoveredNode(exp.name)} onMouseLeave={() => setHoveredNode(null)}>
              <rect
                x={X_NET_TAX}
                y={exp.y}
                width="10"
                height={exp.h}
                rx="3"
                fill={exp.color}
              />
              <text x={X_NET_TAX + 18} y={exp.y + 13} fontSize="12" fontWeight="700" fill="#1E293B">
                {exp.name}
              </text>
              <text x={X_NET_TAX + 18} y={exp.y + 28} fontSize="13" fontWeight="800" fill="#B91C1C">
                -{fmtVal(exp.val)} <tspan fontSize="11" fontWeight="500" fill="#6B7380">({exp.pct})</tspan>
              </text>
            </g>
          ))}

          {/* Node 6: Net Profit (당기순이익 - Final!) */}
          <g>
            <rect
              x={X_NET_TAX}
              y={netY}
              width={barWidth + 4}
              height={netH}
              rx="4"
              fill="#047857"
            />
            <text x={X_NET_TAX + 14} y={netY - 30} textAnchor="middle" fontSize="14" fontWeight="800" fill="#047857">
              당기순이익 (Net Profit)
            </text>
            <text x={X_NET_TAX + 14} y={netY - 12} textAnchor="middle" fontSize="16" fontWeight="900" fill="#065F46">
              {fmtVal(data.netProfit)} <tspan fontSize="11" fontWeight="700" fill="#059669">({data.netMargin})</tspan>
            </text>
          </g>

          {/* Node 7: Tax and Non-operating (법인세 및 기타 비용) */}
          {data.netExceedsOp ? (
            <g>
              <text x={X_NET_TAX + 36} y={taxY + 12} fontSize="12" fontWeight="700" fill="#047857">
                영업외손익 +{fmtVal(data.nonOpIncome)}
              </text>
              <text x={X_NET_TAX + 36} y={taxY + 27} fontSize="12" fontWeight="700" fill="#991B1B">
                법인세비용 -{fmtVal(data.taxExpense)}
              </text>
              <text x={X_NET_TAX + 36} y={taxY + 42} fontSize="11" fontWeight="500" fill="#6B7380">
                순효과 +{fmtVal(parseFloat((data.nonOpIncome - data.taxExpense).toFixed(1)))}
              </text>
            </g>
          ) : (
            <g>
              <rect
                x={X_NET_TAX}
                y={taxY}
                width={barWidth}
                height={taxH}
                rx="4"
                fill="#F87171"
              />
              <text x={X_NET_TAX + barWidth + 10} y={taxY + 12} fontSize="12" fontWeight="700" fill="#991B1B">
                법인세비용 및 기타
              </text>
              <text x={X_NET_TAX + barWidth + 10} y={taxY + 27} fontSize="13" fontWeight="800" fill="#DC2626">
                -{fmtVal(data.taxAndOther)}
              </text>
            </g>
          )}
        </svg>
      </div>

      {data.segmentNote && (
        <p style={{ margin: '10px 0 0', fontSize: '12px', color: '#6B7380' }}>
          ※ {data.segmentNote}
        </p>
      )}

      {/* Interactive Detail Box on Hover */}
      <div style={{ marginTop: '20px', background: '#F8FAFC', borderRadius: '16px', padding: '16px 20px', border: '1px solid #E2E8F0', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#34E0C8', display: 'inline-block' }} />
          <span style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>
            {hoveredNode ? (
              <>
                <strong style={{ color: '#0F172A' }}>{hoveredNode}</strong> 항목이 선택되었습니다.
              </>
            ) : (
              '각 사업부문이나 비용 리본에 마우스를 올리면 세부 설명과 비중이 표시됩니다.'
            )}
          </span>
        </div>

        <div style={{ display: 'flex', gap: '14px', fontSize: '12px', color: '#64748B' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '2px', background: '#10B981' }} />
            이익/유입 (흑자)
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '2px', background: '#EF4444' }} />
            비용/원가/세금 (유출)
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '2px', background: '#3B82F6' }} />
            사업부문 기여도
          </span>
        </div>
      </div>
    </div>
  );
}
