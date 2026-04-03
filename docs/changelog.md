# Changelog

## v3.2.1 (2026-03-30)

### 35차 유기적 보완 완료
- 738 files · 56,716 lines · 85 tech · 20 skills
- tsc 0 · 110 tests 100% · API 180 · scheduler 18
- AGENTS.md / INSTALL-GUIDE / README.md 수치 최신화
- docker-compose 3서비스 (records-ai + redis + litellm)
- Dockerfile Node 22 + sql.js fallback + healthcheck
- core-engines.test.ts 16 assertions 추가

### 32차 교차참조 역대 최고
- 9엔진 평균 13.8 파일 교차참조
- 약한 양방향 쌍 0개

### 27~31차 5대 품질 축 + 상호 개선
- measureQualityMetrics: 데이터품질/구조/정확도/알고리즘/인프라
- runQualityImprovementCycle: 임계값 미달 자동 개선
- runMutualImprovementCycle: 전 엔진 양방향 피드백
- runFullEvolutionOrchestrator: 3단 통합 진화

### 21~26차 Obsidian Vault 완전 통합
- 10폴더 자동 생성 · 6엔진 자동 기록 · 매일 동기화
- synologyToObsidian · harnessToObsidian · evolutionToObsidian
- pending-ingestion 매 1시간 자동 처리

### 17~20차 멀티모델 하네스 + 자동 리밋 폴백
- 8역할 모델 배정 (Opus/Sonnet/Codex/Kimi/Gemini/Qwen/Haiku)
- Claude→Gemini→Codex 리밋 0초 자동 전환
- selectModelByQuality 품질 기반 동적 모델 선택

### 13~16차 하네스 6패턴 + 자기 개선 루프
- Harness: Pipeline/Fan-out/Expert/Producer-Reviewer/Supervisor/Hierarchical
- runSelfImprovementCycle: 7단계 (관찰→계획→합의→실행→검증→학습→반복)
- runHarnessEvolution: Producer-Reviewer + Karpathy 라쳇 루프

### 9~12차 유기적 상호운용
- 모든 미호출 함수 API/내부 연결
- workflow YAML 자동 로드 · Agent Teams 양방향 패턴
- openapi.json 자동 생성 · .env.example 완비

## v2.0.0 (2026-03-27)
- 85 외부기술 · 20 AI 스킬 · 94 tests
- Windows 호환 (BAT/PS1/한글 깨짐 방지)
- requirements.txt + install-all 3종

## v1.0.0 (2026-03-23)
- 초기 릴리스 · 53 기술 · 443 files
