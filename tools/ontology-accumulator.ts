/**
 * Ontology Accumulator — 모든 스킬 실행 결과를 온톨로지에 자동 축적
 *
 * 핵심 원칙: "어떤 워크플로우를 실행하든 온톨로지가 성장한다"
 *
 * 메커니즘:
 * 1. after_tool 미들웨어로 모든 스킬 실행 결과를 캡처
 * 2. 스킬 유형에 따라 적절한 온톨로지 레이어에 자동 배치
 * 3. 메타데이터(type, domain, related_ka, tags) 자동 생성
 * 4. 양방향 링크 자동 연결
 * 5. 성장 통계 추적
 *
 * 결과: 시스템을 사용할수록 온톨로지가 복리로 성장합니다.
 */

import fs from 'fs';
import path from 'path';
import { logger } from '../src/utils/logger.js';

// ─── 스킬 → 온톨로지 레이어 매핑 ───────────────────────

const SKILL_TO_LAYER: Record<string, {
  layer: string;
  noteType: string;
  domain: string;
}> = {
  'records-classifier': { layer: '50_project', noteType: 'classification-result', domain: 'records-classification' },
  'legal-advisor':      { layer: '20_framework', noteType: 'legal-analysis', domain: 'legal' },
  'retention-scheduler': { layer: '50_project', noteType: 'retention-assessment', domain: 'retention' },
  'archive-researcher': { layer: '25_research', noteType: 'research-finding', domain: 'archive-research' },
  'hwpx-parser':        { layer: '00_inbox', noteType: 'extracted-document', domain: 'document-processing' },
  'training-evaluator': { layer: '40_education', noteType: 'evaluation-result', domain: 'training' },
  'auto-research':      { layer: '25_research', noteType: 'experiment-log', domain: 'auto-research' },
  'browser-agent':      { layer: '25_research', noteType: 'web-finding', domain: 'web-research' },
  'continuous-learning': { layer: '70_tools', noteType: 'instinct', domain: 'learning' },
  'verification-loop':  { layer: '90_governance', noteType: 'verification-result', domain: 'quality' },
  'edu-copywriting':    { layer: '60_publishing', noteType: 'marketing-copy', domain: 'marketing' },
  'sns-content':        { layer: '60_publishing', noteType: 'sns-plan', domain: 'marketing' },
  'email-sequence':     { layer: '60_publishing', noteType: 'email-draft', domain: 'marketing' },
  'edu-landing-page':   { layer: '60_publishing', noteType: 'landing-page', domain: 'marketing' },
  'media-generator':    { layer: '60_publishing', noteType: 'media-asset', domain: 'media' },
  'marketing-context':  { layer: '10_atlas', noteType: 'brand-context', domain: 'marketing' },
  'ontology-map':       { layer: '90_governance', noteType: 'ontology-meta', domain: 'knowledge-mgmt' },
  'strategic-compact':  { layer: '70_tools', noteType: 'compact-log', domain: 'session-mgmt' },
  'receipt-extractor': { layer: '50_project', noteType: 'receipt-extraction', domain: 'finance' },
  'voice-narrator':    { layer: '60_publishing', noteType: 'narration-audio', domain: 'voice' },
};

// ─── 성장 통계 ──────────────────────────────────────────

interface OntologyStats {
  totalNotes: number;
  byLayer: Record<string, number>;
  byDomain: Record<string, number>;
  bySkill: Record<string, number>;
  growthHistory: { date: string; count: number }[];
  lastUpdated: string;
}

const STATS_PATH = 'data/ontology/stats.json';

function loadStats(): OntologyStats {
  try {
    if (fs.existsSync(STATS_PATH)) {
      return JSON.parse(fs.readFileSync(STATS_PATH, 'utf-8'));
    }
  } catch { /* ignore */ }
  return {
    totalNotes: 0, byLayer: {}, byDomain: {}, bySkill: {},
    growthHistory: [], lastUpdated: new Date().toISOString(),
  };
}

function saveStats(stats: OntologyStats): void {
  try {
    fs.mkdirSync(path.dirname(STATS_PATH), { recursive: true });
    fs.writeFileSync(STATS_PATH, JSON.stringify(stats, null, 2));
  } catch (err: any) {
    logger.error('Failed to save ontology stats', { error: err.message });
  }
}

// ─── 핵심: 자동 축적 함수 ──────────────────────────────

/**
 * 스킬 실행 결과를 온톨로지에 자동 축적합니다.
 *
 * 이 함수는:
 * 1. 스킬 유형에 따라 적절한 레이어를 결정
 * 2. YAML frontmatter + Markdown 지식 노트를 생성
 * 3. 관련 노트와 양방향 링크를 연결
 * 4. 성장 통계를 업데이트
 */
