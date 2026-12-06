# 변경 이력 (Changelog)

이 프로젝트의 모든 주요 변경사항은 이 파일에 기록됩니다.
[Semantic Versioning](https://semver.org/) 규칙을 따릅니다.

## [3.6.0] — 2026-12-06

### 📦 원클릭 해외 기록 연구 패키지(.zip · 6개 파일)

비교·바구니에서 모은 것을 한 폴더로 들고 나갈 수 있게 했습니다.

- **📦 패키지 버튼** — 「📑 통합 보고서」 카드와 「🧺 연구 바구니」 내보내기 줄에 추가. 비교 결과나 바구니 선택이
  하나라도 있으면 열리고, 둘 다 없으면 비활성입니다.
- **6개 파일**: `00-안내.txt`(현재 검색·필터 조건·조회 방식·출처·주의, 한국어 + English) ·
  `01-비교표.csv`(UTF-8 BOM) · `02-서지.bib` · `03-서지.ris`(같은 항목, 중복 제거) ·
  `04-한영-통합-보고서.doc`(기존 생성기를 한·영 두 편으로 돌려 한 문서에 — 영문판은 새 장부터) ·
  `05-8개-소장처-열람가이드.doc`(8곳 열람·복제·권리·비용·연락·체크리스트, 한·영 병기).
- **브라우저 내 무압축 ZIP 생성기**: CRC-32 직접 계산, 로컬 헤더·중앙 디렉터리·EOCD 조립,
  파일명 UTF-8(general purpose flag `0x0800`), 압축 방식 0(store). 외부 전송 **0B**(버튼 후 네트워크 요청 0건).
- **실측**: `zipfile.testzip()` → `None` · 6개 항목 모두 `flag=0x0800` · `method=0` · CSV/TXT/DOC 첫 바이트 `EF BB BF`.
- 디자인 17선 1920/390 **100.0 A+** 유지(가로 넘침 0px · 콘솔 오류 0 · 터치 44px 146/146 · 대비 675/675) · KO·EN 모두.

## [3.5.0] — 2026-12-06

### 🌍 KO / EN 전환 + 📑 통합 연구 보고서(.doc · 한/영)

해외 공동연구자와 바로 쓸 수 있도록 화면과 산출물을 영어로도 냅니다.

- **KO / EN 토글**(상단 내비게이션): 선택은 localStorage(`garLang`)에 저장되고 `?lang=en`으로도 고정됩니다.
  전환 시 같은 주소를 다시 불러 모든 모듈(검색·비교·가이드·계획·차트)을 그 언어로 다시 그립니다.
- **소장처 가이드 8곳 영어판**: 기관별 열람 경로·고해상도 주문(요금·소요·연락처)·권리 조건·체크리스트·
  공식 링크 라벨을 영어로 옮겼습니다(값·URL은 한국어판과 동일).
- **비교 대시보드·연구 바구니 영어판**: 표·판정 문장·분포·상태 배지·버튼·빈 상태·각주·내보내기까지 영어.
- **다국어 .doc**: 조사 보고서·비교 조사 보고서·바구니 서지·통합 보고서가 화면 언어에 맞춰 생성됩니다
  (KCI 서지는 KCI 관행 표기를 유지하되 국가명·유형·검색일을 영어로). 수집·활용 계획서는 한국 공문서 A4 서식이라
  한국어로 유지하고 버튼에 그 사실을 표기합니다.
- **📑 통합 연구 보고서**: 마지막 두 키워드 비교(요약·4축 비교표·대표 자료) + 바구니 선택 서지 + 소장처별 권리·이용을
  한 편으로 묶고 **한국어 / English**를 선택해 생성 — 1) 개요 2) 핵심 요약 3) 비교 요약 4) 4축 비교
  5) 대표 자료 6) 바구니 서지 7) 소장처별 권리·이용 8) 방법·이용 안내.
- UTF-8 BOM · 브라우저 로컬 생성(외부 전송 0B) · 디자인 17선 1920/390 **100.0 A+** · 가로 넘침 0px 유지
- KO·EN 두 화면 모두 콘솔 오류 0 · CI 6개 잡 통과

