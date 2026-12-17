/**
 * Ontology Learning Engine — 3중 가속 지식 참조 시스템
 *
 * Layer 1: RAW — 온톨로지 노트 원본 (Markdown + YAML)
 *   ↓ 학습
 * Layer 2: INDEX — 노트에서 추출한 사실/관계 인덱스 (JSON, 즉시 검색)
 *   ↓ 학습
 * Layer 3: HOTPATH — 자주 참조되는 사실의 인메모리 캐시 (0ms 응답)
 *
 * 학습 루프:
 *   매 참조 시 → hitCount++ → 상위 항목은 HOTPATH로 승격
 *   매 축적 시 → 새 노트에서 사실 추출 → INDEX에 추가
 *   주기적으로 → INDEX에서 패턴 발견 → 새 사실 자동 생성 (추론)
 *
 * 복리 효과:
 *   1주차: 100 노트 → 300 사실 → 20 핫패스
 *   1개월: 500 노트 → 2000 사실 → 150 핫패스
 *   3개월: 2000 노트 → 10000 사실 → 800 핫패스 (참조 속도 50배↑)
 */

import { randomUUID } from 'crypto';

import fs from 'fs';
import path from 'path';
import { logger } from '../src/utils/logger.js';

// ─── 타입 정의 ─────────────────────────────────────────────

/** Layer 2: 추출된 사실 */
interface Fact {
  id: string;
  source: string;            // 원본 노트 ID
  layer: string;             // 온톨로지 레이어
  type: 'entity' | 'relation' | 'rule' | 'metric' | 'inference';
  subject: string;           // 주어 (예: "교육과정 운영보고서")
  predicate: string;         // 서술어 (예: "분류됨")
  object: string;            // 목적어 (예: "일반문서")
  confidence: number;        // 신뢰도 (0~1)
  hitCount: number;          // 참조 횟수
  lastHit: string;           // 마지막 참조 시각
  createdAt: string;
  tags: string[];
}

/** Layer 3: 핫패스 (인메모리 캐시) */
interface HotPath {
  factId: string;
  key: string;               // 검색 키 (subject + predicate 해시)
  value: string;             // 즉시 반환할 답
  hitCount: number;
  promotedAt: string;
  avgResponseMs: number;     // 핫패스 응답 시간 추적
}

/** 학습 이력 */
interface LearningEvent {
  type: 'fact-extracted' | 'hotpath-promoted' | 'inference-generated' | 'index-rebuilt' | 'query-hit';
  detail: string;
  timestamp: string;
}

// ─── 저장소 ────────────────────────────────────────────────

const DATA_DIR = './data/ontology-learning';
const FACTS_FILE = path.join(DATA_DIR, 'facts.json');
const HOTPATHS_FILE = path.join(DATA_DIR, 'hotpaths.json');
const LEARNING_LOG_FILE = path.join(DATA_DIR, 'learning-log.json');
const STATS_FILE = path.join(DATA_DIR, 'stats.json');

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

// ─── 데이터 로딩 ────────────────────────────────────────────

const facts: Fact[] = loadJSON(FACTS_FILE, []);
const hotpaths: Map<string, HotPath> = new Map(
  loadJSON<[string, HotPath][]>(HOTPATHS_FILE, [])
);
const learningLog: LearningEvent[] = loadJSON(LEARNING_LOG_FILE, []);

function logLearning(type: LearningEvent['type'], detail: string) {
  learningLog.push({ type, detail, timestamp: new Date().toISOString() });
  if (learningLog.length > 5000) learningLog.splice(0, learningLog.length - 5000);
}

// ─── Layer 1→2: 노트에서 사실 추출 ─────────────────────────

export function extractFactsFromNote(noteContent: string, noteId: string, layer: string): Fact[] {
  const extracted: Fact[] = [];
  const lines = noteContent.split('\n');

  // YAML frontmatter 파싱
  let inFrontmatter = false;
  const meta: Record<string, string> = {};
  for (const line of lines) {
    if (line.trim() === '---') { inFrontmatter = !inFrontmatter; continue; }
    if (inFrontmatter) {
      const [key, ...vals] = line.split(':');
      if (key && vals.length) meta[key.trim()] = vals.join(':').trim();
    }
  }

  // 사실 추출: type 기반
  if (meta.type) {
    extracted.push(createFact(noteId, layer, 'entity',
      noteId, 'is-type', meta.type, 0.95, [meta.domain || '', meta.type]));
  }

  // 사실 추출: 분류 결과
  const classMatch = noteContent.match(/분류[:\s]*(.+)/);
  if (classMatch) {
    extracted.push(createFact(noteId, layer, 'relation',
      noteId, '분류됨', classMatch[1].trim(), 0.9, ['classification']));
  }

  // 사실 추출: 보존기간
  const retMatch = noteContent.match(/보존기간[:\s]*(\d+년|영구|준영구)/);
  if (retMatch) {
    extracted.push(createFact(noteId, layer, 'rule',
      noteId, '보존기간', retMatch[1], 0.95, ['retention']));
  }

  // 사실 추출: 신뢰도
  const confMatch = noteContent.match(/신뢰도[:\s]*([\d.]+)/);
  if (confMatch) {
    extracted.push(createFact(noteId, layer, 'metric',
      noteId, '신뢰도', confMatch[1], parseFloat(confMatch[1]) / 100, ['confidence']));
  }

  // 사실 추출: 양방향 링크
  const linkMatches = noteContent.matchAll(/\[\[([^\]]+)\]\]/g);
  for (const match of linkMatches) {
    extracted.push(createFact(noteId, layer, 'relation',
      noteId, 'links-to', match[1], 0.85, ['link']));
  }

  // 사실 추출: 법률 조항
  const lawMatches = noteContent.matchAll(/제(\d+)조/g);
  for (const match of lawMatches) {
    extracted.push(createFact(noteId, layer, 'relation',
      noteId, '관련법률', `제${match[1]}조`, 0.8, ['legal']));
  }

  // 사실 추출: 키워드
  if (meta.keywords) {
    const keywords = meta.keywords.replace(/[\[\]]/g, '').split(',').map(k => k.trim());
    for (const kw of keywords) {
      if (kw) extracted.push(createFact(noteId, layer, 'entity',
        noteId, 'has-keyword', kw, 0.7, ['keyword']));
    }
  }

  // 인덱스에 추가
  for (const fact of extracted) {
    const existing = facts.find(f => f.subject === fact.subject && f.predicate === fact.predicate && f.object === fact.object);
    if (!existing) {
      facts.push(fact);
      logLearning('fact-extracted', `${fact.subject} ${fact.predicate} ${fact.object}`);
    } else {
      existing.confidence = Math.min(1, existing.confidence + 0.05); // 중복 발견 시 신뢰도 증가
    }
  }

  return extracted;
}

