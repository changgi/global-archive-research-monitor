/**
 * Content Ingestion Engine — 분석 대상 콘텐츠 축적 시스템
 *
 * 모든 분석 대상(PDF, 웹페이지, MD, HWPX, 영수증, 법률 등)에서
 * 실제 텍스트를 추출 → 청크 분할 → 사실 추출 → 인덱스 → 핫패스 축적
 *
 * 입력 소스:
 *   - PDF/HWPX/DOCX → document-converter → Markdown → 청크
 *   - 웹페이지 → browser-agent → HTML → 청크
 *   - 법률 조항 → rag-legal → 조항 텍스트 → 청크
 *   - 영수증 → receipt-extractor → 구조화 데이터 → 사실
 *   - 연구 결과 → archive-researcher → 검색 결과 → 사실
 *
 * 축적 구조:
 *   ContentStore (청크 저장소)
 *     → FactIndex (사실 인덱스, ontology-learning 연동)
 *     → HotContent (자주 참조되는 청크 인메모리 캐시)
 *     → Ontology (10레이어 노트로 영구 저장)
 */

import { randomUUID } from 'crypto';

import fs from 'fs';
import path from 'path';
import { logger } from '../src/utils/logger.js';
import { extractFactsFromNote, smartQuery } from './ontology-learning.js';
import { accumulateToOntology } from './ontology-accumulator.js';

// ─── 타입 ─────────────────────────────────────────────────

interface ContentChunk {
  id: string;
  sourceType: 'pdf' | 'hwpx' | 'docx' | 'webpage' | 'markdown' | 'receipt' | 'legal' | 'research' | 'image' | 'other';
  sourceId: string;           // 원본 파일명/URL
  sourceName: string;         // 사람이 읽을 수 있는 이름
  chunkIndex: number;         // 청크 순서
  totalChunks: number;
  text: string;               // 실제 텍스트 (최대 2000자)
  summary: string;            // AI 요약 (200자)
  keywords: string[];         // 추출된 키워드
  entities: ContentEntity[];  // 추출된 엔티티
  metadata: Record<string, any>; // 소스별 메타데이터
  hitCount: number;
  createdAt: string;
  lastAccessed: string;
}

interface ContentEntity {
  type: 'person' | 'org' | 'date' | 'amount' | 'law' | 'record-group' | 'keyword' | 'location';
  value: string;
  confidence: number;
}

interface HotContent {
  chunkId: string;
  key: string;        // 검색 키
  text: string;       // 청크 텍스트 (즉시 반환)
  summary: string;
  hitCount: number;
  promotedAt: string;
}

interface IngestionStats {
  totalChunks: number;
  totalEntities: number;
  totalHotContent: number;
  bySourceType: Record<string, number>;
  byEntityType: Record<string, number>;
  lastIngestion: string;
  avgChunkHits: number;
}

// ─── 저장소 ──────────────────────────────────────────────

