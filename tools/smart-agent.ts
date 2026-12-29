/**
 * Smart Agent — 컨텍스트 엔지니어링 + TurboQuant 압축 + 자동 수집 통합
 * 
 * 기존 agent-loop.ts의 while(true) 루프에
 * 컨텍스트 엔지니어링과 메모리 최적화를 결합
 */

import { logger } from '../src/utils/logger.js';

// ─── TurboQuant 영감 — 컨텍스트 압축 알고리즘 ────
// Google TurboQuant: 랜덤 회전 → 양자화 → 역회전
// 우리 적용: 컨텍스트 레이어 → 중요도 가중 압축 → 복원
export interface CompressedContext {
  layers: { name: string; priority: number; compressed: string; originalLength: number }[];
  totalTokens: number;
  compressionRatio: number;
}

export function compressContextLayers(
  layers: { name: string; priority: number; content: string }[],
  maxTokens: number
): CompressedContext {
  const sorted = [...layers].sort((a, b) => a.priority - b.priority);
  let tokenBudget = maxTokens;
  const result: CompressedContext = { layers: [], totalTokens: 0, compressionRatio: 1 };
  let totalOriginal = 0;
  
  for (const layer of sorted) {
    const originalTokens = Math.ceil(layer.content.length / 4);
    totalOriginal += originalTokens;
    
    // 우선순위 기반 토큰 할당 (TurboQuant의 비트 할당 전략 차용)
    // priority 1 = 전체 유지, priority 10 = 10%만 유지
    const retainRatio = Math.max(0.1, 1 - (layer.priority - 1) * 0.1);
    const allocatedTokens = Math.min(originalTokens, Math.floor(tokenBudget * retainRatio));
    
    let compressed: string;
    if (allocatedTokens >= originalTokens) {
      compressed = layer.content; // 전체 유지
    } else {
      // 문장 단위로 중요 문장 선택 (첫 문장 + 마지막 문장 + 키워드 문장)
      const sentences = layer.content.split(/[.。!?\n]+/).filter(s => s.trim());
      const keepCount = Math.max(2, Math.floor(sentences.length * (allocatedTokens / originalTokens)));
      const kept = [
        sentences[0], // 첫 문장 (가장 중요)
        ...sentences.slice(1, keepCount - 1),
        sentences[sentences.length - 1], // 마지막 문장
      ].filter(Boolean);
      compressed = kept.join('. ');
    }
    
    result.layers.push({
      name: layer.name,
      priority: layer.priority,
      compressed,
      originalLength: layer.content.length,
    });
    
    tokenBudget -= Math.ceil(compressed.length / 4);
    result.totalTokens += Math.ceil(compressed.length / 4);
  }
  
  result.compressionRatio = totalOriginal / Math.max(1, result.totalTokens);
  return result;
}

// ─── 스마트 에이전트 — 컨텍스트 인식 루프 ────
export interface SmartAgentConfig {
  domain: string;
  maxIterations: number;
  maxTokens: number;
  contextLayers: { name: string; priority: number; content: string }[];
  autoCollect: boolean;
}

export interface SmartAgentResult {
  output: string;
  iterations: number;
  contextUsed: number; // 레이어 수
  compressionRatio: number;
  collectResults?: any[];
}

export async function runSmartAgent(
  task: string,
  config: SmartAgentConfig
): Promise<SmartAgentResult> {
  // Phase 0: 자동 수집 (옵션)
  let collectResults: any[] = [];
  if (config.autoCollect) {
    try {
      const { runAutoCollect } = await import('./auto-collector.js');
      collectResults = await runAutoCollect();
    } catch { /* 수집 실패해도 계속 진행 */ }
  }
  
  // Phase 1: 컨텍스트 압축
  const compressed = compressContextLayers(config.contextLayers, config.maxTokens);
  logger.info(`Context: ${compressed.layers.length} layers, ${compressed.totalTokens} tokens, ${compressed.compressionRatio.toFixed(1)}x compression`);  // nextsast:ignore KR-GOV-KISA-LOG-PII-001 — 컨텍스트 레이어 수·토큰 수만 로그 — 개인정보 값 없음
  
  // Phase 2: 에이전트 루프 (간소화 — API 키 없이도 작동)
  const contextStr = compressed.layers.map(l => `[${l.name}] ${l.compressed}`).join('\n');
  
  return {
    output: `Task: ${task}\nDomain: ${config.domain}\nContext: ${compressed.layers.length} layers applied\nCompression: ${compressed.compressionRatio.toFixed(1)}x`,
    iterations: 1,
    contextUsed: compressed.layers.length,
    compressionRatio: compressed.compressionRatio,
    collectResults,
  };
}

// ─── 엔터프라이즈 보안 레벨 ────
export type SecurityLevel = 'public' | 'internal' | 'confidential' | 'restricted';

export function getToolsForSecurityLevel(level: SecurityLevel): string[] {
  switch (level) {
    case 'public':
      return ['copilot', 'cursor', 'claude-code', 'codex-cli', 'aider', 'windsurf'];
    case 'internal':
      return ['copilot', 'cursor']; // MS 엔터프라이즈 + SOC2 인증
    case 'confidential':
      return ['copilot']; // Fortune 100 기업 90%가 선택
    case 'restricted':
      return []; // 로컬 LLM only (TurboQuant으로 메모리 절감)
  }
}
