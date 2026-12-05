---
name: training
description: 기록관리 교육과정 자동 설계 스킬. 주제·대상·기간·수준을 받아 모듈별 목표·주제·활동·평가가 갖춰진 교육과정(커리큘럼)을 만듭니다. 공무원 교육·기록관리 아카데미 기획에 씁니다.
version: 1.0.0
triggers:
  - 교육과정
  - 커리큘럼
  - 교육 설계
  - 강의 계획
  - training
  - curriculum
  - 아카데미
---

# 교육과정 설계 (training)

기록관리 교육의 모듈 구조를 기본값으로 두고, 입력한 주제·대상·수준에 맞춰
목표(objectives)·주제(topics)·활동(activities)·평가(assessment)를 채운 커리큘럼을 만듭니다.

## 입력

| 필드 | 필수 | 설명 |
|------|------|------|
| `topic` | ✅ | 교육 주제 (예: 생성형 AI 기록관리) |
| `audience` | ✅ | 대상 (예: 국가기록원 전 직원) |
| `duration` | ✅ | 전체 기간 (예: 1일 6시간) |
| `level` | ✅ | `beginner` / `intermediate` / `advanced` |

## 출력

`Curriculum` — `title`, `targetAudience`, `totalDuration`, `modules[]`(모듈별 `objectives`·`topics`·`activities`·`assessment`), `prerequisites`, `outcomes`

## 사용

```ts
import { execute } from './scripts/execute.js';

await execute({
  action: 'curriculum',
  topic: '생성형 AI를 활용한 기록관리',
  audience: '기록관리 담당자',
  duration: '1일 6시간',
  level: 'beginner',
});
```

기본 모듈은 AI 기록관리 개론 → 프롬프트 실습 → 컨텍스트 엔지니어링 → 에이전트 활용 →
공공기록물법·ISAD(G) 순이며, `references/modules.md`에 모듈별 기본값이 정리돼 있습니다.

## Related Skills & Pipelines
- `training-evaluator` ← **출력**: 설계한 모듈의 학습 성과를 평가
- `sns` ← **출력**: 과정 홍보용 카드뉴스·스레드 생성
