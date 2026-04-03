---
name: media-generator
description: AI 멀티미디어 생성 스킬. 교육 콘텐츠용 인포그래픽, 프레젠테이션 슬라이드, 교육 비디오 스크립트, 카드뉴스, 보고서 차트를 자동 생성합니다. MiniMax Skills의 프론트엔드 개발 + 미디어 생성 패턴을 기록관리 교육에 맞게 적용.
version: 1.0.0
triggers:
  - 인포그래픽
  - 시각화
  - 차트
  - 다이어그램
  - 비디오 스크립트
  - 교육 콘텐츠
  - 미디어 생성
  - media
  - infographic
---

# AI 멀티미디어 생성 스킬

MiniMax Skills(MiniMax-AI/skills)의 프론트엔드 개발 + 미디어 생성 패턴을
기록관리 교육 콘텐츠에 맞게 적용한 스킬입니다.

## 생성 가능한 콘텐츠

### 1. 인포그래픽 (HTML → PNG)
교육과정 커리큘럼, 기록관리 프로세스, 법률 체계도를 시각화합니다.
- React/HTML + Tailwind CSS로 생성
- Playwright로 1080×1920 PNG 캡처
- 크래프트지 스타일 또는 다크 테마 선택 가능

### 2. 프레젠테이션 슬라이드
교육용 발표자료를 pptxgenjs로 자동 생성합니다.
- 다크 테마 와이드스크린 (13.33×7.5)
- 컬러 팔레트: Midnight Executive, Teal Trust 등
- 아이콘 + 통계 콜아웃 + 2×3 그리드 레이아웃

### 3. 교육 비디오 스크립트
교육 콘텐츠의 비디오 스크립트를 자동 작성합니다.
- 시간별 슬라이드 구성 (intro → 본론 → 실습 → 마무리)
- 나레이션 텍스트 + 화면 지시사항
- TTS용 텍스트 포맷

### 4. 카드뉴스 시리즈
SNS 콘텐츠 스킬(sns-content)과 연동하여 시각 콘텐츠를 자동 생성합니다.
- 1080×1080 정사각형 캐러셀
- 크래프트지 배경 + Noto Sans KR 타이포

### 5. 데이터 시각화 차트
교육 평가 결과, 기록물 통계를 차트로 시각화합니다.
- Chart.js / Recharts 기반
- 바 차트, 라인 차트, 파이 차트, 레이더 차트
- HTML로 렌더링 후 PNG 캡처

## 기술 스택

| 도구 | 용도 |
|------|------|
| React + Tailwind CSS | 인포그래픽/카드뉴스 레이아웃 |
| pptxgenjs | PPT 슬라이드 자동 생성 |
| Chart.js / Recharts | 데이터 시각화 차트 |
| Playwright | HTML → PNG 캡처 |
| Mermaid.js | 플로우차트/시퀀스 다이어그램 |
| p5.js (선택) | 생성형 아트/애니메이션 |

## 사용 예시

```
"교육과정 커리큘럼 인포그래픽 만들어줘"
→ HTML 인포그래픽 생성 → Playwright 캡처 → PNG 제공

"기록물 분류체계 다이어그램 만들어줘"
→ Mermaid.js 플로우차트 → SVG/PNG

"교육 평가 결과를 차트로 시각화해줘"
→ Chart.js 레이더차트 → HTML → PNG

"수강 모집 카드뉴스 4장 만들어줘"
→ sns-content 스킬 + media-generator → 1080×1080 PNG 4장
```

## 디자인 원칙 (MiniMax 패턴)

1. **대담한 컬러 팔레트** — 주제에 맞는 고유 색상 (일반적인 파란색 회피)
2. **비주얼 요소 필수** — 텍스트만 있는 슬라이드/카드는 금지
3. **타이포그래피 쌍** — 헤더(Noto Sans KR 900) + 본문(400)
4. **60-30-10 색상 비율** — 주색 60%, 보조 30%, 강조 10%

## Related Skills
- `sns-content` — SNS 콘텐츠 기획 (텍스트)
- `edu-copywriting` — 카피라이팅 원칙 (문구)
- `marketing-context` — 톤앤매너 기반
- `training-evaluator` — 평가 데이터 시각화 소스

## 관계도 시각화 (deoklab 패턴)

### 인터랙티브 그래프 생성
온톨로지 노트 간 양방향 링크를 D3.js force-directed 그래프로 시각화합니다.

```
POST /api/hub/run
{"query": "온톨로지 관계도를 그려줘"}
→ media-generator → ontology-map에서 노트 수집
→ D3.js force-directed graph HTML 생성
→ data/exports/ontology-graph.html
```

### 지원 시각화 유형
- **Force Graph**: 스킬 간 의존성, 온톨로지 노트 간 관계
- **Tree Map**: 기록물 분류 체계 (8종 → 하위 분류)
- **Sankey Diagram**: 워크플로우 데이터 흐름
- **Mermaid Flowchart**: 파이프라인 실행 경로

## 인터랙티브 지식 그래프 대시보드 (Understand-Anything 5.5K⭐ 패턴)

### 분석 대상을 가시적으로 탐색
Understand-Anything의 멀티에이전트 파이프라인 + React Flow 대시보드 패턴을 적용하여,
기록물/온톨로지/스킬/워크플로우를 인터랙티브 그래프로 시각화합니다.

### 4가지 시각화 모드

**1. 온톨로지 지식 그래프**
10레이어 × 사실 인덱스의 모든 노드와 관계를 React Flow로 시각화.
노드를 클릭하면 원본 노트 + 관련 사실 + 핫패스 여부를 표시합니다.
```
GET /api/hub/visualize/ontology
→ React Flow JSON (nodes + edges + layers)
```

**2. 스킬 의존성 그래프**
20개 스킬 간 22개 데이터 흐름을 색상 코딩된 그래프로 표시.
아키텍처 레이어별 자동 그룹핑 (기록관리/자율연구/ECC/마케팅/미디어).
```
GET /api/hub/visualize/skills
→ 20 nodes + 22 edges + 5 groups
```

**3. 기록물 관계 그래프**
분류된 기록물 간 양방향 링크, 법률 근거, 보존기간 관계를 시각화.
```
GET /api/hub/visualize/records
→ 기록물 노드 + 분류/법률/보존 엣지
```

**4. 복리 학습 현황 대시보드**
사실 인덱스, 핫패스, 라우팅 메모리, 워크플로우 메모리의 성장을 실시간 추적.
```
GET /api/hub/visualize/learning
→ 사실 수, 핫패스 수, 라우팅 히트율, 가속도
```

### React Flow 인터랙션
- **클릭**: 노드 상세 (코드/노트/사실)
- **검색**: "인증 처리" 같은 의미 검색 → 관련 노드 하이라이트
- **영향 분석**: 변경 시 영향 받는 노드 자동 표시
- **레벨 조절**: 초급(PM용)/중급(개발자)/고급(아키텍트)
