/**
 * 4개 레포 통합 모듈
 *
 * 1. gstack (38K⭐) → Review Readiness Dashboard + 역할 기반 리뷰
 * 2. claude-peers-mcp → 멀티 Claude Code 피어 메시징
 * 3. OpenGauss → 멀티에이전트 Swarm 관리
 * 4. ClawRouter (4.8K⭐) → 스마트 LLM 라우팅 (15차원 분석, 92% 비용 절감)
 */

import { randomUUID } from 'crypto';

// ━━━ 1. Review Readiness Dashboard (gstack 패턴) ━━━━━━━━━━━

export interface ReviewEntry {
  type: 'director' | 'legal' | 'records' | 'qa';
  status: 'CLEAR' | 'ISSUES' | 'PENDING';
  reviewer: string;
  timestamp: string;
  notes?: string;
}

const reviewLog: ReviewEntry[] = [];

/** 리뷰 기록 추가 */
export function addReview(entry: Omit<ReviewEntry, 'timestamp'>): void {
  reviewLog.push({ ...entry, timestamp: new Date().toISOString() });
}

/** Review Readiness Dashboard 생성 (gstack의 핵심) */
export function getReviewDashboard(): string {
  const types = ['director', 'legal', 'records', 'qa'] as const;
  const labels: Record<string, string> = {
    director: '교육센터장 리뷰', legal: '법률 검토',
    records: '기록관리 검토', qa: '품질 검증',
  };
  const required: Record<string, boolean> = {
    director: false, legal: true, records: true, qa: false,
  };

  let dashboard = '+============================================+\n';
  dashboard +=    '| REVIEW READINESS DASHBOARD                 |\n';
  dashboard +=    '+============================================+\n';
  dashboard +=    '| Review          | Runs | Status   | Req    |\n';
  dashboard +=    '|-----------------|------|----------|--------|\n';

  for (const t of types) {
    const entries = reviewLog.filter(r => r.type === t);
    const last = entries[entries.length - 1];
    const status = last?.status || '—';
    const runs = entries.length;
    const req = required[t] ? 'YES' : 'no';
    dashboard += `| ${labels[t].padEnd(16)}| ${String(runs).padEnd(5)}| ${status.padEnd(9)}| ${req.padEnd(7)}|\n`;
  }

  const legalOk = reviewLog.some(r => r.type === 'legal' && r.status === 'CLEAR');
  const recordsOk = reviewLog.some(r => r.type === 'records' && r.status === 'CLEAR');
  const verdict = legalOk && recordsOk ? 'CLEARED' : 'NOT CLEARED';

  dashboard += '+--------------------------------------------+\n';
  dashboard += `| VERDICT: ${verdict.padEnd(33)}|\n`;
  dashboard += '+============================================+\n';
  return dashboard;
}

// ━━━ 2. Peer Messaging (claude-peers-mcp 패턴) ━━━━━━━━━━━━

export interface PeerInfo {
  id: string;
  workingDir: string;
  branch?: string;
  summary?: string;
  lastSeen: string;
}

export interface PeerMessage {
  from: string;
  to: string;
  content: string;
  timestamp: string;
}

/** 피어 메시징 설정 (claude-peers-mcp 연동) */
export const PEER_CONFIG = {
  brokerPort: 7899,
  pollInterval: 1000,  // 1초마다 메시지 폴링
  enabled: false,      // true로 변경 시 활성화
  /** .mcp.json에 추가할 설정 */
  mcpConfig: {
    'claude-peers': {
      command: 'bun',
      args: ['~/claude-peers-mcp/server.ts'],
    },
  },
  /**
   * 사용 시나리오:
   * - Session A: 기록물 분류 작업 중
   * - Session B: 법률 자문 작업 중
   * - A→B: "이 기록물의 법적 근거가 필요해" 메시지 전송
   * - B가 즉시 수신하여 법률 분석 후 A에게 응답
   */
};

// ━━━ 3. Swarm Management (OpenGauss 패턴) ━━━━━━━━━━━━━━━━

export interface SwarmAgent {
  id: string;
  role: string;
  status: 'idle' | 'running' | 'completed' | 'failed';
  task?: string;
  startedAt?: string;
  completedAt?: string;
}

const swarmAgents: SwarmAgent[] = [];

