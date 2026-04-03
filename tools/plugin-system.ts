/**
 * Plugin System — OpenClaude 패턴
 * 
 * 확장 가능한 플러그인 아키텍처:
 * - 마켓플레이스에서 플러그인 설치/관리
 * - MCP 서버를 플러그인으로 등록
 * - 커스텀 도구를 플러그인으로 패키징
 */

import { logger } from '../src/utils/logger.js';

export interface Plugin {
  id: string;
  name: string;
  version: string;
  description: string;
  type: 'tool' | 'skill' | 'mcp-server' | 'provider' | 'theme';
  enabled: boolean;
  config?: Record<string, any>;
  tools?: string[];
  mcpUrl?: string;
}

// ─── 내장 플러그인 ────
export const BUILTIN_PLUGINS: Plugin[] = [
  { id: 'records-classifier', name: '기록물 분류기', version: '1.0', description: 'BRM 자동 분류 + 보존기간 추천', type: 'skill', enabled: true, tools: ['classify', 'recommend-retention'] },
  { id: 'legal-advisor', name: '법률 자문', version: '1.0', description: '공공기록물법 기반 AI 자문', type: 'skill', enabled: true, tools: ['legal-query', 'law-search'] },
  { id: 'whatchelin-tracker', name: 'AI 뭐슐랭 추적기', version: '1.0', description: 'AI 도구 인기도 자동 수집', type: 'tool', enabled: true },
  { id: 'lexguard-mcp', name: '한국 법전 MCP', version: '1.0', description: '한국 법전 전체 MCP 서버', type: 'mcp-server', enabled: false, mcpUrl: 'https://github.com/SeoNaRu/lexguard-mcp' },
  { id: 'ollama-provider', name: 'Ollama 로컬 LLM', version: '1.0', description: '로컬 LLM 프로바이더 (Qwen, Llama 등)', type: 'provider', enabled: false },
  { id: 'context-engine', name: '컨텍스트 엔지니어링', version: '1.0', description: '도메인별 컨텍스트 자동 주입', type: 'skill', enabled: true },
  { id: 'auto-collector', name: '자동 수집기', version: '1.0', description: '외부 데이터 자동 수집 (Whatchelin, HN, 공공데이터)', type: 'tool', enabled: true },
];

// ─── 플러그인 매니저 ────
export class PluginManager {
  private plugins: Map<string, Plugin> = new Map();
  
  constructor() {
    BUILTIN_PLUGINS.forEach(p => this.plugins.set(p.id, p));
  }
  
  install(plugin: Plugin): void {
    this.plugins.set(plugin.id, { ...plugin, enabled: true });
    logger.info(`Plugin installed: ${plugin.name} v${plugin.version}`);
  }
  
  uninstall(id: string): boolean {
    const exists = this.plugins.has(id);
    if (exists) { this.plugins.delete(id); logger.info(`Plugin uninstalled: ${id}`); }
    return exists;
  }
  
  enable(id: string): boolean {
    const p = this.plugins.get(id);
    if (p) { p.enabled = true; return true; }
    return false;
  }
  
  disable(id: string): boolean {
    const p = this.plugins.get(id);
    if (p) { p.enabled = false; return true; }
    return false;
  }
  
  list(type?: Plugin['type']): Plugin[] {
    const all = Array.from(this.plugins.values());
    return type ? all.filter(p => p.type === type) : all;
  }
  
  getEnabled(): Plugin[] {
    return Array.from(this.plugins.values()).filter(p => p.enabled);
  }
  
  get(id: string): Plugin | undefined { return this.plugins.get(id); }
}

export const pluginManager = new PluginManager();
