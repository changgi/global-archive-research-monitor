/**
 * Tech Knowledge Engine — 외부 기술 복리 학습 시스템
 *
 * 32개 외부 기술 + 새로 발견되는 기술을 온톨로지에 축적하고
 * 사용할 때마다 학습하여 최적 기술 선택을 가속합니다.
 *
 * 복리 구조:
 *   기술 등록 → 온톨로지 30_ai-records에 축적
 *   기술 사용 → 성능 메트릭 기록 → 벤치마크 자동 업데이트
 *   새 기술 발견 → 기존 기술과 자동 비교 → 장점만 수용 판단
 *   비교 결과 → 온톨로지 25_research에 축적
 *   축적된 비교 → 다음 비교 시 즉시 참조 (핫패스)
 */

import { randomUUID } from 'crypto';

import fs from 'fs';
import path from 'path';
import { logger } from '../src/utils/logger.js';
import { accumulateToOntology } from './ontology-accumulator.js';

// ─── 타입 ────────────────────────────────────────────────────

interface TechKnowledge {
  id: string;
  name: string;
  version: string;
  category: string;
  stars?: number;
  url?: string;
  capabilities: string[];
  benchmarks: { metric: string; value: number; unit: string }[];
  advantages: string[];       // 이 기술의 고유 장점
  limitations: string[];      // 한계
  usageCount: number;         // 우리 시스템에서 사용된 횟수
  lastUsed: string;
  avgPerformance: number;     // 평균 성능 점수 (0~100)
  comparisons: TechComparisonRecord[];  // 비교 히스토리
  status: 'active' | 'candidate' | 'deprecated' | 'monitoring';
  adoptedFeatures: string[];  // 부분 채택된 장점들
  registeredAt: string;
  updatedAt: string;
}

interface TechComparisonRecord {
  vstech: string;
  date: string;
  result: 'superior' | 'inferior' | 'partial' | 'equal';
  adoptedAdvantages: string[];
  rejectedDisadvantages: string[];
}

interface TechUsageEvent {
  techId: string;
  skill: string;
  duration: number;
  success: boolean;
  quality: number;     // 결과 품질 (0~100)
  timestamp: string;
}

// ─── 저장소 ──────────────────────────────────────────────────