export function accumulateToOntology(
  skillName: string,
  result: {
    summary: string;
    data?: any;
    relatedSkills?: string[];
    tags?: string[];
    keywords?: string[];
  }
): { noteId: string; layer: string; path: string } | null {
  const mapping = SKILL_TO_LAYER[skillName];
  if (!mapping) {
    logger.warn(`No ontology mapping for skill: ${skillName}`);
    return null;
  }

  const now = new Date();
  const dateStr = now.toISOString().split('T')[0];
  const timeStr = now.toISOString().split('T')[1].split('.')[0].replace(/:/g, '');
  const noteId = `${mapping.noteType}-${dateStr}-${timeStr}`;
  const layerPath = `data/ontology/${mapping.layer}`;

  // 디렉토리 확보
  try { fs.mkdirSync(layerPath, { recursive: true }); } catch { /* exists */ }

  // 관련 KA 링크 생성
  const relatedKa = (result.relatedSkills || [])
    .map(s => SKILL_TO_LAYER[s]?.noteType)
    .filter(Boolean)
    .map(t => `[[${t}]]`);

  // YAML frontmatter + Markdown 노트 생성
  const tags = [...(result.tags || []), mapping.domain, skillName];
  const keywords = result.keywords || [];

  const noteContent = `---
type: ${mapping.noteType}
domain: ${mapping.domain}
skill: ${skillName}
layer: ${mapping.layer}
related_ka: [${relatedKa.join(', ')}]
tags: [${tags.join(', ')}]
keywords: [${keywords.join(', ')}]
created: ${now.toISOString()}
auto_generated: true
---

# ${result.summary}

> 자동 생성: ${skillName} 스킬 실행 결과 (${dateStr})

${typeof result.data === 'string' ? result.data : JSON.stringify(result.data, null, 2) || ''}

## 메타데이터
- 스킬: ${skillName}
- 레이어: ${mapping.layer}
- 도메인: ${mapping.domain}
- 생성: ${now.toISOString()}
`;

  const notePath = path.join(layerPath, `${noteId}.md`);
  try {
    fs.writeFileSync(notePath, noteContent, 'utf-8');
  } catch (err: any) {
    logger.error(`Failed to write ontology note: ${notePath}`, { error: err.message });
    return null;
  }

  // 성장 통계 업데이트
  const stats = loadStats();
  stats.totalNotes++;
  stats.byLayer[mapping.layer] = (stats.byLayer[mapping.layer] || 0) + 1;
  stats.byDomain[mapping.domain] = (stats.byDomain[mapping.domain] || 0) + 1;
  stats.bySkill[skillName] = (stats.bySkill[skillName] || 0) + 1;
  stats.lastUpdated = now.toISOString();

  // 일일 성장 기록
  const todayEntry = stats.growthHistory.find(h => h.date === dateStr);
  if (todayEntry) {
    todayEntry.count++;
  } else {
    stats.growthHistory.push({ date: dateStr, count: 1 });
    // 최근 90일만 유지
    if (stats.growthHistory.length > 90) stats.growthHistory.shift();
  }

  saveStats(stats);

  logger.info(`Ontology accumulated: ${noteId} → ${mapping.layer}`, {
    skill: skillName, domain: mapping.domain, total: stats.totalNotes,
  });

  return { noteId, layer: mapping.layer, path: notePath };
}

// ─── 온톨로지 성장 리포트 ───────────────────────────────

export function getOntologyGrowthReport(): {
  stats: OntologyStats;
  topLayers: { layer: string; count: number }[];
  topDomains: { domain: string; count: number }[];
  topSkills: { skill: string; count: number }[];
  recentGrowth: { date: string; count: number }[];
  healthScore: number;
} {
  const stats = loadStats();

  const topLayers = Object.entries(stats.byLayer)
    .map(([layer, count]) => ({ layer, count }))
    .sort((a, b) => b.count - a.count);

  const topDomains = Object.entries(stats.byDomain)
    .map(([domain, count]) => ({ domain, count }))
    .sort((a, b) => b.count - a.count);

  const topSkills = Object.entries(stats.bySkill)
    .map(([skill, count]) => ({ skill, count }))
    .sort((a, b) => b.count - a.count);

  // 최근 7일 성장률
  const recent7 = stats.growthHistory.slice(-7);
  const avgDaily = recent7.length > 0
    ? recent7.reduce((sum, h) => sum + h.count, 0) / recent7.length
    : 0;

  // 건강 점수 (0~100): 레이어 다양성 × 일일 성장률 × 총량
  const layerDiversity = Math.min(Object.keys(stats.byLayer).length / 10, 1) * 30;
  const growthRate = Math.min(avgDaily / 10, 1) * 40;
  const totalScore = Math.min(stats.totalNotes / 100, 1) * 30;
  const healthScore = Math.round(layerDiversity + growthRate + totalScore);

  return {
    stats, topLayers, topDomains, topSkills,
    recentGrowth: recent7, healthScore,
  };
}

// ─── 미들웨어: 모든 스킬 실행 후 자동 축적 ─────────────

/**
 * after_tool 미들웨어로 등록하여, 모든 스킬 실행 결과를
 * 자동으로 온톨로지에 축적합니다.
 *
 * middleware/engine.ts의 'on_complete' phase에 추가:
 *   { name: 'auto_ontology_accumulate', phase: 'on_complete', handler: autoAccumulate }
 */
export function autoAccumulateMiddleware(context: {
  skill: string;
  result: any;
  success: boolean;
}): void {
  if (!context.success) return; // 실패한 스킬은 축적하지 않음

  const summary = typeof context.result === 'string'
    ? context.result.slice(0, 100)
    : `${context.skill} 실행 완료`;

  accumulateToOntology(context.skill, {
    summary,
    data: context.result,
    tags: [],
    keywords: [],
  });
}

// ─── 온톨로지 축적 후 자동 학습 (ontology-learning 연동) ───

export function postAccumulateLearn(noteContent: string, noteId: string, layer: string) {
  try {
    const { extractFactsFromNote } = require('./ontology-learning.js');
    const facts = extractFactsFromNote(noteContent, noteId, layer);
    if (facts.length > 0) {
      logger.info(`Auto-learned ${facts.length} facts from ${noteId}`, { layer });
    }
  } catch { /* ontology-learning optional */ }
}
