# 커맨드 참조 문서

> 16개 슬래시 커맨드 전체 참조. `.claude/commands/*.md`에 정의.

## 기록관리

### /classify
기록물 AI 자동 분류. 제목과 설명을 입력하면 8종 분류 + ISAD(G) 메타데이터 + 키워드를 생성합니다.
```
/classify "2026년 교육과정 운영보고서" --desc "AI 역량강화 교육 실적"
→ 분류: 일반문서, 보존기간: 10년, 신뢰도: 94.2%
```

### /legal
공공기록물법 RAG 법률 자문. 질의에 대해 관련 조항 3개 + AI 분석을 제공합니다.
```
/legal "비밀기록물 보존기간 만료 시 처리 절차"
→ 제32조(비밀기록물) + 제27조(폐기) + 시행령 제43조
```

### /research
NARA/TNA/NAK 멀티소스 아카이브 연구. AI가 검색 쿼리를 자동 생성합니다.
```
/research "Korean War armistice records" --sources NARA,TNA
```

### /retention
보존기간 산정 + 만료 스캔. 90일 이내 만료 예정 기록물을 DB에서 조회합니다.
```
/retention scan          # 만료 임박 목록
/retention assess <id>   # 특정 기록물 보존기간 재산정
```

### /evaluate
교육 만족도 통계 분석 + AI 개선안 도출.
```
/evaluate --course "2026-AI" --data survey.csv
```

### /batch-classify
data/inbox/ 폴더의 미분류 파일을 일괄 분류합니다.
```
/batch-classify         # 전체
/batch-classify --limit 10  # 10개만
```

## ECC 패턴

### /learn
현재 세션에서 패턴을 추출하여 continuous-learning에 관찰 보고합니다.

### /instinct-status
축적된 인스턴트(학습된 패턴) 목록을 표시합니다.

### /evolve
관찰 횟수 20회 이상인 인스턴트를 스킬 규칙으로 승격시킵니다.

### /checkpoint
현재 상태를 저장하여 나중에 복원할 수 있습니다.

### /verify
Build→Test→Lint→Security→Skills 5단계 검증을 실행합니다.

### /eval
최근 실행 결과에 대한 A~F 등급 평가를 수행합니다.

## 시스템

### /review
TypeScript/Node.js 코드 리뷰. 보안, 성능, 품질 체크. (읽기 전용)

### /audit-export
활동 로그를 CSV로 내보냅니다.

### /workflow
워크플로우 관리.
```
/workflow list           # 6종 목록
/workflow run morning-briefing  # 실행
/workflow toggle meeting-prep   # 활성/비활성
```

### /harness
하네스 팀 실행.
```
/harness classify        # 분류 팀 (5명)
/harness legal           # 법률 팀 (4명)
/harness research        # 연구 팀 (5명)
/harness decision        # 의사결정 팀 (6명, 토론)
```