/** 스웜에 에이전트 추가 */
export function spawnAgent(role: string, task: string): SwarmAgent {
  const agent: SwarmAgent = {
    id: `agent_${Date.now().toString(36)}`,
    role, task, status: 'running',
    startedAt: new Date().toISOString(),
  };
  swarmAgents.push(agent);
  return agent;
}

/** 스웜 현황 조회 */
export function getSwarmStatus(): {
  total: number; running: number; completed: number; failed: number;
  agents: SwarmAgent[];
} {
  return {
    total: swarmAgents.length,
    running: swarmAgents.filter(a => a.status === 'running').length,
    completed: swarmAgents.filter(a => a.status === 'completed').length,
    failed: swarmAgents.filter(a => a.status === 'failed').length,
    agents: swarmAgents,
  };
}

/** 에이전트 작업 완료 */
export function completeAgent(id: string, success: boolean): void {
  const agent = swarmAgents.find(a => a.id === id);
  if (agent) {
    agent.status = success ? 'completed' : 'failed';
    agent.completedAt = new Date().toISOString();
  }
}

// ━━━ 4. Model Router (ClawRouter 패턴) ━━━━━━━━━━━━━━━━━━━

export interface RoutingDecision {
  tier: 'SIMPLE' | 'MEDIUM' | 'COMPLEX' | 'REASONING';
  model: string;
  estimatedCost: number;
  reasoning: string;
}

/**
 * 15차원 분석 기반 스마트 모델 라우팅 (ClawRouter 패턴)
 *
 * 기록관리 도메인에 최적화:
 * - SIMPLE: 간단한 분류, 키워드 추출 → Haiku ($0.25/M)
 * - MEDIUM: 법률 자문, 보존기간 산정 → Sonnet ($3/M)
 * - COMPLEX: 폐기 의사결정, 멀티소스 연구 → Opus ($15/M)
 * - REASONING: 토론 기반 의사결정, 복잡한 분석 → Opus + Extended Thinking
 */
export function routeRequest(query: string, context?: {
  hasLegalContent?: boolean;
  requiresDebate?: boolean;
  multiSource?: boolean;
  tokenEstimate?: number;
}): RoutingDecision {
  let score = 0;

  // 복잡도 분석 (15차원 중 주요 6차원)
  if (context?.requiresDebate) score += 40;
  if (context?.hasLegalContent) score += 20;
  if (context?.multiSource) score += 15;
  if (query.length > 500) score += 10;
  if (/폐기|이관|의사결정|재분류/.test(query)) score += 25;
  if (/법률|법|시행령|조항/.test(query)) score += 15;

  if (score >= 50) {
    return { tier: 'REASONING', model: 'claude-opus-4-6', estimatedCost: 0.015, reasoning: '토론/의사결정 필요 → Opus + Thinking' };
  } else if (score >= 30) {
    return { tier: 'COMPLEX', model: 'claude-opus-4-6', estimatedCost: 0.015, reasoning: '법률/멀티소스 분석 → Opus' };
  } else if (score >= 15) {
    return { tier: 'MEDIUM', model: 'claude-sonnet-4-6', estimatedCost: 0.003, reasoning: '일반 분석/자문 → Sonnet' };
  } else {
    return { tier: 'SIMPLE', model: 'claude-haiku-4-5', estimatedCost: 0.00025, reasoning: '간단한 분류/추출 → Haiku' };
  }
}

/** 라우팅 통계 */
export function getRoutingStats(): {
  totalRequests: number;
  byTier: Record<string, number>;
  estimatedSavings: string;
} {
  // 실제 구현에서는 DB에서 집계
  return {
    totalRequests: 0,
    byTier: { SIMPLE: 0, MEDIUM: 0, COMPLEX: 0, REASONING: 0 },
    estimatedSavings: '~92% (Opus 대비)',
  };
}

// ─── Agent Teams 패턴 (9차 유기적 보완) ────────────────────
// 기존 Subagents: Main → Spawn → Work → Result → Report (단방향)
// Agent Teams: Team Lead → Shared Task List → Teammates Communicate & Claim (양방향)

interface SharedTask {
  id: string;
  description: string;
  status: 'pending' | 'claimed' | 'in-progress' | 'done' | 'failed';
  claimedBy?: string;
  result?: any;
  priority: number;
  dependencies?: string[];
}

