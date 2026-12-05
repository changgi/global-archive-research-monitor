---
name: k-skill
description: 한국 실생활 AI 스킬 허브. SRT·KTX 예매, 택배 조회, 미세먼지, 로또, HWP, KBO 같은 한국형 스킬을 카테고리로 분류하고, 사용자 문장에서 트리거 문구로 스킬을 찾아 줍니다.
version: 1.0.0
triggers:
  - k-skill
  - 한국형 스킬
  - SRT 예매
  - 택배 조회
  - 미세먼지
  - HWP
  - KBO
---

# k-skill 허브

`github.com/NomaDamas/k-skill` 계열의 한국 실생활 스킬을 이 워크스페이스에 맞게 정리한 카탈로그입니다.
각 스킬은 `installed`로 설치 여부를 구분하고, `requiresAuth`로 계정이 필요한지 알려 줍니다.

## 카테고리

| 코드 | 라벨 | 예 |
|------|------|-----|
| `transport` | 🚄 교통 | SRT·KTX 예매 |
| `logistics` | 📦 택배/물류 | 운송장 조회 |
| `weather` | 🌤️ 날씨/환경 | 미세먼지 |
| `sports` | ⚾ 스포츠 | KBO |
| `finance` | 💰 금융 | 로또 |
| `documents` | 📄 문서 | HWP |
| `food` | 🍜 맛집/음식 | 식당 검색 |
| `utility` | 🔧 유틸리티 | 생활 도구 |

## 액션

| action | 구현 | 출력 |
|--------|------|------|
| `stats` | `getStats()` | 전체·카테고리별 개수, 인증 필요 여부 |
| `catalog` | `K_SKILLS` | 전체 스킬 목록 |
| `category` | `getByCategory(category)` | 카테고리별 스킬 |
| `match` | `matchSkill(input)` | 문장에 맞는 스킬 1개 (없으면 null) |

## 사용

```ts
import { execute } from './scripts/execute.js';

await execute({ action: 'match', input: '수서에서 부산 가는 SRT 예매해줘' });
// → { id: 'srt-booking', nameKo: 'SRT 예매', requiresAuth: true, … }
```

## Related Skills & Pipelines
- `browser-agent` ← **출력**: 계정 인증이 필요한 스킬(`requiresAuth: true`)은 브라우저 세션으로 넘김
- `auto-research` ← **출력**: 카탈로그에 없는 새 스킬을 조사해 추가
