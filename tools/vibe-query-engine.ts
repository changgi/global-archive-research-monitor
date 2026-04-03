/**
 * Vibe Query Engine — IARNA 프로젝트에서 통합
 *
 * 자연어 → 시소러스 확장 → 의도 분석 → Supabase 쿼리 변환
 *
 * IARNA 원본: Cloud Spanner SQL + Property Graph
 * 우리 적용: Supabase PostgreSQL REST API 쿼리
 *
 * 파이프라인:
 * 1. IntentParser — 자연어에서 의도(검색/분류/비교/통계/관계/시간축) 추출
 * 2. ThesaurusExpander — 시소러스로 동의어/이형표기 확장
 * 3. QueryBuilder — Supabase REST API 쿼리 생성
 * 4. ResultFormatter — 결과를 자연어 응답으로 변환
 */

// ─── 1. Intent 분류 ────
export type QueryIntent = 
  | 'search_records'      // 기록물 검색
  | 'search_knowledge'    // 지식/온톨로지 검색
  | 'classify'            // 분류 요청
  | 'compare'             // 비교 요청
  | 'statistics'          // 통계 요청
  | 'relationship'        // 관계 탐색
  | 'timeline'            // 시간축 검색
  | 'thesaurus'           // 시소러스 조회
  | 'domain_switch'       // 도메인 전환
  | 'help'                // 도움말
  | 'general';            // 일반 대화

export interface ParsedIntent {
  intent: QueryIntent;
  entities: string[];      // 추출된 엔티티
  keywords: string[];      // 핵심 키워드
  filters: Record<string, string>;  // 필터 조건
  confidence: number;
}

const INTENT_PATTERNS: { intent: QueryIntent; patterns: RegExp[]; weight: number }[] = [
  { intent: 'search_records', patterns: [/기록물|레코드|문서|record/i, /검색|찾아|보여|조회|목록/i], weight: 2 },
  { intent: 'search_knowledge', patterns: [/온톨로지|지식|관계|팩트|fact/i, /검색|찾아|보여|조회/i], weight: 2 },
  { intent: 'classify', patterns: [/분류|classify|카테고리|BRM/i], weight: 3 },
  { intent: 'compare', patterns: [/비교|차이|versus|vs|대비/i], weight: 3 },
  { intent: 'statistics', patterns: [/통계|현황|몇 개|개수|count|총/i], weight: 2 },
  { intent: 'relationship', patterns: [/관계|연결|이웃|경로|네트워크|graph/i], weight: 2 },
  { intent: 'timeline', patterns: [/시간|연도|년대|언제|when|역사|시대/i], weight: 2 },
  { intent: 'thesaurus', patterns: [/시소러스|동의어|유의어|관련어|상위어|하위어|thesaurus/i], weight: 3 },
  { intent: 'domain_switch', patterns: [/모드|전환|바꿔|domain|switch/i], weight: 3 },
  { intent: 'help', patterns: [/도움|help|사용법|명령|메뉴/i], weight: 3 },
];

