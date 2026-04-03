/**
 * AI Whatchelin Integration — AI 도구 트렌드 추적 및 자기 개선 반영
 * 
 * Source: https://github.com/tykimos/ai-whatchelin
 * 매일 자동 업데이트되는 AI 도구 비교/추천 가이드
 * 32+ AI 도구 · 14+ 공식 사이트 · Reddit/HN/X 커뮤니티 자동 수집
 * 
 * 용도:
 * 1. 멀티모델 하네스의 모델 선택에 최신 트렌드 반영
 * 2. 자기 개선 루프에서 더 나은 도구/모델 탐지 시 자동 제안
 * 3. tech-knowledge 엔진에 최신 AI 도구 정보 공급
 */

import { logger } from '../src/utils/logger.js';
import fs from 'fs';
import path from 'path';

const WHATCHELIN_REPO = 'https://github.com/tykimos/ai-whatchelin';
const WHATCHELIN_CSV_URL = 'https://raw.githubusercontent.com/tykimos/ai-whatchelin/master/data/popularity.csv';
const WHATCHELIN_README_URL = 'https://raw.githubusercontent.com/tykimos/ai-whatchelin/master/README_ko.md';
const CACHE_DIR = path.resolve('./data/whatchelin');
const CACHE_FILE = path.join(CACHE_DIR, 'popularity.json');
const TRENDS_FILE = path.join(CACHE_DIR, 'trends.json');

// ─── AI 도구 카테고리 매핑 ────
export const AI_TOOL_CATEGORIES = {
  'ai-chatbot': {
    tools: ['ChatGPT', 'Claude AI', 'Gemini', 'Grok', 'Perplexity'],
    useCase: 'AI 대화/검색/분석',
  },
  'ai-ide': {
    tools: ['Cursor', 'Windsurf', 'GitHub Copilot', 'Kiro', 'Trae', 'Antigravity'],
    useCase: 'AI 코드 에디터/IDE',
  },
  'ai-cli': {
    tools: ['Claude Code', 'Codex CLI', 'Gemini CLI', 'Aider'],
    useCase: 'AI 터미널/CLI 코딩 에이전트',
  },
  'ai-nocode': {
    tools: ['Bolt.new', 'v0', 'Lovable', 'Replit', 'Devin'],
    useCase: 'AI 노코드/앱 빌더',
  },
  'ai-image': {
    tools: ['Midjourney', 'GPT Image', 'Stable Diffusion', 'Ideogram', 'Flux', 'Firefly'],
    useCase: 'AI 이미지 생성',
  },
} as const;

// ─── 우리 하네스에 매핑 ────
export const HARNESS_TOOL_MAP: Record<string, { provider: string; model: string; role: string }> = {
  'claude_code': { provider: 'anthropic', model: 'claude-opus-4-6', role: 'Orchestrator + Main Actor' },
  'claude_ai': { provider: 'anthropic', model: 'claude-sonnet-4-6', role: 'Main Actor' },
  'chatgpt': { provider: 'openai', model: 'gpt-5.3', role: 'Backend Reviewer' },
  'cursor': { provider: 'cursor', model: 'multi-model', role: 'AI IDE (alternative)' },
  'windsurf': { provider: 'codeium', model: 'cascade', role: 'AI IDE (cost-effective)' },
  'codex_cli': { provider: 'openai', model: 'codex-mini', role: 'CLI Fallback' },
  'gemini_cli': { provider: 'google', model: 'gemini-3.1-pro', role: 'CLI Fallback + Designer' },
  'github_copilot': { provider: 'github', model: 'multi-model', role: 'Inline Completion' },
  'aider': { provider: 'open-source', model: 'multi-model', role: 'Git-aware Coding' },
  'antigravity': { provider: 'google', model: 'gemini-native', role: 'Full-stack Builder' },
};

// ─── 인기도 데이터 구조 ────
export interface PopularityEntry {
  date: string;
  claude_code: number;
  cursor: number;
  github_copilot: number;
  windsurf: number;
  codex_cli: number;
  antigravity: number;
  gemini_cli: number;
  aider: number;
  chatgpt: number;
  claude_ai: number;
}

export interface TrendAnalysis {
  tool: string;
  currentScore: number;
  weekAgoScore: number;
  change: number;
  trend: 'rising' | 'falling' | 'stable';
  recommendation: string;
}

// ─── CSV 파싱 ────
function parseCSV(csv: string): PopularityEntry[] {
  const lines = csv.trim().split('\n');
  const headers = lines[0].split(',');
  return lines.slice(1).map(line => {
    const values = line.split(',');
    const entry: any = {};
    headers.forEach((h, i) => {
      entry[h] = i === 0 ? values[i] : parseInt(values[i], 10);
    });
    return entry as PopularityEntry;
  });
}

