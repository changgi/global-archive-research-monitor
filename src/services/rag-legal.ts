/**
 * RAG Legal Advisor — 벡터DB 기반 법률 자문 고도화
 *
 * 공공기록물법 전체 조항을 벡터화하여 저장하고,
 * 사용자 질의와 시맨틱 유사도로 관련 조항을 검색한 뒤
 * Claude API에 컨텍스트로 전달하여 정확한 법률 자문을 생성합니다.
 */

import fs from 'fs';
import path from 'path';
import { logger } from '../utils/logger.js';
import type { LegalAdvisoryResult, LegalArticle } from '../types/index.js';

// ─── 법률 조항 벡터 인덱스 ─────────────────────────────────

interface LegalChunk {
  id: string;
  law: string;
  article: string;
  title: string;
  content: string;
  keywords: string[];
  tokens: string[];
}

class LegalVectorIndex {
  private chunks: LegalChunk[] = [];
  private corpus: string[][] = [];

  /** 법률 조항 로딩 및 벡터화 */
  loadArticles(articles: LegalArticle[]): void {
    this.chunks = articles.map((art, i) => {
      const text = `${art.law} ${art.article} ${art.title} ${art.content}`;
      const tokens = this.tokenize(text);
      return {
        id: `LAW-${i}`,
        law: art.law,
        article: art.article,
        title: art.title,
        content: art.content,
        keywords: [],
        tokens,
      };
    });
    this.corpus = this.chunks.map(c => c.tokens);
    logger.info(`Legal vector index built: ${this.chunks.length} articles`);
  }

  /** JSON 파일에서 법률 데이터 로딩 */
  loadFromFile(filePath: string): void {
    if (!fs.existsSync(filePath)) {
      logger.warn(`Legal data file not found: ${filePath}`);
      return;
    }
    const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    const articles: LegalArticle[] = Array.isArray(data) ? data : data.articles || [];
    this.loadArticles(articles);
  }

  /** DB에서 법률 참조 로딩 */
  loadFromDB(dbRows: any[]): void {
    const articles: LegalArticle[] = dbRows.map(r => ({
      law: r.law,
      article: r.article,
      title: r.title,
      content: r.content,
      effectiveDate: r.effective_date || r.effectiveDate || '',
    }));
    this.loadArticles(articles);
  }

  /** 시맨틱 검색 — 질의와 가장 관련 높은 조항 반환 */
  search(query: string, topK = 5): { chunk: LegalChunk; score: number }[] {
    const queryTokens = this.tokenize(query);
    const queryVec = this.computeTFIDF(queryTokens);

    const results = this.chunks.map(chunk => {
      const docVec = this.computeTFIDF(chunk.tokens);
      const score = this.cosineSimilarity(queryVec, docVec);
      return { chunk, score };
    });

    return results
      .filter(r => r.score > 0.01)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }

  /** 토크나이저 */
  private tokenize(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^\w\s가-힣]/g, ' ')
      .split(/\s+/)
      .filter(t => t.length > 1);
  }

  /** TF-IDF 계산 */
  private computeTFIDF(tokens: string[]): Map<string, number> {
    const tf = new Map<string, number>();
    for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);

    const maxTF = Math.max(...tf.values(), 1);
    const tfidf = new Map<string, number>();
    const N = this.corpus.length || 1;

    for (const [token, tfVal] of tf) {
      const normalizedTF = tfVal / maxTF;
      const df = this.corpus.filter(d => d.includes(token)).length;
      const idf = Math.log((N + 1) / (df + 1)) + 1;
      tfidf.set(token, normalizedTF * idf);
    }

    return tfidf;
  }

  /** 코사인 유사도 */
  private cosineSimilarity(a: Map<string, number>, b: Map<string, number>): number {
    let dot = 0, normA = 0, normB = 0;
    const allKeys = new Set([...a.keys(), ...b.keys()]);
    for (const key of allKeys) {
      const va = a.get(key) || 0;
      const vb = b.get(key) || 0;
      dot += va * vb;
      normA += va * va;
      normB += vb * vb;
    }
    return (normA === 0 || normB === 0) ? 0 : dot / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  getStats() {
    return { totalArticles: this.chunks.length, totalTokens: this.corpus.flat().length };
  }
}

