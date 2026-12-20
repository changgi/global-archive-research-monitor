# Global Archive Research Monitor

유럽 디지털 문화유산 플랫폼 **Europeana**의 공개 메타데이터를 집계해 국가·시대·유형·주제별
연구 동향을 보여주는 모니터입니다. 기록관리 AI 에이전트 워크스페이스(아래 v3.3)의 한 모듈로,
`scripts/europeana_collect.py` · `scripts/europeana_report.py` · `docs/index.html` 세 파일이 중심입니다.

▶ **[인터랙티브 대시보드 — changgi.github.io/global-archive-research-monitor](https://changgi.github.io/global-archive-research-monitor/)**

| 집계 대상 | 국가 | 연도 확인 | 자유 재사용 | 이미지 비중 |
|---:|---:|---:|---:|---:|
| 63,361,775건 | 47개국 | 23.5% | 53.6% | 58.1% |

```bash
EUROPEANA_KEY=발급키 python scripts/europeana_collect.py --out docs/data/europeana.json
python scripts/europeana_report.py docs/data/europeana.json
```

- **실시간 키워드 검색**: 대시보드 첫 섹션에서 키워드(Korea·Joseon·Corea·printing …)를 넣으면 브라우저가
  Europeana Search API를 직접 호출해 건수·소장국·시대·유형과 대표 유물을 즉시 보여 줍니다.
  결과 상단의 분포 요약 바(국가·언어·연대·유형)로 지형을 한눈에 보고, 화면 결과를 CSV·BibTeX·RIS와
  해외 아카이브 조사 보고서(.doc, Word 호환 A4)로 내려받습니다.
  대표 유물 카드의 **📋 인용**에서 **KCI·BibTeX·RIS**를 한 번 눌러 그 자료의 서지(소장국·연도·Europeana URL)를
  클립보드로 바로 복사합니다.
  API가 막히면 프리셋 9종의 실측 스냅샷으로 자동 폴백합니다(`scripts/europeana_live_presets.py`).
- **두 검색어 나란히 비교**: 같은 섹션의 「⚖️ 비교 모드」에 비교어 A·B(예: `Joseon` vs `Corea`)를 넣으면
  건수·최대 소장국·주 언어·핵심 연대·자료 유형을 비교표와 A/B 막대로 나란히 보여 주고, 대표 자료와 함께
  **비교표 CSV(UTF-8 BOM)** 와 **비교 조사 보고서(.doc, Word 호환 A4)** 로 묶습니다. 두 질의 모두 실시간 조회이며 실패 시 스냅샷으로 대체합니다.
- **해외 기록 연구 바구니 (🧺 다중 검색 큐레이션)**: 검색·비교 카드의 **🧺 담기**로 관심 기록을 여러 검색에 걸쳐
  누적하고, 체크박스·전체 선택/해제로 고른 항목만 **BibTeX(.bib)**·**RIS(.ris)**·**서지 보고서(.doc)** 로 일괄 내려받습니다.
  바구니는 이 브라우저의 localStorage에만 저장되고 외부로 보내는 바이트는 **0B**입니다.
- **소장처별 열람·복제 가이드 (🏛 8곳)**: Europeana·Gallica(BnF)·Deutsche Fotothek(SLUB)·BSB(MDZ)·British Library·
  Library of Congress·스웨덴 세계문화박물관·덴마크 왕립도서관의 원문 열람 경로, 고해상도 복제 신청(요금·소요 기간·연락처),
  권리 조건(CC·RightsStatements)을 카드로 정리했습니다. 바구니·검색 결과에 잠힌 소장처는 자동으로 표시됩니다.
- **KO / EN 전환**: 상단 토글로 화면 언어를 바꿉니다(주소 `?lang=en`으로도 고정). 소장처 가이드·비교 대시보드·
  연구 바구니·수집 계획 폼과 조사 보고서가 영어로 표시되며, 선택은 localStorage(`garLang`)에 남습니다.
- **📑 통합 연구 보고서 (.doc · A4)**: 화면의 두 키워드 비교(요약·소장국·언어·연대·유형 비교표·대표 자료)와
  바구니 선택 항목을 한 편으로 묶고, **한국어 / English**를 골라 생성합니다. UTF-8 BOM · 외부 전송 0B.
- **📦 해외 기록 연구 패키지 (.zip · 6개 파일)**: 「통합 보고서」 카드나 바구니의 **📦 패키지** 버튼 한 번으로
  `00-안내.txt`(현재 검색·필터 조건·출처·주의, KO/EN) · `01-비교표.csv`(UTF-8 BOM) · `02-서지.bib` · `03-서지.ris` ·
  `04-한영-통합-보고서.doc` · `05-8개-소장처-열람가이드.doc`을 한 폴더에 받습니다. ZIP은 브라우저가 직접 조립하는
  **무압축(store)** 파일이고 파일명은 **UTF-8(플래그 0x0800)** 이라 Windows·macOS에서 한글이 깨지지 않으며, 외부 전송은 **0B**입니다.
- **📋 해외 기록 조사 요약 브리핑 (.doc · A4 1장)**: 「수집·활용 계획서」 카드의 **📋 요약 브리핑** 버튼 하나로
  바구니(또는 현재 검색 결과)와 소장처 8곳의 열람·복제 조건을 A4 한 장에 정리합니다 — 핵심 수치 4칸,
  소장처 8곳 계획표(열람·권리·비용·기간·대상·예상액), 대상 자료, 수집 절차와 주요 기일, 인용 1줄, 확인 사항.
  한국어·English 모두 **1쪽**이며 UTF-8 BOM · 외부 전송 0B입니다.
- **수집·활용 계획서 (.doc · A4)**: 고른 항목과 연구 목적·기간을 넣으면 수집 대상 목록, 소장처별 권리·이용하락 요약,
  출장/원격 열람 체크리스트, 추진 일정, 예산 개요(추정), 결재란, KCI 서지 붙임을 갖춘 Word 호환 문서를 만듭니다.
  화면 언어를 따라 한국어/English로 나오며, UTF-8 BOM · 브라우저 로컬 생성(외부 전송 0B)입니다.
- 전체 설명·데이터 사전·한계: [`docs/europeana-monitor.md`](docs/europeana-monitor.md)
- 최신 보고서: [`docs/data/europeana-report-2026-12-05.md`](docs/data/europeana-report-2026-12-05.md)
- 키 발급(무료): <https://pro.europeana.eu/page/get-api> · 키가 없으면 데모 키로 소규모 확인만 가능

> 집계값(`totalResults`)만 사용하며 레코드 본문·미디어는 저장하지 않습니다.

---

# AI Agent Workspace v3.3

기록관리 전문 AI 에이전트 워크스페이스 — 누구나 사용 가능한 웹 플랫폼

## 🚀 라이브 데모

```
https://records-ai-workspace-changgis-projects-22902153.vercel.app
```

웹사이트에서 💬 채팅 버튼을 눌러 자연어로 사용하세요.
오타도, 맞춤법이 틀려도, 다른 표현을 써도 전부 인식합니다.

## 📊 시스템 규모

- **399 파일 · 69,960 줄 · 273 API**
- **tsc 0 에러 · 110 테스트 100%**
- **Supabase 11 테이블 (서울 리전)**
- **Vercel 자동 배포 (GitHub push → 즉시 반영)**

## 🏗️ 아키텍처

### 코어 엔진 (오리지널 + Claude Code + OpenClaude 패턴)

| 엔진 | 파일 | 설명 |
|------|------|------|
| Agent Loop | `tools/agent-loop.ts` | while(true) 에이전트 루프 (Claude Code 패턴) |
| Context Engineering | `config/context-engineering.ts` | 컨텍스트 레이어 빌더 + TurboQuant 압축 |
| Provider Shim | `tools/provider-shim.ts` | Anthropic↔OpenAI 변환 (OpenClaude 패턴) |
| Plugin System | `tools/plugin-system.ts` | 마켓플레이스 기반 확장 (7개 내장) |
| Agent Memory | `tools/agent-memory.ts` | 3계층 영속 메모리 (user/project/session) |
| Auto Collector | `tools/auto-collector.ts` | 외부 데이터 자동 수집 (OpenGridWorks 패턴) |
| Smart Agent | `tools/smart-agent.ts` | 컨텍스트 인식 + 보안 레벨별 도구 추천 |
| AI Whatchelin | `tools/ai-whatchelin.ts` | AI 도구 인기도 추적 |
| Prompt Engineering | `config/prompt-engineering.ts` | 21가지 프롬프트 기법 |

### 데이터 (Supabase, 실시간)

| 테이블 | 건수 | 내용 |
|--------|:---:|------|
| records | 37 | 기록물 (기록관리/교육/법률/연구/기술) |
| ontology_facts | 122 | AI 지식 그래프 (관계·개념·뉴스) |
| learning_routes | 36 | 학습 경로 |
| domain_config | 8 | 도메인 모드 (기록/의료/법률/금융/교육/IT/마케팅/범용) |
| whatchelin_popularity | 12 | AI 도구 인기도 (12일분) |
| open_data_sources | 11 | 공개 데이터 소스 |
| contributions | - | 크라우드소싱 기여 이력 |

### 웹 UI (설치 0 · 회원가입 0 · 코딩 0)

- 💬 **AI 채팅** — 퍼지 매칭 (오타/유사어 인식)
- 📋 기록물 조회/추가/검색
- 🧠 지식 조회/태그 필터
- 🌐 분야 1클릭 전환 (8개 도메인)
- 📈 AI 트렌드 (뭐슐랭 데이터)
- 📖 사용법 가이드

## 💬 채팅 명령어

```
"기록물 보여줘"           → 기록물 조회
"교육 기록물 검색"        → 키워드 검색
"'보고서' 기록물 추가"    → DB에 직접 저장
"온톨로지 보여줘"         → 지식 122건 조회
"의료 모드로 바꿔줘"      → 도메인 즉시 전환
"트렌드" / "트랜드"       → AI 도구 순위 (오타 OK)
"데이터 소스 보여줘"      → 11개 소스 목록
"현황"                    → 전체 통계
"도움말"                  → 기능 안내
```

## 🔧 설치 (개발자용)

```bash
git clone https://github.com/changgi/records-ai-workspace.git
cd records-ai-workspace
npm install
cp .env.example .env  # SUPABASE_URL, SUPABASE_ANON_KEY 설정
npm run dev
```

## 🔗 다른 기록관리 도구로 이어서 분석 (?q=)

검색창에 넣은 말을 그대로 3도구에 넘깁니다. 주소에 `?q=<검색어>` 를 붙이면 이 사이트도 검색어를 자동 적용하고,
결과 아래 **「이어서 분석」** 줄에서 같은 검색어로 다음 도구를 한 번에 엽니다.

| 도구 | 여는 주소 |
|---|---|
| ⚖️ 법령·조문 챗봇 | `https://archives-law-chatbot.onrender.com/?q=<검색어>` |
| ⏱️ 보존기간 판정 | `https://archive-bm-tools-web.archives.ai.kr/promo/?q=<검색어>` |
| 🏛️ NARA 사례 검색 | `https://nara-ai-project.archives.ai.kr/?q=<검색어>` |

검색어는 화면에 `textContent` 로만 쓰고 링크는 `encodeURIComponent` 로 만듭니다(HTML·스크립트 주입 차단, 120자 제한).
모든 페이지 오른쪽 아래에는 제품군 공통 내비게이션(`hub/hub-nav.js`, G1)이 붙습니다.

## 📐 반영된 아키텍처 패턴

- **Claude Code** (1354 TS files 분석): while(true) 루프, 40 도구, 스트리밍, 컴팩션, 퍼미션, 서브에이전트
- **OpenClaude** (1942 files 분석): Provider Shim, Plugin System, Agent Memory, Fallback Chain
- **OpenGridWorks**: 크라우드소싱 → 수집 → 시각화 파이프라인
- **TurboQuant** (ICLR 2026): 우선순위 기반 토큰 할당 압축 (2~5x)
- **컨텍스트 엔지니어링**: 프롬프트 엔지니어링의 상위 개념, 4단계 AI 코딩 진화

## 🚦 게이트 (자기시험 · 문서 수치)

`.github/workflows/ci.yml` — push·PR `main` 마다 `gates` 잡이 게이트를 돌립니다(평문 Node · 의존성 0).

- 보안 가드 게이트 — `node tests/security-gate.mjs`: 16검사 — 셸·컨테이너 라우트 가드 5 · `requireShellToolAccess` 3(`SHELL_TOOL_TOKEN` 미설정 403 · `timingSafeEqual`) · `shell-environment` 5(`execFileSync` 인자 배열 · `shell:true` 금지 · `randomUUID`) · `auth.ts` 3(하드코딩 계정 금지 · `AUTH_USERS` · 503)
- 게이트 자기시험 — `python3 scripts/gate_selftest.py`: 게이트에 결함을 넣어 실제로 멈추는지 4케이스(깨끗한 상태 1 + `/shell/execute` 가드 제거 · `SHELL_TOOL_TOKEN` 미설정 403 제거 · 하드코딩 기본 계정 복원 3)
- 문서–코드 수치 동기화 — `python3 scripts/verify_doc_sync.py --gate`: README 수치 5가지를 저장소 실물과 대조 — vitest 시험 **110개** · API 라우트 **273개** · 프롬프트 기법 **21가지** · 저장소 규모 **399 파일** · **69,960 줄** (`scripts/repo_size.py --json` — git 추적 파일 수 · UTF-8 텍스트 전체 줄 수)
