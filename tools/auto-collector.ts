/**
 * Auto Collector Engine
 * 
 * OpenGridWorks 패턴: 데이터가 계속 쌓이는 구조
 * - 외부 공개 데이터 자동 수집
 * - 크라우드소싱 기여 추적
 * - 수집 → 정제 → 저장 → 시각화 파이프라인
 */

import { logger } from '../src/utils/logger.js';

// ─── 수집기 인터페이스 ────
export interface Collector {
  name: string;
  sourceUrl: string;
  schedule: 'hourly' | 'daily' | 'weekly' | 'monthly';
  collect: () => Promise<CollectResult>;
}

export interface CollectResult {
  source: string;
  newRecords: number;
  updatedRecords: number;
  errors: string[];
  timestamp: string;
}

// ─── 1. AI Whatchelin 수집기 ────
export const whatchelinCollector: Collector = {
  name: 'AI Whatchelin',
  sourceUrl: 'https://raw.githubusercontent.com/tykimos/ai-whatchelin/master/data/popularity.csv',
  schedule: 'daily',
  async collect(): Promise<CollectResult> {
    try {
      const res = await fetch(this.sourceUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const csv = await res.text();
      const lines = csv.trim().split('\n');
      const lastLine = lines[lines.length - 1];
      const values = lastLine.split(',');
      
      return {
        source: 'whatchelin',
        newRecords: 1, // 1 day of data
        updatedRecords: 0,
        errors: [],
        timestamp: values[0], // date
      };
    } catch (err: any) {
      return { source: 'whatchelin', newRecords: 0, updatedRecords: 0, errors: [err.message], timestamp: new Date().toISOString() };
    }
  },
};

// ─── 2. HN 트렌드 수집기 ────
export const hnCollector: Collector = {
  name: 'Hacker News AI Trends',
  sourceUrl: 'https://hacker-news.firebaseio.com/v0/topstories.json',
  schedule: 'daily',
  async collect(): Promise<CollectResult> {
    try {
      const res = await fetch(this.sourceUrl);
      const ids = await res.json() as number[];
      const top5 = ids.slice(0, 5);
      
      const stories = await Promise.all(
        top5.map(async (id) => {
          const r = await fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`);
          return r.json();
        })
      );
      
      const aiStories = stories.filter((s: any) => {
        const title = (s.title || '').toLowerCase();
        return title.includes('ai') || title.includes('llm') || title.includes('gpt') || 
               title.includes('claude') || title.includes('agent') || title.includes('model');
      });
      
      return {
        source: 'hackernews',
        newRecords: aiStories.length,
        updatedRecords: 0,
        errors: [],
        timestamp: new Date().toISOString(),
      };
    } catch (err: any) {
      return { source: 'hackernews', newRecords: 0, updatedRecords: 0, errors: [err.message], timestamp: new Date().toISOString() };
    }
  },
};

// ─── 3. 공공데이터포털 수집기 (한국) ────
export const dataGoKrCollector: Collector = {
  name: '공공데이터포털',
  sourceUrl: 'https://data.go.kr',
  schedule: 'weekly',
  async collect(): Promise<CollectResult> {
    // API 키 필요 — 키 없으면 스킵
    return {
      source: 'data.go.kr',
      newRecords: 0,
      updatedRecords: 0,
      errors: ['API key required (DATA_GO_KR_KEY)'],
      timestamp: new Date().toISOString(),
    };
  },
};

// ─── 수집 오케스트레이터 ────
export async function runAutoCollect(collectors?: Collector[]): Promise<CollectResult[]> {
  const targets = collectors || [whatchelinCollector, hnCollector, dataGoKrCollector];
  const results: CollectResult[] = [];
  
  for (const collector of targets) {
    logger.info(`Collecting from ${collector.name}...`);
    const result = await collector.collect();
    results.push(result);
    
    if (result.errors.length > 0) {
      logger.warn(`${collector.name}: ${result.errors.join(', ')}`);
    } else {
      logger.info(`${collector.name}: ${result.newRecords} new, ${result.updatedRecords} updated`);
    }
  }
  
  return results;
}

// ─── 기여 추적 ────
export interface Contribution {
  contributor: string;
  action: string;
  target: string;
  detail: Record<string, any>;
  source: 'web-chat' | 'api' | 'claude-conversation' | 'auto-collect';
}

export function logContribution(contrib: Contribution): void {
  logger.info(`Contribution: ${contrib.contributor} → ${contrib.action} on ${contrib.target}`, contrib.detail);
}