interface Teammate {
  id: string;
  name: string;
  specialties: string[];
  status: 'idle' | 'working' | 'communicating';
  currentTask?: string;
  messages: { from: string; content: string; timestamp: string }[];
}

const sharedTaskList: SharedTask[] = [];
const teammates: Map<string, Teammate> = new Map();

/** Team Lead가 팀 구성 + 작업 할당 */
export function spawnTeam(teamConfig: {
  tasks: { description: string; priority: number; dependencies?: string[] }[];
  teammates: { name: string; specialties: string[] }[];
}): { teamSize: number; taskCount: number } {
  // Shared Task List 생성
  for (const task of teamConfig.tasks) {
    sharedTaskList.push({
      id: `task-${Date.now()}-${randomUUID().slice(0, 8)}`,
      description: task.description,
      status: 'pending',
      priority: task.priority,
      dependencies: task.dependencies,
    });
  }

  // Teammates 등록
  for (const tm of teamConfig.teammates) {
    const id = `tm-${tm.name.toLowerCase().replace(/\s/g, '-')}`;
    teammates.set(id, {
      id,
      name: tm.name,
      specialties: tm.specialties,
      status: 'idle',
      messages: [],
    });
  }

  return { teamSize: teammates.size, taskCount: sharedTaskList.length };
}

/** Teammate가 작업 클레임 (자신의 specialty에 맞는 작업 우선) */
export function claimTask(teammateId: string): SharedTask | null {
  const tm = teammates.get(teammateId);
  if (!tm || tm.status !== 'idle') return null;

  // specialty 매칭 우선, 그 다음 priority 순
  const available = sharedTaskList
    .filter(t => t.status === 'pending')
    .filter(t => !t.dependencies || t.dependencies.every(
      dep => sharedTaskList.find(d => d.id === dep)?.status === 'done'
    ))
    .sort((a, b) => {
      const aMatch = tm.specialties.some(s => a.description.includes(s)) ? 1 : 0;
      const bMatch = tm.specialties.some(s => b.description.includes(s)) ? 1 : 0;
      return bMatch - aMatch || b.priority - a.priority;
    });

  const task = available[0];
  if (!task) return null;

  task.status = 'claimed';
  task.claimedBy = teammateId;
  tm.status = 'working';
  tm.currentTask = task.id;
  return task;
}

/** Teammate 간 통신 (양방향) */
export function communicateTeammate(fromId: string, toId: string, message: string): boolean {
  const from = teammates.get(fromId);
  const to = teammates.get(toId);
  if (!from || !to) return false;

  const msg = { from: fromId, content: message, timestamp: new Date().toISOString() };
  to.messages.push(msg);
  from.status = 'communicating';
  return true;
}

/** 팀 전체 상태 조회 */
export function getTeamStatus(): {
  tasks: { pending: number; claimed: number; done: number; failed: number };
  teammates: { id: string; name: string; status: string; currentTask?: string }[];
} {
  return {
    tasks: {
      pending: sharedTaskList.filter(t => t.status === 'pending').length,
      claimed: sharedTaskList.filter(t => t.status === 'claimed' || t.status === 'in-progress').length,
      done: sharedTaskList.filter(t => t.status === 'done').length,
      failed: sharedTaskList.filter(t => t.status === 'failed').length,
    },
    teammates: Array.from(teammates.values()).map(t => ({
      id: t.id, name: t.name, status: t.status, currentTask: t.currentTask,
    })),
  };
}

// ─── Harness 6 Architecture Patterns ────────────────────────
export type HarnessPattern = 
  | 'pipeline'              // Sequential dependent tasks
  | 'fan-out-fan-in'        // Parallel independent tasks
  | 'expert-pool'           // Context-dependent selective invocation
  | 'producer-reviewer'     // Generation + quality review
  | 'supervisor'            // Central agent with dynamic distribution
  | 'hierarchical-delegation'; // Top-down recursive delegation

interface HarnessConfig {
  domain: string;
  pattern: HarnessPattern;
  agents: { name: string; role: string; skills: string[] }[];
  orchestration: 'agent-teams' | 'subagents';
}

