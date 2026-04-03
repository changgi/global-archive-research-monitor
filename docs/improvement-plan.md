# 개선 로드맵

## Phase 1: 프로덕션 안정화 (1~2주)

### 핵심 3개 스킬 실배포
records-classifier, legal-advisor, retention-scheduler를 실제 교육센터 서버에 배포.
- ANTHROPIC_API_KEY 설정
- SQLite → PostgreSQL 마이그레이션
- PM2 프로세스 관리
- Nginx 리버스 프록시

### 테스트 강화
- E2E 테스트 실제 서버 대상 실행
- 분류 정확도 벤치마크 (100건 샘플)
- RAG 법률 검색 정확도 측정

## Phase 2: 워크플로우 활성화 (3~4주)

### morning-briefing 실가동
- Telegram 봇 설정 + 매일 07:00 자동 발송
- 보존기간 만료 스캔 실DB 연동

### overnight-classify 실가동
- data/inbox/ 폴더 감시 (chokidar)
- 분류 결과 Telegram 알림

## Phase 3: 교육 통합 (5~8주)

### 교육과정에서 활용
- 수강생들이 직접 CLI로 기록물 분류 실습
- 평가 결과를 training-evaluator로 자동 분석
- 마케팅 파이프라인으로 다음 기수 홍보 자산 자동 생성

### 온톨로지 축적 시작
- 실제 교육 데이터로 온톨로지 노트 축적
- 3개월 후 건강 점수 80+ 목표

## Phase 4: 고급 기능 (9~12주)

### voice-narrator 실배포
- Qwen3-TTS 서버 설치 (GPU 필요)
- 교육 비디오 나레이션 자동 생성

### 자율 연구 실가동
- auto-research 밤새 100건 실험
- NARA/TNA 실제 API 연동

### 하네스 팀 활성화
- records-decision-team 폐기 의사결정 실사용