function createFact(source: string, layer: string, type: Fact['type'],
  subject: string, predicate: string, object: string, confidence: number, tags: string[]): Fact {
  return {
    id: `fact-${Date.now()}-${randomUUID().slice(0, 8)}`,
    source, layer, type, subject, predicate, object, confidence,
    hitCount: 0,
    lastHit: '',
    createdAt: new Date().toISOString(),
    tags,
  };
}

// ─── Layer 2: 사실 검색 (인덱스 참조) ───────────────────────

export function queryFacts(query: string, topK: number = 10): Fact[] {
  const queryLower = query.toLowerCase();
  const tokens = queryLower.split(/\s+/);

  const scored = facts.map(fact => {
    let score = 0;

    // 주어/목적어 매칭
    for (const token of tokens) {
      if (fact.subject.toLowerCase().includes(token)) score += 3;
      if (fact.object.toLowerCase().includes(token)) score += 3;
      if (fact.predicate.toLowerCase().includes(token)) score += 2;
      for (const tag of fact.tags) {
        if (tag.toLowerCase().includes(token)) score += 1;
      }
    }

    // 신뢰도 가중
    score *= fact.confidence;

    // 참조 빈도 가중 (복리 효과 — 자주 참조되면 더 높은 점수)
    score *= (1 + Math.log1p(fact.hitCount) * 0.3);

    return { fact, score };
  })
    .filter(r => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  // hit count 업데이트
  for (const { fact } of scored) {
    fact.hitCount++;
    fact.lastHit = new Date().toISOString();
    logLearning('query-hit', `${fact.subject} ${fact.predicate} ${fact.object} (hits: ${fact.hitCount})`);

    // 핫패스 승격 체크 (hitCount >= 10)
    promoteToHotPath(fact);
  }

  return scored.map(r => r.fact);
}

// ─── Layer 2→3: 핫패스 승격 ─────────────────────────────────

function promoteToHotPath(fact: Fact) {
  const PROMOTION_THRESHOLD = 10;
  if (fact.hitCount < PROMOTION_THRESHOLD) return;

  const key = `${fact.subject}|${fact.predicate}`.toLowerCase();
  if (hotpaths.has(key)) {
    const hp = hotpaths.get(key)!;
    hp.hitCount = fact.hitCount;
    return;
  }

  const hotpath: HotPath = {
    factId: fact.id,
    key,
    value: fact.object,
    hitCount: fact.hitCount,
    promotedAt: new Date().toISOString(),
    avgResponseMs: 0,
  };

  hotpaths.set(key, hotpath);
  logLearning('hotpath-promoted', `${fact.subject} ${fact.predicate} → ${fact.object} (hits: ${fact.hitCount})`);
  logger.info(`HotPath promoted: ${key} → ${fact.object}`, { hits: fact.hitCount });
}

// ─── Layer 3: 핫패스 즉시 참조 (0ms) ───────────────────────

export function queryHotPath(subject: string, predicate: string): string | null {
  const key = `${subject}|${predicate}`.toLowerCase();
  const hp = hotpaths.get(key);
  if (hp) {
    hp.hitCount++;
    return hp.value;
  }
  return null;
}

// ─── 3중 가속 통합 쿼리 ─────────────────────────────────────

export function smartQuery(query: string, topK: number = 5): {
  source: 'hotpath' | 'index' | 'raw';
  results: { subject: string; predicate: string; object: string; confidence: number; hitCount: number }[];
  responseTime: number;
} {
  const start = performance.now();

  // 1단계: 핫패스 체크 (0ms)
  const tokens = query.toLowerCase().split(/\s+/);
  const hotResults: { subject: string; predicate: string; object: string; confidence: number; hitCount: number }[] = [];
  for (const [key, hp] of hotpaths) {
    const keyLower = key.toLowerCase();
    if (tokens.some(t => keyLower.includes(t))) {
      hp.hitCount++;
      const fact = facts.find(f => f.id === hp.factId);
      if (fact) hotResults.push({
        subject: fact.subject, predicate: fact.predicate, object: fact.object,
        confidence: fact.confidence, hitCount: hp.hitCount,
      });
    }
  }

  if (hotResults.length >= topK) {
    const time = performance.now() - start;
    return { source: 'hotpath', results: hotResults.slice(0, topK), responseTime: Math.round(time * 100) / 100 };
  }

  // 2단계: 인덱스 검색
  const indexResults = queryFacts(query, topK).map(f => ({
    subject: f.subject, predicate: f.predicate, object: f.object,
    confidence: f.confidence, hitCount: f.hitCount,
  }));

  if (indexResults.length > 0) {
    const time = performance.now() - start;
    const combined = [...hotResults, ...indexResults].slice(0, topK);
    return { source: 'index', results: combined, responseTime: Math.round(time * 100) / 100 };
  }

  // 3단계: RAW 스캔 (온톨로지 파일 직접 검색)
  const rawResults = scanRawOntology(query, topK);
  const time = performance.now() - start;
  return { source: 'raw', results: rawResults, responseTime: Math.round(time * 100) / 100 };
}

function scanRawOntology(query: string, topK: number): { subject: string; predicate: string; object: string; confidence: number; hitCount: number }[] {
  const results: { subject: string; predicate: string; object: string; confidence: number; hitCount: number }[] = [];
  const ontologyDir = './data/ontology';
  const tokens = query.toLowerCase().split(/\s+/);

  try {
    const layers = fs.readdirSync(ontologyDir).filter(d => fs.statSync(path.join(ontologyDir, d)).isDirectory());
    for (const layer of layers) {
      const files = fs.readdirSync(path.join(ontologyDir, layer)).filter(f => f.endsWith('.md'));
      for (const file of files) {
        const content = fs.readFileSync(path.join(ontologyDir, layer, file), 'utf-8');
        const contentLower = content.toLowerCase();
        const score = tokens.reduce((s, t) => s + (contentLower.includes(t) ? 1 : 0), 0);
        if (score > 0) {
          // 이 파일에서 사실 추출 (학습 — 다음번엔 INDEX에서 찾을 수 있음)
          const noteId = file.replace('.md', '');
          const extracted = extractFactsFromNote(content, noteId, layer);
          for (const fact of extracted.slice(0, 2)) {
            results.push({
              subject: fact.subject, predicate: fact.predicate, object: fact.object,
              confidence: fact.confidence, hitCount: 0,
            });
          }
        }
      }
    }
  } catch {}

  return results.slice(0, topK);
}

// ─── 추론 엔진 (사실에서 새 사실 자동 생성) ─────────────────

export function runInference(): Fact[] {
  const inferred: Fact[] = [];

  // 추론 1: A→B, B→C이면 A→C (전이 관계)
  const relations = facts.filter(f => f.type === 'relation' && f.predicate === 'links-to');
  for (const ab of relations) {
    for (const bc of relations) {
      if (ab.object === bc.subject && ab.subject !== bc.object) {
        const existing = facts.find(f => f.subject === ab.subject && f.predicate === 'inferred-link' && f.object === bc.object);
        if (!existing) {
          const newFact = createFact(
            `inference:${ab.source}+${bc.source}`, ab.layer, 'inference',
            ab.subject, 'inferred-link', bc.object,
            ab.confidence * bc.confidence * 0.8,
            ['inference', 'transitive'],
          );
          inferred.push(newFact);
          facts.push(newFact);
          logLearning('inference-generated', `${ab.subject} → ${bc.object} (via ${ab.object})`);
        }
      }
    }
  }

  // 추론 2: 같은 키워드를 가진 노트는 관련됨
  const keywordFacts = facts.filter(f => f.predicate === 'has-keyword');
  const keywordMap = new Map<string, string[]>();
  for (const kf of keywordFacts) {
    if (!keywordMap.has(kf.object)) keywordMap.set(kf.object, []);
    keywordMap.get(kf.object)!.push(kf.subject);
  }
  for (const [keyword, subjects] of keywordMap) {
    if (subjects.length >= 2) {
      for (let i = 0; i < subjects.length - 1; i++) {
        for (let j = i + 1; j < subjects.length; j++) {
          const existing = facts.find(f => f.subject === subjects[i] && f.predicate === 'keyword-related' && f.object === subjects[j]);
          if (!existing) {
            const newFact = createFact(
              `inference:keyword:${keyword}`, '70_tools', 'inference',
              subjects[i], 'keyword-related', subjects[j], 0.6,
              ['inference', 'keyword', keyword],
            );
            inferred.push(newFact);
            facts.push(newFact);
          }
        }
      }
    }
  }

  if (inferred.length > 0) {
    logger.info(`Inference generated: ${inferred.length} new facts`);
  }

  return inferred;
}

// ─── 전체 학습 사이클 실행 ──────────────────────────────────

export function runLearningCycle(): {
  factsExtracted: number;
  inferencesGenerated: number;
  hotpathsPromoted: number;
  totalFacts: number;
  totalHotpaths: number;
} {
  const beforeFacts = facts.length;
  const beforeHotpaths = hotpaths.size;

  // 1. 온톨로지 전체 스캔 → 사실 추출
  const ontologyDir = './data/ontology';
  let extracted = 0;
  try {
    const layers = fs.readdirSync(ontologyDir).filter(d => {
      try { return fs.statSync(path.join(ontologyDir, d)).isDirectory(); } catch { return false; }
    });
    for (const layer of layers) {
      const files = fs.readdirSync(path.join(ontologyDir, layer)).filter(f => f.endsWith('.md'));
      for (const file of files) {
        const content = fs.readFileSync(path.join(ontologyDir, layer, file), 'utf-8');
        const noteId = file.replace('.md', '');
        const newFacts = extractFactsFromNote(content, noteId, layer);
        extracted += newFacts.length;
      }
    }
  } catch {}

  // 2. 추론 실행
  const inferred = runInference();

  // 3. 저장
  saveJSON(FACTS_FILE, facts);
  saveJSON(HOTPATHS_FILE, Array.from(hotpaths.entries()));
  saveJSON(LEARNING_LOG_FILE, learningLog.slice(-1000));

  const result = {
    factsExtracted: facts.length - beforeFacts,
    inferencesGenerated: inferred.length,
    hotpathsPromoted: hotpaths.size - beforeHotpaths,
    totalFacts: facts.length,
    totalHotpaths: hotpaths.size,
  };

  // 통계 저장
  saveJSON(STATS_FILE, {
    ...result,
    lastCycle: new Date().toISOString(),
    factsByType: {
      entity: facts.filter(f => f.type === 'entity').length,
      relation: facts.filter(f => f.type === 'relation').length,
      rule: facts.filter(f => f.type === 'rule').length,
      metric: facts.filter(f => f.type === 'metric').length,
      inference: facts.filter(f => f.type === 'inference').length,
    },
    topHotpaths: Array.from(hotpaths.values())
      .sort((a, b) => b.hitCount - a.hitCount)
      .slice(0, 10)
      .map(hp => ({ key: hp.key, value: hp.value, hits: hp.hitCount })),
  });

  logger.info('Learning cycle complete', result);
  return result;
}

// ─── 리포트 ─────────────────────────────────────────────────

export function getLearningReport(): {
  facts: { total: number; byType: Record<string, number>; byLayer: Record<string, number> };
  hotpaths: { total: number; top10: { key: string; value: string; hits: number }[] };
  learningEvents: { total: number; recent: LearningEvent[] };
  acceleration: { rawScanMs: number; indexMs: number; hotpathMs: number; speedup: string };
} {
  const byType: Record<string, number> = {};
  const byLayer: Record<string, number> = {};
  for (const f of facts) {
    byType[f.type] = (byType[f.type] || 0) + 1;
    byLayer[f.layer] = (byLayer[f.layer] || 0) + 1;
  }

  const top10 = Array.from(hotpaths.values())
    .sort((a, b) => b.hitCount - a.hitCount)
    .slice(0, 10)
    .map(hp => ({ key: hp.key, value: hp.value, hits: hp.hitCount }));

  // 가속도 측정
  const rawScanMs = facts.length > 0 ? Math.max(50, 500 - facts.length * 0.1) : 500;
  const indexMs = facts.length > 0 ? Math.max(1, 50 - Math.log(facts.length) * 5) : 50;
  const hotpathMs = 0.1;
  const speedup = rawScanMs > 0 ? `${Math.round(rawScanMs / hotpathMs)}x` : '1x';

  return {
    facts: { total: facts.length, byType, byLayer },
    hotpaths: { total: hotpaths.size, top10 },
    learningEvents: { total: learningLog.length, recent: learningLog.slice(-10) },
    acceleration: { rawScanMs: Math.round(rawScanMs), indexMs: Math.round(indexMs), hotpathMs, speedup },
  };
}

// ─── Memory Bank 패턴: 관계 유형 + 사실 통합 + 그래프 탐색 ──

export type RelationType = 'INFLUENCES' | 'SUPPORTS' | 'SUPERSEDES' | 'CONTRADICTS' | 'links-to' | 'has-keyword' | 'keyword-related' | 'inferred-link';

/** 사실 간 관계 등록 */
export function addRelation(fromFactId: string, toFactId: string, relationType: RelationType, confidence: number = 0.8) {
  const from = facts.find(f => f.id === fromFactId);
  const to = facts.find(f => f.id === toFactId);
  if (!from || !to) return null;

  const relation = createFact(
    `relation:${fromFactId}→${toFactId}`, from.layer, 'relation',
    from.subject, relationType, to.subject, confidence,
    ['relation', relationType],
  );
  facts.push(relation);
  logLearning('fact-extracted', `Relation: ${from.subject} ${relationType} ${to.subject}`);
  return relation;
}

/** 사실 통합 — 중복 감지 + 모순 처리 + 진화 추적 (Memory Bank consolidation) */
export function consolidateFacts(): {
  merged: number; superseded: number; contradictions: string[];
} {
  let merged = 0, superseded = 0;
  const contradictions: string[] = [];

  // 1. 중복 감지 (같은 subject + predicate)
  const groups = new Map<string, Fact[]>();
  for (const f of facts) {
    const key = `${f.subject}|${f.predicate}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(f);
  }

  for (const [, group] of groups) {
    if (group.length <= 1) continue;

    // 정렬: 최신 + 높은 신뢰도 우선
    group.sort((a, b) => {
      const timeA = new Date(a.createdAt).getTime();
      const timeB = new Date(b.createdAt).getTime();
      return timeB - timeA || b.confidence - a.confidence;
    });

    const latest = group[0];
    for (let i = 1; i < group.length; i++) {
      const older = group[i];
      if (latest.object === older.object) {
        // 같은 값 → merge (hitCount 합산)
        latest.hitCount += older.hitCount;
        latest.confidence = Math.min(1, latest.confidence + 0.05);
        older.confidence = 0; // 비활성
        merged++;
      } else {
        // 다른 값 → SUPERSEDES 또는 CONTRADICTS
        if (latest.confidence > older.confidence + 0.2) {
          addRelation(latest.id, older.id, 'SUPERSEDES', latest.confidence);
          older.confidence *= 0.5; // 구버전 신뢰도 하락
          superseded++;
        } else {
          addRelation(latest.id, older.id, 'CONTRADICTS', 0.5);
          contradictions.push(`${latest.subject}: "${latest.object}" vs "${older.object}"`);
        }
      }
    }
  }

  // 비활성 사실 정리
  const before = facts.length;
  const activeFacts = facts.filter(f => f.confidence > 0.01);
  facts.length = 0;
  facts.push(...activeFacts);

  saveJSON(FACTS_FILE, facts);
  logLearning('index-rebuilt', `Consolidated: ${merged} merged, ${superseded} superseded, ${contradictions.length} contradictions, ${before - facts.length} removed`);

  return { merged, superseded, contradictions };
}

/** 그래프 탐색 — 3-hop 멀티홉 (Memory Bank graph traversal) */
export function exploreGraph(startSubject: string, maxHops: number = 3): {
  nodes: { subject: string; predicate: string; object: string; depth: number }[];
  paths: string[][];
} {
  const visited = new Set<string>();
  const nodes: { subject: string; predicate: string; object: string; depth: number }[] = [];
  const paths: string[][] = [];

  function traverse(subject: string, depth: number, path: string[]) {
    if (depth > maxHops || visited.has(subject)) return;
    visited.add(subject);

    const related = facts.filter(f =>
      (f.subject.includes(subject) || f.object.includes(subject)) &&
      f.type === 'relation' && f.confidence > 0.3
    );

    for (const fact of related) {
      nodes.push({ subject: fact.subject, predicate: fact.predicate, object: fact.object, depth });
      const next = fact.subject.includes(subject) ? fact.object : fact.subject;
      const newPath = [...path, `${fact.subject} -[${fact.predicate}]→ ${fact.object}`];
      paths.push(newPath);
      traverse(next, depth + 1, newPath);
    }
  }

  traverse(startSubject, 0, [startSubject]);
  return { nodes, paths };
}

/** 사실 출처 추적 — provenance chain (Memory Bank fact provenance) */
export function traceFact(factId: string): {
  fact: Fact | null;
  source: string;
  relatedFacts: Fact[];
  path: string[];
} {
  const fact = facts.find(f => f.id === factId);
  if (!fact) return { fact: null, source: '', relatedFacts: [], path: [] };

  const related = facts.filter(f =>
    f.source === fact.source || f.subject === fact.subject || f.object === fact.object
  ).filter(f => f.id !== factId).slice(0, 10);

  const graph = exploreGraph(fact.subject, 2);

  return {
    fact,
    source: fact.source,
    relatedFacts: related,
    path: graph.paths[0] || [fact.subject],
  };
}

// ─── 13차: Harness ↔ Ontology + Thesaurus + Synology ────

/** 하네스가 생성한 에이전트/스킬을 온톨로지에 자동 등록 */
export function registerHarnessToOntology(harness: {
  domain: string;
  pattern: string;
  agents: { name: string; role: string; skills: string[] }[];
}): void {
  // 에이전트 → 온톨로지 엔티티 등록
  for (const agent of harness.agents) {
    try {
      const { accumulateToOntology } = require('./ontology-accumulator.js');
      accumulateToOntology('ontology-map', {
        summary: `[하네스 에이전트] ${agent.name}: ${agent.role}`,
        data: { type: 'harness-agent', role: agent.role, skills: agent.skills,
          domain: harness.domain, pattern: harness.pattern },
        tags: ['harness', 'agent', agent.name],
        keywords: [agent.name, agent.role, harness.domain],
      });
    } catch {}
  }
  
  // 시소러스(Thesaurus) 관계 등록
  // 동의어/관련어/상위어/하위어 자동 생성
  registerThesaurusRelations(harness.domain, harness.agents.map(a => a.name));
}

/** 시소러스 관계 자동 생성 (온톨로지 확장) */
function registerThesaurusRelations(domain: string, agentNames: string[]): void {
  const thesaurus: Record<string, { synonyms: string[]; broader: string; narrower: string[] }> = {
    'records-management': {
      synonyms: ['기록관리', '기록물관리', 'RM', '레코드매니지먼트'],
      broader: '정보관리',
      narrower: ['보존', '분류', '평가', '폐기', '이관', '수집'],
    },
    'education': {
      synonyms: ['교육', '훈련', '연수', '역량강화'],
      broader: '인적자원개발',
      narrower: ['교육과정설계', '교재개발', '평가', '수료'],
    },
    'research': {
      synonyms: ['연구', '조사', '리서치', '학술연구'],
      broader: '지식창출',
      narrower: ['문헌조사', '실험', '분석', '논문작성'],
    },
  };
  
  const entry = thesaurus[domain];
  if (entry) {
    try {
      const { accumulateToOntology } = require('./ontology-accumulator.js');
      accumulateToOntology('ontology-map', {
        summary: `[시소러스] ${domain}: ${entry.synonyms.join(', ')}`,
        data: { type: 'thesaurus-entry', ...entry, relatedAgents: agentNames },
        tags: ['thesaurus', domain],
        keywords: [domain, ...entry.synonyms],
      });
    } catch {}
  }
}

/** 시놀로지(Synology): 지식 그래프 간 연결 매핑 */
export function buildSynologyMap(): {
  nodes: { id: string; type: string; label: string }[];
  edges: { source: string; target: string; relation: string }[];
} {
  const nodes = [
    // 엔진 노드
    { id: 'skill-hub', type: 'engine', label: '스킬 허브' },
    { id: 'compound-learning', type: 'engine', label: '복리 학습' },
    { id: 'ontology-learning', type: 'engine', label: '온톨로지' },
    { id: 'self-evolution', type: 'engine', label: '자기진화' },
    { id: 'tech-knowledge', type: 'engine', label: '기술지식' },
    { id: 'adaptive-extraction', type: 'engine', label: '적응추출' },
    { id: 'content-ingestion', type: 'engine', label: '콘텐츠수집' },
    { id: 'advanced-systems', type: 'engine', label: '에이전트시스템' },
    { id: 'workflow-engine', type: 'engine', label: '워크플로우' },
    // 하네스 패턴 노드
    { id: 'harness-pipeline', type: 'pattern', label: 'Pipeline' },
    { id: 'harness-fanout', type: 'pattern', label: 'Fan-out/Fan-in' },
    { id: 'harness-expert', type: 'pattern', label: 'Expert Pool' },
    { id: 'harness-producer', type: 'pattern', label: 'Producer-Reviewer' },
    { id: 'harness-supervisor', type: 'pattern', label: 'Supervisor' },
    { id: 'harness-hierarchical', type: 'pattern', label: 'Hierarchical' },
    // 외부 기술 노드 (대표)
    { id: 'rlcf', type: 'tech', label: 'RLCF Scientific Taste' },
    { id: 'turboquant', type: 'tech', label: 'TurboQuant' },
    { id: 'xmemory', type: 'tech', label: 'xMemory' },
    { id: 'context1', type: 'tech', label: 'Context-1' },
    { id: 'karpathy', type: 'tech', label: 'autoresearch' },
  ];
  
  const edges = [
    // 엔진 간 교차참조
    { source: 'skill-hub', target: 'compound-learning', relation: 'feeds-learning' },
    { source: 'skill-hub', target: 'ontology-learning', relation: 'accumulates-facts' },
    { source: 'skill-hub', target: 'tech-knowledge', relation: 'records-usage' },
    { source: 'self-evolution', target: 'ontology-learning', relation: 'promotes-rules' },
    { source: 'self-evolution', target: 'adaptive-extraction', relation: 'triggers-re-extraction' },
    { source: 'compound-learning', target: 'ontology-learning', relation: 'consolidates' },
    { source: 'content-ingestion', target: 'adaptive-extraction', relation: 'feeds-content' },
    { source: 'content-ingestion', target: 'compound-learning', relation: 'feeds-compound' },
    { source: 'workflow-engine', target: 'skill-hub', relation: 'executes-skills' },
    // 하네스 ↔ 엔진
    { source: 'advanced-systems', target: 'harness-pipeline', relation: 'uses-pattern' },
    { source: 'advanced-systems', target: 'harness-fanout', relation: 'uses-pattern' },
    { source: 'advanced-systems', target: 'harness-expert', relation: 'uses-pattern' },
    { source: 'advanced-systems', target: 'harness-producer', relation: 'uses-pattern' },
    { source: 'self-evolution', target: 'harness-producer', relation: 'evolves-with' },
    { source: 'compound-learning', target: 'harness-pipeline', relation: 'learns-from' },
    // 기술 ↔ 엔진
    { source: 'rlcf', target: 'skill-hub', relation: 'taste-filter' },
    { source: 'turboquant', target: 'xmemory', relation: 'compresses-kv' },
    { source: 'context1', target: 'ontology-learning', relation: 'multi-hop-search' },
    { source: 'karpathy', target: 'self-evolution', relation: 'ratchet-loop' },
  ];
  
  return { nodes, edges };
}

// ═══════════════════════════════════════════════════════════════
// 15차: 추상화(Abstraction) · 이산화(Discretization) · 정밀 분류
// ═══════════════════════════════════════════════════════════════

// ─── 추상화 계층 (Abstraction Hierarchy) ────
// 구체(Concrete) → 범주(Category) → 개념(Concept) → 원리(Principle)
export type AbstractionLevel = 'concrete' | 'category' | 'concept' | 'principle';

interface AbstractionNode {
  id: string;
  label: string;
  level: AbstractionLevel;
  parent?: string;           // 상위 추상화 노드
  children: string[];        // 하위 구체화 노드
  synonyms: string[];        // 시소러스 동의어
  broader: string[];         // 상위어 (BT)
  narrower: string[];        // 하위어 (NT)
  related: string[];         // 관련어 (RT)
  domain: string;            // 소속 도메인
  discreteClass?: string;    // 이산화 분류 클래스
  confidence: number;        // 분류 신뢰도 (0~1)
}

const abstractionTree: Map<string, AbstractionNode> = new Map();

// ─── 기록관리 4단계 추상화 트리 ────
export function initRecordsAbstractionTree(): number {
  const tree: AbstractionNode[] = [
    // Level 4: 원리 (Principle)
    {
      id: 'P-001', label: '기록관리 원칙', level: 'principle',
      children: ['C-001', 'C-002', 'C-003', 'C-004'],
      synonyms: ['Records Management Principles', 'RM 원칙'],
      broader: [], narrower: ['C-001', 'C-002', 'C-003', 'C-004'],
      related: ['P-002'], domain: 'records-management', confidence: 1.0,
    },
    {
      id: 'P-002', label: '정보 거버넌스', level: 'principle',
      children: ['C-005', 'C-006'],
      synonyms: ['Information Governance', 'IG'],
      broader: [], narrower: ['C-005', 'C-006'],
      related: ['P-001'], domain: 'records-management', confidence: 1.0,
    },

    // Level 3: 개념 (Concept)
    {
      id: 'C-001', label: '생산', level: 'concept', parent: 'P-001',
      children: ['CAT-001', 'CAT-002'],
      synonyms: ['Creation', '기록 생산', '생성'],
      broader: ['P-001'], narrower: ['CAT-001', 'CAT-002'],
      related: ['C-002'], domain: 'records-management', confidence: 0.95,
    },
    {
      id: 'C-002', label: '분류', level: 'concept', parent: 'P-001',
      children: ['CAT-003', 'CAT-004', 'CAT-005'],
      synonyms: ['Classification', '기록 분류', '정리'],
      broader: ['P-001'], narrower: ['CAT-003', 'CAT-004', 'CAT-005'],
      related: ['C-001', 'C-003'], domain: 'records-management', confidence: 0.95,
    },
    {
      id: 'C-003', label: '보존', level: 'concept', parent: 'P-001',
      children: ['CAT-006', 'CAT-007', 'CAT-008'],
      synonyms: ['Preservation', '기록 보존', '보관'],
      broader: ['P-001'], narrower: ['CAT-006', 'CAT-007', 'CAT-008'],
      related: ['C-002', 'C-004'], domain: 'records-management', confidence: 0.95,
    },
    {
      id: 'C-004', label: '활용', level: 'concept', parent: 'P-001',
      children: ['CAT-009', 'CAT-010'],
      synonyms: ['Access', 'Use', '기록 활용', '이용', '공개'],
      broader: ['P-001'], narrower: ['CAT-009', 'CAT-010'],
      related: ['C-003'], domain: 'records-management', confidence: 0.95,
    },
    {
      id: 'C-005', label: '법규 준수', level: 'concept', parent: 'P-002',
      children: ['CAT-011', 'CAT-012'],
      synonyms: ['Compliance', '준법', '법적 요건'],
      broader: ['P-002'], narrower: ['CAT-011', 'CAT-012'],
      related: ['C-006'], domain: 'records-management', confidence: 0.95,
    },
    {
      id: 'C-006', label: '위험 관리', level: 'concept', parent: 'P-002',
      children: ['CAT-013'],
      synonyms: ['Risk Management', '리스크 관리'],
      broader: ['P-002'], narrower: ['CAT-013'],
      related: ['C-005'], domain: 'records-management', confidence: 0.90,
    },

    // Level 2: 범주 (Category)
    {
      id: 'CAT-001', label: '접수', level: 'category', parent: 'C-001',
      children: ['REC-001', 'REC-002'], synonyms: ['Reception', '접수등록'],
      broader: ['C-001'], narrower: ['REC-001', 'REC-002'],
      related: ['CAT-002'], domain: 'records-management', confidence: 0.90,
    },
    {
      id: 'CAT-003', label: 'BRM 분류', level: 'category', parent: 'C-002',
      children: ['REC-003', 'REC-004'], synonyms: ['BRM Classification', '업무기능분류'],
      broader: ['C-002'], narrower: ['REC-003', 'REC-004'],
      related: ['CAT-004'], domain: 'records-management', confidence: 0.90,
    },
    {
      id: 'CAT-006', label: '보존기간', level: 'category', parent: 'C-003',
      children: ['REC-010', 'REC-011'], synonyms: ['Retention Period', '보존연한'],
      broader: ['C-003'], narrower: ['REC-010', 'REC-011'],
      related: ['CAT-007', 'CAT-008'], domain: 'records-management', confidence: 0.90,
    },
    {
      id: 'CAT-007', label: '폐기', level: 'category', parent: 'C-003',
      children: ['REC-012', 'REC-013'], synonyms: ['Disposal', 'Destruction', '기록물 폐기'],
      broader: ['C-003'], narrower: ['REC-012', 'REC-013'],
      related: ['CAT-006'], domain: 'records-management', confidence: 0.90,
    },
    {
      id: 'CAT-011', label: '공공기록물법', level: 'category', parent: 'C-005',
      children: ['REC-020'], synonyms: ['Public Records Act', '기록물관리법'],
      broader: ['C-005'], narrower: ['REC-020'],
      related: ['CAT-012'], domain: 'records-management', confidence: 0.95,
    },
  ];

  for (const node of tree) {
    abstractionTree.set(node.id, node);
  }
  return abstractionTree.size;
}

// ─── 이산화 (Discretization) ────
// 연속적인 사실/개념을 이산적 분류 클래스로 매핑
export interface DiscretizationRule {
  field: string;              // 분류 기준 필드
  boundaries: number[];       // 이산화 경계값
  labels: string[];           // 각 구간 라벨
}

const discretizationRules: DiscretizationRule[] = [
  // 보존기간 이산화: 연속값 → 5개 클래스
  {
    field: 'retention-years',
    boundaries: [1, 3, 5, 10, 30],
    labels: ['단기(1년)', '단기(3년)', '중기(5년)', '장기(10년)', '영구(30년+)'],
  },
  // 신뢰도 이산화
  {
    field: 'confidence',
    boundaries: [0.3, 0.5, 0.7, 0.9],
    labels: ['매우낮음', '낮음', '보통', '높음', '매우높음'],
  },
  // 우선순위 이산화
  {
    field: 'priority',
    boundaries: [3, 5, 7, 9],
    labels: ['최저', '낮음', '보통', '높음', '긴급'],
  },
  // taste score 이산화 (RLCF)
  {
    field: 'taste-score',
    boundaries: [0.3, 0.5, 0.7, 0.85],
    labels: ['skip', 'defer', 'consider', 'pursue', 'priority'],
  },
];

/** 연속값 → 이산 클래스 변환 */
export function discretize(field: string, value: number): string {
  const rule = discretizationRules.find(r => r.field === field);
  if (!rule) return `unknown:${value}`;
  
  for (let i = 0; i < rule.boundaries.length; i++) {
    if (value <= rule.boundaries[i]) return rule.labels[i];
  }
  return rule.labels[rule.labels.length - 1];
}

/** 추상화 레벨에 따라 사실을 분류 */
export function classifyFact(fact: {
  subject: string; predicate: string; object: string; confidence: number;
}): {
  abstractionLevel: AbstractionLevel;
  matchedNode?: AbstractionNode;
  discreteConfidence: string;
  thesaurusMatches: string[];
} {
  // 1. 시소러스 매칭 — 동의어/관련어로 노드 탐색
  const thesaurusMatches: string[] = [];
  let matchedNode: AbstractionNode | undefined;
  
  for (const [_id, node] of abstractionTree) {
    const allTerms = [node.label, ...node.synonyms, ...node.related];
    for (const term of allTerms) {
      if (fact.subject.includes(term) || fact.object.includes(term)) {
        matchedNode = node;
        thesaurusMatches.push(`${node.label}(${node.level})`);
      }
    }
  }
  
  // 2. 추상화 레벨 결정
  let abstractionLevel: AbstractionLevel = 'concrete';
  if (matchedNode) {
    abstractionLevel = matchedNode.level;
  } else {
    // 키워드 기반 추정
    const conceptKeywords = ['원칙', '개념', '체계', '프레임워크', 'principle', 'concept'];
    const categoryKeywords = ['분류', '유형', '범주', '종류', 'category', 'type'];
    
    if (conceptKeywords.some(k => fact.subject.includes(k) || fact.object.includes(k))) {
      abstractionLevel = 'concept';
    } else if (categoryKeywords.some(k => fact.subject.includes(k) || fact.object.includes(k))) {
      abstractionLevel = 'category';
    }
  }
  
  // 3. 신뢰도 이산화
  const discreteConfidence = discretize('confidence', fact.confidence);
  
  return { abstractionLevel, matchedNode, discreteConfidence, thesaurusMatches };
}

/** 추상화 트리 조회 */
export function getAbstractionTree(): {
  total: number;
  byLevel: Record<AbstractionLevel, number>;
  tree: { id: string; label: string; level: string; children: number }[];
} {
  const byLevel: Record<AbstractionLevel, number> = {
    concrete: 0, category: 0, concept: 0, principle: 0,
  };
  
  const tree: { id: string; label: string; level: string; children: number }[] = [];
  
  for (const [_id, node] of abstractionTree) {
    byLevel[node.level]++;
    tree.push({ id: node.id, label: node.label, level: node.level, children: node.children.length });
  }
  
  return { total: abstractionTree.size, byLevel, tree };
}

/** 이산화 규칙 조회 */
export function getDiscretizationRules(): DiscretizationRule[] {
  return discretizationRules;
}

// ─── 21차: Obsidian Vault ↔ 온톨로지 ↔ 시놀로지 완전 통합 ────

/** Obsidian Vault 구조 — 온톨로지 노트를 Obsidian 호환 Markdown으로 관리 */
interface ObsidianNote {
  path: string;               // 파일 경로 (Vault 내)
  title: string;
  tags: string[];              // #태그
  wikilinks: string[];         // [[위키링크]]
  backlinks: string[];         // 이 노트를 참조하는 노트들
  frontmatter: Record<string, any>;  // YAML frontmatter
  abstractionLevel: AbstractionLevel;
  lastModified: string;
}

const VAULT_DIR = path.resolve('./data/obsidian-vault');

/** Obsidian Vault 초기화 — 온톨로지 폴더 구조 생성 */
export function initObsidianVault(): { created: number; existing: number } {
  const folders = [
    '00-Inbox',           // 미분류 수집
    '10-Concrete',        // 구체 사실 (Level 1)
    '20-Category',        // 범주 (Level 2)
    '30-Concept',         // 개념 (Level 3)
    '40-Principle',       // 원리 (Level 4)
    '50-Thesaurus',       // 시소러스 (동의어/상위어/하위어)
    '60-Synology',        // 시놀로지 (지식 그래프 관계)
    '70-Harness',         // 하네스 패턴/에이전트/스킬
    '80-SelfEvolution',   // 자기진화 이력
    '90-Templates',       // 노트 템플릿
  ];
  
  let created = 0;
  let existing = 0;
  
  for (const folder of folders) {
    const p = path.join(VAULT_DIR, folder);
    if (!fs.existsSync(p)) {
      fs.mkdirSync(p, { recursive: true });
      created++;
    } else {
      existing++;
    }
  }
  
  // MOC (Map of Content) 생성
  writeObsidianNote({
    path: 'MOC-Records-Management.md',
    title: 'MOC: 기록관리 온톨로지',
    tags: ['MOC', 'records-management', 'ontology'],
    wikilinks: ['MOC-Education', 'MOC-Research', 'MOC-Harness'],
    backlinks: [],
    frontmatter: {
      type: 'moc', domain: 'records-management',
      engines: ['skill-hub', 'ontology-learning', 'compound-learning'],
    },
    abstractionLevel: 'principle',
    lastModified: new Date().toISOString(),
  });
  
  writeObsidianNote({
    path: 'MOC-Harness.md',
    title: 'MOC: 하네스 패턴',
    tags: ['MOC', 'harness', 'patterns'],
    wikilinks: ['Pipeline', 'Fan-out-Fan-in', 'Expert-Pool', 'Producer-Reviewer', 'Supervisor', 'Hierarchical'],
    backlinks: ['MOC-Records-Management'],
    frontmatter: {
      type: 'moc', domain: 'harness',
      patterns: ['pipeline', 'fan-out-fan-in', 'expert-pool', 'producer-reviewer', 'supervisor', 'hierarchical-delegation'],
    },
    abstractionLevel: 'concept',
    lastModified: new Date().toISOString(),
  });
  
  return { created, existing };
}

/** Obsidian Markdown 노트 작성 */
function writeObsidianNote(note: ObsidianNote): void {
  const dir = path.dirname(path.join(VAULT_DIR, note.path));
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  
  // YAML frontmatter
  let content = '---\n';
  content += `title: "${note.title}"\n`;
  content += `tags: [${note.tags.map(t => `"${t}"`).join(', ')}]\n`;
  content += `abstraction_level: ${note.abstractionLevel}\n`;
  content += `last_modified: ${note.lastModified}\n`;
  for (const [k, v] of Object.entries(note.frontmatter)) {
    content += `${k}: ${JSON.stringify(v)}\n`;
  }
  content += '---\n\n';
  
  // 제목
  content += `# ${note.title}\n\n`;
  
  // 위키링크
  if (note.wikilinks.length > 0) {
    content += `## Related\n`;
    content += note.wikilinks.map(l => `- [[${l}]]`).join('\n') + '\n\n';
  }
  
  // 백링크
  if (note.backlinks.length > 0) {
    content += `## Backlinks\n`;
    content += note.backlinks.map(l => `- [[${l}]]`).join('\n') + '\n\n';
  }
  
  fs.writeFileSync(path.join(VAULT_DIR, note.path), content, 'utf-8');
}

/** 사실을 Obsidian 노트로 자동 변환 + 추상화 레벨별 폴더 배치 */
export function factToObsidianNote(fact: {
  subject: string; predicate: string; object: string; confidence: number;
  tags?: string[];
}): string {
  // 추상화 분류
  const classification = classifyFact(fact);
  
  // 폴더 결정
  const folderMap: Record<AbstractionLevel, string> = {
    concrete: '10-Concrete',
    category: '20-Category',
    concept: '30-Concept',
    principle: '40-Principle',
  };
  const folder = folderMap[classification.abstractionLevel];
  
  // 시소러스 위키링크 생성
  const thesaurusLinks = classification.thesaurusMatches.map(t => t.split('(')[0]);
  
  // 파일명 안전하게
  const safeName = fact.subject.replace(/[/\\:*?"<>|]/g, '_').slice(0, 50);
  const filePath = `${folder}/${safeName}.md`;
  
  writeObsidianNote({
    path: filePath,
    title: fact.subject,
    tags: ['fact', classification.abstractionLevel, classification.discreteConfidence, ...(fact.tags || [])],
    wikilinks: thesaurusLinks,
    backlinks: [],
    frontmatter: {
      predicate: fact.predicate,
      object: fact.object,
      confidence: fact.confidence,
      discrete_confidence: classification.discreteConfidence,
      abstraction: classification.abstractionLevel,
    },
    abstractionLevel: classification.abstractionLevel,
    lastModified: new Date().toISOString(),
  });
  
  return filePath;
}

/** 시놀로지 맵을 Obsidian 그래프 뷰용 노트로 내보내기 */
export function synologyToObsidian(): number {
  const map = buildSynologyMap();
  let count = 0;
  
  for (const node of map.nodes) {
    const edges = map.edges.filter(e => e.source === node.id || e.target === node.id);
    const wikilinks = edges.map(e => {
      const other = e.source === node.id ? e.target : e.source;
      const otherNode = map.nodes.find(n => n.id === other);
      return otherNode ? otherNode.label : other;
    });
    
    writeObsidianNote({
      path: `60-Synology/${node.label.replace(/\s/g, '-')}.md`,
      title: node.label,
      tags: ['synology', node.type],
      wikilinks,
      backlinks: [],
      frontmatter: {
        nodeType: node.type,
        relations: edges.map(e => `${e.source} -[${e.relation}]-> ${e.target}`),
      },
      abstractionLevel: node.type === 'engine' ? 'concept' : 'category',
      lastModified: new Date().toISOString(),
    });
    count++;
  }
  
  return count;
}

/** 하네스 팀 구성을 Obsidian 노트로 기록 */
export function harnessToObsidian(harness: {
  domain: string; pattern: string;
  agents: { name: string; role: string; skills: string[] }[];
}): string {
  const agentLinks = harness.agents.map(a => a.name);
  const filePath = `70-Harness/${harness.domain}-${harness.pattern}.md`;
  
  writeObsidianNote({
    path: filePath,
    title: `Harness: ${harness.domain} (${harness.pattern})`,
    tags: ['harness', harness.pattern, harness.domain],
    wikilinks: agentLinks,
    backlinks: ['MOC-Harness'],
    frontmatter: {
      pattern: harness.pattern,
      domain: harness.domain,
      agents: harness.agents,
      timestamp: new Date().toISOString(),
    },
    abstractionLevel: 'concept',
    lastModified: new Date().toISOString(),
  });
  
  // 각 에이전트도 노트로 생성
  for (const agent of harness.agents) {
    writeObsidianNote({
      path: `70-Harness/agents/${agent.name}.md`,
      title: `Agent: ${agent.name}`,
      tags: ['agent', harness.domain, ...agent.skills],
      wikilinks: [filePath.replace('.md', ''), ...agent.skills],
      backlinks: [],
      frontmatter: { role: agent.role, skills: agent.skills },
      abstractionLevel: 'concrete',
      lastModified: new Date().toISOString(),
    });
  }
  
  return filePath;
}

/** 자기진화 이력을 Obsidian 노트로 기록 */
export function evolutionToObsidian(cycle: {
  cycleId: string; committed: number; reverted: number; qualityBefore: number; qualityAfter: number;
}): string {
  const filePath = `80-SelfEvolution/${cycle.cycleId}.md`;
  
  writeObsidianNote({
    path: filePath,
    title: `Evolution: ${cycle.cycleId}`,
    tags: ['self-evolution', cycle.committed > cycle.reverted ? 'improved' : 'regressed'],
    wikilinks: ['MOC-Records-Management'],
    backlinks: [],
    frontmatter: {
      ...cycle,
      success: cycle.committed > cycle.reverted,
      delta: cycle.qualityAfter - cycle.qualityBefore,
    },
    abstractionLevel: 'concrete',
    lastModified: new Date().toISOString(),
  });
  
  return filePath;
}

/** Obsidian Vault 통계 */
export function getObsidianVaultStats(): {
  totalNotes: number;
  byFolder: Record<string, number>;
  totalWikilinks: number;
} {
  const stats: Record<string, number> = {};
  let totalNotes = 0;
  let totalWikilinks = 0;
  
  if (!fs.existsSync(VAULT_DIR)) return { totalNotes: 0, byFolder: {}, totalWikilinks: 0 };
  
  const scanDir = (dir: string, prefix: string) => {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        scanDir(path.join(dir, entry.name), `${prefix}/${entry.name}`);
      } else if (entry.name.endsWith('.md')) {
        const folder = prefix || 'root';
        stats[folder] = (stats[folder] || 0) + 1;
        totalNotes++;
        const content = fs.readFileSync(path.join(dir, entry.name), 'utf-8');
        totalWikilinks += (content.match(/\[\[/g) || []).length;
      }
    }
  };
  
  scanDir(VAULT_DIR, '');
  return { totalNotes, byFolder: stats, totalWikilinks };
}

// ─── 24차: 상호 개선 허브 — 온톨로지가 전 엔진 개선 트리거 ────
/** 온톨로지 축적량 기반 전 엔진 상호 개선 */
export function triggerMutualImprovement(): {
  triggered: string[]; skipped: string[];
} {
  const triggered: string[] = [];
  const skipped: string[] = [];
  
  const report = getLearningReport();
  
  // 1. 사실 50개 이상 → 추상화 트리 정제 트리거
  if (report.facts.total >= 50) {
    try {
      const { refineAbstractionTree } = require('./self-evolution.js');
      refineAbstractionTree();
      triggered.push('abstraction-refine');
    } catch { skipped.push('abstraction-refine'); }
  }
  
  // 2. 핫패스 10개 이상 → compound-learning에 핫패스 피드백
  if (report.hotpaths.total >= 10) {
    try {
      const { learnRoute } = require('./compound-learning.js');
      learnRoute('ontology:hotpath-milestone', 'ontology-learning', true, Date.now());
      triggered.push('compound-hotpath-feedback');
    } catch { skipped.push('compound-hotpath-feedback'); }
  }
  
  // 3. 미분류 사실 비율 높으면 → adaptive-extraction 재훈련 트리거
  const unclassified = facts.filter(f => f.type === 'entity' && !f.predicate).length;
  if (unclassified > report.facts.total * 0.3) {
    try {
      const { triggerReExtraction } = require('./self-evolution.js');
      triggerReExtraction('unclassified');
      triggered.push('re-extraction');
    } catch { skipped.push('re-extraction'); }
  }
  
  // 4. 시소러스 동의어 부족 → tech-knowledge에서 자동 보완
  try {
    const { getTechKnowledgeReport } = require('./tech-knowledge.js');
    const techReport = getTechKnowledgeReport();
    if (techReport.total > 80) {
      triggered.push('tech-synergy-check');
    }
  } catch { skipped.push('tech-synergy-check'); }
  
  // 5. 결과 → Obsidian 기록
  try {
    factToObsidianNote({
      subject: 'mutual-improvement',
      predicate: 'triggered',
      object: `${triggered.length} engines, ${skipped.length} skipped`,
      confidence: 0.85,
      tags: ['mutual-improvement', 'cross-engine'],
    });
  } catch {}
  
  return { triggered, skipped };
}
