import React, { useState } from 'react';

export default function SystemBlueprintView({ onGoBriefing, onGoMain }) {
  const [flowTab, setFlowTab] = useState('basic'); // 'basic' | 'alternative'
  const [activeStage, setActiveStage] = useState(0);

  const basicScenarios = [
    {
      step: 'BF-01',
      title: '주요 상장사 즉시 브리핑 조회',
      trigger: '사용자가 메인 목록에서 삼성전자·SK하이닉스·현대차 등 핵심 기업을 클릭',
      ui: '대기 시간 없이 5개년 미니 차트, Sankey 손익 흐름도, 원문 인용 패널이 즉시 전환',
      backend: '정적 검증 데이터(companyBriefings.js) 우선 렌더링 + key={selectedCompany.code}로 상태 완전 초기화',
      actionLabel: 'SK하이닉스 브리핑 보기 →',
      onAction: () => onGoBriefing({ name: 'SK하이닉스', code: '000660' })
    },
    {
      step: 'BF-02',
      title: '전체 상장사 검색 및 상세 조회',
      trigger: '시총 상위 10개 외 기업(예: 카카오, 하이브 등)을 기업명 또는 6자리 종목코드로 검색',
      ui: '실시간 검색 드롭다운 → 기업 선택 시 로딩 배너 후 해당 기업 맞춤 재무지표·요약 출력',
      backend: 'listedCompanies.json에서 8자리 corp_code 매핑 → OpenDART 재무·원문 파싱 → JSON 구조화 응답',
      actionLabel: '메인 검색창으로 이동 →',
      onAction: onGoMain
    },
    {
      step: 'BF-03',
      title: '지표별 원문 근거 추적 및 숫자 대조',
      trigger: '매출액/영업이익 타일 및 원인 카드 클릭, 하단 숫자 대조 표에서 원문 버튼 클릭',
      ui: '우측 공시 원문 패널에 해당 문장이 형광펜 하이라이트되고 1-Click 출처 복사 제공',
      backend: '코드로 계산한 확정 수치와 RAG가 발췌한 공시 원문(SourceCitation)을 문장 ID로 매칭',
      actionLabel: '삼성전자 원문 대조 보기 →',
      onAction: () => onGoBriefing({ name: '삼성전자', code: '005930' })
    }
  ];

  const alternativeScenarios = [
    {
      step: 'AF-01',
      nfr: '신뢰성 · 무환각',
      title: '공시에 직접 원인 설명이 없는 지표 선택',
      trigger: '사용자가 영업이익률 타일을 클릭했으나 사업보고서에 이익률 변화의 직접 서술이 없는 경우',
      ui: '억지로 원인을 생성하지 않고 "직접 원인 미확인" 배지와 검토 범위·미판정 사유를 투명하게 표시',
      backend: '정량 계산(수치)과 정성 근거(원문 존재 여부)를 분리 판정하여 환각(Hallucination) 원천 차단',
      actionLabel: '브리핑에서 확인하기 →',
      onAction: () => onGoBriefing({ name: '삼성전자', code: '005930' })
    },
    {
      step: 'AF-02',
      nfr: '안전성 · 범위 통제',
      title: '투자 추천·주가 전망 또는 타사/타연도 질문',
      trigger: '질문하기 창에 "내년에도 실적이 오를까?" 또는 다른 기업 실적을 입력',
      ui: '"답변하지 않음" / "범위 밖 질문" 배지로 즉시 차단하고 허용된 공시 분석 범위를 안내',
      backend: '사전 패턴 가드레일 필터로 금융 자문 및 범위 밖 추론 요청을 응답 전 단계에서 차단',
      actionLabel: '질문하기 가드레일 체험 →',
      onAction: () => onGoBriefing({ name: '현대차', code: '005380' })
    },
    {
      step: 'AF-03',
      nfr: '안정성 · 가용성',
      title: '외부 DB·LLM 장애 또는 무료 서버 Cold Start',
      trigger: 'Supabase 미연결, API 키 오류, 또는 Render 무료 플랜 슬립으로 백엔드 응답 지연',
      ui: '화면이 깨지거나 빈 화면이 뜨지 않고 내장 공시 폴백 배지와 함께 브리핑 정상 유지',
      backend: 'DB(Supabase → 인메모리 RAG), LLM(Gemini → OpenAI → 원문 생성기), 프론트(정적 폴백) 3중 방어',
      actionLabel: '메인 목록에서 확인 →',
      onAction: onGoMain
    },
    {
      step: 'AF-04',
      nfr: '정확성 · 예외 데이터',
      title: '연결재무제표(CFS) 부재 또는 미등록 검색어 입력',
      trigger: '개별재무제표만 공시한 기업 조회, 쉼표/"-" 포함 금액, 또는 존재하지 않는 기업명 검색',
      ui: '검색 결과 0건 시 안내 카드 + 검색 지우기 버튼 제공, 별도(OFS) 전환 시 기준 유지 안내',
      backend: 'CFS 부재 시 OFS 자동 전환, clean_num()으로 비정형 문자열 정제, 0 나눗셈 예외 방어',
      actionLabel: '검색 예외 화면 보기 →',
      onAction: onGoMain
    }
  ];

  const pipelineStages = [
    {
      id: '01',
      name: '기업 식별',
      file: 'listedCompanies.json · dart_fetcher.py',
      inputFormat: '사용자 입력: 기업명("카카오") 또는 6자리 종목코드("035720")',
      transform: '종목코드 완전 일치 → 기업명 완전 일치 → 부분 일치 순으로 매칭하여 OpenDART 전용 8자리 고유번호(corp_code)로 변환',
      outputFormat: '{ corp_code: "00258801", corp_name: "카카오", stock_code: "035720" }'
    },
    {
      id: '02',
      name: '재무 수치 파싱·계산',
      file: 'dart_fetcher.py · financial_calc.py',
      inputFormat: 'OpenDART fnlttSinglAcnt.json — 쉼표 포함 원(KRW) 문자열 (예: "333,605,900,000,000")',
      transform: '연결(CFS) 우선 필터링(없으면 OFS) → clean_num() 정수 변환 → 코드로 YoY 증감액·증감률·영업이익률(%p)·흑자전환 여부 직접 계산',
      outputFormat: 'MetricComparison (확정 수치 · 증감률 · %p · is_turnaround / is_deficit)'
    },
    {
      id: '03',
      name: '공시 원문 추출',
      file: 'dart_fetcher.py (get_latest_report_mda)',
      inputFormat: 'list.json(정기공시 A) → 접수번호(rcept_no) → document.xml (ZIP 바이너리)',
      transform: '메모리 내 ZIP 압축 해제 → .xml 순회 → 정규식으로 XML 태그·공백 제거 → "경영진단/영업실적/경영성과" 구간 발췌(최대 10,000자)',
      outputFormat: '{ rcept_no: "20260317000912", report_nm: "사업보고서", mda_text: "..." }'
    },
    {
      id: '04',
      name: '근거 검색 (RAG)',
      file: 'rag_service.py',
      inputFormat: 'corp_code + fiscal_year + 질의 텍스트',
      transform: '1차: Supabase pgvector(dart_documents) 조회 / 2차 Fallback: 미연결 시 인메모리 청크 토큰화 + Jaccard 유사도로 상위 3건 선정',
      outputFormat: 'SourceCitation[] (제목 · 접수번호 · 섹션 · 원문 발췌 · DART 링크 · 유사도)'
    },
    {
      id: '05',
      name: '구조화 요약 & 렌더링',
      file: 'llm_client.py · BriefingView.jsx',
      inputFormat: '② 확정 수치 + ④ 공시 원문 발췌를 결합한 근거 강제 프롬프트',
      transform: 'LLM이 고정 JSON 스키마로만 응답(Gemini → OpenAI → 원문 생성기 폴백) → 프론트 fmtCurrency()가 원 단위를 조/억원으로 통일해 시각화',
      outputFormat: '{ headline, summary, reasons[], segment_analysis[], outlook } → 차트·Sankey·원문 패널'
    }
  ];

  const nfrCards = [
    {
      rank: '01',
      title: '신뢰성 · 정확성 (Accuracy)',
      why: '금융 공시 도메인에서는 1%의 수치 오류나 출처 없는 원인 추론(환각)이 서비스 신뢰를 치명적으로 훼손합니다.',
      how: '산술 계산은 LLM에서 완전히 분리해 코드(financial_calc.py)로 확정 계산하고, 프롬프트에 "제공된 공시 원문 근거만 JSON으로 출력" 제약을 강제했습니다. 근거가 없으면 "직접 원인 미확인"으로 표시합니다.'
    },
    {
      rank: '02',
      title: '안정성 · 가용성 (Availability)',
      why: 'OpenDART API, LLM API, Supabase, Render 무료 플랜 등 외부 의존성이 많아 단일 장애로 전체 화면이 멈출 위험이 큽니다.',
      how: 'DB(Supabase → 인메모리 RAG), LLM(Gemini → OpenAI → 원문 생성기), 프론트(정적 데이터 우선 → 실시간 API)의 3계층 폴백 체인을 설계해 장애 시에도 브리핑이 중단되지 않습니다.'
    },
    {
      rank: '03',
      title: '체감 성능 · 응답성 (Performance)',
      why: '사업보고서 ZIP/XML 파싱과 LLM 생성에는 수 초가 소요되어 매 조회마다 대기하면 사용성이 급격히 떨어집니다.',
      how: '시총 상위 주요 기업 브리핑과 4,021개 상장사 검색 인덱스를 프론트에 내장해 탐색·초기 화면을 즉시(0ms) 렌더링하고, 추가 상장사 상세 분석 시에만 비동기 로딩을 수행합니다.'
    },
    {
      rank: '04',
      title: '유지보수성 · 보안 (Maintainability & Security)',
      why: '향후 모델 교체, 별도재무제표 확장, 타 프로젝트 이식이 용이해야 하며 API 키가 클라이언트에 노출되지 않아야 합니다.',
      how: '수집·계산·RAG·LLM을 독립 서비스 모듈로 분리하고, API 키는 백엔드 환경변수(.env / Render Env)로 격리했으며, 운영 배포용 ALLOWED_ORIGINS CORS 제어를 적용했습니다.'
    }
  ];

  const currentStage = pipelineStages[activeStage];
  const activeScenarios = flowTab === 'basic' ? basicScenarios : alternativeScenarios;

  return (
    <main style={{ maxWidth: '1240px', margin: '0 auto', padding: '32px 24px 64px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Page Title */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <span style={{ fontSize: '13px', fontWeight: 700, color: '#0B7A70' }}>SYSTEM DESIGN & SCENARIO BLUEPRINT</span>
        <h1 style={{ margin: 0, fontSize: '34px', letterSpacing: '-0.03em', fontWeight: 700, color: '#10161E' }}>
          시스템 아키텍처 · 데이터 흐름 · 시나리오 설계
        </h1>
        <p style={{ margin: 0, fontSize: '15px', color: '#4A5563', lineHeight: 1.6 }}>
          소프트웨어 설계의 중심인 <strong>시나리오(Basic / Alternative Flow)</strong>를 기준으로, 실행 환경 아키텍처·내부 데이터 가공 파이프라인·도메인 특화 비기능적 요구사항이 어떻게 구현되었는지 한눈에 확인합니다.
        </p>
      </div>

      {/* 1. Scenario Analysis: Basic Flow vs Alternative Flow */}
      <section aria-label="시나리오 분석" style={{ background: '#FFFFFF', border: '1px solid #E3E7EC', borderRadius: '22px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 700 }}>1. 시나리오 중심 설계 (Basic Flow vs. Alternative Flow)</h2>
            <p style={{ margin: 0, fontSize: '13px', color: '#4A5563' }}>
              정상 흐름뿐 아니라 예외 상황(비기능적 요구사항)에서도 시스템이 어떻게 반응하는지 정의하고 UI에 직접 연결했습니다.
            </p>
          </div>
          <div role="group" aria-label="시나리오 유형" style={{ display: 'inline-flex', background: '#EEF1F4', borderRadius: '12px', padding: '4px' }}>
            <button
              type="button"
              className="btn"
              onClick={() => setFlowTab('basic')}
              style={{
                minHeight: '38px', padding: '0 16px', border: 0, borderRadius: '9px',
                fontFamily: 'inherit', fontSize: '14px', fontWeight: 600, cursor: 'pointer',
                background: flowTab === 'basic' ? '#0C1622' : 'transparent',
                color: flowTab === 'basic' ? '#FFFFFF' : '#26303C'
              }}
            >
              Basic Flow (정상 흐름 · 3)
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setFlowTab('alternative')}
              style={{
                minHeight: '38px', padding: '0 16px', border: 0, borderRadius: '9px',
                fontFamily: 'inherit', fontSize: '14px', fontWeight: 600, cursor: 'pointer',
                background: flowTab === 'alternative' ? '#0C1622' : 'transparent',
                color: flowTab === 'alternative' ? '#FFFFFF' : '#26303C'
              }}
            >
              Alternative Flow (예외·NFR · 4)
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px' }}>
          {activeScenarios.map((sc) => (
            <article
              key={sc.step}
              style={{
                background: '#F8FAFC', border: '1px solid #E3E7EC', borderRadius: '16px', padding: '18px',
                display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '12px'
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 700, padding: '3px 9px', borderRadius: '999px', background: flowTab === 'basic' ? '#E3F5F2' : '#FFF4E5', color: flowTab === 'basic' ? '#075F57' : '#9A5B00' }}>
                    {sc.step}
                  </span>
                  {sc.nfr && (
                    <span style={{ fontSize: '12px', fontWeight: 600, color: '#4A5563' }}>{sc.nfr}</span>
                  )}
                </div>
                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#10161E' }}>{sc.title}</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', lineHeight: 1.55, color: '#26303C' }}>
                  <div><strong style={{ color: '#4A5563' }}>상황:</strong> {sc.trigger}</div>
                  <div><strong style={{ color: '#075F57' }}>UI/UX 반응:</strong> {sc.ui}</div>
                  <div><strong style={{ color: '#1D4ED8' }}>내부 처리:</strong> {sc.backend}</div>
                </div>
              </div>
              <button
                type="button"
                className="btn"
                onClick={sc.onAction}
                style={{
                  minHeight: '38px', width: '100%', borderRadius: '10px', border: '1px solid #D5DBE1',
                  background: '#FFFFFF', color: '#10161E', fontFamily: 'inherit', fontSize: '13px', fontWeight: 600, cursor: 'pointer'
                }}
              >
                {sc.actionLabel}
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* 2. Architecture & Execution Environment */}
      <section aria-label="아키텍처 및 실행 환경" style={{ background: 'radial-gradient(120% 160% at 85% 0%, #17304A 0%, #0C1622 60%)', color: '#EAF1F7', borderRadius: '22px', padding: '26px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 700 }}>2. 아키텍처 및 실행 환경 (Execution Environment)</h2>
          <p style={{ margin: 0, fontSize: '13px', color: '#93A6B8' }}>
            프론트엔드(Vercel SPA)와 백엔드(Render / Docker FastAPI)를 분리하고, 각 런타임 제약(SPA 라우팅·프록시·Cold Start·환경변수)에 맞춰 구성했습니다.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
          <div style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '16px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, color: '#34E0C8' }}>TIER 1 · FRONTEND (Vercel)</span>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>React + Vite SPA</h3>
            <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '13px', lineHeight: 1.65, color: '#C9D6E2' }}>
              <li><code>vercel.json</code>: <code>/api/*</code> 백엔드 리라이트 및 <code>/* → /index.html</code> SPA 폴백</li>
              <li>정적 브리핑·4,021개 상장사 인덱스 내장으로 초기 0ms 렌더링</li>
              <li>GitHub <code>main</code> 푸시 시 프로덕션 자동 빌드·배포</li>
            </ul>
          </div>

          <div style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '16px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, color: '#7FF0DF' }}>TIER 2 · BACKEND (Render / Docker)</span>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>FastAPI · Python 3.11</h3>
            <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '13px', lineHeight: 1.65, color: '#C9D6E2' }}>
              <li><code>render.yaml</code>(Singapore, <code>$PORT</code>) &amp; <code>Dockerfile</code>(<code>python:3.11-slim</code>) 이식성 확보</li>
              <li><code>sys.path</code> 보정으로 로컬·클라우드 모듈 임포트 호환</li>
              <li>환경변수 기반 <code>ALLOWED_ORIGINS</code> CORS 정책 및 API 키 격리</li>
            </ul>
          </div>

          <div style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '16px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, color: '#FFB547' }}>TIER 3 · DATA &amp; FALLBACK CHAIN</span>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>외부 공시 · RAG · LLM 계층</h3>
            <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '13px', lineHeight: 1.65, color: '#C9D6E2' }}>
              <li>원천: OpenDART API (<code>fnlttSinglAcnt.json</code>, <code>document.xml</code>)</li>
              <li>검색: Supabase <code>pgvector</code> → 미연결 시 인메모리 토큰 RAG</li>
              <li>요약: Gemini → OpenAI → 원문 기반 로컬 생성기 순차 폴백</li>
            </ul>
          </div>
        </div>
      </section>

      {/* 3. Internal Data Pipeline (Interactive 5-stage inspector) */}
      <section aria-label="내부 데이터 파이프라인" style={{ background: '#FFFFFF', border: '1px solid #E3E7EC', borderRadius: '22px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 700 }}>3. 내부 데이터 유입 · 가공 파이프라인</h2>
          <p style={{ margin: 0, fontSize: '13px', color: '#4A5563' }}>
            각 단계를 클릭하면 어떤 형식의 원천 데이터가 들어와 어떻게 정규화·가공되는지 확인할 수 있습니다.
          </p>
        </div>

        {/* Stage Selector */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '8px' }}>
          {pipelineStages.map((st, idx) => {
            const on = activeStage === idx;
            return (
              <button
                key={st.id}
                type="button"
                className="btn"
                onClick={() => setActiveStage(idx)}
                style={{
                  padding: '12px 14px', borderRadius: '14px', textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit',
                  border: on ? '1.5px solid #0B7A70' : '1px solid #E3E7EC',
                  background: on ? '#F0FAF8' : '#FFFFFF',
                  display: 'flex', flexDirection: 'column', gap: '4px'
                }}
              >
                <span style={{ fontSize: '12px', fontWeight: 700, color: on ? '#0B7A70' : '#6B7380' }}>STEP {st.id}</span>
                <span style={{ fontSize: '14px', fontWeight: 700, color: '#10161E' }}>{st.name}</span>
              </button>
            );
          })}
        </div>

        {/* Active Stage Detail */}
        <div style={{ background: '#F8FAFC', border: '1px solid #E3E7EC', borderRadius: '16px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '16px', fontWeight: 700, color: '#10161E' }}>
              STEP {currentStage.id}. {currentStage.name}
            </span>
            <code style={{ fontSize: '12px', background: '#EEF1F4', color: '#26303C', padding: '4px 10px', borderRadius: '8px' }}>
              {currentStage.file}
            </code>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '12px' }}>
            <div style={{ background: '#FFFFFF', border: '1px solid #E3E7EC', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span style={{ fontSize: '12px', fontWeight: 700, color: '#4A5563' }}>INPUT (유입 데이터 형식)</span>
              <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.6, color: '#10161E' }}>{currentStage.inputFormat}</p>
            </div>
            <div style={{ background: '#FFFFFF', border: '1px solid #E3E7EC', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span style={{ fontSize: '12px', fontWeight: 700, color: '#0B7A70' }}>TRANSFORM (내부 가공 로직)</span>
              <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.6, color: '#10161E' }}>{currentStage.transform}</p>
            </div>
            <div style={{ background: '#FFFFFF', border: '1px solid #E3E7EC', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span style={{ fontSize: '12px', fontWeight: 700, color: '#1D4ED8' }}>OUTPUT (다음 단계 전달 스키마)</span>
              <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.6, color: '#10161E', fontFamily: 'monospace' }}>{currentStage.outputFormat}</p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Non-Functional Requirements */}
      <section aria-label="비기능적 요구사항" style={{ background: '#FFFFFF', border: '1px solid #E3E7EC', borderRadius: '22px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 700 }}>4. 도메인 특화 비기능적 요구사항 (NFR 우선순위)</h2>
          <p style={{ margin: 0, fontSize: '13px', color: '#4A5563' }}>
            금융 공시 분석이라는 목적과 외부 API·무료 클라우드 환경을 고려해 가장 중요한 4가지 비기능적 요구사항을 선정하고 설계·프롬프트에 반영했습니다.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
          {nfrCards.map((c) => (
            <article key={c.rank} style={{ background: '#F8FAFC', border: '1px solid #E3E7EC', borderRadius: '16px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ width: '26px', height: '26px', borderRadius: '8px', background: '#0C1622', color: '#34E0C8', fontSize: '12px', fontWeight: 700, display: 'grid', placeItems: 'center' }}>
                  {c.rank}
                </span>
                <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: '#10161E' }}>{c.title}</h3>
              </div>
              <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.6, color: '#4A5563' }}>
                <strong style={{ color: '#10161E' }}>선정 이유:</strong> {c.why}
              </p>
              <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.6, color: '#26303C', background: '#FFFFFF', borderRadius: '10px', padding: '10px 12px', border: '1px solid #E3E7EC' }}>
                <strong style={{ color: '#075F57' }}>설계·프롬프트 반영:</strong> {c.how}
              </p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
