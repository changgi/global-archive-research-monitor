---
name: auto-publish
description: 수집한 사실(facts)·동향(trends)을 SKILL.md와 피드로 묶어 배포 가능한 스킬 패키지로 만드는 스킬. 기록관리 분류표·ISAD(G) 스키마·AI 도구 동향을 정적 피드로 발행합니다.
version: 1.0.0
triggers:
  - 스킬 배포
  - auto-publish
  - 피드 발행
  - SKILL.md 생성
  - publish skills
---

# 스킬 자동 발행 (auto-publish)

수집 결과를 `PublishableSkill` 목록으로 바꿔 주는 스킬입니다. 결과물은
`id`·`name`·`category`·`description`·`dataCount`·`lastUpdated`·`skillMd`·`feedUrl`로 구성되며,
그대로 정적 사이트의 `/feed/*` 경로에 올릴 수 있습니다.

## 기본 발행 대상

| id | 데이터 | 건수 |
|----|--------|------|
| `brm-classifier` | BRM 16대분류 + 보존기간 | 16 |
| `ai-trends` | AI 도구 인기도 | 140 |
| `isadg-schema` | ISAD(G) 7영역 26요소 | 26 |

## 입력

- `facts`: 수집한 사실 배열 (각 항목은 최소 `id`·`title`을 가짐)
- `trends`: 동향 배열

두 입력은 현재 발행 메타데이터(건수·갱신시각)만 채우는 데 쓰이며, 데이터가 비어도 기본 3종은 발행됩니다.

## 사용

```ts
import { execute } from './scripts/execute.js';

const skills = await execute({
  action: 'publish',
  facts: [{ id: 'BRM-01', title: '일반문서' }],
  trends: [],
});
// → PublishableSkill[] (각 항목 feedUrl: '/feed/<id>')
```

## Related Skills & Pipelines
- `records-classifier` ← **입력**: 분류표·보존기간을 사실 목록으로 넘김
- `ontology-map` ← **출력**: 발행한 스키마를 지식 노트에 연결
