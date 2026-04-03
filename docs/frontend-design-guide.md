# 프론트엔드 디자인 가이드 (OpenAI Playbook + Lukuku 2026)

## 1. OpenAI Frontend Prompting Playbook 하드 룰

AI가 프론트엔드를 생성할 때 따라야 할 15가지 규칙:

### 레이아웃 규칙
- **One composition**: 첫 뷰포트는 하나의 구성으로 읽혀야 함 (대시보드가 아닌 한)
- **Hero budget**: 첫 뷰포트에는 브랜드, 헤드라인 1개, 지원 문장 1개, CTA 1그룹, 이미지 1개만
- **Full-bleed hero**: 랜딩 페이지에서 히어로 이미지는 엣지투엣지 배경이 기본
- **One job per section**: 각 섹션은 하나의 목적, 하나의 헤드라인
- **No cards by default**: 카드는 사용자 인터랙션 컨테이너일 때만 허용

### 시각 규칙
- **Brand first**: 브랜드명이 히어로 수준 시그널이어야 함
- **Typography**: Inter, Roboto, Arial 같은 기본 폰트 금지, 목적 있는 폰트 사용
- **Background**: 단색 배경 금지, 그라디언트/이미지/패턴으로 분위기 구성
- **Real visual anchor**: 실제 제품/장소/분위기를 보여주는 이미지 사용
- **Color**: 보라색 기본값 금지, 명확한 시각 방향 + CSS 변수 정의

### 인터랙션 규칙
- **Motion**: 최소 2-3개 의도적 모션 (presence + hierarchy)
- **Reduce clutter**: 뱃지, 스탯 스트립, 아이콘 행 등 과잉 요소 제거
- **No hero overlays**: 히어로 미디어 위에 부유하는 배지/스티커 금지
- **Desktop + Mobile**: 양쪽 모두 정상 로드 보장
- **React**: useEffectEvent, startTransition 등 모던 패턴 사용

## 2. Lukuku Design Guide 2026 디자인 시스템

Toss TDS, Stripe, Linear, Vercel Geist에서 영감 받은 Builder-first 시스템:

### 4대 원칙
1. **Builder-first** — 화려함보다 명확함. 숫자와 실행으로 증명
2. **Data-driven** — 모노스페이스로 메트릭 강조. 데이터가 곧 신뢰
3. **One thing per page** — 한 화면에 하나의 메시지. 여백이 곧 메시지
4. **Restrained accent** — 포인트는 절제해야 포인트. 민트는 진짜 포인트에만

### 컬러 시스템
| 용도 | 색상 | Hex |
|------|------|-----|
| 텍스트/패널 | Ink | #231F20 |
| CTA/핵심숫자 | Mint | #2BF5A0 |
| 기본 배경 | White | #FFFFFF |
| 카드/코드블록 | Light Gray | #F5F5F5 |
| 11단계 Gray Scale | 950→50 | #0A0A0A → #FAFAFA |

### 타이포그래피
- **EN**: Inter (400-900)
- **KR**: Pretendard (Inter 매칭), Noto Sans KR 폴백
- **Code**: JetBrains Mono (메트릭, 터미널 UI)

### 스페이싱 (4px 그리드)
4px → 8px → 16px → 24px → 32px → 48px → 80px

### 버튼
- **Primary**: Ink bg (기본 액션)
- **Accent CTA**: Mint bg (페이지당 1개만)
- **Outline**: 보조 액션

## 3. 우리 프로젝트 적용

### 시각화 대시보드 디자인 시스템
```css
:root {
  --ink: #231F20;
  --mint: #2BF5A0;
  --white: #FFFFFF;
  --gray-50: #FAFAFA;
  --gray-100: #F5F5F5;
  --gray-200: #E5E5E5;
  --gray-500: #737373;
  --gray-900: #171717;

  --font-en: 'Inter', sans-serif;
  --font-kr: 'Pretendard', 'Noto Sans KR', sans-serif;
  --font-mono: 'JetBrains Mono', monospace;

  --radius: 6px;
  --spacing-xs: 4px;
  --spacing-sm: 8px;
  --spacing-md: 16px;
  --spacing-lg: 24px;
  --spacing-xl: 32px;
}
```

### 온톨로지 대시보드에 적용
- 히어로: "기록관리 AI 워크스페이스" 브랜드 + 핵심 숫자 1개 (총 사실 수)
- 섹션별 1개 목적: 온톨로지 그래프 / 스킬 통계 / 학습 현황
- 메트릭: JetBrains Mono로 강조
- Mint 포인트: CTA 버튼 + 핫패스 수치에만
- 카드 없는 디자인: 구분선(1px #E5E5E5)으로 섹션 분리
