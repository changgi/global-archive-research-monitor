# 아키텍처 설계 문서

> Records AI Agent Workspace v1.0.0
> 최종 업데이트: 2026-03-23

## 1. 시스템 개요

```
┌─────────────────────────────────────────────────────────────┐
│                      사용자 인터페이스                        │
│  CLI (cli.bat)  │  REST API  │  Telegram  │  Discord        │
└────────┬────────┴─────┬──────┴─────┬──────┴────┬────────────┘
         │              │            │           │
         ▼              ▼            ▼           ▼
┌─────────────────────────────────────────────────────────────┐
│                  Skill Hub (tools/skill-hub.ts)              │
│  5단계 스마트 라우팅: Discovery → Workflow → Harness →       │
│                        Pipeline → Single Skill               │
└────────┬────────┬──────┬──────┬───────┬─────────────────────┘
         │        │      │      │       │
         ▼        ▼      ▼      ▼       ▼
┌────────┐ ┌──────┐ ┌────┐ ┌─────┐ ┌──────────┐
│19 Skills│ │6 WF  │ │6 PL│ │4 HN │ │9 Tools   │
│(skills/)│ │(wf-  │ │(sk-│ │(harn│ │(tools/)  │
│         │ │engine│ │orch│ │esses│ │          │
└────┬────┘ └──┬───┘ └──┬─┘ └──┬──┘ └────┬─────┘
     │         │        │      │          │
     ▼         ▼        ▼      ▼          ▼
┌─────────────────────────────────────────────────────────────┐
│              Middleware Engine (7개 미들웨어)                 │
│  channel_msg │ confidence │ legal │ safety │ verify │ log  │
│                        │ auto_ontology_accumulate           │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────┐
│            Ontology (data/ontology/ 10 레이어)               │
│  00_inbox → 10_atlas → 20_framework → 25_research →         │
│  30_ai-records → 40_education → 50_project →                │
│  60_publishing → 70_tools → 90_governance                   │
└─────────────────────────────────────────────────────────────┘
```

## 2. 핵심 컴포넌트

### 2.1 Skill Hub (tools/skill-hub.ts)
모든 요청의 단일 진입점. 자연어 쿼리를 분석하여 5단계로 최적 실행 경로를 결정.

| 단계 | 조건 | 예시 |
|------|------|------|
| 1. Discovery | 19스킬+6WF+4하네스 검색 | "기록물 분류" → records-classifier |
| 2. Workflow | 여러 스킬 조합 필요 | "밤새 연구" → weekly-archive-research |
| 3. Harness | 팀 작업 필요 | "폐기 검토" → records-decision-team |
| 4. Pipeline | 스킬 체인 | 파일업로드 → file-to-classified-record |
| 5. Single | 단일 스킬 | "법률 자문" → legal-advisor |

### 2.2 Skill Orchestrator (tools/skill-orchestrator.ts)
19개 스킬의 의존성 그래프(provides/consumes/triggers/enhancedBy) + 이벤트 버스 + 6개 파이프라인 정의.

데이터 흐름 (17개 연결):
```
hwpx-parser → records-classifier → retention-scheduler → ontology-map
                    ↓                       ↓
              legal-advisor → ontology-map  ontology-map
archive-researcher → ontology-map
training-evaluator → media-generator → ontology-map
edu-copywriting → media-generator
sns-content → media-generator
auto-research → ontology-map + media-generator
voice-narrator → ontology-map
continuous-learning → ontology-map
browser-agent → document-converter + archive-researcher
```

### 2.3 Workflow Engine (tools/workflow-engine.ts)
ClawFlows 패턴. 6개 프리빌트 워크플로우 + 자연어 스케줄 + 상태 관리 + 체크포인트.

### 2.4 Middleware Engine (middleware/engine.ts)
Open SWE 패턴. 7개 미들웨어가 4개 phase(before_model, after_tool, before_commit, on_complete)에서 실행.

| 미들웨어 | Phase | 역할 |
|---------|-------|------|
| check_channel_messages | before_model | 외부 메시지 주입 |
| check_classification_confidence | after_tool | 신뢰도 80% 미만 재분류 |
| auto_legal_check | after_tool | 기록물 생성 시 법률 자동 확인 |
| retention_safety_net | before_commit | 폐기 전 평가심의회 확인 (차단) |
| verify_before_commit | before_commit | 커밋 전 자동 검증 |
| auto_activity_log | on_complete | 활동 로그 기록 |
| auto_ontology_accumulate | on_complete | 모든 결과를 온톨로지에 자동 축적 |

