import React from 'react';

export default function TeamView({ onBack }) {
  const members = [
    {
      slot: '팀원 1 (이름 입력)',
      role: 'PM · 기획 & 시나리오 설계 (팀장)',
      tasks: [
        '문제 정의(일반 AI 환각 vs 금융 공시 신뢰성) 및 시장·경쟁·SWOT 분석',
        'Basic Flow / Alternative Flow 시나리오 중심 설계 총괄',
        '팀 페이지·발표 구성 및 최종 라이브 시연 진행'
      ]
    },
    {
      slot: '팀원 2 (이름 입력)',
      role: '아키텍처 · 실행환경 & 비기능적 요구사항',
      tasks: [
        'Vercel SPA + Vercel Serverless API + Render FastAPI 풀스택 아키텍처 설계',
        'Vercel 서울 리전(icn1) 고정 및 병렬 호출로 OpenDART 10초 타임아웃 해소',
        'API 키 환경변수 격리, ALLOWED_ORIGINS CORS 제어, 3중 폴백 체인 검증'
      ]
    },
    {
      slot: '팀원 3 (이름 입력)',
      role: '데이터 · OpenDART API 파이프라인',
      tasks: [
        '4,021개 상장사 corp_code 매핑 인덱스 구축 (listedCompanies.json)',
        'OpenDART fnlttSinglAcnt.json / list.json / document.xml 수집·파싱 및 확정 수치 계산',
        '금융지주·은행(신한지주 등) 예외 계정(이자수익·이자비용·순이자손익) 자동 매핑'
      ]
    },
    {
      slot: '팀원 4 (이름 입력)',
      role: 'AI · RAG · 프롬프트 & 응답 검증',
      tasks: [
        'DART 사업보고서 MD&A 원문 검색 RAG (Supabase pgvector + 인메모리 폴백)',
        '수치 계산 배제·원문 근거 강제 JSON 프롬프트 설계 (llm_client.py)',
        '환각 차단 가드레일(직접 원인 미확인 / 투자 추천 차단 / 범위 밖 차단) 및 RAG 질의응답 3건 검증'
      ]
    },
    {
      slot: '팀원 5 (이름 입력)',
      role: '프론트엔드 · UI/UX & 데이터 시각화',
      tasks: [
        'React + Vite 실적 브리핑 대시보드 구현 (MainView · BriefingView · AnalysisView · TimelineView)',
        '순수 SVG 손익계산서 Sankey 흐름도 구현 (일반 기업 사업부문 + 금융지주사 전용 분기)',
        '로딩·오류(다시 조회)·빈 결과 UX 처리 및 공식 금융 서비스 톤앤매너 정돈'
      ]
    }
  ];

  const links = [
    {
      label: 'GitHub 저장소',
      desc: '소스 코드 · 실행 방법 · 모델·프롬프트·검증 기록',
      url: 'https://github.com/Placer-BAE/finance_dart_app'
    },
    {
      label: '서비스 웹 주소',
      desc: '배포된 React 실적 브리핑 서비스 (Vercel)',
      url: 'https://financedartapp.vercel.app'
    },
    {
      label: 'Swagger UI 주소',
      desc: '배포된 FastAPI 백엔드 API 확인 및 테스트 (Render)',
      url: 'https://finance-dart-app.onrender.com/docs'
    }
  ];

  return (
    <main style={{ maxWidth: '1240px', margin: '0 auto', padding: '32px 24px 64px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <button
        type="button"
        onClick={onBack}
        style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#4A5563', background: 'none', border: 0, fontSize: '14px', width: 'fit-content', cursor: 'pointer', padding: 0, fontFamily: 'inherit' }}
      >
        ← 브리핑 메인으로 돌아가기
      </button>

      {/* Hero */}
      <section style={{ background: 'radial-gradient(120% 160% at 85% 0%, #17304A 0%, #0C1622 60%)', color: '#EAF1F7', borderRadius: '22px', padding: '32px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <span style={{ fontSize: '13px', fontWeight: 700, color: '#34E0C8' }}>TEAM PAGE · PROJECT OVERVIEW</span>
        <h1 style={{ margin: 0, fontSize: '34px', letterSpacing: '-0.03em', fontWeight: 700 }}>
          DART 공시 기반 기업 실적 변화 브리핑 서비스
        </h1>
        <p style={{ margin: 0, fontSize: '15px', lineHeight: 1.7, color: '#C9D6E2', maxWidth: '780px' }}>
          금융감독원 전자공시시스템(OpenDART)의 확정 재무제표와 사업보고서 원문(MD&amp;A)을 결합해,
          수치 환각 없이 기업의 실적 변동 원인과 손익 흐름을 한눈에 제공하는 금융 공시 브리핑 플랫폼입니다.
        </p>

        {/* 3 Official URLs */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px', marginTop: '10px' }}>
          {links.map((item) => (
            <a
              key={item.label}
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.14)',
                borderRadius: '14px', padding: '14px 16px', textDecoration: 'none', color: '#EAF1F7',
                display: 'flex', flexDirection: 'column', gap: '4px'
              }}
            >
              <span style={{ fontSize: '13px', fontWeight: 700, color: '#34E0C8' }}>{item.label} ↗</span>
              <span style={{ fontSize: '12px', color: '#B9C8D6' }}>{item.desc}</span>
              <span style={{ fontSize: '12px', color: '#7FF0DF', wordBreak: 'break-all', marginTop: '2px' }}>{item.url}</span>
            </a>
          ))}
        </div>
      </section>

      {/* Team Members */}
      <section aria-label="팀원 및 역할" style={{ background: '#FFFFFF', border: '1px solid #E3E7EC', borderRadius: '22px', padding: '26px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 700, color: '#10161E' }}>팀원 및 역할 분담 (5인)</h2>
          <p style={{ margin: 0, fontSize: '14px', color: '#4A5563' }}>
            아키텍처·데이터 파이프라인·RAG/프롬프트 검증·UI/UX·시나리오 설계를 5개 영역으로 분담해 협업했습니다.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '14px' }}>
          {members.map((m, idx) => (
            <article
              key={idx}
              style={{
                background: '#F8FAFC', border: '1px solid #E3E7EC', borderRadius: '16px', padding: '18px',
                display: 'flex', flexDirection: 'column', gap: '10px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <span style={{ fontSize: '16px', fontWeight: 700, color: '#10161E' }}>{m.slot}</span>
                <span style={{ fontSize: '12px', fontWeight: 700, padding: '3px 10px', borderRadius: '999px', background: '#E3F5F2', color: '#075F57' }}>
                  0{idx + 1}
                </span>
              </div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: '#0B7A70' }}>{m.role}</div>
              <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '13px', lineHeight: 1.65, color: '#26303C', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {m.tasks.map((t, ti) => (
                  <li key={ti}>{t}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
