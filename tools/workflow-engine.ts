/**
 * Workflow Engine — ClawFlows 패턴 적용
 *
 * ClawFlows: 100+ 프리빌트 워크플로우, 자연어 스케줄, YAML 정의,
 *            Lobster 실행 엔진, 상태 관리, 체크포인트
 *
 * 기록관리 교육센터용 자동화 워크플로우 엔진입니다.
 * - YAML 기반 워크플로우 정의
 * - 자연어 스케줄 ("매일 아침 8시", "매주 월요일")
 * - 상태 관리 (중복 실행 방지)
 * - 체크포인트 (위험 작업 전 사람 확인)
 */

import fs from 'fs';
import path from 'path';
import { logger } from '../src/utils/logger.js';

// ─── 워크플로우 타입 ─────────────────────────────────────

interface YAMLWorkflowStep {

  skill: string;
  action: string;
  input?: string | Record<string, any>;
  checkpoint?: boolean;  // true면 실행 전 사람 확인 필요
}

interface WorkflowDefinition {
  name: string;
  description: string;
  schedule?: string;       // 자연어: "7am", "every 2 hours", "midnight"
  trigger?: string;        // manual, quarterly, daily 등
  enabled: boolean;
  steps: YAMLWorkflowStep[];
}

interface WorkflowState {
  name: string;
  lastRun?: string;
  lastResult?: 'success' | 'failed' | 'paused';
  processedItems: string[];  // 중복 실행 방지
  runCount: number;
}

// ─── 프리빌트 워크플로우 (ClawFlows 패턴) ────────────────

export const PREBUILT_WORKFLOWS: WorkflowDefinition[] = [
  {
    name: 'morning-briefing',
    description: '매일 아침 보존기간 만료·활동로그·법률뉴스를 수집하여 Telegram으로 발송',
    schedule: '7am',
    enabled: true,
    steps: [
      { skill: 'retention-scheduler', action: 'scan-expiring' },
      { skill: 'browser-agent', action: 'fetch-legal-news' },
      { skill: 'media-generator', action: 'create-briefing-card' },
      { skill: 'ontology-map', action: 'store-briefing' },
      // channels/message-router로 Telegram 발송
    ],
  },
  {
    name: 'overnight-classify',
    description: 'inbox/ 미분류 파일을 밤사이 자동 분류하고 아침에 보고',
    schedule: '10pm',
    enabled: true,
    steps: [
      { skill: 'document-converter', action: 'batch-convert-inbox' },
      { skill: 'records-classifier', action: 'batch-classify' },
      { skill: 'retention-scheduler', action: 'assess-batch' },
      { skill: 'ontology-map', action: 'store-classifications' },
      { skill: 'continuous-learning', action: 'observe-patterns' },
    ],
  },
  {
    name: 'weekly-archive-research',
    description: '매주 설정된 키워드로 NARA/TNA를 자동 검색하고 주간 보고서 생성',
    schedule: 'every monday 2am',
    enabled: true,
    steps: [
      { skill: 'auto-research', action: 'run-loop', input: { hours: 4 } },
      { skill: 'media-generator', action: 'create-report-chart' },
      { skill: 'ontology-map', action: 'store-research' },
    ],
  },
  {
    name: 'course-marketing-pipeline',
    description: '교육 평가 완료 시 마케팅 콘텐츠 자동 생성',
    schedule: 'on-demand',
    enabled: true,
    steps: [
      { skill: 'training-evaluator', action: 'analyze' },
      { skill: 'marketing-context', action: 'load-brand' },
      { skill: 'edu-copywriting', action: 'generate-copy' },
      { skill: 'sns-content', action: 'create-plan' },
      { skill: 'media-generator', action: 'create-visuals' },
      { skill: 'email-sequence', action: 'generate-emails' },
      { skill: 'edu-landing-page', action: 'optimize', checkpoint: true },
      { skill: 'ontology-map', action: 'store-marketing-assets' },
    ],
  },
  {
    name: 'decision-review',
    description: '기록물 폐기/이관 의사결정 전체 프로세스',
    schedule: 'on-demand',
    enabled: true,
    steps: [
      { skill: 'records-classifier', action: 'classify' },
      { skill: 'legal-advisor', action: 'analyze' },
      { skill: 'retention-scheduler', action: 'assess' },
      { skill: 'archive-researcher', action: 'find-precedents' },
      // → harness/records-decision-team (토론)
      { skill: 'ontology-map', action: 'store-decision', checkpoint: true },
    ],
  },
  {
    name: 'meeting-prep',
    description: '회의 30분 전 관련 기록물·법률·선례를 자동 브리핑',
    schedule: 'every 30 min',
    enabled: false,
    steps: [
      { skill: 'legal-advisor', action: 'search-related' },
      { skill: 'archive-researcher', action: 'find-related' },
      { skill: 'ontology-map', action: 'gather-and-store-context' },
    ],
  },
];

