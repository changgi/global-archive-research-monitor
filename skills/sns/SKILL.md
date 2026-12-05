---
name: sns
description: 기록관리 소식을 인스타그램 캐러셀·X(트위터) 스레드 문구로 바꾸는 SNS 콘텐츠 생성 스킬. 슬라이드별 제목·본문·시각 요소와 캡션·해시태그·CTA를 한 번에 만듭니다.
version: 1.0.0
triggers:
  - SNS 콘텐츠
  - 인스타 카드뉴스
  - 캐러셀
  - 트위터 스레드
  - 홍보 문구
  - sns
---

# SNS 콘텐츠 생성 (sns)

`marketing-context`의 브랜드 규칙(색·말투)을 따라 카드뉴스 캐러셀과 스레드를 만듭니다.
브랜드 색은 `BRAND`(primary `#6366f1`, secondary `#06b6d4`, accent `#ec4899`)로 고정돼 있습니다.

## 액션

| action | 구현 | 출력 |
|--------|------|------|
| `carousel` | `generateCarousel(topic, points, style)` | 표지 + 포인트 슬라이드 + CTA, 캡션·해시태그 |
| `thread` | `generateThread(topic, points)` | X 스레드 슬라이드 |

## 입력

- `topic`: 카드 전체 주제 (예: `고문서 한 장, AI로 읽다`)
- `points`: 슬라이드로 나눌 핵심 문장 배열 (3~6개 권장)
- `style`: `dark`(기본) / `light`

## 출력

`SNSContent` — `platform`, `type`, `slides[]`(`title`·`body`·`visual`·`backgroundColor`·`textColor`), `caption`, `hashtags`, `callToAction`

## 사용

```ts
import { execute } from './scripts/execute.js';

await execute({
  action: 'carousel',
  topic: '고문서 한 장, AI로 읽다',
  points: ['빈칸(□)을 문맥으로 추정', '소장처 42곳·문서 181건', '누구나 3분 안에 체험'],
});
```

슬라이드 문구는 그대로 이미지에 넣을 수 있는 길이(제목 20자 안팎, 본문 40자 안팎)로 유지합니다.

## Related Skills & Pipelines
- `marketing-context` ← **입력**: 브랜드 말투·금지 표현을 먼저 확인
- `media-generator` ← **출력**: 슬라이드 문구를 이미지로 렌더링
- `sns-content` — 같은 목적의 상위 콘텐츠 기획 스킬 (캠페인 단위)