/** 도메인 분석 → 최적 하네스 패턴 자동 선택 */
export function selectHarnessPattern(task: {
  description: string;
  agentCount: number;
  requiresCommunication: boolean;
  isSequential: boolean;
  requiresReview: boolean;
}): HarnessPattern {
  // Phase 1: Domain Analysis → Pattern Selection
  if (task.isSequential && !task.requiresCommunication) return 'pipeline';
  if (!task.isSequential && task.agentCount >= 3) return 'fan-out-fan-in';
  if (task.requiresReview) return 'producer-reviewer';
  if (task.agentCount >= 5) return 'supervisor';
  if (task.agentCount >= 7) return 'hierarchical-delegation';
  return 'expert-pool';
}

/** 하네스 기반 팀 자동 구성 (6 Phase 워크플로우) */
export function buildHarness(config: {
  domain: string;
  task: string;
  complexity: 'basic' | 'advanced' | 'expert';
}): HarnessConfig {
  const pattern = selectHarnessPattern({
    description: config.task,
    agentCount: config.complexity === 'expert' ? 5 : config.complexity === 'advanced' ? 3 : 2,
    requiresCommunication: config.complexity !== 'basic',
    isSequential: config.domain.includes('pipeline') || config.domain.includes('process'),
    requiresReview: config.complexity === 'expert',
  });

  // Phase 2-4: Agent + Skill Generation
  const agents = generateAgentsForPattern(pattern, config.domain);
  
  const result = {
    domain: config.domain,
    pattern,
    agents,
    orchestration: agents.length >= 2 ? 'agent-teams' as const : 'subagents' as const,
  };
  
  // Obsidian에 하네스 팀 구성 기록
  try { recordHarnessToObsidian(result); } catch {}
  
  // 33차: 기술 시너지 기반 팀 최적화
  try { optimizeTeamWithTech(); } catch {}
  
  return result;
}

function generateAgentsForPattern(pattern: HarnessPattern, domain: string): HarnessConfig['agents'] {
  const domainAgents: Record<string, HarnessConfig['agents']> = {
    'records-management': [
      { name: 'classifier', role: 'Record Classifier', skills: ['records-classifier', 'metadata-generator'] },
      { name: 'legal-advisor', role: 'Legal Compliance', skills: ['legal-chatbot', 'compliance-checker'] },
      { name: 'researcher', role: 'Archive Researcher', skills: ['archive-researcher', 'auto-research'] },
      { name: 'evaluator', role: 'Quality Evaluator', skills: ['training-evaluator', 'quality-auditor'] },
      { name: 'reporter', role: 'Report Generator', skills: ['report-generator', 'data-visualizer'] },
    ],
    'education': [
      { name: 'needs-analyst', role: 'Needs Analyst', skills: ['feedback-analyzer', 'auto-research'] },
      { name: 'curriculum-designer', role: 'Curriculum Designer', skills: ['report-generator', 'schedule-optimizer'] },
      { name: 'content-writer', role: 'Content Writer', skills: ['document-summarizer', 'email-drafter'] },
      { name: 'qa-reviewer', role: 'QA Reviewer', skills: ['quality-auditor', 'training-evaluator'] },
    ],
    'research': [
      { name: 'literature-scout', role: 'Literature Search', skills: ['archive-researcher', 'auto-research'] },
      { name: 'data-analyst', role: 'Data Analysis', skills: ['data-visualizer', 'feedback-analyzer'] },
      { name: 'experiment-runner', role: 'Experiment Execution', skills: ['auto-research'] },
      { name: 'paper-writer', role: 'Paper Writing', skills: ['report-generator'] },
      { name: 'peer-reviewer', role: 'Peer Review', skills: ['quality-auditor'] },
    ],
  };

  // 도메인 매칭 (키워드 기반)
  for (const [key, agents] of Object.entries(domainAgents)) {
    if (domain.toLowerCase().includes(key.split('-')[0])) return agents;
  }
  
  // 기본: 범용 팀
  return [
    { name: 'analyst', role: 'Domain Analyst', skills: ['auto-research'] },
    { name: 'builder', role: 'Builder', skills: ['report-generator'] },
    { name: 'qa', role: 'QA', skills: ['quality-auditor'] },
  ];
}

/** 하네스 상태 리포트 */
export function getHarnessReport(): {
  activeHarnesses: number;
  patterns: Record<HarnessPattern, number>;
} {
  return {
    activeHarnesses: 0,
    patterns: {
      'pipeline': 0, 'fan-out-fan-in': 0, 'expert-pool': 0,
      'producer-reviewer': 0, 'supervisor': 0, 'hierarchical-delegation': 0,
    },
  };
}