### 2.5 Ontology Accumulator (tools/ontology-accumulator.ts)
19개 스킬 각각의 실행 결과를 적절한 온톨로지 레이어에 자동 배치. YAML frontmatter + Markdown + 양방향 링크. 성장 통계(stats.json) 자동 추적.

## 3. 데이터 흐름

### 3.1 파일→분류 파이프라인 (가장 빈번)
```
파일 업로드 (PDF/HWPX/DOCX)
  ↓ document-converter (MarkItDown)
Markdown 텍스트
  ↓ records-classifier (퍼지 매칭 → AI 분류)
분류 결과 (유형, 키워드, ISAD(G))
  ↓ retention-scheduler (시행령 별표1)
보존기간 (기산일, 만료일)
  ↓ legal-advisor (RAG 벡터 검색)
법률 근거 (관련 조항 3개)
  ↓ ontology-map (자동 축적)
지식 노트 5개 생성 (00_inbox, 20_framework, 50_project ×2, 70_tools)
```

### 3.2 의사결정 파이프라인 (가장 복잡)
```
폐기/이관 요청
  ↓ Phase 1 (병렬 4명): law + context + precedent + data 분석
4개 분석 보고서
  ↓ Phase 2 (토론 2라운드): preserve-advocate ↔ dispose-advocate
양측 논거 + 반박
  ↓ Phase 3: 리스크 평가 (HIGH면 자동 보존)
리스크 등급 + 추천 결정
  ↓ Phase 4: 최종 보고서 → 체크포인트 (사람 승인)
```

## 4. 기술 스택

| 계층 | 기술 | 버전 |
|------|------|------|
| Runtime | Node.js | 20+ |
| Language | TypeScript | 5.4+ |
| Server | Express.js | 4.x |
| Database | SQLite (better-sqlite3) + FTS5 | — |
| AI | Anthropic Claude API | claude-sonnet-4-6 |
| Vector | TF-IDF 시맨틱 검색 | — |
| 문서 변환 | MarkItDown (Python) | 25형식 |
| TTS | Qwen3-TTS (sohee 한국어) | 1.7B |
| 브라우저 | Playwright (browser-use 패턴) | — |
| 프로세스 | PM2 | — |
| 컨테이너 | Docker | — |
| CI/CD | GitHub Actions | — |

## 5. 디렉토리 구조

```
records-ai-workspace/
├── CLAUDE.md                    프로젝트 메모리 (263줄)
├── AGENTS.md                    크로스플랫폼 호환 (119줄)
├── README.md                    프로젝트 개요
├── .claude/settings.json        Hook Profiles + 권한
├── .claude-plugin/              Claude Code Plugin
├── .cursor-plugin/              Cursor Plugin
├── .codex/                      Codex 설치 가이드
├── .opencode/                   OpenCode 설치 가이드
├── .mcp.json                    5개 MCP 서버
├── skills/ (19종)               AI 스킬 (SKILL.md + 스크립트)
├── commands/ (16종)             슬래시 커맨드
├── agents/ (3종)                서브에이전트
├── harnesses/ (4팀)             에이전트 팀 하네스
├── tools/ (9종)                 통합 도구 모듈
├── middleware/                  7개 미들웨어 엔진
├── channels/                    Telegram/Discord/Slack/GitHub/Linear
├── rules/                       코딩 스타일 + 도메인 규칙
├── contexts/                    dev/review/research/training 모드
├── usecases/                    6가지 실전 시나리오
├── plugins/ (4종)               알림/배치/감사/통계
├── src/
│   ├── index.ts                 Express 서버
│   ├── cli.ts                   CLI (6 서브커맨드)
│   ├── services/ (13종)         핵심 서비스
│   └── utils/                   win-utf8, logger, config
├── tests/ (8종)                 단위+통합+E2E 테스트
├── data/
│   ├── ontology/ (10 레이어)    온톨로지 지식 그래프
│   └── migrations/              SQLite 마이그레이션
├── docs/ (14종)                 문서
├── scripts/                     setup/seed/demo/validate
└── *.bat, *.ps1 (9종)           Windows 한글 지원
```

## 6. 보안

