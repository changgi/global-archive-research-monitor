# 기록물 의사결정 팀 (Records Decision Team)

TradingAgents(29.9K⭐) 패턴을 기록관리 도메인에 적용한 토론 기반 의사결정 하네스입니다.
실제 기록관리 조직의 의사결정 구조를 6명의 에이전트로 모사합니다.

## TradingAgents 매핑

| TradingAgents (금융) | Records Decision Team (기록관리) |
|---------------------|-------------------------------|
| Fundamentals Analyst | **law-analyst** — 공공기록물법 기반 분석 |
| Sentiment Analyst | **context-analyst** — 기관 맥락/정책 분석 |
| News Analyst | **precedent-analyst** — 유사 사례/선례 분석 |
| Technical Analyst | **data-analyst** — 통계/메타데이터 기반 분석 |
| Bull/Bear Researchers | **preserve-advocate / dispose-advocate** — 보존 vs 폐기 토론 |
| Trader | → 오케스트레이터가 최종 보고서 작성 |
| Risk Manager | **risk-assessor** — 법적 리스크 + 정보공개 리스크 평가 |
| Portfolio Manager | → 교육센터장 (사람)에게 최종 승인 요청 |

## 에이전트 팀 (6명)

| 에이전트 | 역할 | 모델 |
|---------|------|------|
| law-analyst | 공공기록물법·시행령 기반 법적 분석 | Sonnet |
| context-analyst | 기관 정책·조직 맥락·업무 관련성 분석 | Sonnet |
| precedent-analyst | 유사 기록물 처리 선례·감사원 지적 사례 분석 | Sonnet |
| data-analyst | 통계·메타데이터·이용 빈도·참조 관계 분석 | Haiku |
| preserve-advocate | **보존 입장** — 보존 근거를 적극 주장 | Sonnet |
| dispose-advocate | **폐기 입장** — 폐기/이관 근거를 적극 주장 | Sonnet |

## 워크플로우 (TradingAgents 패턴)

```
기록물 의사결정 요청 (폐기/이관/재분류/보존기간 변경)
  │
  ▼
Phase 1: 분석 팀 (병렬)
  ├── law-analyst      → 법적 분석 보고서
  ├── context-analyst  → 맥락 분석 보고서
  ├── precedent-analyst → 선례 분석 보고서
  └── data-analyst     → 데이터 분석 보고서
  │
  ▼
Phase 2: 토론 (핵심 — TradingAgents의 Bull/Bear 토론)
  ├── preserve-advocate ← Phase 1 보고서 전체 수신
  │   → "이 기록물은 보존되어야 합니다. 근거: ..."
  │
  └── dispose-advocate ← Phase 1 보고서 전체 수신
      → "이 기록물은 폐기/이관이 적절합니다. 근거: ..."
  │
  ├── 1차 반박: preserve ↔ dispose 상호 반박
  └── 2차 반박: 최종 입장 정리
  │
  ▼
Phase 3: 리스크 평가
  └── risk-assessor ← Phase 1 + Phase 2 결과
      → 법적 리스크 / 정보공개 리스크 / 감사 리스크 평가
  │
  ▼
Phase 4: 최종 보고서
  └── 오케스트레이터가 종합 보고서 생성
      → 추천 결정 + 근거 + 리스크 + 토론 요약
      → 교육센터장에게 최종 승인 요청
```

## 에러 핸들링

| 상황 | 전략 |
|------|------|
| 분석 팀 1명 실패 | 나머지 3명 결과로 진행 (skip) |
| 토론에서 양측 동의 | 토론 단축, 바로 Phase 3 |
| 리스크 평가 "HIGH" | 자동 보존 결정 (안전 우선) |
| 분석 불충분 | retry (추가 데이터 요청) |

## 스케일 모드

| 모드 | 에이전트 | 용도 |
|------|---------|------|
| Full (6명) | 전체 + 2라운드 토론 | 영구/준영구 기록물 결정 |
| Standard (4명) | 분석 4명 (토론 생략) | 일반 보존기간 기록물 |
| Quick (2명) | law + data만 | 1년/3년 기록물 간이 결정 |

## 트리거

### Should-trigger
- "이 기록물 폐기해도 되나요?"
- "보존기간 재책정을 검토해주세요"
- "이관 대상 기록물을 평가해주세요"
- "기록물평가심의회 안건을 준비해주세요"

### NOT-trigger
- "기록물 분류해줘" → records-classification-team
- "법률 자문해줘" → legal-advisory-team

## Council Hub 토론 패턴 이식

### 실시간 투표 + 합의 도출
Council Hub의 12에이전트 토론 패턴을 의사결정 팀에 적용:

1. **독립 분석** (Phase 1) — 4명 분석가가 각자 보고서 작성
2. **의견 제시** (Phase 2-a) — preserve-advocate, dispose-advocate 각자 주장
3. **반박** (Phase 2-b) — 상대 주장에 대한 반박 1회
4. **투표** (Phase 3) — 6명 전원 투표 (보존/폐기/보류)
5. **합의 도출** (Phase 4) — 2/3 이상 동의 시 결정, 미달 시 추가 토론

### 투표 기록 축적
모든 투표 결과와 근거를 온톨로지 90_governance에 축적.
유사 기록물의 이전 투표 패턴을 핫패스로 참조하여
다음 의사결정을 가속합니다.
