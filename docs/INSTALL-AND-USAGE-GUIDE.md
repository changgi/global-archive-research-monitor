# Records AI Agent Workspace — 전체 설치 및 사용 가이드

> 국가기록원 기록관리교육센터용 AI 에이전트 워크스페이스
> 738파일 · 56,716줄 · 85 외부기술 · 20 AI 스킬 · 180 API

---

## 목차

1. [시스템 요구사항](#1-시스템-요구사항)
2. [기본 설치](#2-기본-설치)
3. [외부기술 자동 설치](#3-외부기술-자동-설치)
4. [환경변수 설정](#4-환경변수-설정)
5. [서버 실행](#5-서버-실행)
6. [API 사용법](#6-api-사용법)
7. [20개 AI 스킬 사용법](#7-20개-ai-스킬-사용법)
8. [에이전트 패턴 사용법](#8-에이전트-패턴-사용법)
9. [스케줄러 & 워크플로우](#9-스케줄러--워크플로우)
10. [교육센터 실전 시나리오](#10-교육센터-실전-시나리오)
11. [프로덕션 배포](#11-프로덕션-배포)
12. [문제 해결](#12-문제-해결)

---

## 1. 시스템 요구사항

### 필수

| 항목 | 최소 버전 | 확인 명령 |
|------|----------|----------|
| Node.js | 18+ | `node -v` |
| npm | 9+ | `npm -v` |
| Git | 2.30+ | `git --version` |

### 권장 (전체 기능 사용 시)

| 항목 | 용도 | 설치 |
|------|------|------|
| Python 3.9+ | PIP 패키지, LiteLLM, Gov-chat-bot | `python --version` |
| Docker Desktop | LiteLLM 프록시, Gov-chat-bot | [docs.docker.com](https://docs.docker.com) |
| Go 1.21+ | termaid, hf-mount | `go version` |
| Rust/Cargo | rustunnel | `cargo --version` |

### 운영체제

| OS | 지원 | 비고 |
|---|------|------|
| Windows 11 | ✅ | CMD/PowerShell/WSL2 모두 지원 |
| macOS | ✅ | Apple Silicon + Intel |
| Linux (Ubuntu 22+) | ✅ | 프로덕션 권장 |

---

## 2. 기본 설치

### 2-1. 저장소 클론 & NPM 설치

```bash
# 1) 클론
git clone <repo-url>
cd records-ai-workspace

# 2) NPM 패키지 설치
npm install

# 3) 환경변수 파일 생성
cp .env.example .env
```

### 2-2. Windows 한글 깨짐 방지

Windows에서 터미널 한글이 깨지는 경우:

```cmd
:: CMD
chcp 65001

:: PowerShell
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
```

> 서버 실행 시 자동으로 `win-utf8.ts` 모듈이 한글 깨짐을 방지합니다.

### 2-3. 타입 체크 & 테스트

```bash
# 타입 체크 (0 errors 확인)
npm run typecheck

# 테스트 실행 (110 tests 100% 확인)
npm test
```

---

## 3. 외부기술 자동 설치

74개 외부 기술을 한 번에 설치합니다.

### 3-1. 전체 설치 (권장)

```bash
# Linux/macOS
npm run install:tech

# Windows CMD
npm run install:tech:win

# Windows PowerShell
npm run install:tech:ps1
```

### 3-2. 선택 설치

```bash
npm run install:tech:npm      # NPM 패키지만 (5개)
npm run install:tech:skills   # 에이전트 스킬만 (8개 git clone)
npm run install:tech:docker   # Docker 서비스만 (LiteLLM)
npm run install:tech:report   # 설치 상태 확인
```

### 3-3. 직접 실행

```bash
# Linux/macOS
./scripts/install-external-tech.sh all
./scripts/install-external-tech.sh npm
./scripts/install-external-tech.sh skills

# Windows CMD
scripts\install-external-tech.bat all

# Windows PowerShell
.\scripts\install-external-tech.ps1 -Mode all
.\scripts\install-external-tech.ps1 -Mode report
```

### 3-4. 설치되는 기술 분류

| 유형 | 수량 | 예시 |
|------|------|------|
| NPM 패키지 | 5개 | @openai/codex-sdk, @anthropic-ai/agent-sdk |
| PIP 패키지 | 7개 | litellm, browser-use, chromadb |
| 바이너리 | 5개 | hf-mount, termaid, codex CLI |
| 스킬 clone | 8개 | claude-scientific-skills, pm-skills |
| Docker | 1개 | LiteLLM 프록시 |
| 참조만 | 48개 | TurboQuant, RLCF (패턴/아키텍처만 적용) |

---

## 4. 환경변수 설정

`.env` 파일을 편집합니다:

```env
# ─── 필수 ───
ANTHROPIC_API_KEY=sk-ant-...       # Claude API 키 (필수)

# ─── 권장 ───
OPENAI_API_KEY=sk-...              # LiteLLM 폴백용
LITELLM_PROXY_URL=http://localhost:4000

# ─── 채널 알림 ───
TELEGRAM_BOT_TOKEN=                # 데일리 브리핑
TELEGRAM_CHAT_ID=
DISCORD_WEBHOOK_URL=
KAKAO_API_KEY=                     # Gov-chat-bot
SMS_API_KEY=

# ─── 데이터 ───
DATABASE_URL=                      # PostgreSQL (없으면 SQLite)
REDIS_URL=redis://localhost:6379

# ─── AI/ML ───
HF_TOKEN=                         # HuggingFace 파인튜닝
NARA_API_KEY=                     # NARA Catalog API

# ─── 보안 ───
JWT_SECRET=your-secret-key
ALLOWED_ORIGINS=http://localhost:3200
GOOGLE_WORKSPACE_CLI_SANITIZE_MODE=block
```

> 최소 `ANTHROPIC_API_KEY`만 설정하면 핵심 기능을 사용할 수 있습니다.

---

## 5. 서버 실행

### 5-1. 개발 모드

```bash
npm run dev
# → http://localhost:3200
# → Swagger UI: http://localhost:3200/api/docs
```

### 5-2. 프로덕션 모드

```bash
npm run build
npm start
```

### 5-3. 서버 시작 시 자동 실행

서버가 시작되면 다음이 자동으로 실행됩니다:

1. SQLite 데이터베이스 초기화
2. 20개 AI 스킬 로드
3. 35+ 기술 seed 함수 실행 (74개 기술 지식 등록)
4. 벡터 검색 인덱스 초기화
5. 9개 워크플로우 YAML 자동 로드
6. 10개 스케줄러 작업 시작
7. 보안 미들웨어 등록 (rateLimiter, securityHeaders 등)

### 5-4. 헬스 체크

```bash
curl http://localhost:3200/health
# → {"status":"ok","version":"1.0.0","skills":[...],"uptime":...}
```

---

## 6. API 사용법

### 6-1. API 문서

- Swagger UI: `http://localhost:3200/api/docs/openapi.json`
- 총 124개 엔드포인트 (openapi.json 119 paths)

### 6-2. 인증

```bash
# 1) 로그인
curl -X POST http://localhost:3200/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin"}'
# → {"token":"eyJ..."}

# 2) 인증된 요청
curl http://localhost:3200/api/records \
  -H "Authorization: Bearer eyJ..."
```

### 6-3. 핵심 API

```bash
# 기록물 검색
GET  /api/records?q=보존기간&limit=20

# AI 스킬 실행
POST /api/skills/run
  {"skill":"records-classifier","input":"문서 분류해주세요"}

# 에이전트 Subagent 생성
POST /api/hub/swarm/spawn
  {"role":"researcher","task":"보존기간 연구"}

# Agent Teams 팀 구성
POST /api/hub/team/spawn
  {"tasks":[...],"teammates":[...]}

# 온톨로지 사실 검색
GET  /api/hub/ontology/query?q=보존기간

# 복리 학습 상태
GET  /api/hub/compound/report

# 자기진화 사이클 실행
POST /api/hub/evolution/cycle

# RLCF taste 평가
POST /api/hub/taste/evaluate
  {"description":"AI 보존기간 산정","domain":"기록관리","novelty":8}

# 시스템 상호운용 상태
GET  /api/hub/interop/status

# 채널 전송
POST /api/hub/channels/telegram  {"message":"테스트"}
POST /api/hub/channels/kakao     {"message":"테스트"}

# 워크플로우 목록
GET  /api/hub/workflows/loaded

# 가드레일 테스트
POST /api/hub/guardrail/input  {"input":"주민등록번호 123456-1234567"}
```

---

## 7. 20개 AI 스킬 사용법

### 7-1. 스킬 목록

| # | 스킬 | 용도 |
|---|------|------|
| 1 | records-classifier | 기록물 자동 분류 |
| 2 | retention-calculator | 보존기간 자동 산정 |
| 3 | legal-chatbot | 공공기록물법 상담 |
| 4 | metadata-generator | 메타데이터 자동 생성 |
| 5 | archive-researcher | 아카이브 연구 지원 |
| 6 | training-evaluator | 교육 평가 자동화 |
| 7 | document-summarizer | 문서 요약 |
| 8 | compliance-checker | 법규 준수 점검 |
| 9 | report-generator | 보고서 자동 생성 |
| 10 | data-visualizer | 데이터 시각화 |
| 11 | auto-research | 자동 연구 (AI Scientist 패턴) |
| 12 | workflow-manager | 워크플로우 관리 |
| 13 | quality-auditor | 품질 감사 |
| 14 | knowledge-graph | 지식 그래프 구축 |
| 15 | translation | 다국어 번역 |
| 16 | ocr-processor | OCR 문서 처리 |
| 17 | email-drafter | 이메일 초안 작성 |
| 18 | meeting-summarizer | 회의록 요약 |
| 19 | schedule-optimizer | 일정 최적화 |
| 20 | feedback-analyzer | 피드백 분석 |

### 7-2. 스킬 실행

```bash
# API로 실행
curl -X POST http://localhost:3200/api/skills/run \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"skill":"legal-chatbot","input":"보존기간 5년이 경과한 기록물은 어떻게 처리하나요?"}'
```

---

## 8. 에이전트 패턴 사용법

### 8-1. Subagents (단방향 병렬)

```bash
# 서브에이전트 생성
curl -X POST http://localhost:3200/api/hub/swarm/spawn \
  -d '{"role":"researcher","task":"보존기간 관련 논문 검색"}'

# 상태 확인
curl http://localhost:3200/api/hub/swarm/status
```

### 8-2. Agent Teams (양방향 협력)

```bash
# 1) 팀 구성
curl -X POST http://localhost:3200/api/hub/team/spawn \
  -d '{
    "tasks": [
      {"description":"수강생 니즈 조사","priority":9},
      {"description":"커리큘럼 설계","priority":8},
      {"description":"교재 작성","priority":7}
    ],
    "teammates": [
      {"name":"researcher","specialties":["조사","분석"]},
      {"name":"designer","specialties":["커리큘럼","설계"]},
      {"name":"writer","specialties":["문서","교재"]}
    ]
  }'

# 2) 작업 클레임
curl -X POST http://localhost:3200/api/hub/team/claim \
  -d '{"teammateId":"tm-researcher"}'

# 3) 팀원 간 통신
curl -X POST http://localhost:3200/api/hub/team/communicate \
  -d '{"from":"tm-researcher","to":"tm-designer","message":"수강생 70%가 실습 중심 원함"}'

# 4) 팀 상태 확인
curl http://localhost:3200/api/hub/team/status
```

---

## 9. 스케줄러 & 워크플로우

### 9-1. 10개 자동 스케줄러

| 주기 | 작업 | 설명 |
|------|------|------|
| 매 3시간 | content-ingestion | 대기 콘텐츠 자동 처리 |
| 매 4시간 | proactive-task | 7종 작업 자동 생성 (RLCF taste 필터) |
| 매 6시간 | compound-learning | 복리 학습 사이클 |
| 매일 02:00 | tech-synergy | 74기술 비교 + xMemory 재구조화 |
| 매일 08:30 | daily-briefing | Telegram/Kakao 브리핑 |
| 매 12시간 | self-evolution | 규칙 승격 + 재추출 + Memory Decay |
| 매 12시간 | vector-reindex | 벡터 인덱스 재구축 |
| 매 24시간 | log-cleanup | 로그 정리 |
| 매 24시간 | health-check | 온톨로지 건강 점검 |
| 매주 월 | weekly-team-tasks | Agent Teams 주간 작업 생성 |

### 9-2. 9개 워크플로우

```bash
# 로드된 워크플로우 확인
curl http://localhost:3200/api/hub/workflows/loaded

# 특정 워크플로우 상세
curl http://localhost:3200/api/hub/workflows/tech-integrated-research
```

| 워크플로우 | 트리거 | 용도 |
|-----------|--------|------|
| daily-health-check | daily | 시스템 건강 점검 |
| overnight-classify | midnight | 야간 자동 분류 |
| document-full-pipeline | manual | 문서 전체 파이프라인 |
| receipt-to-classified | manual | 접수→분류 자동화 |
| research-to-report | manual | 연구→보고서 자동화 |
| education-feedback | manual | 교육 피드백 분석 |
| tech-integrated-research | manual | 74기술 협력 연구 |
| education-pm-lifecycle | quarterly | PM 교육과정 라이프사이클 |
| agent-team-research | manual | Agent Teams 협업 연구 |

---

## 10. 교육센터 실전 시나리오

### 시나리오 1: 기록관리 법률 상담 챗봇

```bash
# 1) 법률 문서 업로드 (RAG)
curl -X POST http://localhost:3200/api/hub/content/ingest-webpage \
  -d '{"url":"https://law.go.kr/...","html":"...","metadata":{"type":"legal"}}'

# 2) 질문
curl -X POST http://localhost:3200/api/skills/run \
  -d '{"skill":"legal-chatbot","input":"보존기간 30년인 기록물의 폐기 절차는?"}'
```

### 시나리오 2: 교육과정 설계 (PM Skills)

```bash
# 1) 수강생 니즈 발견
POST /api/skills/run {"skill":"auto-research","input":"/discover 2027년 교육 수요"}

# 2) 커리큘럼 PRD 작성
POST /api/skills/run {"skill":"report-generator","input":"/write-prd AI 기록관리 5기"}

# 3) 론칭 계획
POST /api/skills/run {"skill":"schedule-optimizer","input":"/plan-launch 2027년 3월"}
```

### 시나리오 3: AI 연구 자동화

```bash
# Feynman + AI Scientist + RLCF 통합
POST /api/skills/run
  {"skill":"auto-research","input":"보존기간 AI 자동 산정 연구 수행"}

# → Feynman deepresearch (문헌 검색)
# → AI Scientist (실험 설계/실행)
# → RLCF Judge (연구 영향력 평가)
# → 결과 → ontology 축적 → 복리 학습
```

---

## 11. 프로덕션 배포

### 11-1. Docker Compose

```bash
docker-compose up -d
```

### 11-2. PM2 배포

```bash
npm run build
pm2 start dist/src/index.js --name records-ai
pm2 save
```

### 11-3. Nginx 리버스 프록시

```nginx
server {
    listen 80;
    server_name records-ai.example.com;
    location / {
        proxy_pass http://127.0.0.1:3200;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

### 11-4. Rustunnel (NAT 뒤 터널)

```bash
rustunnel --local 3200 --remote records-ai.example.com:443
```

---

## 12. 문제 해결

### 한글 깨짐 (Windows)

```cmd
chcp 65001
:: 또는 PowerShell에서
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
```

### tsc 에러

```bash
npm run typecheck
# 0 errors 확인
```

### 테스트 실패

```bash
npm test
# 110 tests 100% pass 확인
```

### API 키 미설정

```bash
# .env 파일 확인
cat .env | grep ANTHROPIC_API_KEY
# 빈 값이면 Claude API 키 설정 필요
```

### 스킬 로드 실패

```bash
# 스킬 디렉토리 확인
ls skills/*/SKILL.md
# 22개 SKILL.md 파일 확인
```

### 외부기술 설치 상태

```bash
npm run install:tech:report
```

---

## 부록: 74개 외부기술 전체 목록

| # | 기술 | 카테고리 | 비고 |
|---|------|---------|------|
| 1-38 | (이전 세션) | 다양 | ECC, MarkItDown, browser-use 등 |
| 39 | Rustunnel | 터널링 | NAT 뒤 보안 터널 |
| 40 | awesome-tunneling | 참조 | 터널링 도구 비교 |
| 41 | Macro-Pulse | 브리핑 | Telegram 데일리 브리핑 |
| 42 | Frontend Playbook | 디자인 | OpenAI 15 하드 룰 |
| 43 | Lukuku Design | 디자인 | Builder-first |
| 44 | Flash-MoE | 최적화 | Trust the OS 페이지 캐시 |
| 45 | blog.gatslee | 참조 | AI 엔지니어링 블로그 |
| 46 | Pascal Editor | 프론트엔드 | Zustand 3-store |
| 47 | Grok CLI | 도구 | Telegram 원격 제어 |
| 48 | AI Engineering Toolkit | 참조 | 도구 큐레이션 |
| 49 | Vercel Emulate | 테스트 | 오프라인 API 에뮬레이션 |
| 50 | gws CLI | 통합 | Google Workspace |
| 51 | claude-backup-manager | 도구 | ~/.claude 백업 |
| 52 | termaid | 시각화 | 터미널 Mermaid |
| 53 | Claude Skills 25 | 스킬 | Superpowers 96K⭐ |
| 54 | Scientific Skills | 스킬 | 170+ 과학 스킬, 7.8K⭐ |
| 55 | Feynman | 연구 | 멀티에이전트 연구 |
| 56 | AI Scientist | 연구 | Nature 게재 자동화 |
| 57 | Korean Research DBs | 연구 | KCI/DBpia/RISS/국회도서관 |
| 58 | Memento-Skills | 프레임워크 | 자기 진화 에이전트 |
| 59 | ProofShot | 테스트 | 시각적 검증 CLI |
| 60 | Gov-chat-bot | 챗봇 | 카카오톡 AI 챗봇 |
| 61 | xMemory | 메모리 | 4계층, 토큰 48% 절감 |
| 62 | NotebookLM Importer | 도구 | 웹→NotebookLM |
| 63 | MCP 비교표 | 참조 | MCP 서버 비교 |
| 64 | LiteLLM | 게이트웨이 | 100+ LLM 통합, 20K⭐ |
| 65 | Aimighty | 도구 | Self-hosted Codex |
| 66 | NvidiaAIStudio | 인프라 | GPU 로컬 AI |
| 67 | hf-mount | 인프라 | HF Hub FUSE 마운트 |
| 68 | PM Skills | 스킬 | 65 PM 스킬, 5.7K⭐ |
| 69 | Codex SDK | SDK | OpenAI Codex 제어 |
| 70 | Claude Agent SDK | SDK | Anthropic 공식 |
| 71 | Memory Decay | 메모리 | Ebbinghaus 감쇠 |
| 72 | RLCF Scientific Taste | 연구 | 과학적 취향 학습 |
| 73 | JHU Agentic AI | 교육 | 16주 벤치마크 |
| 74 | TurboQuant | 최적화 | KV 캐시 6x 압축 |

---

*이 문서는 Records AI Agent Workspace v2.0에 대한 전체 가이드입니다.*
*최종 업데이트: 2026년 3월*

---

## 부록: Windows 설치 문제 해결

### better-sqlite3 빌드 실패

Windows에서 `npm install` 시 better-sqlite3 빌드 에러가 발생하면:

**방법 1: 그냥 무시 (권장)**

better-sqlite3가 없어도 sql.js (순수 JS)로 자동 폴백됩니다.

```cmd
npm install --ignore-scripts
npm install sql.js
npm run dev
```

**방법 2: Visual Studio Build Tools 설치**

```cmd
:: 관리자 권한 PowerShell에서
npm install --global windows-build-tools

:: 또는 직접 설치
:: https://visualstudio.microsoft.com/visual-cpp-build-tools/
:: "Desktop development with C++" 워크로드 선택

:: 설치 후 다시
npm install
```

**방법 3: Node.js LTS 사용**

Node.js 24는 최신이라 prebuilt 바이너리가 없을 수 있습니다.

```cmd
:: Node.js 22 LTS 사용 권장
nvm install 22
nvm use 22
npm install
```

### EPERM 에러 (파일 잠금)

```cmd
:: 관리자 권한으로 CMD 실행
:: 또는 node_modules 삭제 후 재시도
rd /s /q node_modules
npm install
```

### 경로에 공백 포함

Windows 사용자 이름에 공백이 있으면 문제가 발생할 수 있습니다.

```cmd
:: 공백 없는 경로로 이동
mkdir C:\projects
xcopy /e /i "C:\Users\Windows11 K\Downloads\records-ai-workspace" C:\projects\records-ai
cd C:\projects\records-ai
npm install
```

## 부록: 75~85번 외부기술 (이번 세션 추가)

| # | Technology | Category |
|---|-----------|----------|
| 75 | Karpathy autoresearch (60K stars) | Research |
| 76 | SuperMemory | Memory |
| 77 | Marker (PDF→Markdown) | Document |
| 78 | Paper2Any | Document |
| 79 | MCP for Beginners (Microsoft) | Education |
| 80 | AgentScope (pip install) | Framework |
| 81 | AutoResearchClaw (Korean ASR) | Research |
| 82 | LeWorldModel (JEPA, 48x faster) | Research |
| 83 | Cognitive Surrender (AI Ethics) | Research |
| 84 | Context-1 Data Gen (10x faster, 25x cheaper) | Search |
| 85 | Harness (6 patterns, +60% quality) | Framework |