export function parseIntent(query: string): ParsedIntent {
  const q = query.toLowerCase().trim();
  const scores: Record<string, number> = {};
  
  for (const { intent, patterns, weight } of INTENT_PATTERNS) {
    const matched = patterns.filter(p => p.test(q)).length;
    if (matched > 0) scores[intent] = matched * weight;
  }
  
  const sorted = Object.entries(scores).sort(([, a], [, b]) => b - a);
  const topIntent = (sorted[0]?.[0] as QueryIntent) || 'general';
  const topScore = sorted[0]?.[1] || 0;
  
  // 엔티티 추출 (따옴표 안 텍스트, 고유명사 등)
  const entities: string[] = [];
  const quoteMatch = query.match(/['\"「」](.+?)['\"「」]/g);
  if (quoteMatch) entities.push(...quoteMatch.map(m => m.replace(/['\"「」]/g, '')));
  
  // 키워드 추출 (불용어 제거)
  const stopwords = new Set(['을','를','이','가','은','는','에','의','로','와','과','해줘','보여줘','알려줘','해','줘','좀','보여','조회','검색']);
  const keywords = q.split(/\s+/).filter(w => w.length > 1 && !stopwords.has(w));
  
  return {
    intent: topIntent,
    entities,
    keywords,
    filters: {},
    confidence: Math.min(100, topScore * 20) / 100,
  };
}

// ─── 2. 시소러스 확장 ────
export interface ExpandedQuery {
  original: string;
  expanded: string[];      // 확장된 검색어
  synonymsUsed: string[];  // 사용된 동의어
  broaderUsed: string[];   // 사용된 상위어
}

export function expandWithThesaurus(
  keywords: string[],
  thesaurusData: Array<{ term: string; synonyms: string[]; broader: string[]; narrower: string[]; related: string[] }>
): ExpandedQuery {
  const expanded: string[] = [...keywords];
  const synonymsUsed: string[] = [];
  const broaderUsed: string[] = [];
  
  for (const keyword of keywords) {
    const entry = thesaurusData.find(t => 
      t.term.toLowerCase() === keyword.toLowerCase() ||
      t.synonyms.some(s => s.toLowerCase() === keyword.toLowerCase())
    );
    if (entry) {
      // 동의어 추가
      for (const syn of entry.synonyms) {
        if (!expanded.includes(syn)) { expanded.push(syn); synonymsUsed.push(syn); }
      }
      // 관련어 추가
      for (const rel of entry.related || []) {
        if (!expanded.includes(rel)) expanded.push(rel);
      }
    }
  }
  
  return { original: keywords.join(' '), expanded, synonymsUsed, broaderUsed };
}

// ─── 3. Supabase 쿼리 빌더 ────
export interface SupabaseQuery {
  table: string;
  select: string;
  filters: string;        // Supabase REST filter string
  order: string;
  limit: number;
  description: string;    // 사람이 읽을 수 있는 쿼리 설명
}

export function buildQuery(parsed: ParsedIntent, expanded: ExpandedQuery): SupabaseQuery {
  switch (parsed.intent) {
    case 'search_records':
      return {
        table: 'records',
        select: 'id,title,description,category,status,retention_years,created_at',
        filters: expanded.expanded.length > 0
          ? `or=(${expanded.expanded.map(k => `title.ilike.*${k}*,description.ilike.*${k}*,category.ilike.*${k}*`).join(',')})`
          : '',
        order: 'created_at.desc',
        limit: 20,
        description: `기록물 검색: "${expanded.original}" (${expanded.synonymsUsed.length}개 동의어 확장)`,
      };
    
    case 'search_knowledge':
      return {
        table: 'ontology_facts',
        select: 'id,subject,predicate,object,confidence,tags,layer',
        filters: expanded.expanded.length > 0
          ? `or=(${expanded.expanded.map(k => `subject.ilike.*${k}*,object.ilike.*${k}*`).join(',')})`
          : '',
        order: 'confidence.desc',
        limit: 20,
        description: `지식 검색: "${expanded.original}" (${expanded.synonymsUsed.length}개 동의어 확장)`,
      };
    
    case 'thesaurus':
      return {
        table: 'thesaurus',
        select: 'term,synonyms,broader,narrower,related,domain,use_count',
        filters: expanded.expanded.length > 0
          ? `or=(${expanded.expanded.map(k => `term.ilike.*${k}*`).join(',')})`
          : '',
        order: 'use_count.desc',
        limit: 10,
        description: `시소러스 조회: "${expanded.original}"`,
      };
    
    case 'statistics':
      return {
        table: 'records',
        select: 'id',
        filters: '',
        order: 'created_at.desc',
        limit: 1000,
        description: '전체 통계 조회',
      };
    
    default:
      return {
        table: 'ontology_facts',
        select: '*',
        filters: '',
        order: 'created_at.desc',
        limit: 10,
        description: `일반 쿼리: "${expanded.original}"`,
      };
  }
}

// ─── 4. 전체 파이프라인 ────
export interface VibeQueryResult {
  intent: ParsedIntent;
  expansion: ExpandedQuery;
  query: SupabaseQuery;
  pipelineSteps: string[];
}

export function processVibeQuery(
  naturalLanguage: string,
  thesaurusData: Array<{ term: string; synonyms: string[]; broader: string[]; narrower: string[]; related: string[] }>
): VibeQueryResult {
  // Step 1: 의도 분석
  const intent = parseIntent(naturalLanguage);
  
  // Step 2: 시소러스 확장
  const expansion = expandWithThesaurus(intent.keywords, thesaurusData);
  
  // Step 3: 쿼리 빌드
  const query = buildQuery(intent, expansion);
  
  return {
    intent,
    expansion,
    query,
    pipelineSteps: [
      `1. 의도 분석: ${intent.intent} (confidence: ${Math.round(intent.confidence * 100)}%)`,
      `2. 키워드 추출: [${intent.keywords.join(', ')}]`,
      `3. 시소러스 확장: +${expansion.synonymsUsed.length}개 동의어 → [${expansion.expanded.slice(0, 5).join(', ')}...]`,
      `4. 쿼리 생성: ${query.table} WHERE ${query.filters.slice(0, 60)}...`,
    ],
  };
}

export const VIBE_QUERY_VERSION = '1.0';
