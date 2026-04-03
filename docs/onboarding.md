# 신규 온보딩 가이드

> 처음 이 프로젝트를 접하는 분을 위한 단계별 안내

## 1단계: 환경 설정 (5분)

```bash
# 필수 요건 확인
node -v    # v20 이상
npm -v     # 9 이상

# Windows
setup.bat  # 더블클릭 → npm install + DB 초기화 + 스킬 검증

# Linux/Mac
npm install && bash scripts/setup.sh
```

## 2단계: 서버 시작 (1분)

```bash
start.bat           # Windows
npm run dev          # Linux/Mac
docker-compose up -d # Docker
```

브라우저에서 http://localhost:3200/api/docs 열기 → Swagger UI 확인

## 3단계: 첫 번째 명령 실행 (1분)

```bash
# 시스템 상태 확인
cli.bat status

# 기록물 분류 해보기
cli.bat classify --title "교육과정 운영 보고서" --desc "2026년 운영 실적"

# 법률 자문 해보기
cli.bat legal "비밀기록물 해제 절차는?"
```

## 4단계: 프로젝트 구조 이해 (10분)

읽어야 할 파일 (순서대로):
1. `README.md` — 전체 개요
2. `CLAUDE.md` — Claude Code 사용 시 프로젝트 메모리
3. `docs/architecture.md` — 아키텍처 설계
4. `docs/user-manual.md` — 10챕터 종합 매뉴얼

## 5단계: 핵심 개념 이해

### 스킬 (19종)
`skills/*/SKILL.md` — AI가 특정 작업을 수행하는 방법을 정의한 Markdown 파일.
스킬은 자동으로 로딩되며 자연어 매칭으로 호출됩니다.

### 워크플로우 (6종)
`tools/workflow-engine.ts` — 여러 스킬을 순차 실행하는 자동화 파이프라인.
스케줄 기반 자동 실행 또는 수동 트리거.

### 하네스 (4팀 20명)
`harnesses/*/` — 4~6명의 전문가 에이전트가 병렬+순차로 협력하는 팀.
TradingAgents 토론 패턴 포함.

### 온톨로지 (10레이어)
`data/ontology/` — 모든 스킬 실행 결과가 자동으로 축적되는 지식 그래프.
시간이 지날수록 복리로 성장.

## 6단계: 일상 사용

```bash
# 매일 아침 (자동)
# → morning-briefing 워크플로우가 Telegram으로 브리핑 발송

# 파일 분류
copy "문서.pdf" data/inbox/
cli.bat classify --batch data/inbox/

# 법률 질문
cli.bat legal "전자기록물 보존 의무"

# 교육 평가
cli.bat chat "2026 AI 과정 평가 결과를 분석해줘"
```

## 문제 해결

| 문제 | 해결 |
|------|------|
| 서버 미시작 | `node -v` (v20+), `netstat -ano \| findstr 3200` |
| 한글 깨짐 | `chcp 65001` (BAT에 이미 포함) |
| 스킬 매칭 안됨 | `cli.bat status`로 스킬 로딩 확인 |
| MarkItDown 실패 | `pip install markitdown[all]` |