- Docker `--network=none` 기본 네트워크 차단 (shell-environment)
- 아카이브 도메인 화이트리스트 (8개만 허용)
- 위험 명령어 블랙리스트 (`rm -rf /`, `sudo` 등)
- JWT 인증 (src/services/auth.ts)
- retention_safety_net 미들웨어 (평가심의회 없는 폐기 차단)
- 스킬 읽기 전용 마운트 (Docker `:ro`)
- Hook Profiles (minimal/standard/strict)

## 기록이 AI Agent 이식 패턴

### 법률 지식 구조 (335항목)
기록이 AI Agent의 법률 지식 체계를 rag-legal에 통합:
- FAQ 73개 → legal-advisor 빈출 질문 즉시 응답
- 용어 50개 → 핫패스 자동 등록 (기록관리 전문용어)
- 법령 212개 → TF-IDF 벡터 검색 인덱스

### 7 Agent 오케스트레이션 패턴
기록이의 Orchestrator→전문Agent 위임 패턴을
skill-hub의 smartRoute→executeSkill 구조로 재구현:
- FAQ Agent → skill-discovery (빈출 질문 즉시 매칭)
- Law Agent → legal-advisor (법률 자문)
- Task Agent → skill-orchestrator (작업 파이프라인)
- Education Agent → training-evaluator (교육 평가)
- Analysis Agent → records-classifier (기록물 분석)
- Automation Agent → workflow-engine (자동화)

## Council Hub 토론 패턴

### 12에이전트 토론 → records-decision-team 보강
Council Hub의 실시간 토론+투표+합의 도출 패턴:
- 각 에이전트가 독립 분석 → 의견 제시 → 반박 → 투표 → 합의
- 투표 결과와 합의 근거를 온톨로지 90_governance에 축적
- 다음 의사결정 시 이전 합의 패턴을 핫패스로 즉시 참조

## 추억 아카이빙 이식 패턴

### AI 메시지 자동 생성
추억 아카이빙의 개인화 AI 메시지 생성 패턴:
- 수강생별 학습 데이터 분석 → 개인화 메시지 생성
- edu-copywriting에서 수료 축하 메시지, 수강 안내 자동 생성
- SSE 스트리밍으로 실시간 생성 UI 제공

## OpenAI Agent Building Guide 적용 (7대 원칙)

### 원칙 1: 가드레일 3계층
```
입력 가드레일 (before_model)
  → 프롬프트 인젝션 탐지, PII 필터링, 오프토픽 차단
도구 가드레일 (after_tool)
  → 위험 액션 차단, 신뢰도 검증, 크레덴셜 마스킹
출력 가드레일 (on_complete)
  → 유해 콘텐츠 필터, 민감정보 제거, 구조화 출력 검증
```

### 원칙 2: 실패 임계치 + 에스컬레이션
스킬 실행 실패 시 최대 3회 재시도 후 사람에게 에스컬레이션:
- 1차 실패: 프롬프트 재구성 후 재시도
- 2차 실패: 다른 모델(Opus)로 폴백
- 3차 실패: 실행 중단 + Telegram 알림 + 사람 개입 요청

### 원칙 3: 구조화 출력 (Structured Outputs)
모든 스킬 결과를 JSON Schema로 강제:
```typescript
interface ClassificationOutput {
  classification: RecordClassification;  // enum
  confidence: number;                    // 0~1
  reasoning: string;
  suggestedKeywords: string[];
  suggestedRetention: string;
}
```

### 원칙 4: 모델 티어링
작업 복잡도에 따른 모델 자동 선택:
- Haiku: 키워드 추출, 분류 확인, 단순 변환
- Sonnet: 법률 분석, 교육 평가, 마케팅 카피 (80%+ 작업)
- Opus: 의사결정 토론, 복합 연구, 아키텍처 설계

### 원칙 5: Manager + Decentralized 패턴
skill-hub = Manager 패턴 (smartRoute로 적절한 스킬에 위임)
records-decision-team = Decentralized 패턴 (에이전트 간 핸드오프)

### 원칙 6: Human-in-the-Loop
```
LOW 위험: 자동 실행 (분류, 키워드 추출)
MED 위험: 실행 후 알림 (법률 자문, 보존기간)
HIGH 위험: 체크포인트 — 사람 승인 후 실행 (폐기, 이관, 보안)
```

### 원칙 7: 도구 문서화
모든 스킬의 SKILL.md에 에이전트가 이해할 수 있는 형식으로 문서화:
- triggers: 어떤 입력에 반응하는지
- provides: 어떤 출력을 제공하는지
- consumes: 어떤 입력이 필요한지
- 이 정보가 skill-discovery에서 자동 검색됨