// ─── 14차: Advanced-Systems ↔ Ontology/Compound 연결 강화 ────
/** 팀 실행 결과를 전 엔진에 피드백 */
export function feedTeamResults(teamResult: {
  teamName: string; pattern: string; tasksCompleted: number; qualityScore: number;
}): void {
  // 복리 학습에 피드백
  try {
    const { learnFromHarness } = require('./compound-learning.js');
    learnFromHarness({
      pattern: teamResult.pattern,
      domain: teamResult.teamName,
      qualityScore: teamResult.qualityScore,
    });
  } catch {}
  
  // 온톨로지에 축적
  try {
    const { accumulateToOntology } = require('./ontology-accumulator.js');
    accumulateToOntology('ontology-map', {
      summary: `[팀 결과] ${teamResult.teamName}: ${teamResult.pattern} (${teamResult.qualityScore}점)`,
      data: teamResult,
      tags: ['team-result', teamResult.pattern, teamResult.teamName],
      keywords: [teamResult.teamName, teamResult.pattern],
    });
  } catch {}
  
  // 자기진화에 피드백 (패턴 효과 관찰)
  try {
    const { observeForEvolution } = require('./self-evolution.js');
    if (typeof observeForEvolution === 'function') {
      observeForEvolution({
        type: 'team-result',
        pattern: teamResult.pattern,
        quality: teamResult.qualityScore,
      });
    }
  } catch {}
  
  // 기술 지식에 패턴 사용 기록
  try {
    const { recordTechUsage } = require('./tech-knowledge.js');
    if (typeof recordTechUsage === 'function') {
      recordTechUsage('Harness', teamResult.pattern);
    }
  } catch {}
  
  // 32차: 팀 결과 → content-ingestion 자동 수집
  try { ingestTeamOutput(teamResult.teamName, teamResult); } catch {}
}

// ─── 17차: 멀티모델 하네스 엔지니어링 ────────────────────
// "어떤 AI 쓰냐"보다 "어떤 팀을 어떻게 짜느냐"
// Humans steer. Agents execute.

export type ModelRole =
  | 'orchestrator'    // 전체 지휘 (Opus 4.6)
  | 'backend'         // 백엔드/코드리뷰 (GPT-5.3-Codex high)
  | 'main-actor'      // 메인 구현 (Sonnet 4.6)
  | 'security'        // 보안 분석 (Qwen 3.5)
  | 'researcher'      // 웹 리서치 (Kimi K2.5)
  | 'designer'        // UI/디자인 (Gemini 3.1 Pro)
  | 'classifier'      // 분류/추출 (Haiku 4.5)
  | 'validator';      // 검증/QA (Opus 클론)

interface ModelAssignment {
  role: ModelRole;
  model: string;
  provider: string;
  reasoningEffort?: 'low' | 'medium' | 'high';
  description: string;
  canClone: boolean;         // 병렬 복제 가능 여부
  maxConcurrent: number;     // 최대 동시 실행 수
}

/** 멀티모델 하네스 — 역할별 최적 모델 배정 테이블 */
const MODEL_ASSIGNMENTS: ModelAssignment[] = [
  {
    role: 'orchestrator', model: 'claude-opus-4-6', provider: 'anthropic',
    reasoningEffort: 'high', description: 'Task decomposition, delegation, judgment',
    canClone: true, maxConcurrent: 2,
  },
  {
    role: 'backend', model: 'gpt-5.3-codex', provider: 'openai',
    reasoningEffort: 'high', description: 'Backend logic, code review, refactoring',
    canClone: false, maxConcurrent: 1,
  },
  {
    role: 'main-actor', model: 'claude-sonnet-4-6', provider: 'anthropic',
    description: 'Main code writing, frontend, production output',
    canClone: true, maxConcurrent: 5,
  },
  {
    role: 'security', model: 'qwen-3.5', provider: 'alibaba',
    description: 'Security analysis, vulnerability review',
    canClone: false, maxConcurrent: 1,
  },
  {
    role: 'researcher', model: 'kimi-k2.5', provider: 'moonshot',
    description: 'Web research, Agent Swarm (100 sub-agents)',
    canClone: true, maxConcurrent: 3,
  },
  {
    role: 'designer', model: 'gemini-3.1-pro', provider: 'google',
    description: 'Visual understanding, UI judgment, design review',
    canClone: false, maxConcurrent: 1,
  },
  {
    role: 'classifier', model: 'claude-haiku-4-5', provider: 'anthropic',
    description: 'Fast classification, extraction, routing',
    canClone: true, maxConcurrent: 10,
  },
  {
    role: 'validator', model: 'claude-opus-4-6', provider: 'anthropic',
    reasoningEffort: 'high', description: 'Quality validation (Opus clone)',
    canClone: true, maxConcurrent: 3,
  },
];