// ─── RAG 법률 자문 서비스 ───────────────────────────────────

export class RAGLegalService {
  private index: LegalVectorIndex;
  private initialized = false;

  constructor() {
    this.index = new LegalVectorIndex();
  }

  /** 초기화 — DB에서 법률 데이터 로딩 */
  async initialize(): Promise<void> {
    if (this.initialized) return;

    try {
      const { getDatabase } = await import('./database.js');
      const db = getDatabase();
      const rows = db['db'].prepare('SELECT * FROM legal_references').all();

      if (rows.length > 0) {
        this.index.loadFromDB(rows);
      } else {
        // DB에 없으면 내장 데이터 사용
        this.loadBuiltinArticles();
      }

      this.initialized = true;
      logger.info('RAG Legal Service initialized', this.index.getStats());
    } catch (err: any) {
      logger.warn('Failed to load from DB, using builtin data', { error: err.message });
      this.loadBuiltinArticles();
      this.initialized = true;
    }
  }

  /** 내장 법률 조항 */
  private loadBuiltinArticles(): void {
    const articles: LegalArticle[] = [
      { law: '공공기록물법', article: '제3조', title: '정의', content: '공공기록물이란 공공기관이 업무와 관련하여 생산하거나 접수한 문서 도서 대장 카드 도면 시청각물 전자문서 등 모든 형태의 기록정보 자료와 행정박물을 말한다.', effectiveDate: '2024-01-01' },
      { law: '공공기록물법', article: '제5조', title: '기록물관리의 원칙', content: '공공기관은 기록물이 전자적으로 생산 관리되도록 필요한 조치를 강구하여야 하며 전자적 형태로 생산되지 아니한 기록물도 전자적으로 관리되도록 노력하여야 한다.', effectiveDate: '2024-01-01' },
      { law: '공공기록물법', article: '제19조', title: '기록물의 보존기간', content: '기록물의 보존기간은 영구 준영구 30년 10년 5년 3년 1년으로 구분한다. 보존기간의 기산은 단위업무별로 해당 업무가 종료된 날이 속하는 다음 연도 1월 1일부터 기산한다.', effectiveDate: '2024-01-01' },
      { law: '공공기록물법', article: '제20조', title: '보존기간 책정', content: '공공기관은 대통령령으로 정하는 보존기간 책정 기준에 따라 기록물의 보존기간을 책정하여야 한다.', effectiveDate: '2024-01-01' },
      { law: '공공기록물법', article: '제21조', title: '기록물의 이관', content: '공공기관은 보존기간 기산일부터 일정 기간이 경과한 기록물을 기록관으로 이관하여야 한다. 기록관은 보존기간이 30년 이상인 기록물을 영구기록물관리기관으로 이관하여야 한다.', effectiveDate: '2024-01-01' },
      { law: '공공기록물법', article: '제27조', title: '기록물의 폐기', content: '보존기간이 경과한 기록물은 기록물관리 전문요원의 심사 및 기록물평가심의회의 심의를 거쳐 폐기할 수 있다. 보존기간을 재책정할 필요가 있는 기록물은 재책정하여야 한다.', effectiveDate: '2024-01-01' },
      { law: '공공기록물법', article: '제32조', title: '비밀 기록물 관리', content: '비밀 기록물은 일반 기록물과 분리하여 관리하여야 한다. 비밀 기록물의 원본은 관할 기록물관리기관으로 이관하여야 하며 비밀이 해제된 기록물은 일반 기록물에 준하여 관리한다.', effectiveDate: '2024-01-01' },
      { law: '공공기록물법', article: '제35조', title: '기록물의 공개', content: '공공기관이 보유 관리하는 기록물은 공개를 원칙으로 한다. 비공개로 분류된 기록물은 생산연도 종료 후 30년이 경과하면 모두 공개함을 원칙으로 한다.', effectiveDate: '2024-01-01' },
      { law: '공공기록물법', article: '제41조', title: '기록관리 전문요원', content: '영구기록물관리기관 기록관 및 특수기록관에는 기록물관리 전문요원을 배치하여야 한다. 전문요원은 기록물의 수집 분류 정리 기술 보존 폐기 열람 활용 등 기록물관리 업무를 수행한다.', effectiveDate: '2024-01-01' },
      { law: '시행령', article: '제25조', title: '보존기간의 기산', content: '보존기간은 처리과에서 기록물을 생산 또는 접수한 그 해의 다음 연도 1월 1일부터 기산한다. 여러 해에 걸쳐 진행되는 사안의 기록물은 사안이 종결된 해의 다음 연도 1월 1일부터 기산한다.', effectiveDate: '2024-01-01' },
      { law: '시행령', article: '제26조', title: '보존기간별 책정 기준', content: '별표1의 기준에 따라 보존기간을 책정한다. 영구는 국가 정책 수립 시행의 기본이 되는 기록물 국민의 권리 의무와 관련된 기록물. 준영구는 기관 존속기간 동안 보존할 기록물.', effectiveDate: '2024-01-01' },
      { law: '시행령', article: '제40조', title: '전자기록물의 장기보존', content: '영구기록물관리기관의 장은 전자기록물의 장기보존을 위하여 보존포맷으로 변환하여야 한다. 보존포맷은 문서보존포맷 PDF/A 장기보존포맷 등 국가기록원장이 정하는 포맷으로 한다.', effectiveDate: '2024-01-01' },
    ];
    this.index.loadArticles(articles);
  }

