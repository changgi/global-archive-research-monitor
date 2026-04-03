---
name: retention-scheduler
description: 시행령 별표1 기반 보존기간 자동 산정 및 만료 스캔 스킬. 기록물의 분류 결과를 받아 보존기간을 산정하고, 90일 이내 만료 예정 기록물을 DB에서 스캔하여 이관/폐기 워크플로우를 트리거합니다.
version: 1.0.0
triggers:
  - 보존
  - 보존기간
  - 이관
  - 폐기
  - retention
  - 만료
  - 기산일
---

# 보존기간 산정 (Retention Scheduler)

시행령 별표1에 따른 보존기간 자동 산정 + 만료 기록물 스캔 스킬.

## 핵심 기능

### 보존기간 산정
기록물 분류 결과(records-classifier)를 입력받아 시행령 별표1 기준으로 보존기간을 자동 산정합니다.

| 보존기간 | 대상 기록물 (별표1) |
|---------|----------------|
| 영구 | 조직의 설립·폐지, 주요 정책 결정 |
| 준영구 | 인사, 예산·결산, 감사 |
| 30년 | 주요 업무계획, 대외 협정 |
| 10년 | 일반 업무 보고서, 교육·훈련 |
| 5년 | 일상적 업무 문서 |
| 3년 | 단순 통보, 경미한 사안 |
| 1년 | 임시적 자료, 참고 문서 |

### 만료 스캔
SQLite DB에서 90일 이내 보존기간 만료 예정 기록물을 자동 조회합니다.
```sql
SELECT id, title, retention_period, created_at,
  date(created_at, '+' || retention_period || ' years') AS expires_at
FROM records
WHERE expires_at <= date('now', '+90 days')
ORDER BY expires_at ASC
```

### 기산일 규칙
- 기산일: 기록물 생산연도 다음 해 1월 1일
- 만료일: 기산일 + 보존기간
- 예) 2026년 생산, 10년 보존 → 기산일 2027-01-01, 만료일 2036-12-31

## 연동 스킬
- `records-classifier` → **입력**: 분류 결과로 보존기간 산정
- `legal-advisor` → **보강**: 보존기간의 법적 근거 확인
- `ontology-map` ← **출력**: 보존기간 산정 결과를 50_project에 저장

## 워크플로우
- `morning-briefing` — 매일 07:00 만료 임박 기록물 리포트
- `overnight-classify` — 분류 후 보존기간 자동 산정