/** 작업 유형에 따라 최적 모델 팀 자동 구성 */
export function assembleMultiModelTeam(task: {
  type: string;
  complexity: 'simple' | 'medium' | 'complex' | 'critical';
  requiresSecurity: boolean;
  requiresResearch: boolean;
  requiresUI: boolean;
}): {
  team: { role: ModelRole; model: string; provider: string }[];
  pattern: HarnessPattern;
  estimatedSpeedup: string;
} {
  const team: { role: ModelRole; model: string; provider: string }[] = [];
  
  // Orchestrator: 항상 Opus (complex 이상)
  if (task.complexity === 'complex' || task.complexity === 'critical') {
    const orch = MODEL_ASSIGNMENTS.find(a => a.role === 'orchestrator')!;
    team.push({ role: 'orchestrator', model: orch.model, provider: orch.provider });
  }
  
  // Main Actor: 항상 Sonnet (실제 구현)
  const main = MODEL_ASSIGNMENTS.find(a => a.role === 'main-actor')!;
  team.push({ role: 'main-actor', model: main.model, provider: main.provider });
  
  // Backend: complex 이상이면 Codex 추가
  if (task.complexity === 'complex' || task.complexity === 'critical') {
    const be = MODEL_ASSIGNMENTS.find(a => a.role === 'backend')!;
    team.push({ role: 'backend', model: be.model, provider: be.provider });
  }
  
  // Security: 보안 필요 시 Qwen
  if (task.requiresSecurity) {
    const sec = MODEL_ASSIGNMENTS.find(a => a.role === 'security')!;
    team.push({ role: 'security', model: sec.model, provider: sec.provider });
  }
  
  // Research: 리서치 필요 시 Kimi
  if (task.requiresResearch) {
    const res = MODEL_ASSIGNMENTS.find(a => a.role === 'researcher')!;
    team.push({ role: 'researcher', model: res.model, provider: res.provider });
  }
  
  // Design: UI 필요 시 Gemini
  if (task.requiresUI) {
    const des = MODEL_ASSIGNMENTS.find(a => a.role === 'designer')!;
    team.push({ role: 'designer', model: des.model, provider: des.provider });
  }
  
  // Classifier: 단순 작업은 Haiku만
  if (task.complexity === 'simple') {
    const cls = MODEL_ASSIGNMENTS.find(a => a.role === 'classifier')!;
    team.push({ role: 'classifier', model: cls.model, provider: cls.provider });
  }
  
  // Validator: critical이면 Opus 클론 검증
  if (task.complexity === 'critical') {
    const val = MODEL_ASSIGNMENTS.find(a => a.role === 'validator')!;
    team.push({ role: 'validator', model: val.model, provider: val.provider });
  }
  
  // 하네스 패턴 자동 선택
  const pattern = selectHarnessPattern({
    description: task.type,
    agentCount: team.length,
    requiresCommunication: team.length >= 3,
    isSequential: task.complexity === 'simple',
    requiresReview: task.complexity === 'critical',
  });
  
  const speedup = team.length >= 4 ? '4~5x (parallel)' :
                   team.length >= 2 ? '2~3x (parallel)' : '1x (sequential)';
  
  return { team, pattern, estimatedSpeedup: speedup };
}

/** 모델 배정 테이블 조회 */
export function getModelAssignments(): ModelAssignment[] {
  return MODEL_ASSIGNMENTS;
}

