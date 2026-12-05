# gstack 액션 레퍼런스

## office-hours
- 입력: `idea`(문자열), `mode` = `startup` | `builder`(기본) | `records`
- 출력: `OfficeHoursResult` — `forcingAnswers`(6개 강제 질문에 대한 판정), `verdict`(go / iterate / drop), `risks`
- 판정 규칙: 답이 비어 있으면 `iterate`, 리스크가 3개를 넘으면 `drop` 쪽으로 기웁니다.

## plan-review
- 입력: `plan`, `mode` = `expansion` | `selective-expansion` | `hold-scope`(기본) | `reduction`
- 출력: `PlanReviewResult` — `sections`(범위·리스크·검증 계획), `scopeVerdict`, `missing`
- `hold-scope`는 "지금 범위를 지키되 검증만 보강"을 뜻합니다.

## qa
- 입력: `url`, `tier` = `quick` | `standard`(기본) | `exhaustive`
- 출력: `QAReport` — `bugs`(심각도별), `coverage`, `blockers`
- `critical`·`high` 버그가 하나라도 있으면 배포 준비 단계로 넘기지 않습니다.

## security
- 입력: `mode` = `daily`(기본) | `comprehensive`
- 출력: `SecurityAudit` — `findings`(OWASP Top 10 매핑), `stride`, `score`
- `FALSE_POSITIVE_EXCLUSIONS`에 등록된 항목은 findings에서 제외됩니다.

## ship
- 입력: `config` = `{ dryRun: true, skipTests: false, skipSecurity: false, bumpType: 'patch' }`
- 출력: `ShipResult` — `steps`, `ready`, `blockers`
- 기본은 dryRun이며, 실제 배포는 이 스킬이 아니라 파이프라인이 수행합니다.

## retro
- 입력: `period`(예: `this-week`), 출력: `RetroReport` — `wentWell`, `wentWrong`, `actions`

## learn
- `INITIAL_LEARNINGS`: 세션 간 학습 시드(패턴·실수·해결책·통찰·도구 팁)
- `LearningManager.add()`로 축적하고 `search()`로 조회합니다.

## ralplan
- `createRalplan(task)` → `advancePhase(state, { verdict, summary })` → `getRalplanReport(state)`
- 단계: `draft` → `architect-review` → `critic-review` → `complete` (또는 `cancelled`)