// ─── 원격 데이터 가져오기 ────
export async function fetchWhatchelinData(): Promise<PopularityEntry[]> {
  try {
    if (!fs.existsSync(CACHE_DIR)) fs.mkdirSync(CACHE_DIR, { recursive: true });

    // 1. GitHub에서 CSV 가져오기
    const res = await fetch(WHATCHELIN_CSV_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const csv = await res.text();
    const data = parseCSV(csv);

    // 2. 캐시 저장
    fs.writeFileSync(CACHE_FILE, JSON.stringify(data, null, 2));
    logger.info(`Whatchelin: fetched ${data.length} days of data`);
    return data;
  } catch (err) {
    // 캐시에서 로드
    if (fs.existsSync(CACHE_FILE)) {
      const cached = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf-8'));
      logger.warn('Whatchelin: using cached data');
      return cached;
    }
    logger.error('Whatchelin: no data available');
    return [];
  }
}

// ─── 트렌드 분석 ────
export async function analyzeWhatchelinTrends(): Promise<TrendAnalysis[]> {
  const data = await fetchWhatchelinData();
  if (data.length < 2) return [];

  const latest = data[data.length - 1];
  const weekAgo = data.length >= 7 ? data[data.length - 7] : data[0];

  const tools = Object.keys(latest).filter(k => k !== 'date') as (keyof PopularityEntry)[];

  const trends: TrendAnalysis[] = tools.map(tool => {
    const current = latest[tool] as number;
    const prev = weekAgo[tool] as number;
    const change = current - prev;
    const trend: TrendAnalysis['trend'] = change > 2 ? 'rising' : change < -2 ? 'falling' : 'stable';

    let recommendation = '';
    if (tool === 'claude_code' && trend === 'rising') {
      recommendation = 'Claude Code rising — increase Orchestrator weight';
    } else if (tool === 'codex_cli' && trend === 'rising') {
      recommendation = 'Codex CLI rising — consider as primary fallback';
    } else if (tool === 'gemini_cli' && trend === 'rising') {
      recommendation = 'Gemini CLI rising — increase Designer role weight';
    } else if (tool === 'cursor' && trend === 'falling') {
      recommendation = 'Cursor falling — monitor for quality issues';
    } else if (trend === 'rising') {
      recommendation = `${tool} rising — evaluate for harness integration`;
    } else if (trend === 'falling') {
      recommendation = `${tool} falling — reduce dependency`;
    } else {
      recommendation = `${tool} stable — no action needed`;
    }

    return { tool, currentScore: current, weekAgoScore: prev, change, trend, recommendation };
  });

  // 캐시 저장
  fs.writeFileSync(TRENDS_FILE, JSON.stringify({ analyzedAt: new Date().toISOString(), trends }, null, 2));

  return trends;
}

// ─── 자기 개선 제안 생성 ────
export async function generateWhatchelinImprovements(): Promise<string[]> {
  const trends = await analyzeWhatchelinTrends();
  const improvements: string[] = [];

  const rising = trends.filter(t => t.trend === 'rising').sort((a, b) => b.change - a.change);
  const falling = trends.filter(t => t.trend === 'falling').sort((a, b) => a.change - b.change);

  if (rising.length > 0) {
    improvements.push(`Trending up: ${rising.map(t => `${t.tool}(+${t.change})`).join(', ')}`);
  }
  if (falling.length > 0) {
    improvements.push(`Trending down: ${falling.map(t => `${t.tool}(${t.change})`).join(', ')}`);
  }

  // 하네스 모델 교체 제안
  const claudeCode = trends.find(t => t.tool === 'claude_code');
  const codexCli = trends.find(t => t.tool === 'codex_cli');
  if (claudeCode && codexCli && codexCli.currentScore > claudeCode.currentScore) {
    improvements.push('ALERT: Codex CLI surpassed Claude Code — consider primary tool switch');
  }

  // 새로운 도구 탐지 (CSV에 없는 도구는 README에서 추적)
  improvements.push(`Source: ${WHATCHELIN_REPO} (auto-updated daily)`);

  return improvements;
}

// ─── 하네스 모델 선택에 트렌드 반영 ────
export async function selectModelByTrend(task: string): Promise<{ provider: string; model: string; reason: string }> {
  const trends = await analyzeWhatchelinTrends();

  // 코딩 작업
  if (task.includes('code') || task.includes('development')) {
    const codingTools = trends.filter(t => ['claude_code', 'cursor', 'codex_cli', 'gemini_cli', 'aider'].includes(t.tool));
    const best = codingTools.sort((a, b) => b.currentScore - a.currentScore)[0];
    const mapped = HARNESS_TOOL_MAP[best?.tool || 'claude_code'];
    return { ...mapped, reason: `${best?.tool} is trending (score: ${best?.currentScore})` };
  }

  // 일반 AI 작업
  const generalTools = trends.filter(t => ['chatgpt', 'claude_ai'].includes(t.tool));
  const best = generalTools.sort((a, b) => b.currentScore - a.currentScore)[0];
  const mapped = HARNESS_TOOL_MAP[best?.tool || 'claude_ai'];
  return { ...mapped, reason: `${best?.tool} is trending (score: ${best?.currentScore})` };
}

// ─── 최신 인기도 가져오기 ────
export async function getLatestPopularity(): Promise<PopularityEntry | null> {
  const data = await fetchWhatchelinData();
  return data.length > 0 ? data[data.length - 1] : null;
}