const DATA_DIR = './data/content-store';
const CHUNKS_DIR = path.join(DATA_DIR, 'chunks');
const HOT_CONTENT_FILE = path.join(DATA_DIR, 'hot-content.json');
const STATS_FILE = path.join(DATA_DIR, 'stats.json');
const INDEX_FILE = path.join(DATA_DIR, 'content-index.json');

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function loadJSON<T>(file: string, fallback: T): T {
  try { if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf-8')); } catch {}
  return fallback;
}

function saveJSON(file: string, data: any) {
  ensureDir(path.dirname(file));
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf-8');
}

// 인메모리 인덱스
const contentIndex: ContentChunk[] = loadJSON(INDEX_FILE, []);
const hotContent = new Map<string, HotContent>(
  loadJSON<[string, HotContent][]>(HOT_CONTENT_FILE, [])
);

// ─── 1. 콘텐츠 수집 (Ingest) ───────────────────────────────

export function ingest(source: {
  type: ContentChunk['sourceType'];
  id: string;          // 파일 경로 또는 URL
  name: string;        // 사람이 읽을 수 있는 이름
  content: string;     // 원본 텍스트
  metadata?: Record<string, any>;
}): ContentChunk[] {
  const chunks = chunkText(source.content, 1500);
  const result: ContentChunk[] = [];

  for (let i = 0; i < chunks.length; i++) {
    const text = chunks[i];
    const entities = extractEntities(text);
    const keywords = extractKeywords(text);
    const summary = text.length > 200 ? text.substring(0, 197) + '...' : text;

    const chunk: ContentChunk = {
      id: `chunk-${Date.now()}-${i}-${randomUUID().slice(0, 8)}`,
      sourceType: source.type,
      sourceId: source.id,
      sourceName: source.name,
      chunkIndex: i,
      totalChunks: chunks.length,
      text,
      summary,
      keywords,
      entities,
      metadata: source.metadata || {},
      hitCount: 0,
      createdAt: new Date().toISOString(),
      lastAccessed: '',
    };

    contentIndex.push(chunk);
    result.push(chunk);

    // 온톨로지에도 축적
    const layer = sourceTypeToLayer(source.type);
    accumulateToOntology('ontology-map', {
      summary: `[${source.type}] ${source.name} (${i + 1}/${chunks.length})`,
      data: {
        sourceType: source.type,
        sourceId: source.id,
        chunkIndex: i,
        keywords,
        entities: entities.map(e => `${e.type}:${e.value}`),
        textPreview: text.substring(0, 300),
      },
      tags: [source.type, ...keywords.slice(0, 5)],
      keywords,
    });

    // ontology-learning 사실 인덱스에도 추가
    for (const entity of entities) {
      extractFactsFromNote(
        `${source.name}\ntype: ${entity.type}\nvalue: ${entity.value}\nkeywords: ${keywords.join(', ')}`,
        chunk.id,
        layer,
      );
    }
  }

  // 인덱스 크기 관리 (최근 5000 청크만 유지)
  if (contentIndex.length > 5000) contentIndex.splice(0, contentIndex.length - 5000);

  // 저장
  if (contentIndex.length % 50 === 0) {
    saveJSON(INDEX_FILE, contentIndex.slice(-3000));
    updateStats();
  }

  logger.info(`Content ingested: ${source.name}`, {
    type: source.type,
    chunks: result.length,
    entities: result.reduce((s, c) => s + c.entities.length, 0),
  });

  // 자기참조: 수집 패턴 → 복리 학습
  feedIngestionToCompound(source.type, source.name);

  return result;
}

// ─── 2. 콘텐츠 검색 (3중 가속) ──────────────────────────────

export function searchContent(query: string, options?: {
  sourceType?: ContentChunk['sourceType'];
  topK?: number;
}): {
  source: 'hot' | 'index' | 'ontology';
  results: { chunk: ContentChunk; score: number }[];
  responseTime: number;
} {
  const start = performance.now();
  const topK = options?.topK || 10;
  const tokens = query.toLowerCase().split(/\s+/).filter(t => t.length > 1);

  // Layer 1: 핫 콘텐츠 (0.1ms)
  const hotResults: { chunk: ContentChunk; score: number }[] = [];
  for (const [, hot] of hotContent) {
    const textLower = hot.text.toLowerCase();
    const matchScore = tokens.reduce((s, t) => s + (textLower.includes(t) ? 2 : 0), 0);
    if (matchScore > 0) {
      hot.hitCount++;
      const fullChunk = contentIndex.find(c => c.id === hot.chunkId);
      if (fullChunk) {
        fullChunk.hitCount++;
        fullChunk.lastAccessed = new Date().toISOString();
        hotResults.push({ chunk: fullChunk, score: matchScore * 2 });
      }
    }
  }

  if (hotResults.length >= topK) {
    return {
      source: 'hot',
      results: hotResults.sort((a, b) => b.score - a.score).slice(0, topK),
      responseTime: Math.round((performance.now() - start) * 100) / 100,
    };
  }

  // Layer 2: 콘텐츠 인덱스 (5~50ms)
  const scored = contentIndex
    .filter(c => !options?.sourceType || c.sourceType === options.sourceType)
    .map(chunk => {
      let score = 0;
      const textLower = chunk.text.toLowerCase();

      for (const token of tokens) {
        if (textLower.includes(token)) score += 2;
        if (chunk.keywords.some(k => k.toLowerCase().includes(token))) score += 3;
        if (chunk.entities.some(e => e.value.toLowerCase().includes(token))) score += 4;
        if (chunk.sourceName.toLowerCase().includes(token)) score += 1;
      }

      // 복리 가중: 자주 참조될수록 높은 점수
      score *= (1 + Math.log1p(chunk.hitCount) * 0.2);

      return { chunk, score };
    })
    .filter(r => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  // 히트 카운트 업데이트 + 핫 콘텐츠 승격
  for (const { chunk } of scored) {
    chunk.hitCount++;
    chunk.lastAccessed = new Date().toISOString();
    promoteToHot(chunk);
  }

  const combined = [...hotResults, ...scored]
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  return {
    source: combined.length > 0 ? 'index' : 'ontology',
    results: combined,
    responseTime: Math.round((performance.now() - start) * 100) / 100,
  };
}

// ─── 3. 핫 콘텐츠 승격 ─────────────────────────────────────

function promoteToHot(chunk: ContentChunk) {
  if (chunk.hitCount < 5) return;

  const key = `${chunk.sourceType}:${chunk.sourceId}:${chunk.chunkIndex}`;
  if (hotContent.has(key)) {
    hotContent.get(key)!.hitCount = chunk.hitCount;
    return;
  }

  hotContent.set(key, {
    chunkId: chunk.id,
    key,
    text: chunk.text,
    summary: chunk.summary,
    hitCount: chunk.hitCount,
    promotedAt: new Date().toISOString(),
  });

  // 핫 콘텐츠 최대 500개
  if (hotContent.size > 500) {
    const sorted = Array.from(hotContent.entries()).sort((a, b) => a[1].hitCount - b[1].hitCount);
    hotContent.delete(sorted[0][0]);
  }

  saveJSON(HOT_CONTENT_FILE, Array.from(hotContent.entries()));
  logger.info(`Hot content promoted: ${chunk.sourceName} chunk#${chunk.chunkIndex}`, { hits: chunk.hitCount });
}

// ─── 4. 텍스트 청킹 ────────────────────────────────────────

function chunkText(text: string, maxChunkSize: number): string[] {
  if (text.length <= maxChunkSize) return [text];

  const chunks: string[] = [];
  // 문단 기반 분할 우선
  const paragraphs = text.split(/\n{2,}/);
  let current = '';

  for (const para of paragraphs) {
    if (current.length + para.length + 2 > maxChunkSize) {
      if (current) chunks.push(current.trim());
      // 큰 문단은 문장 기반 분할
      if (para.length > maxChunkSize) {
        const sentences = para.split(/(?<=[.!?。])\s+/);
        let sentBuf = '';
        for (const sent of sentences) {
          if (sentBuf.length + sent.length + 1 > maxChunkSize) {
            if (sentBuf) chunks.push(sentBuf.trim());
            sentBuf = sent;
          } else {
            sentBuf += (sentBuf ? ' ' : '') + sent;
          }
        }
        if (sentBuf) current = sentBuf;
      } else {
        current = para;
      }
    } else {
      current += (current ? '\n\n' : '') + para;
    }
  }
  if (current.trim()) chunks.push(current.trim());

  return chunks;
}

// ─── 5. 엔티티 추출 (규칙 기반) ─────────────────────────────

function extractEntities(text: string): ContentEntity[] {
  const entities: ContentEntity[] = [];

  // 날짜 (YYYY-MM-DD, YYYY년 M월 D일)
  const dateMatches = text.matchAll(/(\d{4})[-.\/년]\s*(\d{1,2})[-.\/월]\s*(\d{1,2})[일]?/g);
  for (const m of dateMatches) {
    entities.push({ type: 'date', value: `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`, confidence: 0.9 });
  }

  // 금액 (₩, 원, $, €)
  const amountMatches = text.matchAll(/[₩$€]?\s*([\d,]+)\s*(원|달러|유로|USD|KRW|EUR)/g);
  for (const m of amountMatches) {
    entities.push({ type: 'amount', value: `${m[1].replace(/,/g, '')} ${m[2]}`, confidence: 0.85 });
  }

  // 법률 조항
  const lawMatches = text.matchAll(/(공공기록물법|시행령|시행규칙)\s*제?(\d+)조/g);
  for (const m of lawMatches) {
    entities.push({ type: 'law', value: `${m[1]} 제${m[2]}조`, confidence: 0.95 });
  }

  // NARA Record Group
  const rgMatches = text.matchAll(/RG\s*(\d+)/g);
  for (const m of rgMatches) {
    entities.push({ type: 'record-group', value: `RG ${m[1]}`, confidence: 0.9 });
  }

  // 기관명
  const orgPatterns = ['국가기록원', '기록관리교육센터', 'NARA', 'TNA', 'NAK', '국회도서관'];
  for (const org of orgPatterns) {
    if (text.includes(org)) entities.push({ type: 'org', value: org, confidence: 0.95 });
  }

  // 사업자등록번호
  const bizNumMatches = text.matchAll(/(\d{3})-(\d{2})-(\d{5})/g);
  for (const m of bizNumMatches) {
    entities.push({ type: 'org', value: m[0], confidence: 0.9 });
  }

  return entities;
}

// ─── 6. 키워드 추출 (TF 기반) ───────────────────────────────

function extractKeywords(text: string, topK: number = 10): string[] {
  const stopwords = new Set(['은', '는', '이', '가', '을', '를', '의', '에', '에서', '으로', '로', '와', '과', '및', '등', '것', '수', '있', '하', '되', '대한', 'the', 'a', 'an', 'is', 'are', 'was', 'were', 'in', 'on', 'at', 'to', 'for', 'of', 'and', 'or']);
  const words = text.replace(/[^\w가-힣\s]/g, ' ').split(/\s+/).filter(w => w.length >= 2 && !stopwords.has(w));

  const freq = new Map<string, number>();
  for (const w of words) {
    const lower = w.toLowerCase();
    freq.set(lower, (freq.get(lower) || 0) + 1);
  }

  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, topK)
    .map(([w]) => w);
}

// ─── 7. 소스 타입 → 온톨로지 레이어 매핑 ────────────────────

function sourceTypeToLayer(type: ContentChunk['sourceType']): string {
  const map: Record<string, string> = {
    'pdf': '00_inbox', 'hwpx': '00_inbox', 'docx': '00_inbox',
    'webpage': '25_research', 'markdown': '50_project',
    'receipt': '50_project', 'legal': '20_framework',
    'research': '25_research', 'image': '60_publishing',
    'other': '00_inbox',
  };
  return map[type] || '00_inbox';
}

// ─── 8. 편의 함수: 소스별 수집 ──────────────────────────────

/** PDF/HWPX → 텍스트 추출 후 축적 */
export function ingestDocument(filePath: string, markdown: string, metadata?: Record<string, any>): ContentChunk[] {
  const ext = path.extname(filePath).replace('.', '').toLowerCase();
  const type = (['pdf', 'hwpx', 'docx'].includes(ext) ? ext : 'other') as ContentChunk['sourceType'];
  return ingest({
    type,
    id: filePath,
    name: path.basename(filePath),
    content: markdown,
    metadata: { ...metadata, originalPath: filePath },
  });
}

/** 웹페이지 크롤링 결과 축적 */
export function ingestWebpage(url: string, title: string, html: string): ContentChunk[] {
  // 간단한 HTML→텍스트 (태그 제거)
  const text = html.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ').trim();

  return ingest({ type: 'webpage', id: url, name: title || url, content: text });
}

/** 법률 조항 텍스트 축적 */
export function ingestLegal(law: string, article: string, title: string, content: string): ContentChunk[] {
  return ingest({
    type: 'legal',
    id: `${law}-${article}`,
    name: `${law} ${article} ${title}`,
    content,
    metadata: { law, article, title },
  });
}

/** 영수증 추출 결과 축적 */
export function ingestReceipt(receiptId: string, data: Record<string, any>): ContentChunk[] {
  const text = Object.entries(data)
    .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`)
    .join('\n');

  return ingest({
    type: 'receipt',
    id: receiptId,
    name: `영수증-${data.vendor || receiptId}`,
    content: text,
    metadata: data,
  });
}

/** 연구 결과 축적 */
export function ingestResearch(query: string, results: any[]): ContentChunk[] {
  const text = results.map((r, i) => `[${i + 1}] ${r.title || r.source || ''}\n${r.description || r.content || JSON.stringify(r)}`).join('\n\n');

  return ingest({
    type: 'research',
    id: `research-${Date.now()}`,
    name: `연구: ${query.substring(0, 50)}`,
    content: text,
    metadata: { query, resultCount: results.length },
  });
}

// ─── 9. 통계 ────────────────────────────────────────────────

function updateStats() {
  const bySourceType: Record<string, number> = {};
  const byEntityType: Record<string, number> = {};
  let totalEntities = 0;

  for (const chunk of contentIndex) {
    bySourceType[chunk.sourceType] = (bySourceType[chunk.sourceType] || 0) + 1;
    for (const e of chunk.entities) {
      byEntityType[e.type] = (byEntityType[e.type] || 0) + 1;
      totalEntities++;
    }
  }

  const stats: IngestionStats = {
    totalChunks: contentIndex.length,
    totalEntities,
    totalHotContent: hotContent.size,
    bySourceType,
    byEntityType,
    lastIngestion: new Date().toISOString(),
    avgChunkHits: contentIndex.length > 0
      ? Math.round(contentIndex.reduce((s, c) => s + c.hitCount, 0) / contentIndex.length * 10) / 10
      : 0,
  };

  saveJSON(STATS_FILE, stats);
  return stats;
}

export function getIngestionReport(): IngestionStats {
  return updateStats();
}

// ─── Adaptive Extraction 자동 연동 ──────────────────────

export function ingestWithAdaptiveExtraction(source: Parameters<typeof ingest>[0]): {
  chunks: ContentChunk[];
  extraction: any;
} {
  const chunks = ingest(source);

  // 적응형 추출 자동 실행
  let extraction = null;
  try {
    const { adaptiveExtract } = require('./adaptive-extraction.js');
    extraction = adaptiveExtract(source.content, source.id, source.name);
  } catch {}

  return { chunks, extraction };
}

// ─── 자기 참조: 수집 패턴 → 복리 학습 ────────────────────
export function feedIngestionToCompound(sourceType: string, sourceName: string) {
  try {
    const { learnRoute } = require('./compound-learning.js');
    learnRoute(`ingest:${sourceType}`, sourceName, true, 0);
  } catch {}
}

// ─── 14차: Content-Ingestion ↔ 전 엔진 교차참조 강화 ────
export function ingestWithHarness(content: {
  type: string; source: string; data: any;
}): { pattern: string; ingested: boolean } {
  // 30차: 수집 전 품질 검증
  const validation = validateBeforeIngest(content);
  if (!validation.valid) {
    try {
      const { learnRoute } = require('./compound-learning.js');
      learnRoute(`ingestion-rejected:${content.type}`, content.source, false, Date.now());
    } catch {}
    return { pattern: 'rejected', ingested: false };
  }
  
  try {
    const { selectHarnessPattern } = require('./advanced-systems.js');
    const pattern = selectHarnessPattern({
      description: `ingest-${content.type}`,
      agentCount: 2,
      requiresCommunication: false,
      isSequential: true,
      requiresReview: content.type === 'legal',
    });
    
    // 수집 결과를 복리 학습에 전달
    const { learnRoute } = require('./compound-learning.js');
    learnRoute(`ingestion:${content.type}:${pattern}`, content.source, true, Date.now());
    
    // 온톨로지에 축적
    const { accumulateToOntology } = require('./ontology-accumulator.js');
    accumulateToOntology('ontology-map', {
      summary: `[수집] ${content.type}@${content.source} (${pattern})`,
      data: { type: content.type, source: content.source, pattern },
      tags: ['ingestion', content.type, pattern],
      keywords: [content.type, content.source],
    });
    
    // Obsidian Inbox에 수집 기록
    try { ingestToObsidian({ type: content.type, source: content.source, summary: `${content.type}@${content.source}` }); } catch {}
    
    return { pattern, ingested: true };
  } catch {
    return { pattern: 'pipeline', ingested: false };
  }
}

// ─── 21차: 수집 콘텐츠 → Obsidian 00-Inbox ────
export function ingestToObsidian(content: { type: string; source: string; summary: string }): void {
  try {
    const { factToObsidianNote } = require('./ontology-learning.js');
    factToObsidianNote({
      subject: content.source,
      predicate: 'ingested-as',
      object: content.type,
      confidence: 0.7,
      tags: ['ingestion', content.type, 'inbox'],
    });
  } catch {}
}

// ─── 25차: data/pending-ingestion 자동 처리 ────
export function processPendingIngestion(): {
  processed: number; failed: number; files: string[];
} {
  const pendingDir = path.resolve('./data/pending-ingestion');
  if (!fs.existsSync(pendingDir)) return { processed: 0, failed: 0, files: [] };
  
  const files = fs.readdirSync(pendingDir).filter(f => !f.startsWith('.'));
  let processed = 0;
  let failed = 0;
  const processedFiles: string[] = [];
  
  for (const file of files) {
    try {
      const filePath = path.join(pendingDir, file);
      const ext = path.extname(file).toLowerCase();
      
      // 파일 유형별 처리
      const typeMap: Record<string, string> = {
        '.md': 'markdown', '.txt': 'text', '.html': 'webpage',
        '.pdf': 'document', '.docx': 'document', '.json': 'data',
        '.yml': 'config', '.csv': 'data',
      };
      const contentType = typeMap[ext] || 'unknown';
      
      // 하네스 패턴으로 수집
      ingestWithHarness({ type: contentType, source: file, data: { path: filePath } });
      
      // 처리 완료 → 파일 이동 (data/exports로)
      const doneDir = path.resolve('./data/exports/ingested');
      if (!fs.existsSync(doneDir)) fs.mkdirSync(doneDir, { recursive: true });
      fs.renameSync(filePath, path.join(doneDir, `${Date.now()}-${file}`));
      
      processed++;
      processedFiles.push(file);
    } catch {
      failed++;
    }
  }
  
  // compound-learning에 피드백
  try {
    const { learnRoute } = require('./compound-learning.js');
    learnRoute('pending-ingestion', `processed:${processed}/failed:${failed}`, processed > 0, Date.now());
  } catch {}
  
  return { processed, failed, files: processedFiles };
}

// ─── 29차: 수집 전 데이터 품질 검증 ────
export function validateBeforeIngest(content: {
  type: string; source: string; data: any;
}): { valid: boolean; issues: string[]; qualityScore: number } {
  const issues: string[] = [];
  
  // 1. 필수 필드 검증
  if (!content.type) issues.push('missing-type');
  if (!content.source) issues.push('missing-source');
  if (!content.data) issues.push('missing-data');
  
  // 2. 중복 검증 (compound-learning에서 기존 학습 여부)
  try {
    const { recallRoute } = require('./compound-learning.js');
    const existing = recallRoute(content.source);
    if (existing && existing.confidence > 0.8) {
      issues.push('duplicate-high-confidence');
    }
  } catch {}
  
  // 3. 추상화 분류 가능 여부
  try {
    const { classifyFact } = require('./ontology-learning.js');
    const classification = classifyFact({
      subject: content.source, predicate: 'ingested', object: content.type, confidence: 0.5,
    });
    if (classification.thesaurusMatches.length === 0) {
      issues.push('no-thesaurus-match');
    }
  } catch {}
  
  const qualityScore = Math.max(0, 1 - issues.length * 0.2);
  return { valid: issues.length <= 1, issues, qualityScore };
}