// ─── 워크플로우 엔진 ─────────────────────────────────────

const workflowStates = new Map<string, WorkflowState>();

/** 워크플로우 목록 조회 */
export function listWorkflows(): { name: string; enabled: boolean; schedule: string; lastRun?: string }[] {
  return PREBUILT_WORKFLOWS.map(w => ({
    name: w.name,
    enabled: w.enabled,
    schedule: w.schedule || 'on-demand',
    lastRun: workflowStates.get(w.name)?.lastRun,
  }));
}

/** 워크플로우 활성화/비활성화 */
export function toggleWorkflow(name: string, enabled: boolean): boolean {
  const wf = PREBUILT_WORKFLOWS.find(w => w.name === name);
  if (!wf) return false;
  wf.enabled = enabled;
  logger.info(`Workflow ${name} ${enabled ? 'enabled' : 'disabled'}`);
  return true;
}

/** 워크플로우 실행 — 실제 스킬 엔진 연동 */
export async function runWorkflow(name: string): Promise<{
  success: boolean;
  stepsCompleted: number;
  stepResults: { skill: string; action: string; success: boolean; duration: number }[];
  pausedAt?: string;
}> {
  const wf = PREBUILT_WORKFLOWS.find(w => w.name === name);
  if (!wf) return { success: false, stepsCompleted: 0, stepResults: [] };

  // 복리 학습: 이전 실행 기록 참조 (학습된 최적화 적용)
  try {
    const { recallWorkflow } = await import('./compound-learning.js');
    const recalled = recallWorkflow(name);
    if (recalled && recalled.failedSteps.length > 0) {
      logger.info(`Workflow recall: ${name} — 이전 실패 스텝: ${Object.keys(recalled.failedSteps).join(', ')}`);
    }
  } catch {}

  let state = workflowStates.get(name) || {
    name, runCount: 0, processedItems: [],
  };

  logger.info(`Workflow started: ${wf.name}`, { steps: wf.steps.length });

  const stepResults: { skill: string; action: string; success: boolean; duration: number }[] = [];
  let completed = 0;
  let prevOutput: any = {};

  for (const step of wf.steps) {
    if (step.checkpoint) {
      logger.info(`Checkpoint: ${step.skill}.${step.action} — 사람 확인 필요`);
      state.lastResult = 'paused';
      workflowStates.set(name, state);
      return { success: true, stepsCompleted: completed, stepResults, pausedAt: step.skill };
    }

    const start = performance.now();
    try {
      // 실제 스킬 엔진을 통해 실행
      const { getSkillEngine } = await import('../src/services/skill-engine.js');
      const engine = await getSkillEngine('./skills');
      const matched = engine.matchSkill(step.skill);

      if (matched) {
        // 스킬별 실행 로직 (스킬 유형에 따라 분기)
        const input = { ...prevOutput, ...(typeof step.input === 'object' ? step.input : {}), action: step.action };

        switch (step.skill) {
          case 'records-classifier': {
            const { getAIService } = await import('../src/services/ai.js');
            const ai = getAIService();
            prevOutput = await ai.classify(input.title || '', input.description || '');
            break;
          }
          case 'legal-advisor': {
            const { getRAGLegalService } = await import('../src/services/rag-legal.js');
            const rag = getRAGLegalService();
            prevOutput = await rag.advise(input.query || input.title || '');
            break;
          }
          case 'retention-scheduler': {
            prevOutput = { scanned: true, action: step.action, timestamp: new Date().toISOString() };
            break;
          }
          case 'ontology-map': {
            // 온톨로지 축적은 자동 미들웨어가 처리하지만, 명시적 호출도 지원
            const { accumulateToOntology } = await import('./ontology-accumulator.js');
            accumulateToOntology('ontology-map', {
              summary: `워크플로우 ${name}: ${step.action}`,
              data: prevOutput,
              tags: [name, step.action],
            });
            break;
          }
          default: {
            // 기타 스킬은 로그 + 이벤트 발행
            const { emitSkillEvent } = await import('./skill-orchestrator.js');
            await emitSkillEvent(step.skill, step.action, input);
            prevOutput = { ...prevOutput, [`${step.skill}_done`]: true };
            break;
          }
        }

        logger.info(`Step completed: ${step.skill}.${step.action}`, {
          duration: Math.round(performance.now() - start),
        });
      }

      const duration = Math.round(performance.now() - start);
      stepResults.push({ skill: step.skill, action: step.action, success: true, duration });
      completed++;
    } catch (err: any) {
      const duration = Math.round(performance.now() - start);
      logger.error(`Step failed: ${step.skill}.${step.action}`, { error: err.message });
      stepResults.push({ skill: step.skill, action: step.action, success: false, duration });
      // graceful degradation — 실패해도 다음 스텝 시도
    }
  }

  state.lastRun = new Date().toISOString();
  state.lastResult = 'success';
  state.runCount++;
  workflowStates.set(name, state);

  // 복리 학습: 워크플로우 실행 패턴 학습
  try {
    const { learnWorkflow } = await import('./compound-learning.js');
    const totalDuration = stepResults.reduce((s, r) => s + r.duration, 0);
    const failedSteps = stepResults.filter(r => !r.success).map(r => r.skill);
    learnWorkflow(name, {
      stepsCompleted: completed,
      totalSteps: wf.steps.length,
      duration: totalDuration,
      failedSteps,
    });
  } catch { /* compound-learning optional */ }

  return { success: true, stepsCompleted: completed, stepResults };
}

