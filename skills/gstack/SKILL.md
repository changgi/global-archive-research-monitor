---
name: gstack
description: gstack(게리 탄의 Claude Code 워크플로) 패턴을 기록관리 업무에 옮긴 가상 개발팀 스킬. 오피스아워·계획 리뷰·QA·CSO 보안 감사·배포 준비·회고·학습 관리·교차검증(ralplan)을 한 진입점으로 실행합니다.
version: 1.0.0
triggers:
  - gstack
  - 오피스아워
  - 계획 리뷰
  - QA
  - 보안 감사
  - 회고
  - 배포 준비
  - ralplan
---

# gstack — 가상 개발팀 스킬

YC·Garry Tan의 gstack 패턴(오피스아워 → 계획 → QA → 보안 → 배포 → 회고)을
기록관리 업무에도 그대로 쓸 수 있게 옮긴 스킬 묶음입니다.

## 액션

| action | 구현 | 하는 일 | 입력 |
|--------|------|---------|------|
| `office-hours` | `office-hours.ts` `runOfficeHours()` | 강제 질문 6개로 아이디어를 검증 | `idea`, `mode`(`startup`/`builder`/`records`) |
| `plan-review` | `plan-review.ts` `reviewPlan()` | 계획의 범위(expansion·hold-scope·reduction)를 리뷰 | `plan`, `mode` |
| `qa` | `qa-system.ts` `runQA()` | quick·standard·exhaustive 3단계 QA 리포트 | `url`, `tier` |
| `security` | `cso-security.ts` `runSecurityAudit()` | OWASP Top 10·STRIDE 기준 일일/종합 감사 | `mode`(`daily`/`comprehensive`) |
| `ship` | `ship-deploy.ts` `prepareShip()` | 테스트·보안·버전 범프를 묶은 배포 준비 | `config` |
| `retro` | `retro-analyst.ts` `generateRetro()` | 기간별 회고 리포트 | `period` |
| `learn` | `learn-system.ts` | 세션 간 학습(패턴·실수·해결책) 시드 | — |
| `ralplan` | `ralplan-consensus.ts` | 초안 → 설계 검토 → 비평 검토 3단계 합의 | `task` |

## 사용

```ts
import { execute } from './scripts/execute.js';

await execute({ action: 'office-hours', idea: '고문서 빈칸 추정', mode: 'records' });
await execute({ action: 'qa', url: 'https://changgi.github.io/global-archive-research-monitor/', tier: 'standard' });
await execute({ action: 'security', mode: 'daily' });
```

## 참조

- `references/actions.md`: 액션별 반환 필드와 판정 규칙
- `scripts/execute.ts`: 단일 진입점 (`execute()`)

## Related Skills & Pipelines
- `verification-loop` ← **출력**: QA 리포트의 실패 항목을 재검증 루프로 넘김
- `auto-publish` ← **출력**: 회고에서 정리한 개선점을 스킬 배포물로 반영
