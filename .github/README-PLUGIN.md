# Records AI — Claude Code Plugin

> 국가기록원 기록관리교육센터용 AI 에이전트 워크스페이스

## Installation

### Via Claude Code Plugin Marketplace

```bash
# 1. Add marketplace
/plugin marketplace add kyle-nara/records-ai-workspace

# 2. Install plugin
/plugin install records-ai-workspace@records-ai

# 3. Enable Agent Teams
export CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1
```

### Direct Installation as Global Skill

```bash
# Clone and copy to Claude skills
git clone https://github.com/kyle-nara/records-ai-workspace.git
cp -r records-ai-workspace/skills/records-ai ~/.claude/skills/records-ai
cp -r records-ai-workspace/.claude/agents/* ~/.claude/agents/
```

### Full Installation (Server + All Dependencies)

```bash
git clone https://github.com/kyle-nara/records-ai-workspace.git
cd records-ai-workspace

# Windows
scripts\install-all.bat

# Linux/macOS
./scripts/install-all.sh

# Start server
npm run dev
```

## Usage

In Claude Code:

```
/records-ai 보존기간 5년 경과 기록물 폐기 절차를 알려주세요

/records-ai 이 프로젝트에 맞는 하네스를 구성해주세요

/records-ai 2027년 교육과정을 기획해주세요
```

## Features

- **85 External Technologies** integrated
- **20 AI Skills** for records management
- **6 Harness Patterns** for agent team design
- **124 API Endpoints**
- **Quality +60%** with Harness (verified)

## Plugin Structure

```
records-ai-workspace/
├── .claude-plugin/plugin.json    # Plugin manifest
├── .claude/agents/               # 5 specialist agents
├── skills/records-ai/            # Main skill + references
│   ├── SKILL.md
│   └── references/
├── tools/                        # 9 core engines
├── src/                          # Server (Express + TypeScript)
├── workflows/                    # 10 YAML workflows
└── scripts/                      # Auto-installers (bash/bat/ps1)
```