## [3.4.0] — 2026-12-06

### 🏛 해외 소장처 열람·복제 가이드 & 📝 수집·활용 계획서(.doc) (`docs/index.html`)

검색한 원문을 실제로 열람하고 복제하는 단계까지 대시보드에서 정리합니다.

- **소장처 가이드 8곳**: Europeana · Gallica/BnF · Deutsche Fotothek(SLUB) · BSB/MDZ · British Library ·
  Library of Congress · 스웨덴 세계문화박물관(Östasiatiska/Etnografiska) · 덴마크 왕립도서관(Det Kgl. Bibliotek)
- 카드마다 **원문 열람 경로 / 고해상도 복제 신청(상품·요금·소요 기간·연락처) / 권리·이용하락(CC·RightsStatements)** 네 축을 수록
- **자동 매칭**: 제공기관명·링크로 소장처를 판별해 바구니·현재 검색 결과의 건수를 카드에 표시하고 해당 카드를 강조
- **필터**: 전체 8곳 / 바구니 소장처 / 무료 복제 — 권리 표기 빠른 판독 표(open·cc0·cc-by·nc·restricted) 포함
- **계획서 생성기**: 수집 대상(바구니 선택 또는 검색 결과) + 연구 목적·기간·소속·담당자를 넣으면
  **A4 Word 호환 .doc**를 생성 — 1) 추진 개요 2) 수집 대상 목록 3) 소장처별 권리·이용하락 요약
  4) 출장·원격 열람 체크리스트(☐) 5) 추진 일정(6단계) 6) 예산 개요(추정) 7) 결재란 8) 유의사항 + KCI 서지 붙임
- **미리보기**: 대상 건수·소장처·무료 복제·추정 복제비를 실시간 계산(rightsstatements·CC URI 파싱, 기관별 공개 단가·환율 가정 명시)
- UTF-8 BOM · 브라우저 로컬 생성(외부 전송 0B) · 입력·버튼 44px · 콘솔 오류 0 · 가로 넘침 0

## [3.3.0] — 2026-12-06

### 🧺 해외 기록 연구 바구니 — 다중 검색 큐레이션 · 일괄 인용 (`docs/index.html`)

검색·비교 결과를 넘나들며 인용할 해외 기록을 모으고, 고른 것만 서지 파일로 한 번에 내보냅니다.

- **🧺 담기**: 실시간 대표 유물 카드와 비교 카드의 대표 자료마다 담기 버튼. GUID 기준 중복 방지, 최대 200건
- **누적 저장**: localStorage(`garBasketV1`)에 서지 메타데이터만 저장 — 새로고침·검색어 변경·재방문에도 유지, 외부 전송 0B
- **연구 바구니 섹션**: 체크박스 선택, 전체 선택/전체 해제, 한 건 빼기(✕), 바구니 비우기(두 번 눌러 확인),
  검색어별 출처 표시, 선택/전체 건수와 `외부 전송 0B` 배지
- **일괄 내보내기**: 선택 항목만 **BibTeX(.bib)**·**RIS(.ris)**·**서지 보고서(.doc · A4 Word 호환, UTF-8)**.
  .bib은 항목별 담은 검색어 주석과 중복 없는 키, .doc은 개요·KCI 서지 목록·상세표·이용 안내
- 디자인 17선 자동 감사 1920/390 **100.0(A+)** 유지 · 가로 넘침 0 · 콘솔 오류 0 · 새 버튼 44×44px
- CI 6개 잡(lint·test·validate-skills·security·e2e·build) 통과

## [Unreleased] — 2026-12-05

### ♿ 대시보드 접근성·디자인 17선 실측 개선 (`docs/index.html`)

디자인 17선 자동 감사(1920×1080 · 390×844) **68.1점(D) → 100점(A+)**.