/** LiteLLM Router config 생성 (멀티모델 하네스용) */
export function generateLiteLLMConfig(): object {
  return {
    model_list: MODEL_ASSIGNMENTS.map(a => ({
      model_name: `${a.role}-${a.provider}`,
      litellm_params: {
        model: `${a.provider}/${a.model}`,
        api_key: `os.environ/${a.provider.toUpperCase()}_API_KEY`,
        ...(a.reasoningEffort ? { reasoning_effort: a.reasoningEffort } : {}),
      },
    })),
    router_settings: {
      routing_strategy: 'role-based',
      num_retries: 3,
      fallbacks: [
        { 'orchestrator-anthropic': ['backend-openai'] },
        { 'main-actor-anthropic': ['backend-openai', 'classifier-anthropic'] },
        { 'researcher-moonshot': ['main-actor-anthropic'] },
      ],
    },
  };
}

// ─── 18차: 자동 리밋 감지 + 멀티 CLI 폴백 ────────────────
// "리밋 걸렸다 → 제미나이로 넘어가자" 자동화
// Claude Code → Gemini CLI → GPT Codex 무중단 스위칭

export type CLIProvider = 'claude-code' | 'gemini-cli' | 'gpt-codex';

interface ProviderStatus {
  provider: CLIProvider;
  model: string;
  available: boolean;
  rateLimited: boolean;
  rateLimitResetAt?: string;
  totalRequests: number;
  failedRequests: number;
  avgLatencyMs: number;
  cost: 'free' | 'paid';
  strength: string;
}

const providerStatuses: Map<CLIProvider, ProviderStatus> = new Map([
  ['claude-code', {
    provider: 'claude-code', model: 'claude-opus-4-6',
    available: true, rateLimited: false, totalRequests: 0, failedRequests: 0,
    avgLatencyMs: 0, cost: 'paid', strength: 'coding-best',
  }],
  ['gemini-cli', {
    provider: 'gemini-cli', model: 'gemini-3.1-pro',
    available: true, rateLimited: false, totalRequests: 0, failedRequests: 0,
    avgLatencyMs: 0, cost: 'free', strength: 'free-tier-backup',
  }],
  ['gpt-codex', {
    provider: 'gpt-codex', model: 'gpt-5.3-codex',
    available: true, rateLimited: false, totalRequests: 0, failedRequests: 0,
    avgLatencyMs: 0, cost: 'paid', strength: 'vibe-coding',
  }],
]);

/** 리밋 감지 — 429/rate_limit 응답 시 자동 전환 */
export function reportRateLimit(provider: CLIProvider): CLIProvider {
  const status = providerStatuses.get(provider);
  if (status) {
    status.rateLimited = true;
    status.rateLimitResetAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
    status.failedRequests++;
  }
  
  // 자동 폴백 순서: claude → gemini → codex → claude(대기)
  const fallbackOrder: CLIProvider[] = ['claude-code', 'gemini-cli', 'gpt-codex'];
  for (const fb of fallbackOrder) {
    const fbStatus = providerStatuses.get(fb);
    if (fbStatus && !fbStatus.rateLimited && fbStatus.available) {
      return fb;
    }
  }
  
  // 모두 리밋 → 가장 빨리 풀리는 것 선택
  let earliest: CLIProvider = 'claude-code';
  let earliestTime = Infinity;
  for (const [name, s] of providerStatuses) {
    if (s.rateLimitResetAt) {
      const t = new Date(s.rateLimitResetAt).getTime();
      if (t < earliestTime) { earliestTime = t; earliest = name; }
    }
  }
  return earliest;
}

/** 리밋 해제 체크 (주기적 호출) */
export function checkRateLimitReset(): void {
  const now = Date.now();
  for (const [_, status] of providerStatuses) {
    if (status.rateLimited && status.rateLimitResetAt) {
      if (new Date(status.rateLimitResetAt).getTime() <= now) {
        status.rateLimited = false;
        status.rateLimitResetAt = undefined;
      }
    }
  }
}

