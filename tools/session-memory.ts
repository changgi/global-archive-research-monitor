/**
 * Session Memory — cc-channel-mem에서 이식
 *
 * cc-channel-mem 핵심 원칙:
 * 1. 수신 즉시 저장 (세션 종료 의존 X)
 * 2. 무손실 저장 (AI 판단 없이 원본 그대로)
 * 3. 세션 시작 시 관련 메모리 자동 주입
 *
 * 우리 시스템 적용:
 * - 채팅 메시지를 일별 Markdown 파일로 영속 저장
 * - SessionStart 시 최근 메모리 자동 주입
 * - 검색 가능한 인덱스 유지
 */

import * as fs from 'fs';
import * as path from 'path';

const MEMORY_DIR = path.join(process.cwd(), 'data', 'session-memory');

export interface MemoryEntry {
  timestamp: string;
  role: 'user' | 'assistant';
  content: string;
  intent?: string;
  entities?: string[];
}

// 날짜별 파일에 메시지 저장
export function saveMessage(entry: MemoryEntry): void {
  const date = entry.timestamp.slice(0, 10);
  const filePath = path.join(MEMORY_DIR, `${date}.md`);
  fs.mkdirSync(MEMORY_DIR, { recursive: true });

  const time = entry.timestamp.slice(11, 16);
  const line = `## ${time} [${entry.role}]\n${entry.content}\n${entry.intent ? `> intent: ${entry.intent}` : ''}\n\n`;
  fs.appendFileSync(filePath, line, 'utf8');
}

// 최근 N일 메모리 로드
export function loadRecentMemory(days: number = 3): MemoryEntry[] {
  if (!fs.existsSync(MEMORY_DIR)) return [];
  const files = fs.readdirSync(MEMORY_DIR).filter(f => f.endsWith('.md')).sort().reverse().slice(0, days);
  const entries: MemoryEntry[] = [];

  for (const file of files) {
    const content = fs.readFileSync(path.join(MEMORY_DIR, file), 'utf8');
    const blocks = content.split(/^## /gm).filter(Boolean);
    for (const block of blocks) {
      const match = block.match(/^(\d{2}:\d{2}) \[(\w+)]\n([\s\S]*?)(?:> intent: (.+))?$/);
      if (match) {
        entries.push({
          timestamp: file.replace('.md', '') + 'T' + match[1],
          role: match[2] as any,
          content: match[3].trim(),
          intent: match[4]?.trim(),
        });
      }
    }
  }
  return entries;
}

// 키워드 검색
export function searchMemory(query: string, limit: number = 10): MemoryEntry[] {
  const all = loadRecentMemory(30);
  const lower = query.toLowerCase();
  return all.filter(e => e.content.toLowerCase().includes(lower)).slice(0, limit);
}

// 세션 시작 시 주입할 컨텍스트 생성
export function generateSessionContext(): string {
  const recent = loadRecentMemory(3);
  if (recent.length === 0) return '';
  const summary = recent.slice(0, 5).map(e => `[${e.role}] ${e.content.slice(0, 100)}`).join('\n');
  return `## 최근 대화 기억\n${summary}`;
}

export const SESSION_MEMORY_VERSION = '1.0';
