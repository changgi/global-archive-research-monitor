# /checkpoint — 현재 상태 저장

검증 루프 실행 전 현재 코드 상태를 스냅샷으로 저장합니다.

## 사용법
```
/checkpoint
```

## 저장 내용
- Git 해시 (현재 커밋)
- 변경된 파일 목록 (staged + modified)
- 타임스탬프

## 이후 단계
```
/checkpoint  → 상태 저장
/verify      → 5단계 검증 실행
/eval        → 결과 판정 (A~F 등급)
```
