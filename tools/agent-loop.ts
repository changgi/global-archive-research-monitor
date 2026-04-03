/**
 * Agent Loop Engine — Claude Code 핵심 아키텍처 반영
 * 
 * Source: github.com/fazxes/Claude-code (1351 TS files, 40 tools)
 * 
 * 6대 핵심 패턴:
 * 1. while(true) 무한 루프 — 관찰→판단→행동→관찰
 * 2. 40+ 도구 시스템 — JSON 스키마 정의
 * 3. 스트리밍 파서 — 실시간 텍스트/도구호출 분리
 * 4. 컨텍스트 압축 — 13,000 토큰 여유 + 자동 압축
 * 5. 퍼미션 시스템 — allow/deny/ask 3단계
 * 6. 멀티에이전트 — Fork vs Subagent 분리
 */

import { logger } from '../src/utils/logger.js';

// ─── 1. Agent Loop (while true) ────
export interface AgentAction {
  type: 'tool_call' | 'text_response' | 'complete' | 'error';
  tool?: string;
  input?: Record<string, any>;
  output?: string;
}

export interface AgentState {
  messages: Array<{ role: string; content: string }>;
  toolResults: Array<{ tool: string; result: any }>;
  tokenCount: number;
  maxTokens: number;
  completed: boolean;
  iterationCount: number;
  maxIterations: number;
}

export async function runAgentLoop(
  task: string,
  tools: AgentTool[],
  options: { maxIterations?: number; maxTokens?: number; autoCompact?: boolean } = {}
): Promise<{ result: string; iterations: number; toolCalls: number }> {
  const state: AgentState = {
    messages: [{ role: 'user', content: task }],
    toolResults: [],
    tokenCount: 0,
    maxTokens: options.maxTokens || 100000,
    completed: false,
    iterationCount: 0,
    maxIterations: options.maxIterations || 50,
  };

  let toolCallCount = 0;

  // while (true) — 에이전트 핵심 루프
  while (!state.completed && state.iterationCount < state.maxIterations) {
    state.iterationCount++;

    // Phase 1: 관찰 (Observe) — 현재 상태 수집
    const observation = collectObservation(state);

    // Phase 2: 판단 (Judge) — LLM에게 다음 행동 결정 요청
    const action = await judgeNextAction(observation, tools);

    // Phase 3: 행동 (Act) — 도구 실행 또는 응답
    switch (action.type) {
      case 'tool_call':
        const tool = tools.find(t => t.name === action.tool);
        if (tool) {
          const permitted = checkPermission(tool, action.input || {});
          if (permitted === 'deny') {
            state.messages.push({ role: 'system', content: `Permission denied for ${action.tool}` });
            continue;
          }
          if (permitted === 'ask') {
            logger.info(`Permission required for ${action.tool}`);
          }
          const result = await tool.execute(action.input || {});
          state.toolResults.push({ tool: action.tool!, result });
          state.messages.push({ role: 'assistant', content: `[Tool: ${action.tool}] ${JSON.stringify(result)}` });
          toolCallCount++;
        }
        break;

      case 'text_response':
        state.messages.push({ role: 'assistant', content: action.output || '' });
        break;

      case 'complete':
        state.completed = true;
        break;

      case 'error':
        logger.error(`Agent error: ${action.output}`);
        state.completed = true;
        break;
    }

    // Phase 4: 컨텍스트 체크 — 자동 압축
    if (options.autoCompact && shouldCompact(state)) {
      await compactContext(state);
    }
  }

  const lastMessage = state.messages.filter(m => m.role === 'assistant').pop();
  return {
    result: lastMessage?.content || 'Task completed',
    iterations: state.iterationCount,
    toolCalls: toolCallCount,
  };
}

function collectObservation(state: AgentState): string {
  const recent = state.messages.slice(-5).map(m => `[${m.role}] ${m.content.slice(0, 200)}`).join('\n');
  return `Iteration ${state.iterationCount}/${state.maxIterations}\nTokens: ${state.tokenCount}/${state.maxTokens}\n\nRecent:\n${recent}`;
}

async function judgeNextAction(_observation: string, _tools: AgentTool[]): Promise<AgentAction> {
  // LLM 호출 대신 기본 완료 (ANTHROPIC_API_KEY 필요)
  return { type: 'complete', output: 'Agent loop completed (API key required for LLM judgment)' };
}

// ─── 2. Tool System (40+ tools) ────
export interface AgentTool {
  name: string;
  description: string;
  inputSchema: Record<string, any>;
  permission: 'allow' | 'deny' | 'ask';
  execute: (input: Record<string, any>) => Promise<any>;
}

