---
name: classification-orchestrator
description: 기록물 분류 팀의 워크플로우를 조율하는 오케스트레이터. 의존성 DAG에 따라 에이전트를 순서대로 실행하고, 에러 핸들링과 결과 병합을 수행합니다.
version: 1.0.0
---

# Classification Orchestrator

## 실행 순서 (의존성 DAG)

```
Phase 1 (병렬):
  ├── classifier → 분류 결과
  ├── keyword-extractor → 키워드
  └── retention-assessor → 보존기간

Phase 2 (의존):
  └── metadata-generator ← Phase 1 전체 결과

Phase 3 (검증):
  └── qa-reviewer ← Phase 2 결과
```

## 에러 핸들링 전략

| 에러 유형 | 전략 | 최대 재시도 |
|----------|------|-----------|
| classifier 실패 | retry (추가 컨텍스트) | 2회 |
| keyword 추출 실패 | skip (제목에서 추출) | 1회 |
| retention 실패 | fallback ("5년" 기본값) | 1회 |
| metadata 실패 | retry (누락 필드만) | 2회 |
| qa 검증 실패 | 수동 검토 플래그 | 0회 |

## 스케일 모드

### Full Pipeline (5 에이전트)
모든 에이전트 순서대로 실행. 프로덕션 권장.

### Reduced (3 에이전트)
classifier + retention-assessor + qa-reviewer만 실행.
메타데이터는 classifier 결과에서 자동 추론.

### Single Agent
classifier만 실행. 간단한 분류 목적.

## 테스트 시나리오

### Normal
- 입력: "2026년 AI 기록관리 역량강화 과정 결과보고서"
- 기대: 일반문서, 10년, 키워드 5+개, ISAD(G) 완전

### Existing File
- 입력: 이미 분류된 기록물 ID
- 기대: 기존 분류와 비교, 변경 사항만 업데이트

### Error
- 입력: 빈 문자열
- 기대: 유효성 검사 실패, 에러 메시지 반환
