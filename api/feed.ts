import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';

const supabase = process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY
  ? createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY)
  : null;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');  // nextsast:ignore ULTRA-FW-002 — 공개 서버리스 API의 CORS 허용(쿠키·자격증명 없음) — 설계 문서 신뢰경계 4
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  if (req.method === 'OPTIONS') return res.status(200).end();

  if (!supabase) return res.status(500).json({ error: 'DB not configured' });

  const path = req.url?.split('?')[0] || '';
  const format = (req.query.format as string) || 'json';

  try {
    // ─── /feed — 전체 피드 요약 ────
    if (path === '/feed' || path === '/feed/') {
      const [r, f, w, s] = await Promise.all([
        supabase.from('records').select('id', { count: 'exact', head: true }),
        supabase.from('ontology_facts').select('id', { count: 'exact', head: true }),
        supabase.from('whatchelin_popularity').select('id', { count: 'exact', head: true }),
        supabase.from('open_data_sources').select('id', { count: 'exact', head: true }),
      ]);
      return res.json({
        name: 'Records AI Open Data Feed',
        version: '3.4.0',
        description: '한국 기록관리 AI 에이전트가 수집하는 공개 데이터',
        license: 'MIT',
        updated: new Date().toISOString(),
        feeds: {
          records: { count: r.count || 0, url: '/feed/records', description: '기록관리 문서 메타데이터' },
          knowledge: { count: f.count || 0, url: '/feed/knowledge', description: 'AI 지식 그래프 (온톨로지)' },
          ai_trends: { count: w.count || 0, url: '/feed/ai-trends', description: 'AI 도구 인기도 (뭐슐랭)' },
          sources: { count: s.count || 0, url: '/feed/sources', description: '데이터 수집 소스 목록' },
          brm: { url: '/feed/brm', description: 'BRM 정부기능분류체계 (16대분류)' },
          isadg: { url: '/feed/isadg', description: 'ISAD(G) 기술규칙 스키마 (7영역 26요소)' },
          domains: { url: '/feed/domains', description: '8개 도메인 설정' },
          k_skills: { url: '/feed/k-skills', description: '한국 실생활 AI 스킬 15개' },
        },
        mcp: {
          description: 'MCP 서버로 연동 가능',
          setup: 'git clone https://github.com/changgi/records-ai-workspace.git && node src/mcp/server.js --stdio',
        },
        skill: {
          description: 'Claude Code 스킬로 설치 가능',
          install: 'git clone --depth 1 https://github.com/changgi/records-ai-workspace.git ~/.claude/skills/records-ai',
        },
      });
    }

    // ─── /feed/records ────
    if (path === '/feed/records') {
      const limit = Math.min(parseInt(req.query.limit as string) || 50, 200);
      const offset = parseInt(req.query.offset as string) || 0;
      const { data, count } = await supabase.from('records').select('title,description,category,retention_years,status,created_at', { count: 'exact' }).order('created_at', { ascending: false }).range(offset, offset + limit - 1);
      return res.json({ feed: 'records', total: count, offset, limit, data: data || [] });
    }

    // ─── /feed/knowledge ────
    if (path === '/feed/knowledge') {
      const limit = Math.min(parseInt(req.query.limit as string) || 50, 200);
      const offset = parseInt(req.query.offset as string) || 0;
      const tag = req.query.tag as string;
      let query = supabase.from('ontology_facts').select('subject,predicate,object,type,confidence,layer,tags,created_at', { count: 'exact' }).order('confidence', { ascending: false });
      if (tag) query = query.contains('tags', [tag]);
      const { data, count } = await query.range(offset, offset + limit - 1);
      return res.json({ feed: 'knowledge', total: count, offset, limit, tag: tag || null, data: data || [] });
    }

    // ─── /feed/ai-trends ────
    if (path === '/feed/ai-trends') {
      const { data } = await supabase.from('whatchelin_popularity').select('*').order('date', { ascending: false }).limit(30);
      const tools = ['chatgpt','claude_code','github_copilot','cursor','claude_ai','windsurf','codex_cli','aider','gemini_cli','antigravity'];
      const latest = data?.[0];
      const trends = latest ? tools.map(t => ({ tool: t, score: (latest as any)[t], date: latest.date })).sort((a, b) => b.score - a.score) : [];
      return res.json({ feed: 'ai-trends', days: data?.length || 0, latest: latest?.date, trends, history: data || [] });
    }

    // ─── /feed/sources ────
    if (path === '/feed/sources') {
      const { data } = await supabase.from('open_data_sources').select('name,url,data_type,description,record_count,sync_schedule,is_active').eq('is_active', true);
      return res.json({ feed: 'sources', total: data?.length || 0, data: data || [] });
    }

    // ─── /feed/brm ────
    if (path === '/feed/brm') {
      const brm: Record<string, { name: string; sub: string[] }> = {
        A01: { name: '일반공공행정', sub: ['정부기능분류','인사관리','재무관리','감사','법무'] },
        A02: { name: '공공질서및안전', sub: ['법원','검찰','경찰','소방','재난관리'] },
        A03: { name: '통일외교', sub: ['통일','외교','재외동포'] },
        A04: { name: '국방', sub: ['병무관리','전력관리','방위산업'] },
        A05: { name: '교육', sub: ['유아교육','초중등교육','고등교육','평생교육'] },
        A06: { name: '문화체육관광', sub: ['문화예술','체육','관광'] },
        A07: { name: '환경', sub: ['대기','수질','폐기물','자연환경'] },
        A08: { name: '사회복지', sub: ['기초생활보장','장애인복지','노인복지','아동복지'] },
        A09: { name: '보건', sub: ['식품안전','보건의료','건강보험'] },
        A10: { name: '농림수산', sub: ['농업','임업','수산업'] },
        A11: { name: '산업중소기업에너지', sub: ['산업진흥','중소기업','에너지'] },
        A12: { name: '교통물류', sub: ['도로','철도','항공','해운'] },
        A13: { name: '통신', sub: ['정보통신','방송','우정'] },
        A14: { name: '국토관리', sub: ['수자원','건설','주택'] },
        A15: { name: '과학기술', sub: ['기초과학','응용기술','과학기술인력'] },
        A16: { name: '재정세제금융', sub: ['조세','재정','금융'] },
      };
      return res.json({ feed: 'brm', total: 16, description: 'BRM 정부기능분류체계', data: brm });
    }

    // ─── /feed/isadg ────
    if (path === '/feed/isadg') {
      const areas = {
        identity: { name: '식별영역', elements: ['참조코드','제목','일자','기술계층','규모와 매체'] },
        context: { name: '배경영역', elements: ['생산자명','행정연혁','기록물이력','수집출처'] },
        content: { name: '내용과 구조영역', elements: ['범위와 내용','평가폐기정보','추가수집','정리체계'] },
        access: { name: '접근과 이용조건', elements: ['접근조건','복제조건','언어','물리적 특성','검색도구'] },
        allied: { name: '연관자료영역', elements: ['원본 위치','사본 위치','관련 기술단위','출판물'] },
        notes: { name: '주기영역', elements: ['주기'] },
        control: { name: '기술통제영역', elements: ['기록전문가 주기','규칙과 관례','기술일자'] },
      };
      return res.json({ feed: 'isadg', description: 'ISAD(G) 국제 기록물 기술규칙', areas_count: 7, elements_count: 26, data: areas });
    }

    // ─── /feed/domains ────
    if (path === '/feed/domains') {
      const { data } = await supabase.from('domain_config').select('mode,name,name_en,description,icon,categories,regulations,skills,default_harness_pattern,is_active');
      return res.json({ feed: 'domains', total: data?.length || 0, data: data || [] });
    }

    // ─── /feed/k-skills ────
    if (path === '/feed/k-skills') {
      const skills = [
        { id: 'srt-booking', name: 'SRT 예매', category: 'transport', auth: true },
        { id: 'ktx-booking', name: 'KTX 예매', category: 'transport', auth: true },
        { id: 'seoul-subway', name: '서울 지하철', category: 'transport', auth: true },
        { id: 'delivery-tracking', name: '택배 배송조회', category: 'logistics', auth: false },
        { id: 'fine-dust', name: '미세먼지 조회', category: 'weather', auth: false },
        { id: 'kbo-results', name: 'KBO 결과', category: 'sports', auth: false },
        { id: 'kleague-results', name: 'K리그 결과', category: 'sports', auth: false },
        { id: 'toss-securities', name: '토스증권', category: 'finance', auth: true },
        { id: 'lotto-results', name: '로또 당첨', category: 'utility', auth: false },
        { id: 'hwp', name: 'HWP 처리', category: 'documents', auth: false },
        { id: 'blue-ribbon', name: '블루리본 맛집', category: 'food', auth: false },
        { id: 'kakao-bar', name: '근처 술집', category: 'food', auth: false },
        { id: 'zipcode', name: '우편번호', category: 'utility', auth: false },
        { id: 'daiso', name: '다이소 상품', category: 'utility', auth: false },
        { id: 'kakaotalk', name: '카카오톡', category: 'utility', auth: false },
      ];
      return res.json({ feed: 'k-skills', total: skills.length, source: 'github.com/NomaDamas/k-skill', data: skills });
    }

    return res.status(404).json({ error: 'Feed not found', available: ['/feed','/feed/records','/feed/knowledge','/feed/ai-trends','/feed/sources','/feed/brm','/feed/isadg','/feed/domains','/feed/k-skills'] });

  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}

  // /feed/thesaurus — 43개 시소러스 전체 공개
  if (path === '/feed/thesaurus') {
    if (!supabase) return res.json({ thesaurus: [], total: 0 });
    const { data } = await supabase.from('thesaurus').select('term,synonyms,broader,narrower,related,domain').order('term');
    return res.json({ thesaurus: data || [], total: data?.length || 0, description: 'Records AI 시소러스 — 43개 기록관리 전문 용어 + 동의어/상위어/하위어/관련어' });
  }

  // /feed/data-sources — 25+ 공식 데이터 소스 레지스트리
  if (path === '/feed/data-sources') {
    try {
      const { DATA_SOURCES, getCategories } = await import('../tools/open-data-registry.js');
      return res.json({ sources: DATA_SOURCES.map((s: any) => ({ id: s.id, name: s.nameKo, category: s.category, type: s.type, url: s.url, autoCollect: s.autoCollect })), categories: getCategories(), total: DATA_SOURCES.length });
    } catch { return res.json({ sources: [], total: 0 }); }
  }