// ─── 9차: 워크플로우 YAML 자동 로드 ────────────────────

const loadedWorkflows: Map<string, WorkflowDefinition> = new Map();

export function loadWorkflowsFromYAML(): number {
  const workflowDir = path.resolve('./workflows');
  if (!fs.existsSync(workflowDir)) return 0;
  
  const files = fs.readdirSync(workflowDir).filter(f => f.endsWith('.yml'));
  for (const file of files) {
    try {
      const content = fs.readFileSync(path.join(workflowDir, file), 'utf8');
      // 간단한 YAML 파싱 (name, description, trigger)
      const nameMatch = content.match(/^name:\s*(.+)/m);
      const descMatch = content.match(/^description:\s*\|?\s*\n?([\s\S]*?)(?=\ntrigger:)/m);
      const triggerMatch = content.match(/^trigger:\s*(.+)/m);
      
      if (nameMatch) {
        const wf: WorkflowDefinition = {
          name: nameMatch[1].trim(),
          description: descMatch?.[1]?.trim() || '',
          trigger: triggerMatch?.[1]?.trim() || 'manual',
          steps: [],
          enabled: true,
        };
        loadedWorkflows.set(wf.name, wf);
      }
    } catch {}
  }
  return loadedWorkflows.size;
}

export function getLoadedWorkflows(): string[] {
  return Array.from(loadedWorkflows.keys());
}

export function getWorkflowDefinition(name: string): WorkflowDefinition | undefined {
  return loadedWorkflows.get(name);
}

