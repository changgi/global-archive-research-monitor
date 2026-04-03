# 하네스 팀 참조 문서

> 4개 에이전트 팀(20명) 전체 참조.

## records-classification-team (5명)

기록물 분류를 5명이 병렬로 분석하여 품질을 높입니다.

| 에이전트 | 역할 | 모델 |
|---------|------|------|
| classifier | 기록물 유형 분류 (8종) | Sonnet |
| metadata | ISAD(G) 메타데이터 생성 | Haiku |
| retention | 시행령 별표1 보존기간 산정 | Haiku |
| keyword | 키워드 추출 (TF-IDF + AI) | Haiku |
| qa | 품질 검증 (신뢰도 80% 미만 재분류) | Sonnet |

실행: `/harness classify` 또는 `POST /api/hub/run {"query":"분류 팀 실행"}`

## legal-advisory-team (4명)

IRAC(Issue-Rule-Application-Conclusion) 프레임워크로 법률 분석.

| 에이전트 | 역할 | 모델 |
|---------|------|------|
| rag-searcher | TF-IDF 벡터 검색으로 관련 조항 추출 | Haiku |
| analyst | IRAC 분석 수행 | Sonnet |
| precedent | 유사 판례/행정해석 검색 | Sonnet |
| reviewer | 최종 검토 + 실무 적용 가이드 | Opus |

실행: `/harness legal`

## archive-research-team (5명)

NARA/TNA/NAK를 병렬 검색하여 통합 보고서 작성.

| 에이전트 | 역할 | 모델 |
|---------|------|------|
| nara | 미국 국립문서기록관리청 검색 | Sonnet |
| tna | 영국 국립기록보존소 검색 | Sonnet |
| nak | 국가기록원 검색 | Sonnet |
| synthesizer | 3개소 결과 통합 분석 | Opus |
| bibliography | 참고문헌 목록 생성 (시카고 양식) | Haiku |

실행: `/harness research`

## records-decision-team (6명, TradingAgents 토론)

기록물 폐기/이관 의사결정을 토론 기반으로 수행합니다.

| 에이전트 | 역할 | 모델 |
|---------|------|------|
| law-analyst | 법적 요건 분석 | Sonnet |
| context-analyst | 업무 맥락 분석 | Sonnet |
| precedent-analyst | 유사 사례 검색 | Sonnet |
| data-analyst | 통계 데이터 분석 | Haiku |
| preserve-advocate | **보존 옹호자** (토론) | Opus |
| dispose-advocate | **폐기 옹호자** (토론) | Opus |

토론 프로세스:
1. Phase 1 (병렬): 4명 분석가가 각자 보고서 작성
2. Phase 2 (토론 2라운드): preserve ↔ dispose 공개 토론
3. Phase 3: 리스크 평가 (HIGH면 자동 보존)
4. Phase 4: 최종 보고서 → 체크포인트 (사람 승인 필요)

실행: `/harness decision`
