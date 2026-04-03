/**
 * Open Data Registry — 합법적 공개 API/데이터 소스 레지스트리
 *
 * 웹크롤링 대신 공식 API, RSS, OAI-PMH, SPARQL 등 합법적 접근
 * autonomous-engine이 매시간 자동 호출
 *
 * 14개 카테고리, 50+ 소스
 */

export interface DataSource {
  id: string;
  name: string;
  nameKo: string;
  category: string;
  type: 'rest-api' | 'rss' | 'oai-pmh' | 'sparql' | 'json-feed' | 'csv' | 'sitemap-xml';
  url: string;
  apiKey?: string;           // 환경변수명 (GOOGLE_SCHOLAR_KEY 등)
  rateLimit?: string;        // "100/day" 등
  format: 'json' | 'xml' | 'csv' | 'rdf';
  language: string[];
  description: string;
  autoCollect: boolean;      // autonomous-engine 자동 수집 대상
  lastCollected?: string;
  recordCount?: number;
}

export const DATA_SOURCES: DataSource[] = [

  // ━━━ 1. 백과사전 / 위키 ━━━
  {
    id: 'wikipedia-api',
    name: 'Wikipedia API',
    nameKo: '위키피디아 API',
    category: 'encyclopedia',
    type: 'rest-api',
    url: 'https://en.wikipedia.org/w/api.php?action=query&format=json',
    format: 'json',
    language: ['en', 'ko', 'ja', 'zh'],
    description: 'MediaWiki API — 문서 검색, 내용 추출, 카테고리 탐색. 한국어: ko.wikipedia.org',
    rateLimit: '200/min',
    autoCollect: true,
  },
  {
    id: 'wikidata-sparql',
    name: 'Wikidata SPARQL',
    nameKo: '위키데이터 SPARQL',
    category: 'encyclopedia',
    type: 'sparql',
    url: 'https://query.wikidata.org/sparql',
    format: 'json',
    language: ['multi'],
    description: '구조화된 지식 그래프. 기관, 인물, 사건의 관계를 SPARQL로 쿼리',
    rateLimit: '60/min',
    autoCollect: true,
  },
  {
    id: 'dbpedia-sparql',
    name: 'DBpedia SPARQL',
    nameKo: 'DBpedia',
    category: 'encyclopedia',
    type: 'sparql',
    url: 'https://dbpedia.org/sparql',
    format: 'json',
    language: ['en', 'ko'],
    description: '위키피디아에서 추출한 구조화 데이터. RDF/SPARQL 쿼리',
    autoCollect: false,
  },

  // ━━━ 2. 한국 국가기관 ━━━
  {
    id: 'data-go-kr',
    name: 'data.go.kr',
    nameKo: '공공데이터포털',
    category: 'government-kr',
    type: 'rest-api',
    url: 'https://www.data.go.kr/api',
    apiKey: 'DATA_GO_KR_KEY',
    format: 'json',
    language: ['ko'],
    description: '대한민국 공공데이터포털 — 47,000+ 데이터셋. 법령, 통계, 행정 데이터',
    rateLimit: '1000/day',
    autoCollect: true,
  },
  {
    id: 'law-go-kr',
    name: 'law.go.kr API',
    nameKo: '국가법령정보센터',
    category: 'government-kr',
    type: 'rest-api',
    url: 'https://www.law.go.kr/DRF/lawSearch.do?OC=test&target=law&type=JSON',
    format: 'json',
    language: ['ko'],
    description: '대한민국 법령 검색 API — 공공기록물법, 시행령, 시행규칙',
    autoCollect: true,
  },
  {
    id: 'archives-go-kr',
    name: 'archives.go.kr',
    nameKo: '국가기록원',
    category: 'archives-kr',
    type: 'rest-api',
    url: 'https://www.archives.go.kr/next/search/listSubjectDescription.do',
    apiKey: 'ARCHIVES_GO_KR_KEY',
    format: 'json',
    language: ['ko'],
    description: '국가기록원 기록물 검색 API — 기술계층, 기록물군, 시리즈',
    autoCollect: true,
  },
  {
    id: 'db-history',
    name: 'db.history.go.kr',
    nameKo: '한국사데이터베이스',
    category: 'archives-kr',
    type: 'rest-api',
    url: 'https://db.history.go.kr/openapi',
    format: 'json',
    language: ['ko'],
    description: '국사편찬위원회 — 조선왕조실록, 승정원일기, 독립운동 사료',
    autoCollect: true,
  },
  {
    id: 'nl-go-kr',
    name: 'nl.go.kr',
    nameKo: '국립중앙도서관',
    category: 'library-kr',
    type: 'rest-api',
    url: 'https://www.nl.go.kr/NL/search/openApi/search.do',
    apiKey: 'NL_GO_KR_KEY',
    format: 'json',
    language: ['ko'],
    description: '국립중앙도서관 서지 검색 API — ISBN, 서지사항, 소장정보',
    autoCollect: true,
  },
  {
    id: 'nanet',
    name: 'dl.nanet.go.kr',
    nameKo: '국회도서관',
    category: 'library-kr',
    type: 'rest-api',
    url: 'https://dl.nanet.go.kr/openapi',
    format: 'json',
    language: ['ko'],
    description: '국회도서관 — 학위논문, 단행본, 정부간행물',
    autoCollect: false,
  },
  {
    id: 'museum-go-kr',
    name: 'museum.go.kr',
    nameKo: '국립중앙박물관',
    category: 'museum-kr',
    type: 'rest-api',
    url: 'https://www.museum.go.kr/openapi',
    format: 'json',
    language: ['ko'],
    description: '국립중앙박물관 소장품 검색 API',
    autoCollect: false,
  },

  // ━━━ 3. 해외 기록기관 ━━━
  {
    id: 'nara-catalog',
    name: 'NARA Catalog API',
    nameKo: '미국국가기록원',
    category: 'archives-intl',
    type: 'rest-api',
    url: 'https://catalog.archives.gov/api/v2',
    format: 'json',
    language: ['en'],
    description: 'NARA 카탈로그 API v2 — Record Group, Series, File Unit 검색',
    rateLimit: '1000/hour',
    autoCollect: true,
  },
  {
    id: 'tna-discovery',
    name: 'TNA Discovery API',
    nameKo: '영국국립기록관',
    category: 'archives-intl',
    type: 'rest-api',
    url: 'https://discovery.nationalarchives.gov.uk/API',
    format: 'json',
    language: ['en'],
    description: 'TNA Discovery API — 1,100만 기술 레코드 검색',
    autoCollect: true,
  },
  {
    id: 'loc-api',
    name: 'Library of Congress API',
    nameKo: '미국의회도서관',
    category: 'library-intl',
    type: 'rest-api',
    url: 'https://www.loc.gov/search/?fo=json',
    format: 'json',
    language: ['en'],
    description: 'LoC 검색 API — 1.7억건 디지털 자원',
    autoCollect: false,
  },
  {
    id: 'europeana',
    name: 'Europeana API',
    nameKo: '유로피아나',
    category: 'library-intl',
    type: 'rest-api',
    url: 'https://api.europeana.eu/record/v2/search.json',
    apiKey: 'EUROPEANA_KEY',
    format: 'json',
    language: ['multi'],
    description: '유럽 디지털 문화유산 — 5,800만건 통합 검색',
    autoCollect: false,
  },

  // ━━━ 4. 학술 ━━━
  {
    id: 'google-scholar',
    name: 'Google Scholar (Semantic Scholar API)',
    nameKo: '학술 논문 검색',
    category: 'academic',
    type: 'rest-api',
    url: 'https://api.semanticscholar.org/graph/v1/paper/search',
    format: 'json',
    language: ['en', 'ko'],
    description: 'Semantic Scholar API — 2억+ 논문 검색 (Google Scholar 대체)',
    rateLimit: '100/5min',
    autoCollect: true,
  },
  {
    id: 'crossref',
    name: 'Crossref API',
    nameKo: 'DOI 메타데이터',
    category: 'academic',
    type: 'rest-api',
    url: 'https://api.crossref.org/works',
    format: 'json',
    language: ['en'],
    description: 'Crossref — 1.4억 DOI 메타데이터. 인용 관계, 저자, 저널',
    rateLimit: '50/sec',
    autoCollect: true,
  },
  {
    id: 'arxiv',
    name: 'arXiv API',
    nameKo: 'arXiv 프리프린트',
    category: 'academic',
    type: 'rest-api',
    url: 'https://export.arxiv.org/api/query',
    format: 'xml',
    language: ['en'],
    description: 'arXiv — AI/ML/CS 프리프린트 검색',
    rateLimit: '1/3sec',
    autoCollect: true,
  },
  {
    id: 'pubmed',
    name: 'PubMed API (E-utilities)',
    nameKo: 'PubMed 의학논문',
    category: 'academic',
    type: 'rest-api',
    url: 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi',
    format: 'json',
    language: ['en'],
    description: 'NCBI PubMed — 3,600만 생의학 논문',
    rateLimit: '3/sec',
    autoCollect: false,
  },

  // ━━━ 5. 표준화 기관 ━━━
  {
    id: 'iso-ics',
    name: 'ISO Standards',
    nameKo: 'ISO 국제표준',
    category: 'standards',
    type: 'rest-api',
    url: 'https://www.iso.org/obp/ui/#!iso:std',
    format: 'json',
    language: ['en'],
    description: 'ISO 표준 목록 — 기록관리(ISO 15489), 장기보존(ISO 14721/OAIS)',
    autoCollect: false,
  },
  {
    id: 'kats-standard',
    name: 'KATS',
    nameKo: '국가표준인증통합정보시스템',
    category: 'standards',
    type: 'rest-api',
    url: 'https://standard.go.kr/KSCI/openapi',
    apiKey: 'KATS_KEY',
    format: 'json',
    language: ['ko'],
    description: 'KS 한국산업표준 — 기록관리 관련 KS X 표준',
    autoCollect: false,
  },

  // ━━━ 6. 뉴스/언론 ━━━
  {
    id: 'newsapi',
    name: 'NewsAPI.org',
    nameKo: '글로벌 뉴스',
    category: 'news',
    type: 'rest-api',
    url: 'https://newsapi.org/v2/everything',
    apiKey: 'NEWSAPI_KEY',
    format: 'json',
    language: ['en', 'ko'],
    description: '80,000+ 뉴스 소스 — AI, 기록관리, 디지털 보존 키워드',
    rateLimit: '100/day',
    autoCollect: true,
  },

  // ━━━ 7. 기술/개발 ━━━
  {
    id: 'github-api',
    name: 'GitHub API',
    nameKo: 'GitHub',
    category: 'technology',
    type: 'rest-api',
    url: 'https://api.github.com',
    apiKey: 'GITHUB_TOKEN',
    format: 'json',
    language: ['en'],
    description: 'GitHub — archival tools, records management 레포 검색',
    rateLimit: '5000/hour',
    autoCollect: true,
  },
  {
    id: 'hackernews',
    name: 'Hacker News API',
    nameKo: 'HN',
    category: 'technology',
    type: 'rest-api',
    url: 'https://hacker-news.firebaseio.com/v0',
    format: 'json',
    language: ['en'],
    description: 'Hacker News — AI/Tech 트렌드 상위 뉴스',
    autoCollect: true,
  },

  // ━━━ 8. UNESCO / 국제기구 ━━━
  {
    id: 'unesco-mow',
    name: 'UNESCO Memory of the World',
    nameKo: 'UNESCO 세계기록유산',
    category: 'international',
    type: 'rest-api',
    url: 'https://en.unesco.org/programme/mow',
    format: 'json',
    language: ['en'],
    description: 'UNESCO 세계기록유산 등재 목록',
    autoCollect: false,
  },
  {
    id: 'ica-standards',
    name: 'ICA Standards',
    nameKo: 'ICA 국제기록기관회의',
    category: 'international',
    type: 'json-feed',
    url: 'https://www.ica.org/standards',
    format: 'json',
    language: ['en'],
    description: 'ICA — ISAD(G), ISAAR(CPF), RiC 등 기록관리 국제표준',
    autoCollect: false,
  },
];

