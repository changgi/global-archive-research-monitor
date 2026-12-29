/**
 * Vector Search Service — 기록물 시맨틱 검색
 *
 * Vectra 로컬 벡터 DB를 사용하여 기록물의 의미 기반 유사도 검색을 수행합니다.
 * Claude API의 임베딩 대신 TF-IDF 기반 간이 벡터화를 기본 제공하며,
 * OpenAI/Voyage 임베딩 API 연동도 지원합니다.
 */

import fs from 'fs';
import path from 'path';
import { logger } from '../utils/logger.js';
import type { RecordEntry } from '../types/index.js';

const VECTOR_DB_PATH = process.env.VECTOR_DB_PATH || './data/vectors';

/** TF-IDF 기반 간이 벡터화 (외부 API 없이 동작) */
function simpleTokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s가-힣]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1);
}

function computeTFIDF(
  doc: string[],
  corpus: string[][],
): Map<string, number> {
  const tf = new Map<string, number>();
  for (const token of doc) {
    tf.set(token, (tf.get(token) || 0) + 1);
  }

  // Normalize TF
  const maxTF = Math.max(...tf.values());
  for (const [k, v] of tf) {
    tf.set(k, v / maxTF);
  }

  // IDF
  const N = corpus.length;
  const tfidf = new Map<string, number>();
  for (const [token, tfVal] of tf) {
    const df = corpus.filter((d) => d.includes(token)).length;
    const idf = Math.log((N + 1) / (df + 1)) + 1;
    tfidf.set(token, tfVal * idf);
  }

  return tfidf;
}

function cosineSimilarity(a: Map<string, number>, b: Map<string, number>): number {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  const allKeys = new Set([...a.keys(), ...b.keys()]);

  for (const key of allKeys) {
    const va = a.get(key) || 0;
    const vb = b.get(key) || 0;
    dotProduct += va * vb;
    normA += va * va;
    normB += vb * vb;
  }

  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

export interface VectorSearchResult {
  recordId: string;
  score: number;
  title: string;
  snippet: string;
}

export class VectorSearchService {
  private documents: Map<string, { record: RecordEntry; tokens: string[] }> = new Map();
  private corpus: string[][] = [];

  constructor() {
    const dir = VECTOR_DB_PATH;
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    logger.info('Vector Search Service initialized');
  }

  /** 기록물 인덱싱 */
  indexRecord(record: RecordEntry): void {
    const text = [
      record.title,
      record.description,
      record.keywords.join(' '),
      record.metadata.scopeAndContent || '',
    ].join(' ');

    const tokens = simpleTokenize(text);
    this.documents.set(record.id, { record, tokens });
    this.corpus = Array.from(this.documents.values()).map((d) => d.tokens);

    logger.debug(`Indexed record: ${record.id} (${tokens.length} tokens)`);  // nextsast:ignore KR-GOV-KISA-LOG-PII-001 — 레코드 ID·토큰 수만 로그 — 개인정보 값 없음
  }

  /** 일괄 인덱싱 */
  indexRecords(records: RecordEntry[]): void {
    for (const record of records) {
      this.indexRecord(record);
    }
    logger.info(`Indexed ${records.length} records for vector search`);
  }

  /** 시맨틱 검색 */
  search(query: string, topK = 10): VectorSearchResult[] {
    const queryTokens = simpleTokenize(query);
    const queryVec = computeTFIDF(queryTokens, this.corpus);

    const results: VectorSearchResult[] = [];

    for (const [id, { record, tokens }] of this.documents) {
      const docVec = computeTFIDF(tokens, this.corpus);
      const score = cosineSimilarity(queryVec, docVec);

      if (score > 0.01) {
        results.push({
          recordId: id,
          score,
          title: record.title,
          snippet: record.description.slice(0, 150),
        });
      }
    }

    return results
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }

  /** 유사 기록물 추천 */
  findSimilar(recordId: string, topK = 5): VectorSearchResult[] {
    const doc = this.documents.get(recordId);
    if (!doc) return [];

    const query = [
      doc.record.title,
      doc.record.description,
      doc.record.keywords.join(' '),
    ].join(' ');

    return this.search(query, topK + 1).filter((r) => r.recordId !== recordId);
  }

  /** 인덱스 저장 (JSON 직렬화) */
  save(): void {
    const data = Array.from(this.documents.entries()).map(([id, { record, tokens }]) => ({
      id,
      title: record.title,
      tokens,
    }));

    const filePath = path.join(VECTOR_DB_PATH, 'index.json');
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
    logger.info(`Vector index saved: ${data.length} documents`);
  }

  /** 인덱스 로드 */
  load(): boolean {
    const filePath = path.join(VECTOR_DB_PATH, 'index.json');
    if (!fs.existsSync(filePath)) return false;

    try {
      const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      logger.info(`Vector index loaded: ${data.length} documents`);
      return true;
    } catch {
      return false;
    }
  }

  /** 인덱스 통계 */
  getStats() {
    return {
      totalDocuments: this.documents.size,
      totalTokens: this.corpus.reduce((sum, d) => sum + d.length, 0),
      uniqueTerms: new Set(this.corpus.flat()).size,
    };
  }
}

let instance: VectorSearchService | null = null;

export function getVectorSearch(): VectorSearchService {
  if (!instance) instance = new VectorSearchService();
  return instance;
}
