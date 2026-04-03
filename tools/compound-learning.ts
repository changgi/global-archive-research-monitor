/**
 * Compound Learning Bus — 복리 학습 신경망
 *
 * 모든 컴포넌트가 이 버스를 통해 학습하고 참조합니다.
 * 참조할 때마다 참조 자체가 학습이 되어 다음 참조가 더 빨라집니다.
 *
 * 연결된 컴포넌트:
 *   skill-hub      → 스킬 실행 결과 학습 + 라우팅 패턴 학습
 *   workflow-engine → 워크플로우 실행 패턴 학습
 *   middleware      → 차단/통과 패턴 학습
 *   orchestrator   → 파이프라인 최적 경로 학습
 *   channels       → 메시지 라우팅 패턴 학습
 *   scheduler      → 주기적 학습 사이클
 *   AI service     → 학습된 지식으로 프롬프트 보강
 *   skill-discovery → 검색 패턴 학습
 *
 * 복리 공식:
 *   Knowledge(t) = Knowledge(t-1) × (1 + learning_rate) + new_observations
 *   Speed(t) = base_speed / (1 + log(references))
 */

import { logger } from '../src/utils/logger.js';
import { observe as evoObserve } from './self-evolution.js';
import { smartQuery, extractFactsFromNote, runLearningCycle, queryHotPath } from './ontology-learning.js';
import { accumulateToOntology } from './ontology-accumulator.js';
import fs from 'fs';
import path from 'path';

// ─── 라우팅 학습 (skill-hub용) ─────────────────────────────

interface RouteMemory {
  query: string;
  matchedSkill: string;
  success: boolean;
  hitCount: number;
  avgDuration: number;
  lastUsed: string;
}

const routeMemory = new Map<string, RouteMemory>();
const ROUTE_MEMORY_FILE = './data/evolution/route-memory.json';

// 로딩
try {
  const saved = JSON.parse(fs.readFileSync(ROUTE_MEMORY_FILE, 'utf-8'));
  for (const [k, v] of Object.entries(saved)) routeMemory.set(k, v as RouteMemory);
} catch {}

/** 라우팅 결과를 학습 */
export function learnRoute(query: string, skill: string, success: boolean, duration: number) {
  const key = normalizeQuery(query);
  const existing = routeMemory.get(key);

  if (existing) {
    existing.hitCount++;
    existing.avgDuration = (existing.avgDuration * (existing.hitCount - 1) + duration) / existing.hitCount;
    existing.success = success;
    existing.lastUsed = new Date().toISOString();
    if (success && existing.matchedSkill !== skill) {
      existing.matchedSkill = skill; // 더 성공적인 스킬로 업데이트
    }
  } else {
    routeMemory.set(key, {
      query: key, matchedSkill: skill, success, hitCount: 1,
      avgDuration: duration, lastUsed: new Date().toISOString(),
    });
  }

  // 100개마다 저장
  if (routeMemory.size % 100 === 0) saveRouteMemory();
  
  // 10회 학습마다 Obsidian 기록
  if (routeMemory.size % 10 === 0) {
    try { recordLearningToObsidian(key, success); } catch {}
  }
}

/** 학습된 라우팅으로 빠른 매칭 (기존 fuzzy 매칭보다 빠름) */
export function recallRoute(query: string): { skill: string; confidence: number } | null {
  const key = normalizeQuery(query);
  const exact = routeMemory.get(key);
  if (exact && exact.success && exact.hitCount >= 3) {
    exact.hitCount++; // 참조 자체가 학습
    return { skill: exact.matchedSkill, confidence: Math.min(0.99, 0.7 + exact.hitCount * 0.02) };
  }

  // 유사 쿼리 검색 (토큰 매칭)
  const tokens = key.split(/\s+/);
  let bestMatch: RouteMemory | null = null;
  let bestScore = 0;

  for (const [, mem] of routeMemory) {
    if (!mem.success || mem.hitCount < 2) continue;
    const memTokens = mem.query.split(/\s+/);
    const overlap = tokens.filter(t => memTokens.includes(t)).length;
    const score = overlap / Math.max(tokens.length, memTokens.length);
    if (score > bestScore && score > 0.5) {
      bestScore = score;
      bestMatch = mem;
    }
  }

  if (bestMatch) {
    bestMatch.hitCount++; // 유사 참조도 학습
    return { skill: bestMatch.matchedSkill, confidence: bestScore * 0.8 };
  }

  return null;
}

