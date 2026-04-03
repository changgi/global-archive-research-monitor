---
name: records-ai
description: |
  한국 기록관리 AI 에이전트 스킬셋. BRM 자동분류, ISAD(G) 기술생성, 보존기간 관리,
  공공기록물법 자문, 교육과정 설계, AI 트렌드 추적, 8개 도메인 전환.
  Use when: "기록물 분류해줘", "ISAD(G) 생성", "보존기간 확인", "교육과정 설계",
  "AI 트렌드", "공공기록물법", "기록관리"
license: MIT
metadata:
  category: records-management
  locale: ko-KR
  phase: v1
  author: kyle-archives
  repository: https://github.com/changgi/records-ai-workspace
  version: 3.4.0
allowed-tools:
  - Bash
  - Read
  - Write
  - Edit
  - Grep
  - Glob
  - WebSearch
  - AskUserQuestion
---

# Records AI Agent Workspace

## What this skill does

한국 기록관리 전문 AI 에이전트 스킬셋입니다.

- **BRM 자동분류**: 제목/설명으로 정부기능분류체계 자동 매칭 + 보존기간 추천
- **ISAD(G) 기술생성**: 국제 기록물 기술규칙 기반 메타데이터 자동 생성
- **보존기간 관리**: 공공기록물법 시행령 별표1 기반 만료 추적
- **공공기록물법 자문**: 법률 조항 검색 + 실무 해석
- **교육과정 설계**: AI 기록관리 커리큘럼 자동 생성
- **AI 트렌드**: AI 뭐슐랭 데이터 기반 도구 인기도 추적
- **도메인 전환**: 기록관리/의료/법률/금융/교육/IT/마케팅/범용

## When to use

- "이 기록물 분류해줘"
- "ISAD(G) 기술 생성해줘"
- "보존기간이 언제 만료되지?"
- "공공기록물법 제19조 보여줘"
- "AI 기록관리 교육과정 설계해줘"
- "AI 코딩 도구 트렌드 보여줘"
- "의료 모드로 전환해줘"

## Prerequisites

- Node.js 18+
- npm 또는 bun

## Install

### Claude Code (30초)

```bash
git clone --depth 1 https://github.com/changgi/records-ai-workspace.git ~/.claude/skills/records-ai
cd ~/.claude/skills/records-ai && npm install
```

### Codex / OpenCode

```bash
git clone --depth 1 https://github.com/changgi/records-ai-workspace.git .agents/skills/records-ai
```

### 프로젝트에 추가 (팀원 공유)

```bash
cp -Rf ~/.claude/skills/records-ai .claude/skills/records-ai
```

## Available Commands

| 명령 | 설명 |
|------|------|
| /records-ai | 메인 스킬 (이 문서) |
| /classify | BRM 자동분류 |
| /isadg | ISAD(G) 기술생성 |
| /retention | 보존기간 관리 |
| /curriculum | 교육과정 설계 |
| /trends | AI 도구 트렌드 |
| /domain-switch | 도메인 전환 |

## Web UI

설치 없이 웹에서 바로 사용:
https://records-ai-workspace-changgis-projects-22902153.vercel.app

## API

```
GET  /api/health
GET  /api/records
GET  /api/facts
GET  /api/stats
GET  /api/sources
POST /api/chat
GET  /hub/k-skills
POST /hub/classify
POST /hub/isadg/generate
POST /hub/curriculum/design
```

## MCP Server

```json
{
  "mcpServers": {
    "records-ai": {
      "command": "node",
      "args": ["~/.claude/skills/records-ai/src/mcp/server.js"]
    }
  }
}
```
