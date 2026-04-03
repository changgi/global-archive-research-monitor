# /audit-export — 감사 로그 내보내기

활동 로그를 JSON, CSV, HTML 형식으로 내보냅니다.

## 사용법
```
/audit-export --format html [--from 2026-01-01] [--to 2026-03-31]
```

## 매개변수
- `--format`: json | csv | html (기본: json)
- `--from`: 시작 날짜
- `--to`: 종료 날짜
- `--actions`: 특정 액션 필터 (쉼표 구분)
