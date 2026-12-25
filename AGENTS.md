# Records AI Agent Workspace — AGENTS.md

## System (v3.2.1)
763 files ·  lines · 85 tech · 20 skills · 180 API · 18 schedulers · 110 tests 100%

## Multi-Model Harness (8 Roles)
| Role | Model | Purpose |
|------|-------|---------|
| Orchestrator | Opus 4.6 | Task decomposition, judgment |
| Backend | GPT-5.3-Codex high | Code review, refactoring |
| Main Actor | Sonnet 4.6 | Main implementation |
| Security | Qwen 3.5 | Vulnerability review |
| Researcher | Kimi K2.5 | Web research (100 sub-agents) |
| Designer | Gemini 3.1 Pro | UI/design verification |
| Classifier | Haiku 4.5 | Fast classification |
| Validator | Opus clone | QA verification |

## Auto Rate-Limit Fallback
Claude Code → Gemini CLI → GPT Codex (zero downtime)

## Agent Patterns (Dual + Harness)
- **Subagents**: Main→Spawn→Work→Result→Report (unidirectional)
- **Agent Teams**: Team Lead→Shared Tasks→Communicate & Claim (bidirectional)
- **Harness 6 Patterns**: Pipeline | Fan-out/Fan-in | Expert Pool | Producer-Reviewer | Supervisor | Hierarchical

## 9 Core Engines (avg 13.8 cross-references)
skill-hub(35) · compound-learning(15) · ontology-learning(15) · self-evolution(10)
tech-knowledge(11) · adaptive-extraction(10) · workflow-engine(10) · content-ingestion(9) · advanced-systems(9)

## Self-Improvement (7 Phases)
Observe → Plan (success 2-3x) → Agree (RLCF) → Execute (ralph-loop) → Verify (QA) → Learn (compound) → Repeat

## 5-Axis Quality (auto every 6h)
Data Quality · Structure Health · Accuracy · Algorithm Efficiency · Infra Resilience

## 3-Tier Evolution Orchestrator (daily)
Quality Improvement → Mutual Improvement → Self-Improvement

## Obsidian Vault (10 folders, daily sync)
00-Inbox · 10-Concrete · 20-Category · 30-Concept · 40-Principle
50-Thesaurus · 60-Synology · 70-Harness · 80-SelfEvolution · 90-Templates

## Ontology
- 4-level abstraction: Concrete → Category → Concept → Principle
- 4 discretization rules: retention · confidence · priority · taste
- 3 domain thesaurus: records · education · research
- Synology map: 20 nodes × 19 edges

## Scheduler (18 tasks)
Every 1h: pending-ingestion | 3h: content-ingestion | 4h: proactive-task + team-quality
6h: compound + workflow-obsidian + quality-improvement | 8h: mutual-improvement
8:30: briefing | 12h: self-evolution + tech-synergy + vector-reindex
Daily 02:00: tech-synergy | 03:00: obsidian-sync | 24h: log-cleanup + health + full-evolution
Weekly Mon: agent-teams

## Plugin Install
```
/plugin marketplace add kyle-nara/records-ai-workspace
/plugin install records-ai-workspace@records-ai
export CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1
```

<!-- agentic-repo-standard:start -->
## 원칙 문서와 verify (먼저 읽을 것)

판단이 갈리면 아래 문서가 기준이다. 새 기능 · 버그 수정 전에 읽는다.

- `docs/PRODUCT.md` — 무엇을 왜 만드는가, 하지 않는 것, 성공 지표
- `DESIGN.md` — 색 · 글꼴 · 간격 · 컴포넌트 · 접근성 규칙 (`design-md` 스킬)
- `docs/SECURITY.md` — 자산 · 행위자 · 신뢰 경계 · 위협(STRIDE) · 비밀 관리
- `.claude/skills/verify/SKILL.md` — 끝내기 전에 `verify.recipe.json` 대로 **실제로 실행**해 확인한다. 건너뜀은 통과가 아니다.
<!-- agentic-repo-standard:end -->
