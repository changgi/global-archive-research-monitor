# global-archive-research-monitor — 위협 모델 (SECURITY.md)

> 위험을 재는 기준. 기능을 더할 때 **신뢰 경계**를 먼저 본다. 상세 방어 목록은 `docs/security-guide.md` 에 있다.
> 최종 갱신: 2026-12-25

## 자산 (Assets)

- **공개 메타데이터 스냅샷** — `docs/data/*` (집계값만, 원문·미디어 없음) 과 정적 대시보드 `docs/index.html`.
- **외부 API 키** — `EUROPEANA_KEY`(수집 스크립트 전용, 미설정 시 호출 제한 있는 데모 키), `ANTHROPIC_API_KEY`·`OPENAI_API_KEY`·`GEMINI_API_KEY` 등 LLM 키, `NARA_API_KEY`·`ARCHIVES_API_KEY`.
- **DB·인증 비밀** — `SUPABASE_URL`·`SUPABASE_ANON_KEY`·`SUPABASE_SERVICE_ROLE_KEY`, `AUTH_USERS`(계정 JSON), `JWT_SECRET`, `SHELL_TOOL_TOKEN`, `API_KEY`, `SESSION_SECRET`.
- **워크스페이스 데이터** — `data/` 의 SQLite(records) · 벡터 인덱스 · 감사·요청 로그, 업로드·생성 문서.
- **배포 무결성** — GitHub Actions 비밀, Vercel 환경변수, GitHub Pages(메인 `/docs`)·Vercel(서버리스 `api/index.ts`) 배포 내용.
- **방문자의 브라우저 저장소** — 연구 바구니·언어 선택(`localStorage` `garLang`) 뿐. 서버로 보내지 않는다.

## 행위자 (Actors)

- **익명 방문자** — 공개 대시보드(GitHub Pages)를 읽고 브라우저에서 Europeana API 를 직접 호출한다.
- **인증된 API 사용자** — `POST /api/auth/login` 으로 JWT 를 받은 `admin` · `manager` · `viewer` 역할.
- **운영자(개발자)** — 로컬 서버·CI·Docker·Vercel 을 돌리고 `SHELL_TOOL_TOKEN` 을 설정한다.
- **AI 에이전트·스킬** — 도구(`tools/*`)와 스킬 25종을 호출한다. 셸·컨테이너 도구를 쓸 수 있다.
- **외부 서비스** — Europeana Search API, Supabase, Vercel, GitHub Actions.
- **공격자(공개 인터넷)** — 공개 저장소·Pages·Vercel 엔드포인트를 스캔한다.
- **잘못 움직이는 AI 에이전트** — 프롬프트 인젝션에 걸려 도구를 오용하거나 시크릿을 읽으려 한다.

## 신뢰 경계 (Trust boundaries)

1. **브라우저 → Europeana API** — 대시보드가 Search API 를 직접 부른다. 키는 발급키가 아닌 데모 키이며 쿼리는 고정 화면에서만 만든다. 결과는 `textContent` 로만 쓰고 링크는 `encodeURIComponent`(입력 120자 제한) 로 만든다.
2. **브라우저 → 정적 Pages** — 읽기 전용 정적 파일(`docs/`). 서버·DB·로그인이 없다.
3. **클라이언트 → Express API (포트 3200, 기본 `HOST=127.0.0.1`)** — `/api` 는 `authMiddleware` 뒤에 있다. `NODE_ENV=production` 이면 Bearer JWT 필수, 개발 모드에서는 인증을 건너뛴다(로컬 전용). `/health` 는 인증 없이 공개.
4. **Vercel 서버리스 `api/index.ts`** — `apiRouter` 를 인증 미들웨어 없이 마운트하고 CORS 를 염(`origin: *`). 그래서 셸·컨테이너 라우트(`/api/shell/execute`, `/api/containers`, `/api/hub/shell/*`)는 `requireShellToolAccess` 가 첫 관문이다 — 관리자 역할도 `SHELL_TOOL_TOKEN` 도 없으면 403 으로 닫힌다(fail-closed).
5. **서버 → DB·파일** — 로컬 SQLite(`data/`) 와 Supabase(서울 리전). `SUPABASE_SERVICE_ROLE_KEY` 는 서버 환경변수에만 둔다.
6. **AI 에이전트·스킬 → 도구 실행** — `tools/shell-environment.ts` 는 `execFileSync` 인자 배열, `shell: true` 금지, `randomUUID` 이름, Docker `network_mode: none`, 명령 블랙리스트·아카이브 도메인 화이트리스트 8곳.
7. **GitHub Actions → Pages·Vercel** — `CI/CD`(7작업)과 `pages-build-deployment`. 비밀은 GitHub·Vercel 환경변수에만 있고 저장소에 없다.