  /** RAG 기반 법률 자문 */
  async advise(query: string): Promise<{
    relevantArticles: { law: string; article: string; title: string; content: string; score: number }[];
    ragContext: string;
    stats: { totalArticles: number; retrievedCount: number; avgScore: number };
  }> {
    await this.initialize();

    const results = this.index.search(query, 5);

    const relevantArticles = results.map(r => ({
      law: r.chunk.law,
      article: r.chunk.article,
      title: r.chunk.title,
      content: r.chunk.content,
      score: Math.round(r.score * 1000) / 1000,
    }));

    // RAG 컨텍스트 생성 — Claude API에 전달할 참조 텍스트
    const ragContext = relevantArticles
      .map(a => `[${a.law} ${a.article} — ${a.title}] (유사도: ${a.score})\n${a.content}`)
      .join('\n\n');

    const avgScore = results.length > 0
      ? results.reduce((sum, r) => sum + r.score, 0) / results.length
      : 0;

    return {
      relevantArticles,
      ragContext,
      stats: {
        totalArticles: this.index.getStats().totalArticles,
        retrievedCount: results.length,
        avgScore: Math.round(avgScore * 1000) / 1000,
      },
    };
  }

  /** Claude API와 RAG 컨텍스트를 결합한 고도화 자문 */
  async adviseWithAI(query: string): Promise<LegalAdvisoryResult> {
    const rag = await this.advise(query);

    try {
      const { getAIService } = await import('./ai.js');
      const ai = getAIService();

      const context = `다음은 사용자 질의와 관련된 법률 조항입니다 (RAG 검색 결과):\n\n${rag.ragContext}`;
      const response = await ai.getLegalAdvisory(`${query}\n\n${context}`);

      // RAG 검색 결과의 조항 정보를 보강
      if (response.relevantArticles.length === 0) {
        response.relevantArticles = rag.relevantArticles.map(a => ({
          law: a.law,
          article: a.article,
          title: a.title,
          content: a.content,
          effectiveDate: '2024-01-01',
        }));
      }

      return response;
    } catch {
      // AI 호출 실패 시 RAG 결과만 반환
      return {
        query,
        relevantArticles: rag.relevantArticles.map(a => ({
          law: a.law, article: a.article, title: a.title,
          content: a.content, effectiveDate: '2024-01-01',
        })),
        analysis: `"${query}"에 대해 ${rag.stats.retrievedCount}건의 관련 조항을 검색했습니다. (RAG 검색, AI 분석 미사용)`,
        recommendations: ['상세 분석을 위해 ANTHROPIC_API_KEY를 설정하세요.'],
        confidence: rag.stats.avgScore,
      };
    }
  }

  getStats() { return this.index.getStats(); }
}

let instance: RAGLegalService | null = null;

export function getRAGLegalService(): RAGLegalService {
  if (!instance) instance = new RAGLegalService();
  return instance;
}
