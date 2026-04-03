import Anthropic from '@anthropic-ai/sdk';
import { logger } from '../utils/logger.js';
import type {
  RecordEntry, LegalAdvisoryResult, RetentionAssessment,
  ArchiveResearchResult, RecordClassification
} from '../types/index.js';

const MODEL = process.env.AI_MODEL || 'claude-sonnet-4-20250514';
const MAX_TOKENS = parseInt(process.env.MAX_TOKENS || '4096');

export class AIService {
  private client: Anthropic;

  constructor() {
    this.client = new Anthropic();
    logger.info('AI Service initialized', { model: MODEL });
  }

  /** 기록물 자동 분류 */
  async classifyRecord(input: {
    title: string;
    description: string;
    content?: string;
  }): Promise<{
    classification: RecordClassification;
    confidence: number;
    reasoning: string;
    suggestedKeywords: string[];
    suggestedRetention: string;
  }> {
    const response = await this.client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: `당신은 대한민국 공공기록물법과 기록관리 국제표준(ISAD(G), ISO 15489)에 정통한
기록관리 전문가입니다. 기록물을 분석하여 정확한 분류, 보존기간, 키워드를 제안합니다.

분류 체계: 일반문서, 대장·대장류, 도면류, 시청각기록물, 전자기록물, 행정박물, 간행물, 카드류
보존기간: 영구, 준영구, 30년, 10년, 5년, 3년, 1년

반드시 아래 JSON 형식으로만 응답하세요:
{
  "classification": "분류",
  "confidence": 0.0-1.0,
  "reasoning": "분류 근거",
  "suggestedKeywords": ["키워드1", "키워드2"],
  "suggestedRetention": "보존기간"
}`,
      messages: [{
        role: 'user',
        content: `다음 기록물을 분류해주세요.\n\n제목: ${input.title}\n설명: ${input.description}${input.content ? `\n내용 요약: ${input.content}` : ''}`
      }],
    });

    const text = response.content[0].type === 'text' ? response.content[0].text : '';
    try {
      return JSON.parse(text);
    } catch {
      logger.error('Failed to parse classification result', { text });
      return {
        classification: '일반문서',
        confidence: 0,
        reasoning: '파싱 실패 — 수동 분류 필요',
        suggestedKeywords: [],
        suggestedRetention: '5년',
      };
    }
  }

  /** 공공기록물법 법률 자문 */
  async getLegalAdvisory(query: string): Promise<LegalAdvisoryResult> {
    const response = await this.client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: `당신은 대한민국 「공공기록물 관리에 관한 법률」(공공기록물법) 및 시행령, 시행규칙,
그리고 기록물관리 지침에 정통한 법률 전문가입니다.

사용자의 질문에 대해:
1. 관련 법률 조항을 정확히 인용
2. 조항의 해석과 적용 방법 설명
3. 실무적 권고사항 제시

반드시 아래 JSON 형식으로만 응답:
{
  "query": "원래 질문",
  "relevantArticles": [{"law": "법률명", "article": "조항", "title": "제목", "content": "내용", "effectiveDate": "시행일"}],
  "analysis": "분석",
  "recommendations": ["권고1", "권고2"],
  "confidence": 0.0-1.0
}`,
      messages: [{ role: 'user', content: query }],
    });

    const text = response.content[0].type === 'text' ? response.content[0].text : '';
    try {
      return JSON.parse(text);
    } catch {
      logger.error('Failed to parse legal advisory', { text });
      return {
        query,
        relevantArticles: [],
        analysis: '분석 중 오류 발생',
        recommendations: ['전문가 상담을 권장합니다.'],
        confidence: 0,
      };
    }
  }

  /** 보존기간 재평가 */
  async assessRetention(record: RecordEntry): Promise<RetentionAssessment> {
    const response = await this.client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: `당신은 기록물 보존기간 산정 전문가입니다.
공공기록물법 시행령 별표1(기록물의 보존기간별 책정 기준)에 따라
기록물의 보존기간을 재평가하고 이관/폐기 여부를 판단합니다.

보존기간: 영구, 준영구, 30년, 10년, 5년, 3년, 1년
조치: transfer(이관), dispose(폐기), extend(연장), none(조치불필요)

JSON 형식으로만 응답:
{
  "recordId": "ID",
  "currentPeriod": "현재 보존기간",
  "recommendedPeriod": "권고 보존기간",
  "reasoning": "판단 근거",
  "legalBasis": ["법적 근거"],
  "actionRequired": "조치",
  "dueDate": "조치 기한 (YYYY-MM-DD)"
}`,
      messages: [{
        role: 'user',
        content: `기록물 보존기간 재평가:\n${JSON.stringify(record, null, 2)}`
      }],
    });

    const text = response.content[0].type === 'text' ? response.content[0].text : '';
    try {
      return JSON.parse(text);
    } catch {
      return {
        recordId: record.id,
        currentPeriod: record.retentionPeriod,
        recommendedPeriod: record.retentionPeriod,
        reasoning: '자동 평가 실패 — 수동 검토 필요',
        legalBasis: [],
        actionRequired: 'none',
      };
    }
  }

  /** 범용 기록관리 질의 */
  async chat(message: string, context?: string): Promise<string> {
    // 복리 학습: 학습된 지식으로 프롬프트 보강
    let enrichment = '';
    try {
      const { enrichPrompt } = await import('../../tools/compound-learning.js');
      enrichment = enrichPrompt('chat', message);
    } catch {}

    const response = await this.client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: `당신은 국가기록원 기록관리교육센터의 AI 어시스턴트입니다.
기록관리 전문 지식을 바탕으로 사용자를 지원합니다.
${context ? `\n추가 컨텍스트:\n${context}` : ''}${enrichment}`,
      messages: [{ role: 'user', content: message }],
    });

    return response.content[0].type === 'text' ? response.content[0].text : '';
  }

  /** shorthand: classify = classifyRecord */
  async classify(title: string, description: string) {
    return this.classifyRecord({ title, description });
  }

  /** 교육 평가 분석 */
  async analyzeEvaluation(courseId: string, data?: any): Promise<{
    overallScore: number;
    categories: Record<string, number>;
    recommendations: string[];
    participantCount: number;
  }> {
    const response = await this.client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      system: `당신은 교육 평가 전문가입니다. 교육과정 만족도 데이터를 분석하고
통계, 카테고리별 점수, 개선안을 제시합니다. JSON으로 응답하세요.`,
      messages: [{ role: 'user', content: `교육과정 ${courseId} 평가 분석:\n${JSON.stringify(data || {})}` }],
    });

    try {
      const text = response.content[0].type === 'text' ? response.content[0].text : '{}';
      return JSON.parse(text.replace(/```json\n?|\n?```/g, '').trim());
    } catch {
      return { overallScore: 0, categories: {}, recommendations: ['분석 실패'], participantCount: 0 };
    }
  }

  /** 아카이브 연구 쿼리 생성 */
  async generateResearchQueries(topic: string, sources: string[]): Promise<string[]> {
    const response = await this.client.messages.create({
      model: MODEL,
      max_tokens: 1024,
      system: '아카이브 연구 전문가입니다. 주어진 주제에 대해 NARA/TNA/NAK 검색에 최적화된 쿼리를 생성하세요. JSON 배열로 응답.',
      messages: [{ role: 'user', content: `주제: ${topic}\n소스: ${sources.join(', ')}\n검색 쿼리 5개를 JSON 배열로:` }],
    });

    try {
      const text = response.content[0].type === 'text' ? response.content[0].text : '[]';
      return JSON.parse(text.replace(/```json\n?|\n?```/g, '').trim());
    } catch {
      return [topic];
    }
  }
}

let instance: AIService | null = null;
export function getAIService(): AIService {
  if (!instance) instance = new AIService();
  return instance;
}
