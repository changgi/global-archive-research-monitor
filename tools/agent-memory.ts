/**
 * Agent Memory — OpenClaude 패턴
 * 
 * 에이전트 메모리 3계층:
 * - user: 사용자 전역 (~/.claude/agent-memory/)
 * - project: 프로젝트별 (.claude/agent-memory/)
 * - session: 세션별 (휘발성)
 * 
 * 2026 예측: "에이전트 메모리가 MCP 1급 시민으로 격상"
 */

import { logger } from '../src/utils/logger.js';

export type MemoryScope = 'user' | 'project' | 'session';

export interface MemoryEntry {
  key: string;
  value: any;
  scope: MemoryScope;
  agentType?: string;
  createdAt: string;
  updatedAt: string;
  ttl?: number; // seconds, undefined = permanent
}

export class AgentMemory {
  private store: Map<string, MemoryEntry> = new Map();
  
  set(key: string, value: any, scope: MemoryScope = 'session', ttl?: number): void {
    const now = new Date().toISOString();
    this.store.set(`${scope}:${key}`, {
      key, value, scope, createdAt: now, updatedAt: now, ttl,
    });
  }
  
  get(key: string, scope: MemoryScope = 'session'): any {
    const entry = this.store.get(`${scope}:${key}`);
    if (!entry) return undefined;
    if (entry.ttl) {
      const age = (Date.now() - new Date(entry.updatedAt).getTime()) / 1000;
      if (age > entry.ttl) { this.store.delete(`${scope}:${key}`); return undefined; }
    }
    return entry.value;
  }
  
  list(scope?: MemoryScope): MemoryEntry[] {
    const all = Array.from(this.store.values());
    return scope ? all.filter(e => e.scope === scope) : all;
  }
  
  // 세션 간 이월 가능한 요약 생성
  summarize(): string {
    const project = this.list('project');
    const user = this.list('user');
    const items = [...user, ...project].map(e => `[${e.scope}] ${e.key}: ${JSON.stringify(e.value).slice(0, 100)}`);
    return items.join('\n');
  }
  
  clear(scope?: MemoryScope): void {
    if (scope) {
      for (const [k] of this.store) { if (k.startsWith(`${scope}:`)) this.store.delete(k); }
    } else {
      this.store.clear();
    }
  }
  
  size(): number { return this.store.size; }
}

export const agentMemory = new AgentMemory();