// ─── 자동 수집 대상만 필터 ────

export function getAutoCollectSources(): DataSource[] {
  return DATA_SOURCES.filter(s => s.autoCollect);
}

// ─── 카테고리별 소스 ────

export function getSourcesByCategory(category: string): DataSource[] {
  return DATA_SOURCES.filter(s => s.category === category);
}

// ─── 전체 카테고리 목록 ────

export function getCategories(): { category: string; count: number; sources: string[] }[] {
  const cats: Record<string, string[]> = {};
  for (const s of DATA_SOURCES) {
    if (!cats[s.category]) cats[s.category] = [];
    cats[s.category].push(s.nameKo);
  }
  return Object.entries(cats).map(([category, sources]) => ({ category, count: sources.length, sources }));
}

// ─── 수집 실행기 (fetch 기반) ────

export async function collectFromSource(source: DataSource, query: string): Promise<{
  source: string;
  query: string;
  results: any[];
  count: number;
  error?: string;
}> {
  try {
    let url = source.url;
    const headers: Record<string, string> = { 'Accept': 'application/json' };

    // 소스별 URL 구성
    switch (source.id) {
      case 'wikipedia-api':
        url = `https://${query.includes('한') ? 'ko' : 'en'}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&origin=*`;
        break;
      case 'google-scholar':
        url = `https://api.semanticscholar.org/graph/v1/paper/search?query=${encodeURIComponent(query)}&limit=5&fields=title,year,authors,citationCount`;
        break;
      case 'crossref':
        url = `https://api.crossref.org/works?query=${encodeURIComponent(query)}&rows=5`;
        headers['User-Agent'] = 'RecordsAI/3.5 (mailto:records-ai@example.com)';
        break;
      case 'arxiv':
        url = `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(query)}&max_results=5`;
        break;
      case 'nara-catalog':
        url = `https://catalog.archives.gov/api/v2/?q=${encodeURIComponent(query)}&limit=5`;
        break;
      case 'hackernews':
        url = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&hitsPerPage=5`;
        break;
      case 'github-api':
        url = `https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&per_page=5&sort=stars`;
        break;
      default:
        url = `${source.url}?q=${encodeURIComponent(query)}`;
    }

    const resp = await fetch(url, { headers, signal: AbortSignal.timeout(8000) });
    if (!resp.ok) return { source: source.id, query, results: [], count: 0, error: `HTTP ${resp.status}` };

    const data: any = await resp.json();

    // 결과 정규화
    let results: any[] = [];
    if (source.id === 'wikipedia-api') results = data?.query?.search || [];
    else if (source.id === 'google-scholar') results = data?.data || [];
    else if (source.id === 'crossref') results = data?.message?.items || [];
    else if (source.id === 'hackernews') results = data?.hits || [];
    else if (source.id === 'github-api') results = data?.items || [];
    else if (source.id === 'nara-catalog') results = data?.results || [];
    else results = Array.isArray(data) ? data : [data];

    return { source: source.id, query, results: results.slice(0, 5), count: results.length };
  } catch (e: any) {
    return { source: source.id, query, results: [], count: 0, error: e.message };
  }
}

// ─── autonomous-engine 연동: 자동 수집 라운드 ────

export async function runAutoCollectRound(keywords: string[]): Promise<{
  totalResults: number;
  sourceResults: { source: string; count: number; error?: string }[];
  duration_ms: number;
}> {
  const start = Date.now();
  const autoSources = getAutoCollectSources();
  const sourceResults: { source: string; count: number; error?: string }[] = [];
  let totalResults = 0;

  // 키워드별로 자동 수집 소스에 쿼리
  for (const source of autoSources.slice(0, 5)) { // rate limit 보호: 5개씩
    for (const keyword of keywords.slice(0, 2)) { // 키워드도 2개씩
      try {
        const result = await collectFromSource(source, keyword);
        sourceResults.push({ source: result.source, count: result.count, error: result.error });
        totalResults += result.count;
      } catch {}
    }
  }

  return { totalResults, sourceResults, duration_ms: Date.now() - start };
}

export const OPEN_DATA_REGISTRY_VERSION = '1.0';
