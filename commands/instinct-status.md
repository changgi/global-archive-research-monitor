# /instinct-status — 학습된 인스턴트 목록

Continuous Learning 시스템이 학습한 인스턴트(instinct)의 목록과 신뢰도를 표시합니다.

## 사용법
```
/instinct-status
/instinct-status --domain legal
```

## 출력 예시
```
🧠 학습된 인스턴트 (5개)

  [0.90] always-rag-first       (legal)       — 법률 자문 시 RAG 검색 우선
  [0.85] test-before-deploy     (code-style)  — 배포 전 테스트 필수
  [0.70] use-fts5-search        (records)     — FTS5 전문검색 활용
  [0.65] korean-error-messages  (code-style)  — 에러 메시지 한글 사용
  [0.45] prefer-csv-export      (workflow)    — CSV 내보내기 선호
```