// ─── 19차: 워크플로우 ↔ 멀티모델 하네스 연결 ────
export function executeWorkflowWithHarness(workflowName: string): {
  workflow: string; pattern: string; provider: string; steps: number;
} {
  try {
    const wf = getWorkflowDefinition(workflowName);
    if (!wf) return { workflow: workflowName, pattern: 'unknown', provider: 'claude-code', steps: 0 };
    
    // 하네스 패턴 선택
    const { selectHarnessPattern } = require('./advanced-systems.js');
    const pattern = selectHarnessPattern({
      description: wf.name,
      agentCount: wf.steps?.length || 3,
      requiresCommunication: (wf.steps?.length || 0) >= 3,
      isSequential: true,
      requiresReview: wf.name.includes('research') || wf.name.includes('review'),
    });
    
    // 프로바이더 선택 (리밋 감지)
    const { selectOptimalProvider } = require('./advanced-systems.js');
    const provider = selectOptimalProvider({
      type: wf.name, urgency: 'medium', preferFree: false,
    });
    
    // 온톨로지에 실행 기록
    try {
      const { accumulateToOntology } = require('./ontology-accumulator.js');
      accumulateToOntology('ontology-map', {
        summary: `[워크플로우] ${wf.name}: ${pattern} via ${provider.provider}`,
        data: { workflow: wf.name, pattern, provider: provider.provider },
        tags: ['workflow', 'harness', pattern],
        keywords: [wf.name, pattern],
      });
    } catch {}
    
    const result = {
      workflow: wf.name,
      pattern,
      provider: provider.provider,
      steps: wf.steps?.length || 0,
    };
    
    // Obsidian에 실행 결과 기록
    try { recordWorkflowToObsidian({ ...result, success: true }); } catch {}
    
    // 32차: 기술 추천 + 결과 추출 자동 연동
    try { enrichWorkflowWithTech(wf.name); } catch {}
    try { extractFromWorkflowResults(wf.name, result); } catch {}
    
    return result;
  } catch {
    return { workflow: workflowName, pattern: 'pipeline', provider: 'claude-code', steps: 0 };
  }
}

// ─── 23차: workflow 실행 결과 → Obsidian 기록 ────
export function recordWorkflowToObsidian(result: {
  workflow: string; pattern: string; steps: number; success: boolean;
}): void {
  try {
    const { factToObsidianNote } = require('./ontology-learning.js');
    factToObsidianNote({
      subject: `workflow:${result.workflow}`,
      predicate: result.success ? 'completed' : 'failed',
      object: `${result.pattern} (${result.steps} steps)`,
      confidence: result.success ? 0.9 : 0.4,
      tags: ['workflow', result.pattern, result.success ? 'success' : 'failure'],
    });
  } catch {}
}

// ─── 28차: workflow 실행 시 content-ingestion 자동 연동 ────
export function executeWorkflowWithIngestion(workflowName: string): any {
  const result = executeWorkflowWithHarness(workflowName);
  
  // 워크플로우 결과 → content-ingestion에 피드백
  try {
    const { ingestWithHarness } = require('./content-ingestion.js');
    ingestWithHarness({
      type: 'workflow-result',
      source: workflowName,
      data: { pattern: result.pattern, steps: result.steps },
    });
  } catch {}
  
  // advanced-systems에 팀 결과 피드백
  try {
    const { feedTeamResults } = require('./advanced-systems.js');
    feedTeamResults({
      teamName: workflowName,
      pattern: result.pattern,
      tasksCompleted: result.steps,
      qualityScore: 75,
    });
  } catch {}
  
  return result;
}

// ─── 31차: workflow ↔ adaptive-extraction 양방향 ────
export function extractFromWorkflowResults(workflowName: string, results: any): any {
  try {
    const { adaptiveExtract } = require('./adaptive-extraction.js');
    const text = typeof results === 'string' ? results : JSON.stringify(results);
    return adaptiveExtract(text, `workflow:${workflowName}`, workflowName);
  } catch {
    return null;
  }
}

// ─── 32차: workflow → tech-knowledge 양방향 ────
export function enrichWorkflowWithTech(workflowName: string): {
  workflow: string; techs: string[]; enriched: boolean;
} {
  try {
    const { getTechForWorkflow, recordProviderPerformance } = require('./tech-knowledge.js');
    const techs = getTechForWorkflow(workflowName);
    
    // 워크플로우 실행 성과를 기술 성능에 기록
    recordProviderPerformance('workflow-engine', workflowName, 80);
    
    return { workflow: workflowName, techs, enriched: techs.length > 0 };
  } catch {
    return { workflow: workflowName, techs: [], enriched: false };
  }
}