- 명도 대비: 보조 회색 `--sub #a6aeba` / `--sub2 #8f99a9` / 코드 주석 `#8b95a6` — 텍스트 450개 전부 WCAG AA(4.5:1) 통과
- 타이포: 본문 11.5~13px → **16px**(섹션 설명 15px), H1 `clamp(30px,4.4vw,56px)`, 10~12px은 라벨·표 머리로 한정
- 터치 타겟: 390px에서 링크·버튼·칩·입력 **44×44px 이상**(프리셋 칩 31→44px, 인용 버튼 33×19→44×44)
- 모션: 막대 성장을 `width` → `transform: scaleX()`로 교체(레이아웃 트랜지션 42→0), 트랜지션 0.6s→0.28s,
  `prefers-reduced-motion: reduce`에서 애니메이션·트랜지션 전면 차단(156→0)
- 푸터: 1줄 → **3열**(브랜드·설명 / 문서·링크 / 출처·판본 — © 2026 · v3.2.1 · 최종 갱신)
- 기존 기능 유지: 실시간 검색·자료유형 필터·분포 요약 바·CSV/BibTeX/RIS·인용 1클릭·조사 보고서(.doc)·
  두 검색어 비교와 비교표 CSV/보고서(.doc) 모두 회귀 검증 완료

## [1.0.0] - 2026-03-22

### 🎉 최초 릴리스

#### Core Architecture
- Claude Code Project Structure 기반 프로젝트 구조 구현
- `CLAUDE.md` 프로젝트 메모리 (컨벤션, 아키텍처, 보안, 컨텍스트 관리)
- `.claude/settings.json` 권한/Hook/환경 변수 설정
- `.mcp.json` 5개 MCP 서버 정의 (GitHub, Postgres, Filesystem, Archives API, NARA Catalog)

#### Skills (4종)
- `records-classifier` — 기록물 자동 분류 + ISAD(G) 메타데이터
- `legal-advisor` — 공공기록물법 법률 자문
- `retention-scheduler` — 보존기간 산정 + 이관/폐기 스케줄링
- `archive-researcher` — NARA/TNA/NAK 멀티소스 아카이브 연구

#### Agents (3종)
- `records-analyst` — 기록물 종합 분석 멀티에이전트
- `training-assistant` — 교육과정 지원 에이전트
- `code-reviewer` — 코드 리뷰 자동화

#### Commands (5종)
- `/classify`, `/legal`, `/research`, `/retention`, `/review`

#### Services
- Express.js REST API (20+ 엔드포인트)
- SQLite + FTS5 전문검색 데이터베이스
- Claude API 연동 (분류, 법률 자문, 보존기간 평가, 채팅)
- Skill Engine (자동 매칭/실행 오케스트레이터)
- Vector Search Service (TF-IDF 시맨틱 검색)
- JWT 인증 미들웨어 (역할 기반 접근 제어)
- Scheduler Service (자동화 반복 작업)
- Plugin Loader (매니페스트 기반 동적 로딩)
- CLI 도구 (6개 서브커맨드)

#### Plugins (3종)
- `notification-hook` — Slack/이메일 알림
- `batch-processor` — 대량 기록물 일괄 처리
- `audit-export` — 감사 로그 내보내기 (JSON/CSV/HTML)

#### MCP Servers (2종 커스텀)
- `archives-api-server` — 국가기록원 OpenAPI 래핑
- `nara-catalog-server` — NARA Catalog API v2 래핑

#### Hooks (3종)
- `pre-tool-security-check` — 위험 명령어 차단
- `secret-detection` — 민감정보 탐지 (PreCommit)
- `validate-file-write` — 보호 경로 쓰기 차단

#### Infrastructure
- Dockerfile + docker-compose.yml
- GitHub Actions CI/CD (lint → test → validate → e2e → build)
- OpenAPI 3.1 스펙 + Swagger UI
- DB 마이그레이션 시스템
- 샘플 데이터 시드 (기록물 10건 + 법률 참조 12건)
- Graceful shutdown (스케줄러, 벡터 인덱스, DB)

#### Testing
- Vitest 단위 테스트 (database, skill-engine, validators, vector-search)
- Playwright E2E 테스트
- 스킬 유효성 검사 CLI

#### Reference Data
- 공공기록물법 분류체계 가이드
- 보존기간별 책정 기준표 (시행령 별표1)
- 공공기록물법 주요 조항 12건