const DATA_DIR = './data/tech-knowledge';
const REGISTRY_FILE = path.join(DATA_DIR, 'registry.json');
const USAGE_FILE = path.join(DATA_DIR, 'usage-log.json');
const COMPARISON_FILE = path.join(DATA_DIR, 'comparisons.json');

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function loadJSON<T>(file: string, fallback: T): T {
  try { if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf-8')); } catch {}
  return fallback;
}

function saveJSON(file: string, data: any) {
  ensureDir();
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf-8');
}

const registry: TechKnowledge[] = loadJSON(REGISTRY_FILE, []);
const usageLog: TechUsageEvent[] = loadJSON(USAGE_FILE, []);

// ─── 기술 등록 + 온톨로지 축적 ──────────────────────────────

export function registerTechKnowledge(tech: {
  name: string;
  version: string;
  category: string;
  stars?: number;
  url?: string;
  capabilities: string[];
  benchmarks?: { metric: string; value: number; unit: string }[];
  advantages?: string[];
  limitations?: string[];
}): TechKnowledge {
  // 중복 체크
  const existing = registry.find(t => t.name === tech.name);
  if (existing) {
    // 버전 업데이트
    existing.version = tech.version;
    existing.capabilities = [...new Set([...existing.capabilities, ...tech.capabilities])];
    existing.updatedAt = new Date().toISOString();
    if (tech.stars) existing.stars = tech.stars;
    if (tech.benchmarks) existing.benchmarks = tech.benchmarks;
    saveJSON(REGISTRY_FILE, registry);
    return existing;
  }

  const entry: TechKnowledge = {
    id: `tk-${Date.now()}-${randomUUID().slice(0, 8)}`,
    name: tech.name,
    version: tech.version,
    category: tech.category,
    stars: tech.stars,
    url: tech.url,
    capabilities: tech.capabilities,
    benchmarks: tech.benchmarks || [],
    advantages: tech.advantages || [],
    limitations: tech.limitations || [],
    usageCount: 0,
    lastUsed: '',
    avgPerformance: 0,
    comparisons: [],
    status: 'active',
    adoptedFeatures: [],
    registeredAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  registry.push(entry);
  saveJSON(REGISTRY_FILE, registry);

  // 온톨로지에 축적
  accumulateToOntology('ontology-map', {
    summary: `기술 등록: ${tech.name} v${tech.version} (${tech.category})`,
    data: entry,
    tags: [tech.category, tech.name, 'tech-knowledge'],
    keywords: tech.capabilities,
  });

  logger.info(`Tech knowledge registered: ${tech.name}`, { category: tech.category, capabilities: tech.capabilities.length });
  return entry;
}

// ─── 기술 사용 기록 + 성능 학습 ──────────────────────────────

export function recordTechUsage(techName: string, skill: string, duration: number, success: boolean, quality: number = 80) {
  const tech = registry.find(t => t.name === techName);
  if (!tech) return;

  tech.usageCount++;
  tech.lastUsed = new Date().toISOString();
  tech.avgPerformance = (tech.avgPerformance * (tech.usageCount - 1) + quality) / tech.usageCount;

  usageLog.push({
    techId: tech.id,
    skill,
    duration,
    success,
    quality,
    timestamp: new Date().toISOString(),
  });

  // 최근 1000건만 유지
  if (usageLog.length > 1000) usageLog.splice(0, usageLog.length - 1000);

  // 100회 사용마다 저장
  if (tech.usageCount % 100 === 0) {
    saveJSON(REGISTRY_FILE, registry);
    saveJSON(USAGE_FILE, usageLog.slice(-500));
  }
}

// ─── 자동 비교 (새 기술 vs 기존 기술) ────────────────────────

export function autoCompare(newTechName: string): {
  comparisons: {
    existing: string;
    result: 'superior' | 'inferior' | 'partial' | 'equal';
    advantages: string[];
    disadvantages: string[];
    recommendation: string;
  }[];
  overallRecommendation: 'adopt' | 'partial-adopt' | 'monitor' | 'reject';
} {
  const newTech = registry.find(t => t.name === newTechName);
  if (!newTech) return { comparisons: [], overallRecommendation: 'reject' };

  const sameCategory = registry.filter(t => t.category === newTech.category && t.name !== newTechName && t.status === 'active');
  const comparisons: any[] = [];

  for (const existing of sameCategory) {
    const advantages: string[] = [];
    const disadvantages: string[] = [];

    // 벤치마크 비교
    for (const nb of newTech.benchmarks) {
      const eb = existing.benchmarks.find(b => b.metric === nb.metric);
      if (eb) {
        const diff = ((nb.value - eb.value) / Math.max(eb.value, 1)) * 100;
        if (diff > 15) advantages.push(`${nb.metric}: ${eb.value}${eb.unit} → ${nb.value}${nb.unit} (+${diff.toFixed(0)}%)`);
        if (diff < -15) disadvantages.push(`${nb.metric}: ${eb.value}${eb.unit} → ${nb.value}${nb.unit} (${diff.toFixed(0)}%)`);
      }
    }

    // 기능 비교
    const newCaps = newTech.capabilities.filter(c => !existing.capabilities.includes(c));
    const lostCaps = existing.capabilities.filter(c => !newTech.capabilities.includes(c));
    if (newCaps.length > 0) advantages.push(`새 기능: ${newCaps.join(', ')}`);
    if (lostCaps.length > 0) disadvantages.push(`손실 기능: ${lostCaps.join(', ')}`);

    // GitHub stars 비교
    if (newTech.stars && existing.stars) {
      if (newTech.stars > existing.stars * 1.5) advantages.push(`커뮤니티: ${existing.stars}⭐ → ${newTech.stars}⭐`);
    }

    // 사용 실적 비교
    if (existing.usageCount > 0 && existing.avgPerformance > 0) {
      advantages.push(`기존 ${existing.name} 평균 성능: ${existing.avgPerformance.toFixed(0)}/100 (${existing.usageCount}회 사용)`);
    }

    const result = advantages.length > disadvantages.length ? 'superior'
      : disadvantages.length > advantages.length ? 'inferior'
      : advantages.length === 0 && disadvantages.length === 0 ? 'equal' : 'partial';

    // 비교 결과를 기술에 기록
    newTech.comparisons.push({
      vstech: existing.name,
      date: new Date().toISOString(),
      result,
      adoptedAdvantages: result === 'superior' || result === 'partial' ? advantages : [],
      rejectedDisadvantages: disadvantages,
    });

    comparisons.push({
      existing: existing.name,
      result,
      advantages,
      disadvantages,
      recommendation: result === 'superior' ? '전면 채택' :
        result === 'partial' ? `장점만 수용: ${advantages.join(', ')}` :
        result === 'inferior' ? '기존 유지' : '모니터링',
    });
  }

  // 비교 결과를 온톨로지에 축적 (다음 비교 시 참조)
  accumulateToOntology('ontology-map', {
    summary: `기술 비교: ${newTechName} vs ${sameCategory.map(t => t.name).join(', ')}`,
    data: { comparisons, newTech: newTechName },
    tags: ['tech-comparison', newTech.category, newTechName],
    keywords: [...newTech.capabilities, 'benchmark'],
  });

  const superiors = comparisons.filter(c => c.result === 'superior').length;
  const partials = comparisons.filter(c => c.result === 'partial').length;
  const overallRecommendation = superiors > 0 ? 'adopt' :
    partials > 0 ? 'partial-adopt' :
    comparisons.length === 0 ? 'adopt' : 'monitor';

  saveJSON(REGISTRY_FILE, registry);
  saveJSON(COMPARISON_FILE, comparisons);

  return { comparisons, overallRecommendation };
}

// ─── 장점 수용 (partial adopt) ───────────────────────────────

export function adoptAdvantages(techName: string, advantages: string[]): TechKnowledge | null {
  const tech = registry.find(t => t.name === techName);
  if (!tech) return null;

  tech.adoptedFeatures = [...new Set([...tech.adoptedFeatures, ...advantages])];
  tech.updatedAt = new Date().toISOString();

  // 온톨로지에 채택 기록
  accumulateToOntology('ontology-map', {
    summary: `장점 수용: ${techName} — ${advantages.join(', ')}`,
    data: { tech: techName, adoptedFeatures: tech.adoptedFeatures },
    tags: ['tech-adoption', tech.category],
  });

  saveJSON(REGISTRY_FILE, registry);
  logger.info(`Advantages adopted from ${techName}`, { features: advantages });
  return tech;
}

// ─── 기술 추천 (현재 작업에 최적 기술 자동 선택) ──────────────

export function recommendTech(category: string, requirements?: string[]): {
  recommended: string;
  score: number;
  reason: string;
  alternatives: { name: string; score: number }[];
} {
  const candidates = registry.filter(t => t.category === category && t.status === 'active');
  if (candidates.length === 0) {
    return { recommended: 'none', score: 0, reason: '해당 카테고리 기술 없음', alternatives: [] };
  }

  const scored = candidates.map(tech => {
    let score = 50; // 기본 점수

    // 사용 실적 가중 (많이 쓸수록 신뢰)
    score += Math.min(20, tech.usageCount * 0.5);

    // 평균 성능 가중
    score += tech.avgPerformance * 0.2;

    // 요구사항 매칭
    if (requirements) {
      const matched = requirements.filter(r => tech.capabilities.includes(r)).length;
      score += (matched / Math.max(requirements.length, 1)) * 20;
    }

    // GitHub stars 가중 (커뮤니티 신뢰)
    if (tech.stars) score += Math.min(10, Math.log10(tech.stars) * 3);

    return { tech, score: Math.round(score) };
  }).sort((a, b) => b.score - a.score);

  const best = scored[0];
  return {
    recommended: best.tech.name,
    score: best.score,
    reason: `${best.tech.name}: 사용 ${best.tech.usageCount}회, 성능 ${best.tech.avgPerformance.toFixed(0)}/100, ${best.tech.capabilities.length} 기능`,
    alternatives: scored.slice(1, 4).map(s => ({ name: s.tech.name, score: s.score })),
  };
}

// ─── 32개 시드 등록 ──────────────────────────────────────────

export function seedAllTech() {
  if (registry.length >= 30) return; // 이미 시드됨

  const techs = [
    { name: 'ECC', version: '1.0', category: 'framework', stars: 96000, url: 'https://github.com/anthropics/anthropic-cookbook', capabilities: ['continuous-learning', 'rules', 'contexts', 'plugins', 'hooks'], advantages: ['가장 포괄적인 Claude Code 패턴'], limitations: [] },
    { name: 'MarkItDown', version: '1.0', category: 'ocr', stars: 87000, capabilities: ['pdf', 'docx', 'xlsx', 'pptx', 'html', 'hwpx', '25-formats'], advantages: ['25형식 지원', '경량'], limitations: ['OCR 없음'] },
    { name: 'browser-use', version: '1.0', category: 'browser', stars: 82000, capabilities: ['playwright', 'stealth', 'session-persist', 'anti-captcha'], advantages: ['프로덕션급', '82K⭐'], limitations: ['GPU 필요'] },
    { name: 'gstack', version: '1.0', category: 'review', stars: 38000, capabilities: ['review-dashboard', 'freeze', 'role-review'], advantages: ['Review Readiness Dashboard'], limitations: [] },
    { name: 'DeerFlow', version: '2.0', category: 'agent', stars: 30000, capabilities: ['super-agent', 'long-running', 'checkpoint', 'memory'], advantages: ['4시간+ 장시간 실행', '체크포인팅'], limitations: ['Python 기반'] },
    { name: 'TradingAgents', version: '1.0', category: 'decision', stars: 29900, capabilities: ['debate', 'preserve-advocate', 'dispose-advocate', 'risk-assessment'], advantages: ['토론 기반 의사결정'], limitations: [] },
    { name: 'ClawRouter', version: '1.0', category: 'llm', stars: 4800, capabilities: ['15-dimension-routing', 'cost-reduction', 'model-selection'], advantages: ['92% 비용 절감'], limitations: [] },
    { name: 'Qwen3-TTS', version: '1.7B', category: 'tts', capabilities: ['korean', 'voice-clone', 'streaming', '10-languages', 'sohee-speaker'], advantages: ['한국어 sohee 화자', '3초 클론'], limitations: ['GPU 필요'] },
    { name: 'MimikaStudio', version: '2026.02', category: 'tts', stars: 201, capabilities: ['mcp-server', 'jobs-queue', 'audiobook', 'voice-clone', 'kokoro'], advantages: ['MCP 47도구', 'Jobs Queue'], limitations: ['macOS 전용'] },
    { name: 'agent-swarm', version: '1.0', category: 'agent', capabilities: ['lead-worker', 'docker-isolation', 'compounding-memory', 'soul-md'], advantages: ['SOUL.md 정체성', '컴파운딩 메모리'], limitations: [] },
    { name: 'claude-code-best-practice', version: '1.0', category: 'framework', stars: 3200, capabilities: ['command-agent-skill', 'hook-sounds', 'ultrathink', 'compact-strategy'], advantages: ['Command→Agent→Skill 오케스트레이션'], limitations: [] },
    { name: 'awesome-codex-subagents', version: '1.0', category: 'agent', capabilities: ['136-subagents', 'toml-definition', 'isolation', 'output-contract'], advantages: ['136+ 서브에이전트 패턴'], limitations: ['Codex 전용'] },
    { name: 'claude-code-spec-workflow', version: '1.0', category: 'workflow', stars: 3300, capabilities: ['spec-driven', 'requirements-design-tasks-impl', 'token-reduction', 'dashboard'], advantages: ['60-80% 토큰 절감', '4단계 스펙 기반'], limitations: [] },
    { name: 'TaxHacker', version: '0.5', category: 'extraction', stars: 1700, capabilities: ['receipt-extract', 'invoice-extract', 'currency-convert', 'custom-prompts', 'unsorted-inbox'], advantages: ['커스텀 추출 프롬프트', 'Unsorted Inbox'], limitations: [] },
    { name: 'ClawFlows', version: '1.0', category: 'workflow', capabilities: ['natural-language-schedule', 'checkpoint', '6-prebuilt'], advantages: ['자연어 스케줄'], limitations: [] },
    { name: 'Matrix-Hyperspace', version: '1.0', category: 'discovery', capabilities: ['natural-language-skill-search', 'semantic-match'], advantages: ['자연어→스킬 검색'], limitations: [] },
    { name: 'Anthropic-Academy', version: '2026', category: 'education', capabilities: ['13-courses', 'api-fundamentals', 'prompt-engineering', 'mcp', 'skills', 'sub-agents'], advantages: ['공식 교육 과정 13개'], limitations: [] },
    { name: 'ComfyUI-Workflows', version: '1.0', category: 'image', capabilities: ['json-node-graph', 'lora', 'ultra-real'], advantages: ['JSON 노드 그래프 워크플로우'], limitations: ['GPU 필요'] },
    { name: 'Cheliped-Browser', version: '1.0', category: 'browser', capabilities: ['agent-dom', 'archive-web-browsing'], advantages: ['Agent DOM 패턴'], limitations: [] },
    { name: 'Claude-Code-Channels', version: '2.1.80', category: 'channels', capabilities: ['telegram', 'discord', 'webhook', 'remote-control'], advantages: ['원격 기록관리 지시'], limitations: [] },
    { name: 'Open-SWE', version: '1.0', category: 'framework', capabilities: ['tool-registry', 'middleware-engine', 'sandbox'], advantages: ['18도구 레지스트리', '6미들웨어'], limitations: [] },
    { name: 'OpenAI-Shell-Tool', version: '1.0', category: 'sandbox', capabilities: ['container-isolation', 'skills-mount', 'network-policy'], advantages: ['컨테이너 격리 실행'], limitations: [] },
    { name: 'Harness-100', version: '1.0', category: 'agent', capabilities: ['agent-team', 'dependency-dag', 'error-handling'], advantages: ['에이전트 팀 DAG'], limitations: [] },
    { name: 'OpenGauss', version: '1.0', category: 'agent', capabilities: ['multi-agent-swarm', 'coordination'], advantages: ['멀티에이전트 Swarm'], limitations: [] },
    { name: 'Karpathy-autoresearch', version: '1.0', category: 'research', capabilities: ['autonomous-loop', 'overnight-100+', 'hypothesis-test'], advantages: ['밤새 100건+ 자율 실험'], limitations: [] },
    { name: 'claude-peers-mcp', version: '1.0', category: 'agent', capabilities: ['peer-messaging', 'broker-7899'], advantages: ['멀티 Claude 피어 메시징'], limitations: [] },
    { name: 'microsoft-skills', version: '1.0', category: 'framework', capabilities: ['132-skills', 'agent-skills-standard', 'cross-platform'], advantages: ['Agent Skills 공식 포맷'], limitations: [] },
    { name: 'microsoft-mcp-for-beginners', version: '1.0', category: 'education', capabilities: ['mcp-standard', 'beginner-guide'], advantages: ['MCP 표준 패턴'], limitations: [] },
    { name: 'deoklab-graph', version: '1.0', category: 'visualization', capabilities: ['d3-force-graph', 'interactive', 'relationship-map'], advantages: ['인터랙티브 관계도'], limitations: [] },
    { name: 'MiniMax-Skills', version: '1.0', category: 'media', stars: 130, capabilities: ['media-generation', '4-ide-crossplatform'], advantages: ['4 IDE 크로스플랫폼'], limitations: [] },
    { name: 'OpenClaw-Usecases', version: '1.0', category: 'framework', capabilities: ['6-usecases', 'real-world-scenarios'], advantages: ['6개 실전 시나리오'], limitations: [] },
    { name: 'Agentic-PM-Ontology', version: '1.0', category: 'knowledge', capabilities: ['10-layer', '4-phase-transition', 'personal-rag'], advantages: ['10레이어 지식 아키텍처'], limitations: [] },
  ];

  for (const tech of techs) {
    registerTechKnowledge(tech);
  }

  logger.info(`Tech knowledge seeded: ${registry.length} technologies`);
}

// ─── 리포트 ──────────────────────────────────────────────────

export function getTechKnowledgeReport(): {
  total: number;
  byCategory: Record<string, number>;
  topUsed: { name: string; usageCount: number; avgPerformance: number }[];
  recentComparisons: { tech: string; vs: string; result: string; date: string }[];
  adoptedFeatures: { tech: string; features: string[] }[];
} {
  const byCategory: Record<string, number> = {};
  for (const t of registry) byCategory[t.category] = (byCategory[t.category] || 0) + 1;

  return {
    total: registry.length,
    byCategory,
    topUsed: registry.filter(t => t.usageCount > 0)
      .sort((a, b) => b.usageCount - a.usageCount).slice(0, 10)
      .map(t => ({ name: t.name, usageCount: t.usageCount, avgPerformance: Math.round(t.avgPerformance) })),
    recentComparisons: registry.flatMap(t => t.comparisons.map(c => ({
      tech: t.name, vs: c.vstech, result: c.result, date: c.date,
    }))).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10),
    adoptedFeatures: registry.filter(t => t.adoptedFeatures.length > 0)
      .map(t => ({ tech: t.name, features: t.adoptedFeatures })),
  };
}

// OpenDataLoader 시드 등록
export function seedOpenDataLoader() {
  registerTechKnowledge({
    name: 'OpenDataLoader',
    version: '1.0',
    category: 'ocr',
    url: 'https://github.com/hancomio/open-data-loader',
    capabilities: [
      'hwp-native', 'hwpx-native', 'pdf', 'docx', 'xlsx', 'pptx', 'png', 'jpg',
      '30-element-types', 'vlm-image-understanding', 'merged-cells', 'nested-tables',
      'bounding-box', 'ocr', 'langchain', 'rag-pipeline', 'xyCut-reading-order',
    ],
    benchmarks: [
      { metric: 'accuracy', value: 0.90, unit: 'score' },
      { metric: 'speed-pages-per-sec', value: 20, unit: 'pages/s' },
      { metric: 'element-types', value: 30, unit: 'count' },
    ],
    advantages: [
      '한컴 공식 — 네이티브 HWP/HWPX 지원',
      '30+ 요소 유형 추출 (업계 최다)',
      'VLM 기반 이미지/차트 이해',
      '바운딩 박스 좌표 (RAG 인용 UI)',
      'LangChain 공식 통합',
      '벤치마크 1위 (0.90 정확도)',
    ],
    limitations: [
      'JVM 프로세스 (Python 래퍼)',
      'Hybrid 모드 GPU 필요',
    ],
  });
}

export function seedUnderstandAnything() {
  registerTechKnowledge({
    name: 'Understand-Anything',
    version: '1.0',
    category: 'visualization',
    stars: 5500,
    url: 'https://github.com/Lum1104/Understand-Anything',
    capabilities: [
      'knowledge-graph', 'react-flow', 'interactive-dashboard',
      'multi-agent-pipeline', 'semantic-search', 'impact-analysis',
      'architecture-layer-grouping', 'onboarding-guide', 'diff-analysis',
      'cross-platform', 'claude-code-plugin',
    ],
    benchmarks: [
      { metric: 'github-stars', value: 5500, unit: 'count' },
    ],
    advantages: [
      '인터랙티브 React Flow 지식 그래프',
      '멀티에이전트 파이프라인 분석',
      '의미 검색 + 영향 분석',
      '아키텍처 레이어 자동 그룹핑',
      '크로스플랫폼 (Claude/Codex/Cursor/OpenCode)',
    ],
    limitations: [],
  });
}

// ─── Memory Bank 패턴: 기술 관계 그래프 ─────────────────────

/** 기술 채택 시 SUPERSEDES 관계 온톨로지에 등록 */
export function recordTechRelation(newTech: string, oldTech: string, relationType: string = 'SUPERSEDES') {
  try {
    const { addRelation, queryFacts } = require('./ontology-learning.js');
    const newFacts = queryFacts(newTech, 1);
    const oldFacts = queryFacts(oldTech, 1);
    if (newFacts.length > 0 && oldFacts.length > 0) {
      addRelation(newFacts[0].id, oldFacts[0].id, relationType as any, 0.85);
    }
  } catch {}
}

export function seedMemoryBank() {
  registerTechKnowledge({
    name: 'Memory-Bank',
    version: '1.0',
    category: 'knowledge',
    url: 'https://github.com/jung-wan-kim/memory-bank',
    capabilities: [
      'knowledge-graph', 'fact-extraction', 'fact-consolidation',
      'graph-traversal-3hop', 'cross-project-insights', 'fact-provenance',
      'relation-types-4', 'scope-isolation', 'mcp-9-tools',
      'rag-search', 'semantic-vector-search', 'contradiction-detection',
      'evolution-tracking', 'supersedes-relation',
    ],
    benchmarks: [],
    advantages: [
      '대화→지식 그래프 자동 변환',
      '사실 통합 (중복/모순/진화)',
      '3-hop 그래프 탐색',
      '크로스 프로젝트 인사이트',
      'MCP 9도구 표준 패턴',
    ],
    limitations: [],
  });
}

export function seedOpenClawSecurityLessons() {
  registerTechKnowledge({
    name: 'OpenClaw-Security-Lessons',
    version: '2026.02',
    category: 'framework',
    url: 'https://conscia.com/blog/the-openclaw-security-crisis/',
    capabilities: [
      'security-hardening', 'zero-trust', 'localhost-binding',
      'skill-hash-verification', 'credential-encryption',
      'websocket-origin-validation', 'rate-limiting',
      'docker-isolation', 'audit-logging', 'cve-prevention',
    ],
    benchmarks: [],
    advantages: [
      '135K+ 노출 사고에서 배운 12중 방어',
      'CVE-2026-25253 RCE 방지 패턴',
      '800+ 악성 스킬 사고에서 배운 해시 검증',
      'SecurityScorecard Zero Trust 가이드',
    ],
    limitations: ['반면교사 (실패 사례 학습)'],
  });
}

export function seedOpenAIAgentGuide() {
  registerTechKnowledge({
    name: 'OpenAI-Agent-Guide',
    version: '2025.04',
    category: 'framework',
    url: 'https://cdn.openai.com/business-guides-and-resources/a-practical-guide-to-building-agents.pdf',
    capabilities: [
      '3-layer-guardrails', 'failure-threshold', 'escalation',
      'structured-outputs', 'model-tiering', 'manager-pattern',
      'decentralized-pattern', 'human-in-the-loop', 'tool-documentation',
      'single-agent-first', 'multi-agent-evolution',
    ],
    benchmarks: [],
    advantages: [
      'OpenAI 공식 에이전트 아키텍처 가이드',
      '가드레일 3계층 (입력/도구/출력)',
      '실패 임계치 + 에스컬레이션 패턴',
      'Manager + Decentralized 오케스트레이션',
    ],
    limitations: [],
  });
}

export function seedHFJobs() {
  registerTechKnowledge({
    name: 'HuggingFace-Jobs',
    version: '2026',
    category: 'training',
    url: 'https://huggingface.co/blog/hf-skills-training',
    capabilities: [
      'cloud-gpu-training', 'sft', 'dpo', 'lora-peft',
      'auto-hardware-selection', 'dataset-validation',
      'trackio-monitoring', 'gguf-conversion', 'hub-deploy',
      'mcp-integration', 'claude-code-skill',
    ],
    benchmarks: [
      { metric: 'min-cost', value: 0.50, unit: 'USD' },
    ],
    advantages: [
      'Claude Code에서 직접 파인튜닝 제출',
      '하드웨어 자동 선택 (모델 크기 기반)',
      'LoRA 자동 적용 (3B+ 모델)',
      '데이터셋 검증 후 학습',
      'GGUF 변환 + Hub 배포 자동화',
    ],
    limitations: ['HF Pro 계정 필요', '7B+ 모델은 별도 설정'],
  });
}

export function seedRustunnel() {
  registerTechKnowledge({
    name: 'Rustunnel',
    version: '2026',
    category: 'infrastructure',
    url: 'https://github.com/joaoh82/rustunnel',
    capabilities: [
      'secure-tunnel', 'tls-termination', 'http-tcp-proxy',
      'websocket', 'yamux-multiplex', 'custom-subdomain',
      'prometheus-metrics', 'audit-logging', 'self-hosted',
      'live-dashboard', 'auth-token',
    ],
    benchmarks: [],
    advantages: [
      'Rust 기반 고성능 (ngrok 대체)',
      'TLS + WebSocket 암호화',
      '자체 호스팅 가능 (데이터 주권)',
      'Prometheus 메트릭 + 감사 로깅',
      '교육센터 NAT 뒤 서버 안전 노출',
    ],
    limitations: ['Rust 빌드 필요', '자체 도메인/인증서 필요'],
  });
}

export function seedAwesomeTunneling() {
  registerTechKnowledge({
    name: 'awesome-tunneling',
    version: '2026',
    category: 'infrastructure',
    url: 'https://github.com/anderspitman/awesome-tunneling',
    capabilities: ['tunnel-comparison', 'ngrok-alternatives', 'self-hosted',
      'cloudflare-tunnel', 'bore', 'rathole', 'frp', 'tailscale'],
    benchmarks: [],
    advantages: ['터널링 도구 종합 비교 가이드', '교육센터 환경 최적 선택'],
    limitations: [],
  });
}

export function seedMacroPulse() {
  registerTechKnowledge({
    name: 'Macro-Pulse',
    version: '2026',
    category: 'notification',
    url: 'https://github.com/yeseoLee/Macro-Pulse',
    capabilities: ['telegram-bot', 'daily-report', 'heatmap', 'cron-schedule',
      'image-generation', 'chart-visualization', 'auto-briefing'],
    benchmarks: [],
    advantages: [
      '데일리 리포트 자동 생성 + Telegram 전송',
      '히트맵/차트 이미지 렌더링',
      'GitHub Actions cron 스케줄링',
    ],
    limitations: [],
  });
}

export function seedOpenAIFrontendPlaybook() {
  registerTechKnowledge({
    name: 'OpenAI-Frontend-Playbook',
    version: '2026.03',
    category: 'design',
    url: 'https://developers.openai.com/blog/designing-delightful-frontends-with-gpt-5-4',
    capabilities: ['frontend-design-rules', 'hero-budget', 'brand-first',
      'no-cards-default', 'motion-presence', 'react-modern-patterns'],
    benchmarks: [],
    advantages: ['OpenAI 공식 프론트엔드 프롬프팅 가이드', '15가지 하드 룰'],
    limitations: [],
  });
}

export function seedLukukuDesignGuide() {
  registerTechKnowledge({
    name: 'Lukuku-Design-Guide',
    version: '2.0.0',
    category: 'design',
    url: 'https://lukuku-dev.github.io/lukuku-design-guide/',
    capabilities: ['builder-first', 'data-driven', 'one-thing-per-page',
      'restrained-accent', 'toss-tds', 'stripe', 'linear', 'vercel-geist',
      'inter-pretendard', 'jetbrains-mono', '4px-grid', '11-gray-scale'],
    benchmarks: [],
    advantages: ['한국어 최적화 디자인 시스템', 'Toss/Stripe/Linear/Vercel 베스트 프랙티스'],
    limitations: [],
  });
}

export function seedFlashMoE() {
  registerTechKnowledge({
    name: 'Flash-MoE', version: '2026', category: 'inference',
    stars: 1800, url: 'https://github.com/danveloper/flash-moe',
    capabilities: ['moe-inference', 'ssd-streaming', 'metal-gpu', 'os-page-cache',
      'trust-the-os', '397b-on-laptop', '4bit-quantization', 'tool-calling'],
    benchmarks: [{ metric: 'tok-per-sec', value: 4.4, unit: 'tok/s' }],
    advantages: ['397B 모델을 48GB RAM에서 실행', 'OS 페이지 캐시 71% 히트율', 'SSD 온디맨드 전문가 로딩'],
    limitations: ['M3 Max + 48GB RAM 필요', '4.4 tok/s (클라우드 대비 느림)'],
  });
}

export function seedPascalEditor() {
  registerTechKnowledge({
    name: 'Pascal-Editor', version: '0.2.0', category: 'visualization',
    stars: 4500, url: 'https://github.com/pascalorg/editor',
    capabilities: ['react-three-fiber', 'webgpu', 'zustand-3store', 'turborepo',
      'indexeddb-persist', 'zundo-undo-redo', 'next-js'],
    benchmarks: [], advantages: ['Zustand 3-store 상태 분리 패턴', 'IndexedDB 퍼시스턴스 + 언두/리도'],
    limitations: [],
  });
}

export function seedGrokCLI() {
  registerTechKnowledge({
    name: 'Grok-CLI', version: '0.0.34', category: 'cli',
    stars: 2300, url: 'https://github.com/superagent-ai/grok-cli',
    capabilities: ['multi-model', 'telegram-remote', 'mcp-servers', 'agents-md',
      'session-persist', 'sub-agents', 'search-x', 'search-web', 'opentui'],
    benchmarks: [], advantages: ['Telegram 원격 제어 /pair', 'AGENTS.md 디렉토리별 병합', '멀티모델 폴백'],
    limitations: [],
  });
}

export function seedAIEngineeringToolkit() {
  registerTechKnowledge({
    name: 'AI-Engineering-Toolkit', version: '2026', category: 'toolkit',
    url: 'https://github.com/Sumanth077/ai-engineering-toolkit',
    capabilities: ['ai-toolkit-curation', 'framework-comparison', 'eval-tools', 'deployment-patterns'],
    benchmarks: [], advantages: ['AI 엔지니어링 도구 큐레이션'], limitations: [],
  });
}

export function seedVercelEmulate() {
  registerTechKnowledge({
    name: 'Vercel-Emulate', version: '1.0', category: 'testing',
    url: 'https://github.com/vercel-labs/emulate',
    capabilities: ['local-api-emulation', 'stateful-mock', 'ci-sandbox',
      'offline-testing', 'zero-config', 'seed-yaml', 'oauth-emulation',
      'cursor-pagination', 'hono-server', 'plugin-architecture'],
    benchmarks: [],
    advantages: [
      '완전 스테이트풀 API 에뮬레이션 (mock이 아님)',
      '제로 설정 즉시 시작',
      'NARA/Claude API 에뮬레이터로 수강생 실습',
      'CI에서 외부 API 의존 제거',
      'Hono + 플러그인 아키텍처 (확장 용이)',
    ],
    limitations: ['Vercel/GitHub/Google만 기본 제공 (커스텀 플러그인 필요)'],
  });
}

// ─── 자기 참조: 기술 사용 → 복리 학습 ────────────────────
export function feedTechToCompound(techName: string, skillName: string) {
  try {
    const { learnRoute } = require('./compound-learning.js');
    learnRoute(`tech:${techName}`, skillName, true, 0);
  } catch {}
}

export function seedGWS() {
  registerTechKnowledge({
    name: 'gws-cli', version: '0.x', category: 'automation',
    url: 'https://github.com/googleworkspace/cli',
    capabilities: [
      'google-drive', 'gmail', 'calendar', 'sheets', 'docs', 'chat', 'admin',
      'mcp-server', 'discovery-service', '100-skills', 'model-armor',
      'oauth', 'service-account', 'json-output', 'rust-cli',
    ],
    benchmarks: [],
    advantages: [
      'Google Workspace 전체 API 단일 CLI',
      'Discovery 기반 동적 명령 (새 API 자동 반영)',
      '100+ AI 에이전트 스킬 (SKILL.md)',
      'MCP 서버 모드 (Claude/VS Code 연동)',
      'Model Armor 프롬프트 인젝션 차단',
      'Rust 기반 고성능',
    ],
    limitations: ['비공식 프로젝트 (구글 DevRel 개발)', 'v1.0 이전'],
  });
}

// ─── 자동 기술 비교 루프 (50개 기술 간 유기적 비교) ─────────

export function autoCompareTech(): {
  comparisons: { tech1: string; tech2: string; winner: string; reason: string }[];
} {
  const comparisons: { tech1: string; tech2: string; winner: string; reason: string }[] = [];

  // 같은 카테고리의 기술끼리 자동 비교
  const byCategory = new Map<string, string[]>();
  for (const tech of registry) {
    const name = tech.name;
    const cat = (tech as any).category || 'other';
    if (!byCategory.has(cat)) byCategory.set(cat, []);
    byCategory.get(cat)!.push(name);
  }

  for (const [category, techs] of byCategory) {
    if (techs.length < 2) continue;
    for (let i = 0; i < techs.length - 1; i++) {
      for (let j = i + 1; j < techs.length; j++) {
        const t1 = registry.find(t => t.name === techs[i]);
        const t2 = registry.find(t => t.name === techs[j]);
        if (!t1 || !t2) continue;

        const caps1 = (t1 as any).capabilities?.length || 0;
        const caps2 = (t2 as any).capabilities?.length || 0;
        const adv1 = (t1 as any).advantages?.length || 0;
        const adv2 = (t2 as any).advantages?.length || 0;

        const score1 = caps1 * 2 + adv1 * 3 + ((t1 as any).stars || 0) / 1000;
        const score2 = caps2 * 2 + adv2 * 3 + ((t2 as any).stars || 0) / 1000;

        comparisons.push({
          tech1: techs[i], tech2: techs[j],
          winner: score1 >= score2 ? techs[i] : techs[j],
          reason: `${category}: ${techs[i]}(${Math.round(score1)}) vs ${techs[j]}(${Math.round(score2)})`,
        });
      }
    }
  }

  // 비교 결과를 온톨로지에 축적
  try {
    const { accumulateToOntology } = require('./ontology-accumulator.js');
    if (comparisons.length > 0) {
      accumulateToOntology('ontology-map', {
        summary: `[기술비교] ${comparisons.length}쌍 자동 비교 완료`,
        data: { comparisons: comparisons.slice(0, 20) },
        tags: ['tech-compare', 'auto-analysis'],
        keywords: comparisons.slice(0, 5).map(c => c.winner),
      });
    }
  } catch {}

  return { comparisons };
}

export function getComparisonCandidates(): { tech1: string; tech2: string; category: string }[] {
  const candidates: { tech1: string; tech2: string; category: string }[] = [];
  const byCategory = new Map<string, string[]>();
  for (const tech of registry) {
    const name = tech.name;
    const cat = (tech as any).category || 'other';
    if (!byCategory.has(cat)) byCategory.set(cat, []);
    byCategory.get(cat)!.push(name);
  }
  for (const [cat, techs] of byCategory) {
    if (techs.length >= 2) {
      candidates.push({ tech1: techs[0], tech2: techs[1], category: cat });
    }
  }
  return candidates;
}

export function seedClaudeBackupManager() {
  registerTechKnowledge({
    name: 'claude-local-backup-manager', version: '1.0', category: 'devtools',
    url: 'https://github.com/kanjseok/claude-local-backup-manager',
    capabilities: ['auto-backup', 'cross-platform', 'cron-5min', 'claude-config'],
    benchmarks: [],
    advantages: ['~/.claude 5분 자동 백업', '크로스 플랫폼', '온톨로지/학습 데이터 보호'],
    limitations: [],
  });
}

export function seedTermaid() {
  registerTechKnowledge({
    name: 'termaid', version: '1.0', category: 'visualization',
    url: 'https://termaid.com',
    capabilities: ['mermaid-terminal', 'ascii-render', 'python', 'flowchart',
      'sequence', 'class', 'er', 'state', 'git-graph', 'pie', 'treemap'],
    benchmarks: [],
    advantages: ['터미널에서 Mermaid 직접 렌더링', 'Pure Python', '브라우저 불필요'],
    limitations: [],
  });
}

export function seedClaudeSkills25() {
  registerTechKnowledge({
    name: 'Claude-Skills-25', version: '2026', category: 'skills',
    url: 'https://github.com/anthropics/courses',
    capabilities: ['superpowers-96k', 'marketing-skills', 'claude-seo',
      'tdd', 'debugging', 'copywriting', 'email-sequence', 'cro'],
    benchmarks: [{ metric: 'stars', value: 96000, unit: 'count' }],
    advantages: ['Superpowers 96K⭐ TDD/디버깅', '마케팅 스킬 20+', 'SEO 12개 하위 스킬'],
    limitations: [],
  });
}

export function seedClaudeScientificSkills() {
  registerTechKnowledge({
    name: 'Claude-Scientific-Skills', version: '2026', category: 'skills',
    stars: 7800, url: 'https://github.com/K-Dense-AI/claude-scientific-skills',
    capabilities: [
      '170-scientific-skills', '250-databases', '60-python-packages',
      'bioinformatics', 'cheminformatics', 'proteomics', 'clinical-research',
      'materials-science', 'physics', 'astronomy', 'engineering',
      'data-analysis', 'scientific-writing', 'literature-review',
      'citation-management', 'statistical-analysis', 'lab-automation',
    ],
    benchmarks: [{ metric: 'skills', value: 170, unit: 'count' }],
    advantages: [
      '170+ 과학 도메인 스킬 (MIT 라이선스)',
      '250+ 과학 DB (PubMed, UniProt, AlphaFold 등)',
      '60+ 최적화 Python 패키지 스킬',
      '기록관리 연구에 과학적 방법론 적용 가능',
      '문헌 검토 + 인용 관리 + 통계 분석 통합',
    ],
    limitations: ['과학 도메인 특화 (기록관리 직접 적용은 일부만)'],
  });
}

export function seedFeynman() {
  registerTechKnowledge({
    name: 'Feynman', version: '2026', category: 'research',
    url: 'https://github.com/getcompanion-ai/feynman',
    capabilities: [
      'deep-research', 'literature-review', 'paper-audit',
      'experiment-replication', 'multi-agent-research',
      'source-grounded', 'pi-skills', 'alphaxiv',
      'parallel-researchers', 'peer-review-simulation',
    ],
    benchmarks: [],
    advantages: [
      '4개 내장 연구 에이전트 (Researcher/Reviewer 등)',
      '소스 기반 출력 (모든 주장에 URL 첨부)',
      'deepresearch: 병렬 연구 + 합성 + 검증',
      'audit: 논문↔코드 불일치 자동 탐지',
      '기록관리 연구에 학술적 방법론 도입',
    ],
    limitations: ['Node.js 20.18.1+ 필요'],
  });
}

export function seedAIScientist() {
  registerTechKnowledge({
    name: 'AI-Scientist', version: 'v2', category: 'research',
    url: 'https://github.com/SakanaAI/AI-Scientist-v2',
    capabilities: [
      'full-research-lifecycle', 'idea-generation', 'literature-search',
      'experiment-design', 'paper-writing', 'automated-reviewer',
      'agentic-tree-search', 'latex-generation', 'nature-published',
      'scaling-laws', 'peer-review-automation',
    ],
    benchmarks: [{ metric: 'reviewer-accuracy', value: 69, unit: 'percent' }],
    advantages: [
      'Nature 게재 — AI 연구 자동화의 이정표',
      'Automated Reviewer: 인간과 동등한 69% 정확도',
      'AI 논문이 ICLR 인간 피어리뷰 통과 (6.33/10)',
      '스케일링 법칙: 모델↑ → 논문 품질↑',
      '연구 전체 파이프라인 자동화 패턴',
    ],
    limitations: ['ML 연구 특화 (다른 도메인은 미검증)', '환각/부정확 인용 가능성'],
  });
}

export function seedKoreanResearchDBs() {
  registerTechKnowledge({
    name: 'Korean-Research-DBs', version: '2026', category: 'research',
    url: 'https://www.kci.go.kr',
    capabilities: [
      'kci', 'dbpia', 'riss', 'nanet', 'google-scholar',
      'korean-papers', 'policy-research', 'thesis-search',
      'citation-index', 'trend-analysis',
    ],
    benchmarks: [],
    advantages: [
      'KCI: 빠른 검색/다운로드',
      'DBpia: 인기 논문/인용 통계',
      'RISS: 연구 동향/학위논문',
      '국회도서관: 정책 연구/정부 간행물',
      'Google Scholar: 해외 논문 통합',
    ],
    limitations: [],
  });
}

export function seedMementoSkills() {
  registerTechKnowledge({
    name: 'Memento-Skills', version: '2026', category: 'framework',
    url: 'https://github.com/Memento-Teams/Memento-Skills',
    capabilities: [
      'self-evolving-skills', 'read-execute-reflect-write',
      'failure-as-signal', 'skill-router', 'utility-score',
      'auto-skill-generation', 'skill-library-growth',
      'hle-benchmark', 'gaia-benchmark', 'continual-learning',
    ],
    benchmarks: [
      { metric: 'HLE-improvement', value: 30, unit: 'percent' },
      { metric: 'GAIA-improvement', value: 25, unit: 'percent' },
    ],
    advantages: [
      'Read→Execute→Reflect→Write 자기 학습 루프',
      '실패를 학습 신호로 → 스킬 자동 리팩터링',
      'HLE+GAIA에서 라운드마다 성능 향상 입증',
      'utility score 기반 스킬 품질 추적',
    ],
    limitations: [],
  });
}

export function seedProofShot() {
  registerTechKnowledge({
    name: 'ProofShot', version: '2026', category: 'testing',
    url: 'https://github.com/AmElmo/proofshot',
    capabilities: [
      'visual-verification', 'browser-recording', 'screenshot-proof',
      'error-collection', 'html-viewer', 'github-pr-comment',
      'video-timeline', 'agent-browser', 'proof-artifacts',
    ],
    benchmarks: [],
    advantages: [
      'AI 코드 시각적 검증 자동화',
      '비디오+스크린샷+에러 번들 → PR 코멘트',
      '독립형 HTML 뷰어 (타임라인 동기화)',
      '3단계 워크플로우 (start→test→stop)',
    ],
    limitations: [],
  });
}

export function seedGovChatBot() {
  registerTechKnowledge({
    name: 'Gov-chat-bot', version: '1.0', category: 'chatbot',
    url: 'https://github.com/sinmb79/Gov-chat-bot',
    capabilities: [
      'kakao-openbuilder', 'web-widget', 'smart-faq',
      'rag', 'pii-masking', 'multi-tenant',
      'admin-dashboard', 'chromadb', 'fastapi', 'react',
      'claude-gpt-integration', 'docker-compose',
    ],
    benchmarks: [],
    advantages: [
      '카카오톡 + 웹 위젯 동시 지원',
      'FAQ + RAG 결합 (LLM 없이도 동작)',
      'PII 자동 마스킹 (주민번호/전화번호/이메일/카드번호)',
      '멀티 테넌트 (한 서버로 여러 기관 운영)',
      '5분 설치 (docker-compose)',
      'MIT 라이선스 완전 무료',
    ],
    limitations: [],
  });
}

export function seedXMemory() {
  registerTechKnowledge({
    name: 'xMemory', version: '2026', category: 'memory',
    url: 'https://github.com/xmemory-ai/xmemory',
    capabilities: [
      '4-level-hierarchy', 'episode-semantic-theme',
      'top-down-retrieval', 'dynamic-restructuring',
      'token-cost-reduction', 'split-merge-reassign',
      'coverage-maximization', 'redundancy-elimination',
    ],
    benchmarks: [
      { metric: 'token-reduction', value: 48, unit: 'percent' },
      { metric: 'F1', value: 50, unit: 'score' },
    ],
    advantages: [
      '4계층 구조화 메모리 (메시지→에피소드→시맨틱→테마)',
      'top-down 검색 (중복 없이 정밀 커버리지)',
      '동적 재구조화 (분할/병합/재배치)',
      '토큰 28~48% 절감 + 정확도 향상',
    ],
    limitations: ['비동기 재구조화 필요 (동기 시 지연)'],
  });
}

export function seedNotebookLMImporter() {
  registerTechKnowledge({
    name: 'NotebookLM-Web-Importer', version: '2026', category: 'tool',
    url: 'https://chromewebstore.google.com/detail/notebooklm-web-importer/ijdefdijdmghafocfmmdojfghnpelnfn',
    capabilities: ['one-click-import', 'bulk-import', 'youtube-playlist',
      'rss-feed', 'web-page', 'notebook-management', 'podcast-sync'],
    benchmarks: [],
    advantages: ['200K+ 사용자', '원클릭 웹→NotebookLM 임포트', '대량 URL 일괄 처리'],
    limitations: ['Chrome 확장 (브라우저 필요)'],
  });
}

export function seedLiteLLM() {
  registerTechKnowledge({
    name: 'LiteLLM', version: '2026', category: 'gateway',
    stars: 20000, url: 'https://github.com/BerriAI/litellm',
    capabilities: [
      '100-llm-providers', 'openai-format', 'proxy-server',
      'cost-tracking', 'load-balancing', 'guardrails', 'retry-fallback',
      'mcp-gateway', 'a2a-protocol', 'virtual-keys',
      'observability', 'langfuse', 'mlflow',
    ],
    benchmarks: [{ metric: 'P95-latency', value: 8, unit: 'ms' }],
    advantages: [
      '100+ LLM을 OpenAI 형식으로 통합',
      '8ms P95 지연 @ 1k RPS',
      'Router: 자동 재시도/폴백 (Azure↔OpenAI)',
      'MCP 게이트웨이: MCP 도구를 /chat/completions로 통합',
      '비용 추적 + 예산 관리 + 가드레일',
    ],
    limitations: [],
  });
}

export function seedAimighty() {
  registerTechKnowledge({
    name: 'Aimighty', version: '2026', category: 'devtools',
    url: 'https://github.com/ByeongkiJeong/Aimighty',
    capabilities: [
      'self-hosted-codex', 'docker-container', 'ai-coding-agent',
      'data-sovereignty', 'offline-capable',
    ],
    benchmarks: [],
    advantages: [
      '자체 호스팅 Codex 대체',
      'Docker 컨테이너 격리 실행',
      '폐쇄망 AI 코딩 에이전트',
    ],
    limitations: [],
  });
}

export function seedNvidiaAIStudio() {
  registerTechKnowledge({
    name: 'NvidiaAIStudio', version: '2026', category: 'infrastructure',
    url: 'https://github.com/brunocurado/NvidiaAIStudio',
    capabilities: ['nvidia-gpu', 'local-inference', 'containerized', 'nim-microservices',
      'rtx-acceleration', 'ai-workbench'],
    benchmarks: [],
    advantages: ['NVIDIA GPU 로컬 AI 가속', '컨테이너 자동 설정', 'NIM 로컬 배포'],
    limitations: ['NVIDIA GPU 필요'],
  });
}

export function seedHfMount() {
  registerTechKnowledge({
    name: 'hf-mount', version: '2026', category: 'infrastructure',
    url: 'https://github.com/huggingface/hf-mount',
    capabilities: ['fuse-mount', 'no-download', 'adaptive-prefetch',
      'background-sync', 'kubernetes-csi', 'rust', 'read-write',
      'bucket-mount', 'repo-mount', 'dataset-mount'],
    benchmarks: [],
    advantages: [
      'HF Hub 모델/데이터셋을 로컬 파일시스템으로 마운트',
      '다운로드/복사/대기 없이 즉시 접근',
      '100x 디스크 크기 초과 원격 스토리지',
      'Rust FUSE + 적응형 프리페치',
      'Kubernetes CSI 드라이버 지원',
    ],
    limitations: ['FUSE 지원 OS 필요 (Linux/macOS)'],
  });
}

export function seedPMSkills() {
  registerTechKnowledge({
    name: 'PM-Skills', version: '2026', category: 'skills',
    stars: 5700, url: 'https://github.com/phuryn/pm-skills',
    capabilities: [
      'product-discovery', 'product-strategy', 'prd-writing',
      'okr', 'roadmap', 'sprint-planning', 'retrospective',
      'go-to-market', 'launch-planning', 'north-star-metric',
      'persona', 'journey-map', 'market-sizing', 'competitor-analysis',
      'ab-test', 'cohort-analysis', 'sql-generation',
      'prioritization', 'ice', 'rice', 'moscow', 'kano',
      'ansoff-matrix', 'opportunity-solution-tree',
    ],
    benchmarks: [{ metric: 'skills', value: 65, unit: 'count' }],
    advantages: [
      '65 PM 스킬 + 36 체인 워크플로우',
      'Teresa Torres/Marty Cagan/Savoia 프레임워크 내장',
      '8개 도메인 전체 PM 라이프사이클 커버',
      '교육과정을 "제품"으로 관리하는 PM 패턴',
      '9개 우선순위 프레임워크 (ICE/RICE/MoSCoW/Kano 등)',
    ],
    limitations: [],
  });
}

export function seedCodexSDK() {
  registerTechKnowledge({
    name: 'OpenAI-Codex-SDK', version: '2026', category: 'sdk',
    url: 'https://www.npmjs.com/package/@openai/codex-sdk',
    capabilities: [
      'thread-based', 'jsonl-events', 'structured-output',
      'ci-cd-integration', 'multi-agent', 'run-streamed',
      'resume-thread', 'sandbox-modes',
    ],
    benchmarks: [],
    advantages: [
      'Codex 에이전트 프로그래밍 제어',
      'Thread 기반 대화 (세션 유지/재개)',
      'JSONL 이벤트 스트리밍',
      'CI/CD 파이프라인 통합',
    ],
    limitations: ['OpenAI API 키 필요', 'Node.js 18+'],
  });
}

export function seedClaudeAgentSDK() {
  registerTechKnowledge({
    name: 'Claude-Agent-SDK', version: '2026', category: 'sdk',
    url: 'https://platform.claude.com/docs/ko/agent-sdk/overview',
    capabilities: [
      'agent-building', 'tools', 'mcp', 'handoffs', 'guardrails',
      'typescript-sdk', 'python-sdk', 'agent-skills',
      'context-management', 'compaction', 'caching',
      'memory-tool', 'bash-tool', 'text-editor',
    ],
    benchmarks: [],
    advantages: [
      'Anthropic 공식 에이전트 SDK',
      'TypeScript + Python 이중 지원',
      'Agent Skills 시스템 (검색/로드/조합)',
      'MCP 커넥터 + 메모리/Bash/편집기 도구 내장',
    ],
    limitations: [],
  });
}

export function seedMemoryDecay() {
  registerTechKnowledge({
    name: 'claude-code-memory-decay', version: '2026', category: 'memory',
    url: 'https://github.com/memory-decay/claude-code-memory-decay',
    capabilities: [
      'ebbinghaus-forgetting', 'weibull-decay', 'auto-dream',
      'recall-reinforcement', 'duplicate-merge',
      'contradiction-resolution', 'date-normalization',
    ],
    benchmarks: [],
    advantages: [
      'Ebbinghaus 망각 곡선 기반 메모리 감쇠',
      '자주 회상 → 강화, 안 쓰면 → 감쇠',
      'Auto Dream: 중복 병합/모순 해결/날짜 정규화',
      'xMemory 4계층과 결합 가능 (구조화+시간 감쇠)',
    ],
    limitations: [],
  });
}

export function seedRLCF() {
  registerTechKnowledge({
    name: 'RLCF-Scientific-Taste', version: '2026', category: 'research',
    url: 'https://github.com/tongjingqi/AI-Can-Learn-Scientific-Taste',
    capabilities: [
      'scientific-taste', 'rlcf', 'scientific-judge', 'scientific-thinker',
      'citation-preference', 'impact-prediction', 'idea-generation',
      'grpo', 'reward-model', 'cross-domain-generalization',
    ],
    benchmarks: [
      { metric: 'judge-accuracy', value: 80.6, unit: 'percent' },
      { metric: 'thinker-winrate-vs-gpt52', value: 61, unit: 'percent' },
      { metric: 'training-pairs', value: 700000, unit: 'count' },
    ],
    advantages: [
      'Scientific Judge: GPT-5.2/Gemini 3 Pro 초과 판단력',
      'Scientific Thinker: 고영향력 연구 아이디어 제안',
      '미래 논문/미경험 분야/피어리뷰에 일반화',
      '인용수 기반 커뮤니티 피드백으로 "취향" 학습',
      '기록관리 연구 아이디어의 가치 자동 평가에 적용 가능',
    ],
    limitations: ['arXiv CS/Math/Physics 중심 훈련 데이터'],
  });
}

export function seedJHUAgenticAI() {
  registerTechKnowledge({
    name: 'JHU-Agentic-AI-Certificate', version: '2026', category: 'education',
    url: 'https://online.lifelonglearning.jhu.edu/jhu-online-certificate-program-agentic-ai',
    capabilities: [
      'agentic-ai-curriculum', 'prompt-engineering', 'rag',
      'agent-architecture', 'bdi-model', 'multi-agent-systems',
      'reinforcement-learning', 'human-agent-collaboration',
      'ethics-safety-alignment', 'react-cot', 'chromadb',
      'project-based-learning', '16-week-structure',
    ],
    benchmarks: [{ metric: 'duration', value: 16, unit: 'weeks' }],
    advantages: [
      'JHU #6 National University 설계 커리큘럼',
      '16주 체계적 구조 (기초→설계→MAS→고급→프로젝트)',
      '에이전트 아키텍처 3종 (symbolic/BDI/LLM)',
      '윤리/안전/정렬 포함',
      '교육센터 과정 설계의 벤치마크',
    ],
    limitations: [],
  });
}

export function seedTurboQuant() {
  registerTechKnowledge({
    name: 'TurboQuant', version: 'ICLR2026', category: 'optimization',
    url: 'https://research.google/blog/turboquant-redefining-ai-efficiency-with-extreme-compression/',
    capabilities: [
      'kv-cache-quantization', 'polarquant', 'qjl',
      '3bit-compression', 'data-oblivious', 'no-finetuning',
      'vector-search', 'attention-speedup',
      'needle-in-haystack', 'zero-accuracy-loss',
    ],
    benchmarks: [
      { metric: 'memory-reduction', value: 6, unit: 'x' },
      { metric: 'attention-speedup', value: 8, unit: 'x' },
      { metric: 'bits-per-channel', value: 3, unit: 'bits' },
    ],
    advantages: [
      'KV 캐시 6x 메모리 절감 (3비트)',
      'attention logit 8x 속도 향상 (H100)',
      '학습/파인튜닝/캘리브레이션 불필요',
      '정확도 손실 0 (104K 토큰 100% recall)',
      '벡터 검색에도 적용 (인덱싱 0.0013초)',
    ],
    limitations: [
      '8B 모델만 테스트 (큰 모델 미검증)',
      '8x는 attention logit만 (end-to-end 아님)',
      'dequantization 연산 오버헤드',
      '제본스의 역설: 메모리 절감 → 더 긴 context → 수요 증가',
      '공식 코드 미공개 (커뮤니티 구현만)',
    ],
  });
}

export function seedLeWorldModel() {
  registerTechKnowledge({
    name: 'LeWorldModel', version: '2026', category: 'research',
    url: 'https://le-wm.github.io/',
    capabilities: ['jepa', 'world-model', 'single-gpu', 'gaussian-regularizer',
      'pixel-planning', '48x-faster'],
    benchmarks: [{ metric: 'planning-speedup', value: 48, unit: 'x' }],
    advantages: ['15M 파라미터 단일 GPU 학습', '48x 빠른 계획', '2개 손실 함수만'],
    limitations: [],
  });
}

export function seedCognitiveSurrender() {
  registerTechKnowledge({
    name: 'Cognitive-Surrender', version: '2026', category: 'research',
    url: 'https://papers.ssrn.com/sol3/papers.cfm?abstract_id=6097646',
    capabilities: ['cognitive-surrender', 'system-1-2-3', 'ai-reasoning',
      'human-ai-interaction', 'critical-thinking'],
    benchmarks: [],
    advantages: ['AI 의존도 위험성 인식', '교육센터 AI 윤리 교육 근거'],
    limitations: [],
  });
}

export function seedContext1DataGen() {
  registerTechKnowledge({
    name: 'Context-1-Data-Gen', version: '2026', category: 'search',
    url: 'https://github.com/chroma-core/context-1-data-gen',
    capabilities: ['synthetic-data', 'multi-hop-search', 'explore-verify-extend',
      'agentic-search', 'context-management', 'self-editing',
      'domain-specific', 'chromadb-integration'],
    benchmarks: [
      { metric: 'inference-speed', value: 10, unit: 'x-faster' },
      { metric: 'cost-reduction', value: 25, unit: 'x-cheaper' },
    ],
    advantages: [
      'Explore→Verify→Extend 멀티홉 검색 데이터 생성',
      'Context-1: 프론티어 대비 10x 빠르고 25x 저렴',
      '자체 컨텍스트 관리 (불필요 결과 자동 폐기)',
      '도메인 맞춤 합성 데이터 생성 가능',
    ],
    limitations: [],
  });
}

export function seedHarness() {
  registerTechKnowledge({
    name: 'Harness', version: '2026', category: 'framework',
    url: 'https://github.com/revfactory/harness',
    capabilities: [
      'meta-skill', 'agent-team-design', 'skill-generation',
      'pipeline', 'fan-out-fan-in', 'expert-pool',
      'producer-reviewer', 'supervisor', 'hierarchical-delegation',
      '6-phase-workflow', 'domain-analysis', 'orchestration',
      'validation-testing', 'progressive-disclosure',
      'qa-agent', 'agent-teams', 'subagents',
    ],
    benchmarks: [
      { metric: 'quality-improvement', value: 60, unit: 'percent' },
      { metric: 'win-rate', value: 100, unit: 'percent' },
      { metric: 'variance-reduction', value: 32, unit: 'percent' },
    ],
    advantages: [
      '"하네스 구성해줘" 한마디로 도메인 맞춤 팀+스킬 자동 생성',
      '6가지 아키텍처 패턴 (Pipeline/Fan-out/Expert/Producer-Reviewer/Supervisor/Hierarchical)',
      '평균 품질 +60% 향상, 15/15 전승',
      '과제 난이도↑ → 개선폭↑ (Expert +36.2)',
      'harness-100: 10 도메인 100 하네스 프리셋',
    ],
    limitations: ['Agent Teams 기능 활성화 필요 (CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1)'],
  });
}

// ─── 19차: 기술 지식 ↔ 프로바이더 성능 기록 ────
export function recordProviderPerformance(provider: string, task: string, qualityScore: number): void {
  try {
    const { learnRoute } = require('./compound-learning.js');
    learnRoute(`provider:${provider}:${task}`, `quality:${qualityScore}`, qualityScore > 70, Date.now());
    
    const { accumulateToOntology } = require('./ontology-accumulator.js');
    accumulateToOntology('ontology-map', {
      summary: `[프로바이더 성능] ${provider}@${task}: ${qualityScore}점`,
      data: { provider, task, qualityScore },
      tags: ['provider', 'performance', provider],
      keywords: [provider, task],
    });
  } catch {}
}

// ─── 23차: tech-knowledge ↔ content-ingestion 연결 ────
export function ingestTechUpdate(techName: string, version: string, url: string): void {
  try {
    const { ingestWithHarness } = require('./content-ingestion.js');
    ingestWithHarness({ type: 'tech-update', source: `${techName}@${version}`, data: { url } });
  } catch {}
}

// ─── 25차: 85개 기술 → 전 엔진 상호 개선 ────

/** 기술 지식에서 자기진화 트리거 (기술 시너지 발견) */
export function detectTechSynergyForEvolution(): {
  synergies: { tech1: string; tech2: string; potential: string }[];
  evolutionTriggered: boolean;
} {
  const synergies: { tech1: string; tech2: string; potential: string }[] = [];
  const report = getTechKnowledgeReport();
  const techs = Object.keys(report.byCategory || {});
  
  // 카테고리 간 시너지 감지
  const synergyMap: Record<string, string[]> = {
    'memory': ['optimization', 'search'],       // xMemory + TurboQuant + Context-1
    'research': ['framework', 'education'],      // RLCF + Harness + JHU
    'framework': ['search', 'document'],         // AgentScope + Context-1 + Marker
  };
  
  for (const [cat, partners] of Object.entries(synergyMap)) {
    if (techs.includes(cat)) {
      for (const partner of partners) {
        if (techs.includes(partner)) {
          synergies.push({
            tech1: cat, tech2: partner,
            potential: `${cat}↔${partner} synergy detected`,
          });
        }
      }
    }
  }
  
  // 시너지 발견 시 self-evolution + compound + ontology에 피드백
  const evolutionTriggered = synergies.length >= 2;
  if (evolutionTriggered) {
    try {
      const { learnRoute } = require('./compound-learning.js');
      for (const s of synergies) {
        learnRoute(`tech-synergy:${s.tech1}:${s.tech2}`, 'tech-knowledge', true, Date.now());
      }
    } catch {}
    
    try {
      const { accumulateToOntology } = require('./ontology-accumulator.js');
      accumulateToOntology('ontology-map', {
        summary: `[기술시너지] ${synergies.length}개 발견`,
        data: { synergies },
        tags: ['tech-synergy', 'mutual-improvement'],
        keywords: synergies.map(s => `${s.tech1}-${s.tech2}`),
      });
    } catch {}
    
    try {
      const { factToObsidianNote } = require('./ontology-learning.js');
      factToObsidianNote({
        subject: 'tech-synergy-detection',
        predicate: 'discovered',
        object: `${synergies.length} synergies across ${techs.length} categories`,
        confidence: 0.85,
        tags: ['tech-synergy', 'auto-discovery'],
      });
    } catch {}
  }
  
  return { synergies, evolutionTriggered };
}

// ─── 31차: tech-knowledge ↔ workflow-engine 양방향 ────
export function getTechForWorkflow(workflowName: string): string[] {
  // 워크플로우에 관련된 기술 추천
  const report = getTechKnowledgeReport();
  const techMap: Record<string, string[]> = {
    'research': ['Feynman', 'RLCF-Scientific-Taste', 'Karpathy-autoresearch', 'Context-1-Data-Gen'],
    'education': ['JHU-Agentic-AI-Certificate', 'PM-Skills', 'Cognitive-Surrender'],
    'records': ['Marker', 'Paper2Any', 'Harness', 'AgentScope'],
    'obsidian': ['SuperMemory', 'xMemory', 'Memory-Decay'],
  };
  
  for (const [key, techs] of Object.entries(techMap)) {
    if (workflowName.toLowerCase().includes(key)) return techs;
  }
  return ['LiteLLM', 'Harness'];
}
