---
name: verification-loop
description: 코드 품질 검증 루프 스킬. checkpoint → verify → eval 파이프라인으로 빌드, 테스트, 린트, 타입체크, 보안 검사를 연속 실행하고 통과/실패를 판정합니다.
version: 1.0.0
triggers:
  - 검증
  - verify
  - checkpoint
  - eval
  - 품질 검사
  - quality gate
---

# Verification Loop

ECC의 Verification Loop 패턴을 기록관리 도메인에 맞게 구현한 스킬입니다.

## 파이프라인

```
/checkpoint → 현재 상태 저장 (스냅샷)
     ↓
/verify → 5단계 검증 실행
     ↓
  ① Build (tsc)
  ② Test (vitest)
  ③ Lint (eslint)
  ④ Security (secret detection)
  ⑤ Domain Rules (기록관리 규칙 준수)
     ↓
/eval → 결과 평가 + pass/fail 판정
```

## 검증 기준

| 검사 | 통과 기준 |
|------|---------|
| Build | 에러 0개 |
| Test | 통과율 100%, 커버리지 80%+ |
| Lint | 에러 0개 (경고는 허용) |
| Security | critical 0개 |
| Domain | 기록관리 규칙 위반 0개 |

## Related Skills & Pipelines
- `strategic-compact` ← **강화**: 검증 완료 후 컴팩트 제안
- **모든 스킬** → **품질 보증**: 스킬 실행 결과의 품질을 검증
- `middleware/verify_before_commit` ← 커밋 전 자동 트리거