## 위협 (Threats · STRIDE)

| STRIDE | 위협 | 현재 방어 |
|---|---|---|
| Spoofing | 추측 가능한 기본 계정·위조 JWT | 하드코딩 시험 계정 제거(2026-12-08) · `AUTH_USERS` 미설정 시 503 · 비밀번호 길이 흘리지 않는 비교(`safeCompare`) · JWT HMAC-SHA256 · `/health` 외 `/api` 인증 |
| Tampering | 게이트 우회·문서 수치와 코드 불일치 | `tests/security-gate.mjs` 16검사 · `scripts/gate_selftest.py` 4케이스(결함 주입 시 실제로 멈춤) · `scripts/verify_doc_sync.py --gate` 5사실 · CI `gates` 작업 |
| Repudiation | 누가 어떤 요청을 했는지 부인 | `requestLogger`(method·path·status·duration·ip) · `logger` 감사 로그 · `/health` 제외 |
| Information disclosure | 시크릿·개인정보 노출 | `.env` gitignore, `.env.example` 만 추적 · PreCommit `scripts/hooks/secret-detection.js` · security-gate 16 · 서비스 키 서버 전용 · 대시보드 외부 전송 0B · 오류 응답은 일반 메시지 |
| Denial of service | API 남용·대량 요청 | `rateLimiter` 분당 100회(초과 시 429 + Retry-After, `/health` 제외) · JSON 본문 10mb 제한 · Europeana 429 시 스냅샷 폴백 · 수집 스크립트 `--delay` |
| Elevation of privilege | 셸·컨테이너 라우트로 임의 명령 실행 | `requireShellToolAccess` 7개 라우트 · `SHELL_TOOL_TOKEN` 미설정 403 · `crypto.timingSafeEqual` · `execFileSync` 만 사용 · 컨테이너 `randomUUID` · Docker 네트워크 격리 |
| Prompt injection | 외부 검색 결과·문서가 에이전트 지시를 덮어씀 | 화면은 `textContent` 만(HTML·스크립트 주입 차단) · 링크 `encodeURIComponent` · 스킬·도구 접근은 `SHELL_TOOL_TOKEN`·역할로 좁힘 · 외부 결과는 데이터로 취급 |

## 비밀 관리 (Secrets)

- 키·토큰은 저장소에 커밋하지 않는다 — `.env`(gitignore) · GitHub Actions Secrets · Vercel Environment Variables · 로컬 셸 환경변수에만 둔다.
- `.env.example` 에는 변수 이름만 있고 실제 값이 없다. 예시 문자열도 자격 증명처럼 보이지 않게 둔다.
- 커밋 전 `node scripts/hooks/secret-detection.js` 가 AWS·Anthropic·GitHub 토큰, 일반 API 키·비밀번호, 개인 키, JWT 를 탐지해 막는다. CI `security` 작업이 같은 검사를 돌린다.
- `verify.recipe.json` 의 `run` 은 비밀 없이 돈다 — 로컬 시험·게이트·서버 실행에 어떤 자격 증명도 필요 없다(`ENABLE_SCHEDULER=false` 로 외부 작업을 끈다).
- `SHELL_TOOL_TOKEN` 은 길고 무작위인 값을 쓰고, 미설정이면 셸 도구는 꺼진 상태가 기본이다. 운영에서 `HOST=0.0.0.0` 은 Docker 처럼 격리된 컨테이너 안에서만 연다.

## 취약점 신고 (Reporting)

- 공개 저장소 이슈에 `[SECURITY]` 태그로 신고하거나, GitHub Security 탭의 비공개 취약점 신고(Private vulnerability reporting)를 쓴다.
- 접수 후 **3영업일 안에 확인**, 고위험은 **7일 안에 수정 또는 완화** 결과를 회신한다. 재현 절차·영향 범위·영향 버전을 적어 주면 빠르다.
- 신고 내용은 수정·공개 동의 전까지 공개하지 않는다.