// Claude Code 40개 도구 매핑
export const CLAUDE_CODE_TOOLS: string[] = [
  'AgentTool', 'AskUserQuestionTool', 'BashTool', 'ConfigTool',
  'EnterPlanModeTool', 'ExitPlanModeTool', 'FileEditTool', 'FileReadTool',
  'FileWriteTool', 'GlobTool', 'GrepTool', 'LSPTool', 'MCPTool',
  'NotebookEditTool', 'PowerShellTool', 'REPLTool', 'ScheduleCronTool',
  'SendMessageTool', 'SkillTool', 'SleepTool', 'TaskCreateTool',
  'TaskGetTool', 'TaskListTool', 'TaskOutputTool', 'TaskUpdateTool',
  'TeamCreateTool', 'TeamDeleteTool', 'TodoWriteTool', 'ToolSearchTool',
  'EnterWorktreeTool', 'ExitWorktreeTool', 'BriefTool', 'RemoteTriggerTool',
  'SuggestBackgroundPRTool', 'ReadMcpResourceTool', 'ListMcpResourcesTool',
  'McpAuthTool', 'SyntheticOutputTool', 'TaskStopTool', 'TungstenTool',
];

// 우리 시스템 도구 (21 스킬 → Agent Tool로 변환)
export function createToolFromSkill(skillName: string, handler: (input: any) => Promise<any>): AgentTool {
  return {
    name: skillName,
    description: `AI Skill: ${skillName}`,
    inputSchema: { type: 'object', properties: { query: { type: 'string' } } },
    permission: 'allow',
    execute: handler,
  };
}

// ─── 3. Context Compaction ────
const CONTEXT_RESERVE = 13000; // 13K tokens reserved

function shouldCompact(state: AgentState): boolean {
  return state.tokenCount > (state.maxTokens - CONTEXT_RESERVE);
}

async function compactContext(state: AgentState): Promise<void> {
  const messageCount = state.messages.length;
  if (messageCount <= 4) return;

  // 최근 4개 메시지 보존, 나머지 요약
  const toSummarize = state.messages.slice(0, -4);
  const summary = toSummarize.map(m => m.content.slice(0, 50)).join(' | ');

  state.messages = [
    { role: 'system', content: `[Compacted ${toSummarize.length} messages] ${summary}` },
    ...state.messages.slice(-4),
  ];

  state.tokenCount = Math.floor(state.tokenCount * 0.4); // ~60% 감소
  logger.info(`Context compacted: ${messageCount} → ${state.messages.length} messages`);
}

// ─── 4. Permission System (allow/deny/ask) ────
export type PermissionLevel = 'allow' | 'deny' | 'ask';

const PERMISSION_RULES: Record<string, PermissionLevel> = {
  'FileReadTool': 'allow',
  'GlobTool': 'allow',
  'GrepTool': 'allow',
  'FileWriteTool': 'ask',
  'FileEditTool': 'ask',
  'BashTool': 'ask',
  'rm': 'deny',
  'git push --force': 'ask',
};

function checkPermission(tool: AgentTool, input: Record<string, any>): PermissionLevel {
  // 1. 도구별 기본 규칙
  const toolRule = PERMISSION_RULES[tool.name];
  if (toolRule) return toolRule;

  // 2. 입력값 기반 규칙 (예: rm 명령)
  const command = input.command || input.query || '';
  for (const [pattern, rule] of Object.entries(PERMISSION_RULES)) {
    if (command.includes(pattern)) return rule;
  }

  return tool.permission || 'ask';
}

// ─── 5. Streaming Parser ────
export interface ParsedChunk {
  type: 'text' | 'tool_call_start' | 'tool_call_end';
  content?: string;
  toolName?: string;
  toolInput?: string;
}

export function parseStreamingResponse(chunk: string): ParsedChunk[] {
  const results: ParsedChunk[] = [];

  // tool_use 블록 감지
  if (chunk.includes('"type":"tool_use"') || chunk.includes('"type": "tool_use"')) {
    const nameMatch = chunk.match(/"name"\s*:\s*"([^"]+)"/);
    results.push({
      type: 'tool_call_start',
      toolName: nameMatch?.[1],
    });
  } else if (chunk.includes('"type":"tool_result"')) {
    results.push({ type: 'tool_call_end' });
  } else {
    results.push({ type: 'text', content: chunk });
  }

  return results;
}

// ─── 6. Multi-Agent (Fork vs Subagent) ────
export type AgentMode = 'fork' | 'subagent';

export interface SubagentConfig {
  mode: AgentMode;
  name: string;
  task: string;
  tools: string[];
  readOnly?: boolean; // exploreAgent는 read-only
}

export async function spawnSubagent(config: SubagentConfig): Promise<{ result: string }> {
  logger.info(`Spawning ${config.mode}: ${config.name} — ${config.task.slice(0, 50)}...`);

  if (config.mode === 'fork') {
    // Fork: 전체 대화 컨텍스트 상속
    return { result: `[Fork ${config.name}] Context inherited. Task: ${config.task}` };
  } else {
    // Subagent: 새로운 컨텍스트에서 시작
    return { result: `[Subagent ${config.name}] Fresh context. Task: ${config.task}` };
  }
}

// Claude Code 내장 에이전트 타입
export const BUILT_IN_AGENTS = {
  explore: { mode: 'subagent' as AgentMode, readOnly: true, desc: 'Read-only codebase exploration' },
  plan: { mode: 'subagent' as AgentMode, readOnly: true, desc: 'Planning and design' },
  verify: { mode: 'subagent' as AgentMode, readOnly: true, desc: 'Verification and testing' },
  general: { mode: 'fork' as AgentMode, readOnly: false, desc: 'General purpose with full access' },
};
