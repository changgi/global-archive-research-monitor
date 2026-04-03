# /batch-classify — 일괄 기록물 분류

CSV 파일에서 기록물 목록을 읽어 일괄 자동 분류합니다.

## 사용법
```
/batch-classify --file records.csv [--concurrency 5] [--save]
```

## CSV 형식
```csv
제목,설명,부서,생성자
2025년 운영보고서,연간 운영 실적,교육센터,교육팀
법률검토의견서,시행령 개정안 검토,법제팀,법제팀
```

## 매개변수
- `--file` (필수): CSV 파일 경로
- `--concurrency`: 동시 처리 수 (기본: 5)
- `--save`: 결과를 DB에 자동 저장
- `--retry`: 실패 시 재시도 (기본: 활성)