function normalizeQuery(q: string): string {
  return q.toLowerCase().replace(/[^\w가-힣\s]/g, '').trim();
}

function saveRouteMemory() {
  try {
    const dir = path.dirname(ROUTE_MEMORY_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const obj: Record<string, RouteMemory> = {};
    for (const [k, v] of routeMemory) obj[k] = v;
    fs.writeFileSync(ROUTE_MEMORY_FILE, JSON.stringify(obj, null, 2));
  } catch {}
}

// ─── 워크플로우 학습 ────────────────────────────────────────

interface WorkflowMemory {
  name: string;
  runCount: number;
  avgDuration: number;
  avgStepsCompleted: number;
  failedSteps: Record<string, number>;  // 실패한 스텝별 카운트
  lastRun: string;
  optimizations: string[];              // 적용된 최적화 메모
}

const workflowMemory = new Map<string, WorkflowMemory>();

export function learnWorkflow(name: string, result: {
  stepsCompleted: number;
  totalSteps: number;
  duration: number;
  failedSteps?: string[];
}) {
  const existing = workflowMemory.get(name);

  if (existing) {
    existing.runCount++;
    existing.avgDuration = (existing.avgDuration * (existing.runCount - 1) + result.duration) / existing.runCount;
    existing.avgStepsCompleted = (existing.avgStepsCompleted * (existing.runCount - 1) + result.stepsCompleted) / existing.runCount;
    existing.lastRun = new Date().toISOString();
    for (const step of result.failedSteps || []) {
      existing.failedSteps[step] = (existing.failedSteps[step] || 0) + 1;
    }
  } else {
    workflowMemory.set(name, {
      name, runCount: 1, avgDuration: result.duration,
      avgStepsCompleted: result.stepsCompleted,
      failedSteps: {},
      lastRun: new Date().toISOString(),
      optimizations: [],
    });
  }

  // 자주 실패하는 스텝 감지 → 자동 개선 제안
  const mem = workflowMemory.get(name)!;
  for (const [step, count] of Object.entries(mem.failedSteps)) {
    if (count >= 3 && !mem.optimizations.includes(`skip-${step}`)) {
      mem.optimizations.push(`skip-${step}`);
      logger.info(`Workflow learning: ${name} — step "${step}" fails ${count}x, consider skipping`);
    }
  }
}

export function recallWorkflow(name: string): WorkflowMemory | null {
  return workflowMemory.get(name) || null;
}

// ─── 미들웨어 학습 ──────────────────────────────────────────

interface MiddlewareMemory {
  name: string;
  blockCount: number;
  passCount: number;
  blockRate: number;
  recentBlocks: { reason: string; skill: string; timestamp: string }[];
}

const middlewareMemory = new Map<string, MiddlewareMemory>();

export function learnMiddleware(name: string, action: 'block' | 'pass', skill: string, reason?: string) {
  const existing = middlewareMemory.get(name);

  if (existing) {
    if (action === 'block') {
      existing.blockCount++;
      existing.recentBlocks.push({ reason: reason || '', skill, timestamp: new Date().toISOString() });
      if (existing.recentBlocks.length > 20) existing.recentBlocks.shift();
    } else {
      existing.passCount++;
    }
    existing.blockRate = existing.blockCount / (existing.blockCount + existing.passCount);
  } else {
    middlewareMemory.set(name, {
      name,
      blockCount: action === 'block' ? 1 : 0,
      passCount: action === 'pass' ? 1 : 0,
      blockRate: action === 'block' ? 1 : 0,
      recentBlocks: action === 'block' ? [{ reason: reason || '', skill, timestamp: new Date().toISOString() }] : [],
    });
  }
}

// ─── 채널 학습 ──────────────────────────────────────────────

interface ChannelMemory {
  platform: string;
  queryToSkill: Map<string, { skill: string; count: number }>;
  totalMessages: number;
  avgResponseTime: number;
}

const channelMemory = new Map<string, ChannelMemory>();

export function learnChannel(platform: string, query: string, skill: string, responseTime: number) {
  if (!channelMemory.has(platform)) {
    channelMemory.set(platform, {
      platform, queryToSkill: new Map(), totalMessages: 0, avgResponseTime: 0,
    });
  }

  const mem = channelMemory.get(platform)!;
  mem.totalMessages++;
  mem.avgResponseTime = (mem.avgResponseTime * (mem.totalMessages - 1) + responseTime) / mem.totalMessages;

  const key = normalizeQuery(query);
  const existing = mem.queryToSkill.get(key);
  if (existing) {
    existing.count++;
    if (existing.skill !== skill) existing.skill = skill; // 최신 매칭으로 업데이트
  } else {
    mem.queryToSkill.set(key, { skill, count: 1 });
  }
}

export function recallChannel(platform: string, query: string): string | null {
  const mem = channelMemory.get(platform);
  if (!mem) return null;
  const key = normalizeQuery(query);
  const match = mem.queryToSkill.get(key);
  return match && match.count >= 2 ? match.skill : null;
}

// ─── AI 프롬프트 보강 (학습된 지식 주입) ────────────────────

export function enrichPrompt(skill: string, query: string): string {
  const parts: string[] = [];

  // 1. 핫패스에서 관련 지식 즉시 참조
  const hotResult = queryHotPath(query, skill);
  if (hotResult) {
    parts.push(`[학습된 지식] ${query} → ${hotResult}`);
  }

  // 2. 사실 인덱스에서 관련 사실 참조
  const facts = smartQuery(`${skill} ${query}`, 3);
  if (facts.results.length > 0) {
    const factLines = facts.results.map(f => `${f.subject} ${f.predicate} ${f.object}`);
    parts.push(`[참조 사실]\n${factLines.join('\n')}`);
  }

  // 3. 라우팅 히스토리에서 유사 쿼리 결과
  const recalled = recallRoute(query);
  if (recalled && recalled.confidence > 0.8) {
    parts.push(`[이전 경험] 유사 쿼리 → ${recalled.skill} (신뢰도 ${(recalled.confidence * 100).toFixed(0)}%)`);
  }

  return parts.length > 0 ? '\n\n' + parts.join('\n\n') : '';
}

// ─── 전체 복리 학습 리포트 ──────────────────────────────────

export function getCompoundLearningReport(): {
  routeMemory: { total: number; successRate: number; top5: { query: string; skill: string; hits: number }[] };
  workflowMemory: { total: number; optimizations: number };
  middlewareMemory: { total: number; totalBlocks: number };
  channelMemory: { platforms: number; totalMessages: number };
  acceleration: { routeRecallRate: number; promptEnrichRate: number; hotpathHitRate: number };
} {
  const routeEntries = Array.from(routeMemory.values());
  const successRoutes = routeEntries.filter(r => r.success);

  return {
    routeMemory: {
      total: routeMemory.size,
      successRate: routeEntries.length > 0 ? Math.round((successRoutes.length / routeEntries.length) * 100) : 0,
      top5: routeEntries.sort((a, b) => b.hitCount - a.hitCount).slice(0, 5)
        .map(r => ({ query: r.query, skill: r.matchedSkill, hits: r.hitCount })),
    },
    workflowMemory: {
      total: workflowMemory.size,
      optimizations: Array.from(workflowMemory.values()).reduce((s, w) => s + w.optimizations.length, 0),
    },
    middlewareMemory: {
      total: middlewareMemory.size,
      totalBlocks: Array.from(middlewareMemory.values()).reduce((s, m) => s + m.blockCount, 0),
    },
    channelMemory: {
      platforms: channelMemory.size,
      totalMessages: Array.from(channelMemory.values()).reduce((s, c) => s + c.totalMessages, 0),
    },
    acceleration: {
      routeRecallRate: routeMemory.size > 0 ? Math.round((routeEntries.filter(r => r.hitCount >= 3).length / routeEntries.length) * 100) : 0,
      promptEnrichRate: 0, // 런타임에서 측정
      hotpathHitRate: 0,   // ontology-learning에서 측정
    },
  };
}

// ─── 주기적 학습 사이클 (scheduler 등록용) ───────────────────

export function runCompoundLearningCycle(): {
  ontologyLearning: any;
  routesSaved: number;
  workflowsAnalyzed: number;
  timestamp: string;
} {
  // 1. 온톨로지 학습 사이클
  const ontologyResult = runLearningCycle();

  // 2. 라우팅 메모리 저장
  saveRouteMemory();

  // 3. 워크플로우 최적화 분석
  let optimizations = 0;
  for (const [, mem] of workflowMemory) {
    for (const [step, count] of Object.entries(mem.failedSteps)) {
      if (count >= 5) optimizations++;
    }
  }

  const result = {
    ontologyLearning: ontologyResult,
    routesSaved: routeMemory.size,
    workflowsAnalyzed: workflowMemory.size,
    timestamp: new Date().toISOString(),
  };

  logger.info('Compound learning cycle complete', result);
  return result;
}

// ─── Memory Bank 패턴: 사실 통합 + 크로스 프로젝트 ─────────

/** 학습 사이클에 사실 통합 추가 */
export async function runFactConsolidation(): Promise<{
  merged: number; superseded: number; contradictions: string[];
}> {
  try {
    const { consolidateFacts } = await import('./ontology-learning.js');
    return consolidateFacts();
  } catch {
    return { merged: 0, superseded: 0, contradictions: [] };
  }
}

/** 크로스 프로젝트 인사이트 — 유사한 결정/패턴 발견 */
export function crossProjectInsight(query: string): {
  source: string;
  similarDecisions: { skill: string; query: string; result: string; hits: number }[];
} {
  // routeMemory에서 유사 쿼리 검색
  const tokens = query.toLowerCase().split(/\s+/);
  const matches: { skill: string; query: string; result: string; hits: number }[] = [];

  for (const [, mem] of routeMemory) {
    if (!mem.success) continue;
    const memTokens = mem.query.split(/\s+/);
    const overlap = tokens.filter(t => memTokens.includes(t)).length;
    if (overlap >= 1) {
      matches.push({
        skill: mem.matchedSkill,
        query: mem.query,
        result: `→ ${mem.matchedSkill} (${mem.hitCount}회 실행, 평균 ${Math.round(mem.avgDuration)}ms)`,
        hits: mem.hitCount,
      });
    }
  }

  return {
    source: 'route-memory',
    similarDecisions: matches.sort((a, b) => b.hits - a.hits).slice(0, 10),
  };
}

// ─── 13차: Harness ↔ Compound Learning 연결 ────
// 하네스 패턴별 성과를 복리 학습에 축적
export function learnFromHarness(result: {
  pattern: string; domain: string; qualityScore: number;
}): void {
  // 패턴별 학습 경로
  learnRoute(
    `harness:${result.pattern}:${result.domain}`,
    `harness-${result.pattern}`,
    result.qualityScore > 70,
    Date.now()
  );
  
  // 온톨로지에도 축적
  try {
    const { accumulateToOntology } = require('./ontology-accumulator.js');
    accumulateToOntology('ontology-map', {
      summary: `[하네스 복리] ${result.pattern}@${result.domain}: ${result.qualityScore}점`,
      data: result,
      tags: ['harness', 'compound', result.pattern],
      keywords: [result.pattern, result.domain, '하네스'],
    });
  } catch {}
}

// ─── 21차: 복리 학습 → Obsidian 노트 자동 생성 ────
export function recordLearningToObsidian(route: string, success: boolean): void {
  try {
    const { factToObsidianNote } = require('./ontology-learning.js');
    factToObsidianNote({
      subject: `compound-learning:${route}`,
      predicate: success ? 'succeeded' : 'failed',
      object: new Date().toISOString(),
      confidence: success ? 0.9 : 0.3,
      tags: ['compound', 'learning', success ? 'success' : 'failure'],
    });
  } catch {}
}

// ─── 24차: 상호 개선 — compound → self-evolution 피드백 ────
/** 학습 패턴에서 진화 트리거 감지 → self-evolution에 피드백 */
export function detectEvolutionTriggers(): {
  triggers: string[]; shouldEvolve: boolean;
} {
  const report = getCompoundLearningReport() as any;
  const triggers: string[] = [];
  
  // 성공률 하락 감지 → 자기진화 트리거
  if (report.successRate < 0.6) {
    triggers.push('success-rate-low: ' + report.successRate.toFixed(2));
  }
  
  // 특정 스킬 반복 실패 감지
  const failPatterns = Array.from(routeMemory.values())
    .filter(r => !r.success && r.hitCount >= 3);
  if (failPatterns.length > 0) {
    triggers.push(`repeated-failures: ${failPatterns.length} skills`);
  }
  
  // 새 패턴 발견 (진화 기회)
  if (report.totalRoutes > 50 && report.totalRoutes % 50 === 0) {
    triggers.push('milestone: ' + report.totalRoutes + ' routes learned');
  }
  
  const shouldEvolve = triggers.length > 0;
  
  // 트리거 발생 시 self-evolution에 알림
  if (shouldEvolve) {
    try {
      const { runSelfImprovementCycle } = require('./self-evolution.js');
      runSelfImprovementCycle();
    } catch {}
    
    // Obsidian 기록
    try { recordLearningToObsidian('evolution-trigger', shouldEvolve); } catch {}
  }
  
  return { triggers, shouldEvolve };
}
