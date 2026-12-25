---
name: verify
description: "global-archive-research-monitor 변경이 실제로 동작하는지 E2E로 확인한다. 빌드 → 서버 실행 → /health 와 API 응답 → 시험·게이트 → 수치 목표 비교. 테스트·타입 검사만으로 통과라고 말하지 않는다."
---

# verify — 실제로 돌려서 확인한다

변경을 끝냈다고 말하기 전에 이 스킬을 쓴다. 절차와 수치는 같은 폴더의 `verify.recipe.json` 에 있다.

## 규칙

1. 레시피의 `build` → `launch` → `checks` 순서대로 **실제로 실행**한다. 단위 테스트 · 타입 검사만으로 대신하지 않는다.
2. 한 번에 돌리려면: `python3 <툴킷>/skills/agentic-repo-standard/scripts/repo_standard.py run --project .`
   (이 저장소 기준 툴킷 경로는 `work/ai-dev-toolkit/skills/agentic-repo-standard` 다.)
3. **건너뜀(skip)은 통과가 아니다.** 서버가 안 떴거나 확인을 못 했으면 FAIL 로 보고한다.
4. `budgets` 의 숫자 목표(예: `ready_ms`)를 넘으면 FAIL 이다. 못 잰 목표(`ci_p90_minutes`)는 «못 쟀다» 고 적는다.
5. 실패하면 고치고 `checks` 를 다시 돌린다. 결과는 `verify-report.json` 에 남는다.

## 이 저장소의 레시피 메모 (2026-12-25 실측)

- **빌드**: `npm ci --no-audit --no-fund` → `npm run build`(`tsc && node scripts/build.cjs`). `tsc` 의 `rootDir` 가 `.` 라서 산출물은 `dist/src/index.js` 다 — `npm run start`(`node dist/index.js`)가 아니라 `node dist/src/index.js` 로 띄운다.
- **실행**: `PORT=3200 HOST=127.0.0.1 ENABLE_SCHEDULER=false node dist/src/index.js` · `health_url` `http://127.0.0.1:3200/health` · `ready_timeout_s` 60.
  `ENABLE_SCHEDULER=false` 는 검증 중 예약 작업(외부 호출)을 끄기 위한 것이다. 기본 `HOST` 는 `127.0.0.1`, 기본 포트는 3200 이다.
- **확인 10가지**: `/health` 200 과 `"status":"ok"` · `/api/docs/openapi.json` 200 · `/api/records?limit=1` 200 · `npm run typecheck` · `npm test -- --api.host 127.0.0.1`(110 passed) · `node tests/security-gate.mjs`(통과 16 · 실패 0) · `python3 scripts/gate_selftest.py`(통과 4 · 실패 0 · 건너뜀 0) · `python3 scripts/verify_doc_sync.py --gate`(판정: 통과) · `docs/data/europeana-latest.json` `totalResults` 63361775.
- `npm test` 에 `--api.host 127.0.0.1` 을 붙인 이유: vitest 2 는 시작할 때 API 서버를 `localhost` 로 열며 이를 이름 해석한다. `/etc/hosts` 의 `localhost` 항목이 없는 격리 환경에서는 `getaddrinfo ENOTFOUND localhost` 로 시작이 멈추므로, 루프백 IP 를 직접 지정한다. CI 처럼 `localhost` 가 해석되는 환경에서도 같은 명령이 통과한다.
- `budgets.ready_ms` 는 프리셋 기본 500 ms 가 아니라 **5000 ms** 다 — 컴파일된 서버를 띄워 `/health` 가 200 을 낼 때까지 실측 약 1.5초이고, 콜드 스타트·부하 여유를 둔 값이다.
- `ci_p90_minutes` 는 `run` 이 직접 재지 못한다(`unmeasured_budgets`). 최근 CI 실행 `50630153131` 은 7작업·158초(2.6분) success 였다.

## 수치 목표

`budgets` 는 레시피를 고칠 때만 바꾼다. 바꾸면 이유를 한 줄 적는다.
