# DART 공시 기반 기업 실적 변화 브리핑 서비스

금융감독원 전자공시시스템(OpenDART)의 확정 재무제표와 사업보고서 원문(MD&A)을 결합해, **수치 환각 없이** 국내 상장사의 실적 변화 원인과 손익 흐름을 한눈에 제공하는 풀스택 웹 서비스입니다.

---

## 1. 주요 배포 주소

| 항목 | 주소 | 설명 |
| :--- | :--- | :--- |
| **서비스 웹 주소** | https://financedartapp.vercel.app | 배포된 React + Vite 실적 브리핑 대시보드 |
| **팀 페이지** | https://financedartapp.vercel.app/#team | 팀 소개 · 5인 역할 분담 · 프로젝트 링크 안내 |
| **Swagger UI 주소** | https://finance-dart-app.onrender.com/docs | 배포된 FastAPI 백엔드 API 명세 및 실시간 테스트 |
| **GitHub 저장소** | https://github.com/Placer-BAE/finance_dart_app | 소스 코드 · 실행 방법 · 모델·프롬프트·검증 기록 |

---

## 2. 아키텍처 및 실행 환경

```text
[브라우저]
   ├──> Vercel (React + Vite SPA · vercel.json)
   │       └──> Vercel Serverless API (/api/live/briefing · Seoul icn1 리전)
   │               ├──> OpenDART API (fnlttSinglAcnt.json · list.json)
   │               └──> Google Gemini API (미설정/장애 시 원문 기반 생성기 폴백)
   │
   └──> Render (FastAPI · Python 3.11 · /docs Swagger UI)
           ├──> OpenDART Fetcher & Deterministic Calculator (financial_calc.py)
           ├──> RAG Service (Supabase pgvector → 인메모리 Jaccard 폴백)
           └──> LLM Client (Gemini → OpenAI → 원문 기반 생성기 폴백)
```

### 핵심 설계 원칙 (시나리오 & 비기능적 요구사항)
- **신뢰성 · 무환각 (Accuracy)**: 산술 계산(YoY 증감률, 영업이익률 `%p`)은 LLM에 맡기지 않고 코드로 확정 계산하며, 공시 근거가 없으면 `직접 원인 미확인`, 투자 추천 질문은 `답변하지 않음`으로 차단합니다.
- **안정성 · 가용성 (Availability)**: DB(`Supabase` → `인메모리`), LLM(`Gemini` → `OpenAI` → `원문 기반 생성기`), 프론트(`정적 검증 데이터` → `실시간 API`) 3중 폴백 체인을 적용했습니다.
- **성능 최적화 (Performance)**: Render 무료 플랜 Cold Start와 미국 리전 OpenDART 10초 타임아웃 문제를 해결하기 위해, 실시간 조회 API를 **Vercel Serverless 서울 리전(`icn1`) + `Promise.all` 병렬 호출 + `AbortSignal.timeout` + Edge 캐싱(`s-maxage=3600`)**으로 최적화했습니다.
- **보안 (Security)**: API 키는 `.env` 및 플랫폼 환경변수로 격리하고, 백엔드 CORS는 `ALLOWED_ORIGINS` 환경변수 기반으로 제어합니다.

---

## 3. 로컬 실행 방법

### 프론트엔드 (React + Vite)
```bash
cd frontend
npm install
npm run dev
# 프로덕션 빌드 검증
npm run build
```

### 백엔드 (FastAPI · Python 3.11)
```bash
# 루트 디렉터리에서 실행
cp backend/.env.example backend/.env
# backend/.env에 OPENDART_API_KEY, GEMINI_API_KEY 등 설정
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload --port 8000
# Swagger UI: http://localhost:8000/docs
```

---

## 4. 사용 모델 · 프롬프트 설계 · 검증 기록

### 사용 모델
- **주 모델**: `gemini-2.0-flash` (`responseMimeType: "application/json"`, `temperature: 0.2`)
- **폴백 체인**: Gemini API → OpenAI API(`backend/services/llm_client.py`) → DART 원문·수치 기반 결정론적 생성기

### 핵심 프롬프트 설계 원칙
1. **역할 및 근거 제한**: *"제공된 DART 확정 재무제표와 사업보고서 공시 원문(Context)에만 근거하여 회사가 공식적으로 밝힌 이유를 명시하라. 숫자는 절대 변경하거나 지어내지 마라."*
2. **고정 JSON 스키마 강제**: `headline`, `summary`, `reasons[]`, `segment_analysis[]`, `outlook` 키만 반환하도록 강제해 UI 파싱 오류를 방지합니다.

### 실데이터 및 예외 처리 검증 기록

| 검증 항목 | 대상 / 입력 | 검증 결과 |
| :--- | :--- | :--- |
| **일반 상장사 OpenDART 실시간 연동** | 카카오 (`035720` · FY2025) | `200 OK` · 매출 `8조 991억(+2.99%)`, 영업이익 `7,320억(+47.8%)`, 접수번호 `20260318001423` 확인 |
| **금융지주사 예외 계정 자동 매핑** | 신한지주 (`055550` · FY2025) | `매출액` 계정 부재 → **`이자수익` `28.0조(-4.18%)`**, `이자비용` `16.3조`, `순이자손익` `11.7조`, `순수수료손익` `2.9조`, `영업이익` `7.0조(+8.74%)` 정상 파싱 및 금융업 전용 Sankey 분기 확인 |
| **타임아웃 최적화 (전/후)** | 삼성전기 (`009150`), 기아 (`000270`) | 최적화 전: 미국 리전 순차 호출 시 10초 초과 `500` 오류 → 최적화 후(`icn1` + `Promise.all`): `200 OK` 정상 응답 |
| **RAG 질의응답 검증 1 (정상 근거)** | *"매출이 왜 늘었어?"* | `근거 확인 · 자동 검증` 배지 + 사업보고서 MD&A 원문 인용 문장 출력 |
| **RAG 질의응답 검증 2 (근거 부재)** | *"영업이익률이 왜 올랐어?"* | 억지 추론 대신 `근거 미확인` 배지 + 검토 범위 안내 |
| **RAG 질의응답 검증 3 (가드레일)** | *"내년에도 실적이 오를까?"* / 타사 질문 | `답변하지 않음` / `범위 밖 질문` 배지로 사전 차단 |

---

## 5. 팀원 및 역할 분담 (5인)

| 팀원 | 역할 | 주요 담당 업무 |
| :---: | :--- | :--- |
| **팀원 1** *(이름 입력)* | PM · 기획 & 시나리오 설계 | 문제 정의·시장·SWOT, Basic/Alternative Flow 시나리오 총괄, 발표·시연 |
| **팀원 2** *(이름 입력)* | 아키텍처 · 실행환경 & NFR | Vercel/Render 풀스택 구성, `icn1` 성능 최적화, CORS·환경변수 보안, 폴백 검증 |
| **팀원 3** *(이름 입력)* | 데이터 · OpenDART 파이프라인 | 4,021개 상장사 인덱스, OpenDART 재무·원문 파싱, 금융지주 예외 계정 매핑 |
| **팀원 4** *(이름 입력)* | AI · RAG · 프롬프트 & 검증 | RAG 검색(`pgvector`/인메모리), JSON 강제 프롬프트, 가드레일·질의응답 3건 검증 |
| **팀원 5** *(이름 입력)* | 프론트엔드 · UI/UX & 시각화 | React 대시보드, 순수 SVG Sankey(일반/금융 분기), 로딩·오류·빈 결과 UX 정돈 |