/** 최적 프로바이더 자동 선택 (비용/속도/가용성 종합) */
export function selectOptimalProvider(task: {
  type: string;
  urgency: 'low' | 'medium' | 'high';
  preferFree: boolean;
}): { provider: CLIProvider; model: string; reason: string } {
  checkRateLimitReset();
  
  // 1. 무료 선호 + Gemini 가용 → Gemini
  if (task.preferFree) {
    const gemini = providerStatuses.get('gemini-cli')!;
    if (!gemini.rateLimited) {
      return { provider: 'gemini-cli', model: gemini.model, reason: 'Free tier available' };
    }
  }
  
  // 2. 긴급 → Claude (최강 코딩)
  if (task.urgency === 'high') {
    const claude = providerStatuses.get('claude-code')!;
    if (!claude.rateLimited) {
      return { provider: 'claude-code', model: claude.model, reason: 'Highest coding quality' };
    }
    // Claude 리밋 → Codex 폴백
    const codex = providerStatuses.get('gpt-codex')!;
    if (!codex.rateLimited) {
      return { provider: 'gpt-codex', model: codex.model, reason: 'Claude rate-limited, Codex fallback' };
    }
    // 둘 다 리밋 → Gemini
    return { provider: 'gemini-cli', model: 'gemini-3.1-pro', reason: 'All paid limited, free fallback' };
  }
  
  // 3. 기본 → Claude
  const claude = providerStatuses.get('claude-code')!;
  if (!claude.rateLimited) {
    return { provider: 'claude-code', model: claude.model, reason: 'Default best' };
  }
  
  // 4. Claude 리밋 → Gemini 자동 스위칭
  return { provider: 'gemini-cli', model: 'gemini-3.1-pro', reason: 'Auto-switch: Claude rate-limited' };
}

/** 프로바이더 상태 전체 조회 */
export function getProviderStatuses(): ProviderStatus[] {
  checkRateLimitReset();
  return Array.from(providerStatuses.values());
}

/** 요청 성공 기록 */
export function recordProviderSuccess(provider: CLIProvider, latencyMs: number): void {
  const status = providerStatuses.get(provider);
  if (status) {
    status.totalRequests++;
    status.avgLatencyMs = (status.avgLatencyMs * (status.totalRequests - 1) + latencyMs) / status.totalRequests;
  }
}

// ─── 21차: 하네스 팀 → Obsidian 자동 기록 ────
export function recordHarnessToObsidian(config: any): void {
  try {
    const { harnessToObsidian } = require('./ontology-learning.js');
    harnessToObsidian(config);
  } catch {}
}

// ─── 29차: 팀 성과 → 5대 품질 축에 피드백 ────
export function getTeamPerformanceForQuality(): {
  totalTeams: number; avgQuality: number; bestPattern: string;
} {
  // 팀 실행 이력 기반 성과 측정
  const status = getTeamStatus();
  const totalTeams = status.teammates.length;
  const doneRate = status.tasks.done / Math.max(status.tasks.done + status.tasks.failed + status.tasks.pending, 1);
  
  // Harness 리포트
  const harnessReport = getHarnessReport();
  const bestPattern = Object.entries(harnessReport.patterns)
    .sort(([,a], [,b]) => (b as number) - (a as number))[0]?.[0] || 'pipeline';
  
  // compound-learning에 팀 성과 기록
  try {
    const { learnRoute } = require('./compound-learning.js');
    learnRoute(`team-performance:${bestPattern}`, `quality:${(doneRate * 100).toFixed(0)}`, doneRate > 0.7, Date.now());
  } catch {}
  
  return { totalTeams, avgQuality: doneRate * 100, bestPattern };
}

// ─── 31차: advanced-systems ↔ content-ingestion 양방향 강화 ────
export function ingestTeamOutput(teamName: string, output: any): boolean {
  try {
    const { ingestWithHarness } = require('./content-ingestion.js');
    ingestWithHarness({
      type: 'team-output', source: teamName,
      data: { output, timestamp: new Date().toISOString() },
    });
    return true;
  } catch { return false; }
}

// ─── 32차: advanced-systems → tech-knowledge 양방향 ────
export function optimizeTeamWithTech(): { pattern: string; recommendedTechs: string[] } {
  try {
    const { getTechForWorkflow, detectTechSynergyForEvolution } = require('./tech-knowledge.js');
    const techs = getTechForWorkflow('records');
    const synergies = detectTechSynergyForEvolution();
    
    // 시너지 높은 기술 → 팀 구성에 반영
    const { selectHarnessPattern } = require('./advanced-systems.js');
    const pattern = selectHarnessPattern({
      description: 'tech-optimized',
      agentCount: Math.min(techs.length, 5),
      requiresCommunication: synergies.synergies.length >= 2,
      isSequential: false,
      requiresReview: true,
    });
    
    return { pattern, recommendedTechs: techs };
  } catch {
    return { pattern: 'pipeline', recommendedTechs: [] };
  }
}
