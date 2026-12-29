import type { VercelRequest, VercelResponse } from '@vercel/node';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');  // nextsast:ignore ULTRA-FW-002 — 공개 서버리스 API의 CORS 허용(쿠키·자격증명 없음) — 설계 문서 신뢰경계 4
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  const { message } = req.body || {};
  if (!message || !message.trim()) return res.status(400).json({ error: 'message required', reply: '메시지를 입력해주세요!' });

  const SUPABASE_URL = process.env.SUPABASE_URL || '';
  const SUPABASE_KEY = process.env.SUPABASE_ANON_KEY || '';
  const msg = message.toLowerCase().replace(/\s+/g, ' ').trim();

  const has = (...words: string[]) => words.some(w => msg.includes(w));

  const isRecordView = has('기록물','기록 물','레코드','record','문서목록','문서 목록') && has('보여','조회','목록','검색','봐','알려','찾아','뭐가','뭐 있','list','show','search','보기') && !has('분류','classify');
  const isRecordAdd = has('기록물','기록 물','레코드','record','문서') && has('추가','등록','넣어','저장','만들어','생성','add','create','insert') && !has('분류');
  const isKnowledgeView = has('지식','온톨로지','온톨','ontology','관계','knowledge','팩트','fact') && !has('추가','등록','넣어','만들어','add');
  const isKnowledgeAdd = (has('관계','지식','온톨로지') && has('추가','등록','넣어','만들어','add')) || (has('와','과') && has('추가','관계','연결'));
  const isDomainSwitch = has('모드','전환','바꿔','바꿀','변경','switch','domain','change') && !has('분류','classify','isad');
  const isTrend = has('트렌드','트랜드','트랜','트렌','trend','인기','핫한','뜨는','유행','순위','ranking','rank','ai 도구','ai도구','에이아이','코딩 도구','코딩도구','뭐슐랭','whatchelin','점수','ai tool');
  const isStats = has('통계','현황','상태','status','stat','몇 건','몇건','몇개','몇 개','총','요약','summary','개수','건수') && !has('데이터 소스','소스');
  const isHelp = has('도움','help','뭐 할','뭘 할','할 수','기능','사용법','어떻게','how','할수','메뉴','명령');
  const isGreeting = (has('안녕','하이','헬로','hello','hey','반가','좋은 아침','좋은 저녁') || msg === 'hi') && !has('기록','분류','트렌','모드','온톨');
  const isCompare = has('비교','vs','versus','차이','다른점','compare');
  const isClassify = has('분류','classify','brm','카테고리','어떤 분류');
  const isISADG = has('isad','기술규칙','기술생성','메타데이터 생성') && !has('관계 추가','관계추가');
  const isCurriculum = has('교육과정','커리큘럼','curriculum','강의 설계','교안');
  const isDataSource = ((has('데이터') && has('소스')) || has('수집 소스','출처','어디서 수집')) && !has('코드','source code');

  const supaFetch = async (path: string, opts?: RequestInit) => {
    const url = `${SUPABASE_URL}/rest/v1/${path}`;
    const headers: Record<string, string> = {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json',
    };
    if (opts?.method === 'POST') headers['Prefer'] = 'return=representation';
    if (opts?.method === 'PATCH') headers['Prefer'] = 'return=representation';
    const r = await fetch(url, { ...opts, headers });
    const text = await r.text();
    try { return JSON.parse(text); } catch { return text; }
  };

  try {
    if (isRecordAdd) {
      const titleMatch = message.match(/['"「」""''](.+?)['"「」""'']/);
      const title = titleMatch ? titleMatch[1] : message.replace(/기록물|기록 물|레코드|추가|등록|넣어|저장|만들어|생성|해줘|해 줘|을|를|좀|새|로|에|add|create/gi, '').trim();
      if (!title || title.length < 2) return res.json({ reply: '추가할 기록물 제목을 알려주세요!\n\n예시:\n• "\'AI 교육 보고서\' 기록물 추가해줘"\n• "기록물 추가: 2026년 교육 결과보고서"' });
      const data = await supaFetch('records', {
        method: 'POST',
        body: JSON.stringify({ title, description: title, category: 'general', retention_years: 5, status: 'active', metadata: { created_via: 'web-chat' } }),
      });
      // 기여 이력 저장
      await supaFetch('contributions', {
        method: 'POST',
        body: JSON.stringify({ contributor: 'web-user', action: 'add_record', target_table: 'records', detail: { title }, source: 'web-chat' }),
      });
      return res.json({ reply: `✅ 기록물 추가 완료!\n\n📋 제목: ${title}\n📁 분류: general\n⏱️ 보존기간: 5년\n🟢 상태: active`, data });
    }

    if (isRecordView) {
      const keyword = message.replace(/기록물|기록 물|레코드|record|보여줘|보여 줘|조회|목록|검색|해줘|해 줘|관련|좀|의|봐|알려줘|찾아줘|뭐가|있어|list|show|search|보기/gi, '').trim();
      let path = 'records?select=title,category,retention_years,status&order=created_at.desc&limit=10';
      if (keyword && keyword.length > 1) path += `&or=(title.ilike.*${keyword}*,category.ilike.*${keyword}*,description.ilike.*${keyword}*)`;
      const data = await supaFetch(path);
      if (!Array.isArray(data) || data.length === 0) return res.json({ reply: keyword ? `"${keyword}" 관련 기록물이 없습니다.` : '기록물이 아직 없습니다.', data: [] });
      const list = data.map((d: any, i: number) => `${i+1}. ${d.title} [${d.category}] 보존${d.retention_years}년`).join('\n');
      return res.json({ reply: `📋 기록물 ${data.length}건:\n\n${list}`, data });
    }

    if (isKnowledgeAdd) {
      const parts = message.match(/['"「」]?(.+?)['"「」]?\s*(?:와|과|→|->|하고|랑)\s*['"「」]?(.+?)['"「」]?\s*(?:관계|연결|추가|등록)/);
      if (parts) {
        const [, subject, object] = parts;
        const data = await supaFetch('ontology_facts', {
          method: 'POST',
          body: JSON.stringify({ subject: subject.trim(), predicate: 'relates-to', object: object.trim(), type: 'relation', confidence: 0.85, layer: 'INDEX', tags: ['user-added'] }),
        });
        return res.json({ reply: `✅ 지식 추가!\n\n${subject.trim()} →relates-to→ ${object.trim()} (85%)`, data });
      }
      return res.json({ reply: '이렇게 말해주세요:\n• "ISAD(G)와 EAD 관계 추가해줘"\n• "처방과 약국 관계 추가"' });
    }

    if (isKnowledgeView) {
      const keyword = message.replace(/지식|온톨로지|온톨|ontology|관계|knowledge|팩트|fact|보여줘|보여 줘|조회|검색|해줘|해 줘|관련|좀|의|봐|알려줘/gi, '').trim();
      let path = 'ontology_facts?select=subject,predicate,object,confidence,tags&order=confidence.desc&limit=15';
      if (keyword && keyword.length > 1) path += `&or=(subject.ilike.*${keyword}*,object.ilike.*${keyword}*)`;
      const data = await supaFetch(path);
      if (!Array.isArray(data) || data.length === 0) return res.json({ reply: '지식이 아직 없습니다.', data: [] });
      const list = data.map((d: any) => `${d.subject} →${d.predicate}→ ${d.object} (${Math.round(d.confidence * 100)}%)`).join('\n');
      return res.json({ reply: `🧠 지식 ${data.length}건:\n\n${list}`, data });
    }

    if (isDomainSwitch) {
      const dm: Record<string, string> = {
        '기록':'records-management','레코드':'records-management','record':'records-management',
        '의료':'healthcare','병원':'healthcare','건강':'healthcare','의학':'healthcare','health':'healthcare','메디컬':'healthcare',
        '법률':'legal','법무':'legal','법':'legal','legal':'legal','소송':'legal',
        '금융':'finance','재무':'finance','은행':'finance','투자':'finance','finance':'finance','돈':'finance',
        '교육':'education','학교':'education','학습':'education','수업':'education','edu':'education','강의':'education',
        'it':'it-development','개발':'it-development','소프트웨어':'it-development','코딩':'it-development','dev':'it-development','프로그래밍':'it-development',
        '마케팅':'marketing','홍보':'marketing','광고':'marketing','marketing':'marketing','브랜드':'marketing','sns':'marketing',
        '범용':'universal','전체':'universal','모든':'universal','일반':'universal','universal':'universal','통합':'universal',
      };
      let targetMode = '';
      for (const [k, v] of Object.entries(dm)) { if (msg.includes(k)) { targetMode = v; break; } }
      if (targetMode) {
        await supaFetch('domain_config?is_active=eq.true', { method: 'PATCH', body: JSON.stringify({ is_active: false }) });
        await supaFetch(`domain_config?mode=eq.${targetMode}`, { method: 'PATCH', body: JSON.stringify({ is_active: true }) });
        const icons: Record<string,string> = {'records-management':'📋','healthcare':'🏥','legal':'⚖️','finance':'💰','education':'📚','it-development':'💻','marketing':'📢','universal':'🌐'};
        return res.json({ reply: `${icons[targetMode]||'🌐'} ${targetMode} 모드로 전환 완료!\n\n용어, AI 스킬, 분류 체계가 변경되었습니다.` });
      }
      return res.json({ reply: '어떤 분야로 바꿀까요?\n\n📋 기록관리  🏥 의료  ⚖️ 법률\n💰 금융  📚 교육  💻 IT/개발\n📢 마케팅  🌐 범용\n\n예: "의료 모드로 바꿔줘"' });
    }

    if (isTrend || isCompare) {
      const data = await supaFetch('whatchelin_popularity?order=date.desc&limit=1');
      if (Array.isArray(data) && data[0]) {
        const d = data[0];
        const tools = [
          {name:'ChatGPT',score:d.chatgpt},{name:'Claude Code',score:d.claude_code},
          {name:'GitHub Copilot',score:d.github_copilot},{name:'Cursor',score:d.cursor},
          {name:'Claude AI',score:d.claude_ai},{name:'Windsurf',score:d.windsurf},
          {name:'Codex CLI',score:d.codex_cli},{name:'Aider',score:d.aider},
          {name:'Gemini CLI',score:d.gemini_cli},{name:'Antigravity',score:d.antigravity},
        ].sort((a,b)=>b.score-a.score);
        const list = tools.map((t,i)=>{const m=i===0?'🥇':i===1?'🥈':i===2?'🥉':`${i+1}.`;return `${m} ${t.name}: ${t.score}점`}).join('\n');
        return res.json({ reply: `📈 AI 도구 인기 순위 (${d.date}):\n\n${list}\n\n출처: AI 뭐슐랭`, data: tools });
      }
      return res.json({ reply: '트렌드 데이터를 불러올 수 없어요.' });
    }

    if (isStats) {
      const [records, facts, routes, sources, contribs] = await Promise.all([
        supaFetch('records?select=id'), supaFetch('ontology_facts?select=id'), supaFetch('learning_routes?select=id'),
        supaFetch('open_data_sources?select=id,name,sync_schedule&is_active=eq.true'),
        supaFetch('contributions?select=id'),
      ]);
      const srcList = Array.isArray(sources) ? sources.map((s: any) => `  • ${s.name} (${s.sync_schedule})`).join('\n') : '';
      return res.json({ reply: `📊 시스템 현황:\n\n📋 기록물: ${records.length}건\n🧠 지식: ${facts.length}건\n🛤️ 학습경로: ${routes.length}건\n🌐 도메인: 8개\n🤖 AI 스킬: 21개\n📡 데이터 소스: ${Array.isArray(sources) ? sources.length : 0}개\n${srcList}\n👥 기여 이력: ${Array.isArray(contribs) ? contribs.length : 0}건` });
    }

    if (isHelp) {
      return res.json({ reply: `💡 25개 명령:\n\n📋 "기록물 보여줘" / "교육 기록물 검색"\n➕ "'보고서' 기록물 추가해줘"\n🧠 "온톨로지 보여줘" / "지식 추가"\n🌐 "의료 모드로 바꿔줘"\n📈 "AI 트렌드"\n🏷️ "분류해줘: AI 교육 보고서"\n📋 "ISAD(G) 생성해줘"\n📚 "교육과정 설계해줘"\n📡 "데이터 소스 보여줘"\n📖 "시소러스 보여줘"\n🧬 "진화 현황"\n🌐 "피드 안내"\n📥 "내보내기" (CSV/JSON)\n🇺🇸 "NARA RG 검색"\n🏛️ "유네스코 기록유산"\n🔗 "교차참조" / "택소노미"\n🤖 "자율 사이클" / "자동 수집"\n📡 "수집 소스 목록"\n📊 "시스템 현황"\n🔍 아무 키워드 → 스마트 검색` });
    }

    // 데이터 소스 조회
    if (isDataSource) {
      const data = await supaFetch('open_data_sources?select=name,url,data_type,description,record_count,sync_schedule&is_active=eq.true&order=record_count.desc');
      if (Array.isArray(data) && data.length > 0) {
        const list = data.map((d: any, i: number) => `${i+1}. ${d.name}\n   ${d.description}\n   수집: ${d.sync_schedule} | ${d.record_count}건`).join('\n\n');
        return res.json({ reply: `📡 데이터 소스 ${data.length}개:\n\n${list}\n\n이 소스들에서 자동으로 데이터가 수집됩니다.`, data });
      }
    }

    // 기록물 분류 (BRM) — 인라인 구현 (Vercel 서버리스 호환)
    if (isClassify) {
      const title = message.replace(/분류|해줘|해 줘|classify|brm|카테고리|:|：/gi, '').trim();
      if (title.length > 1) {
        const kwMap: Record<string,{code:string,name:string,sub:string}> = {
          '교육':{code:'A05',name:'교육',sub:'평생교육'},'연수':{code:'A05',name:'교육',sub:'평생교육'},
          '기록':{code:'A01',name:'일반공공행정',sub:'정부기능분류'},'기록물':{code:'A01',name:'일반공공행정',sub:'정부기능분류'},
          '의료':{code:'A09',name:'보건',sub:'보건의료'},'법률':{code:'A01',name:'일반공공행정',sub:'법무'},
          '예산':{code:'A16',name:'재정세제금융',sub:'재정'},'연구':{code:'A15',name:'과학기술',sub:'기초과학'},
          'ai':{code:'A15',name:'과학기술',sub:'응용기술'},'환경':{code:'A07',name:'환경',sub:'자연환경'},
        };
        const retMap: {p:RegExp,y:number,b:string}[] = [
          {p:/법률|조례|규정|지침/,y:30,b:'공공기록물법 시행령 별표1'},
          {p:/감사|조사|인사|임용/,y:30,b:'공공기록물법 시행령'},
          {p:/계약|입찰|예산|결산/,y:10,b:'국가계약법/국가재정법'},
          {p:/교육|연수|보고서|현황/,y:5,b:'공공기록물법 시행령'},
          {p:/홍보|보도|출장/,y:3,b:'공공기록물법 시행령'},
          {p:/외교|헌법|대통령/,y:9999,b:'영구보존'},
        ];
        const tl = title.toLowerCase();
        let best = {code:'A01',name:'일반공공행정',sub:'기타'};
        const kws: string[] = [];
        for (const [k,v] of Object.entries(kwMap)) { if (tl.includes(k)) { best = v; kws.push(k); } }
        let ret = {y:5,b:'공공기록물법 시행령 (기본)'};
        for (const r of retMap) { if (r.p.test(tl)) { ret = {y:r.y,b:r.b}; break; } }
        const conf = Math.min(95, 50 + kws.length * 15);
        return res.json({ reply: `🏷️ 분류 결과:\n\n📋 제목: ${title}\n📁 BRM: ${best.code} (${best.name})\n📂 세부: ${best.sub}\n⏱️ 보존기간: ${ret.y >= 9999 ? '영구' : ret.y+'년'}\n📜 근거: ${ret.b}\n🎯 신뢰도: ${conf}%\n🔑 키워드: ${kws.join(', ') || '없음'}` });
      }
      return res.json({ reply: '분류할 기록물 제목을 알려주세요!\n\n예: "분류해줘: AI 교육 결과보고서"' });
    }

    // ISAD(G) 기술 생성 — 인라인 구현
    if (isISADG) {
      const title = message.replace(/isad|g|기술규칙|기술생성|메타데이터|생성|해줘|해 줘|:|\(|\)/gi, '').trim();
      if (title.length > 1) {
        const refCode = `KR-NAK-${Date.now().toString(36).toUpperCase()}`;
        const now = new Date().toISOString().slice(0, 10);
        return res.json({ reply: `📋 ISAD(G) 기술 생성:\n\n🔖 참조코드: ${refCode}\n📌 제목: ${title}\n📅 일자: ${now}\n📊 기술계층: file\n📐 규모: 전자기록 1건\n👤 생산자: 국가기록원 기록관리교육센터\n📝 범위와 내용: ${title}\n🔓 접근조건: 공공기록물법에 의거 공개\n🌐 언어: 한국어\n✏️ 기술일자: ${now}\n\n✅ 필수항목 8/8 충족 (100%)` });
      }
      return res.json({ reply: 'ISAD(G) 기술을 생성할 제목을 알려주세요!\n\n예: "ISAD(G) 생성해줘: 2026년 교육 보고서"' });
    }

    // 교육과정 설계 — 인라인 구현
    if (isCurriculum) {
      const topic = message.replace(/교육과정|커리큘럼|curriculum|강의 설계|교안|설계|해줘|해 줘|만들어/gi, '').trim() || 'AI 기록관리';
      const modules = [
        {n:'AI 기록관리 개론',d:'2시간',l:'기초'},
        {n:'프롬프트 엔지니어링 실습',d:'3시간',l:'중급'},
        {n:'컨텍스트 엔지니어링',d:'3시간',l:'고급'},
        {n:'AI 에이전트 활용',d:'4시간',l:'고급'},
        {n:'공공기록물법 이해',d:'2시간',l:'기초'},
        {n:'ISAD(G) 기술규칙',d:'3시간',l:'중급'},
      ];
      const list = modules.map((m, i) => `${i+1}. ${m.n} (${m.d}, ${m.l})`).join('\n');
      return res.json({ reply: `📚 교육과정 설계:\n\n📌 ${topic} 교육과정\n👥 대상: 기록관리전문요원\n⏱️ 총시간: 17시간\n\n${list}\n\n🎯 학습성과 12개 도출` });
    }

    // k-skill 한국 실생활 스킬 매칭
    const kskillMap: Record<string,{name:string,desc:string,auth:boolean}> = {
      'srt':{name:'SRT 예매',desc:'SRT 열차 조회/예약/취소',auth:true},
      'ktx':{name:'KTX 예매',desc:'KTX/Korail 열차 조회/예약/취소',auth:true},
      '기차':{name:'열차 예매',desc:'KTX/SRT 열차 조회/예약',auth:true},
      '열차':{name:'열차 예매',desc:'KTX/SRT 열차 조회/예약',auth:true},
      '택배':{name:'택배 배송조회',desc:'CJ대한통운·우체국 송장 조회',auth:false},
      '배송':{name:'택배 배송조회',desc:'CJ대한통운·우체국 송장 조회',auth:false},
      '미세먼지':{name:'미세먼지 조회',desc:'PM10/PM2.5 지역별 실시간 조회',auth:false},
      '공기질':{name:'미세먼지 조회',desc:'에어코리아 기반 대기질 조회',auth:false},
      '로또':{name:'로또 당첨 확인',desc:'최신 회차, 번호 대조',auth:false},
      '복권':{name:'로또 당첨 확인',desc:'최신 회차, 번호 대조',auth:false},
      '야구':{name:'KBO 결과',desc:'프로야구 경기 결과/일정',auth:false},
      'kbo':{name:'KBO 결과',desc:'프로야구 경기 결과/일정',auth:false},
      '축구':{name:'K리그 결과',desc:'K리그 경기 결과/순위',auth:false},
      '주식':{name:'토스증권',desc:'포트폴리오/시세 조회',auth:true},
      'hwp':{name:'HWP 처리',desc:'.hwp → JSON/Markdown/HTML 변환',auth:false},
      '한글 파일':{name:'HWP 처리',desc:'.hwp 문서 변환/이미지 추출',auth:false},
      '맛집':{name:'블루리본 맛집',desc:'현재 위치 기반 맛집 검색',auth:false},
      '술집':{name:'근처 술집',desc:'카카오맵 기반 술집 조회',auth:false},
      '우편번호':{name:'우편번호 검색',desc:'주소 → 우편번호 조회',auth:false},
      '다이소':{name:'다이소 상품',desc:'매장/상품/재고 조회',auth:false},
      '지하철':{name:'서울 지하철',desc:'실시간 도착정보 조회',auth:true},
    };
    let kMatch: {name:string,desc:string,auth:boolean}|null = null;
    for (const [kw, info] of Object.entries(kskillMap)) { if (msg.includes(kw)) { kMatch = info; break; } }
    if (kMatch && !isRecordView && !isRecordAdd && !isKnowledgeView && !isDomainSwitch && !isTrend && !isStats && !isClassify && !isISADG && !isCurriculum && !isDataSource) {
      return res.json({ reply: `🇰🇷 ${kMatch.name}\n\n${kMatch.desc}\n\n${kMatch.auth ? '🔑 인증 필요 — k-skill 설정 후 사용 가능' : '✅ 인증 불필요'}\n\n설치: Claude Code에서\n> git clone https://github.com/NomaDamas/k-skill.git ~/.claude/skills/k-skill` });
    }

    // 시소러스 조회
    if (has('시소러스','thesaurus','동의어','유의어','관련어','상위어','하위어')) {
      const keyword = message.replace(/시소러스|thesaurus|동의어|유의어|관련어|상위어|하위어|보여줘|조회|해줘/gi,'').trim();
      const data = await supaFetch('thesaurus?select=term,synonyms,broader,narrower,related,domain&order=use_count.desc&limit=10');
      if (Array.isArray(data) && data.length > 0) {
        const filtered = keyword ? data.filter((d:any) => d.term.includes(keyword) || d.synonyms.some((s:string)=>s.includes(keyword))) : data;
        const list = (filtered.length > 0 ? filtered : data).map((d:any) =>
          `📖 ${d.term}\n   동의어: ${d.synonyms.join(', ')}\n   상위: ${d.broader.join(', ')}\n   하위: ${d.narrower.join(', ')}\n   관련: ${d.related.join(', ')}`
        ).join('\n\n');
        return res.json({ reply: `📖 시소러스 ${filtered.length || data.length}개:\n\n${list}` });
      }
      return res.json({ reply: '시소러스 데이터를 불러올 수 없습니다.' });
    }

    // 진화 상태 조회
    if (has('진화','evolution','evolve','자기개선','고도화','추상화')) {
      const facts = await supaFetch('ontology_facts?select=id');
      const thes = await supaFetch('thesaurus?select=id');
      const factsCount = Array.isArray(facts) ? facts.length : 0;
      const thesCount = Array.isArray(thes) ? thes.length : 0;
      return res.json({ reply: `🧬 진화 현황:\n\n📊 온톨로지: ${factsCount}건 (지식 축적)\n📖 시소러스: ${thesCount}개 (개념 연결)\n🔄 진화 사이클: 자동 실행 중\n\n진화 구조:\nL0: 시소러스 → 동의어/상위어/하위어/관련어\nL1: Sense → 모든 행위를 온톨로지로 변환\nL2: Spawn → 패턴 감지 → 새 스킬 자동 생성\nL3: Evolve → 추상화·일반화·조합\n\n세대: G0(원본) → G1(추론) → G2(추상화) → G3(메타) → G4+(자기참조)` });
    }

    // 교차참조 상태
    if (has('교차참조','상호운용','cross-ref','interop','연결 상태','모듈 상태','택소노미')) {
      try {
        const { calculateInteroperability } = await import('../tools/cross-reference-hub.js');
        const interop = calculateInteroperability();
        return res.json({ reply: `🔗 교차참조 Hub:\n\n📦 ${interop.totalModules}개 모듈 · ${interop.totalRefs}개 교차참조 · 밀도 ${interop.densityScore}%\n🔄 자기개선 루프: ${interop.selfImprovementLoops}개\n${interop.isolatedModules.length > 0 ? '⚠️ 고립: ' + interop.isolatedModules.join(', ') : '✅ 고립 모듈 없음'}\n\n택소노미 4계층:\nL0 기반: self-evolving, plugin, shell, agent-memory\nL1 수집: auto-collector, voice-ai, session-memory\nL2 가공: vibe-query, meta-ontology, design-system\nL3 활용: export, timeseries, ux-research, smart-agent\n\n📡 API: /hub/taxonomy · /hub/cross-references · /hub/modules` });
      } catch { return res.json({ reply: '교차참조 데이터를 불러올 수 없습니다.' }); }
    }

    // 자율 사이클 실행/상태
    if (has('자율','자동 실행','autonomous','사이클 실행','자동 수집')) {
      return res.json({ reply: `🤖 자율 운영 시스템:\n\n⏰ Vercel Cron: 매시간 자동 실행\n📡 수집 소스: 25+ 공식 API (Wikipedia, NARA, Scholar, HN...)\n\n5단계 자율 사이클:\n① COLLECT — Supabase + 외부 API 자동 수집\n② PROCESS — 온톨로지/시소러스/택소노미 자동 가공\n③ UTILIZE — 보고서/알림/내보내기 자동 생산\n④ DISCOVER — 패턴/갭/기회 자동 발견\n⑤ IMPROVE — 발견→개선 자동 실행 + fitness 누적\n\n🔧 수동 실행: POST /hub/autonomous/run\n📜 히스토리: GET /hub/autonomous/history\n📡 소스 목록: GET /hub/sources/registry` });
    }

    // 데이터 소스 목록
    if (has('수집 소스','데이터 소스','data source','소스 목록','어디서 수집','api 소스')) {
      try {
        const { getCategories, getAutoCollectSources } = await import('../tools/open-data-registry.js');
        const cats = getCategories();
        const auto = getAutoCollectSources();
        const list = cats.map((c: any) => `${c.category} (${c.count}): ${c.sources.join(', ')}`).join('\n');
        return res.json({ reply: `📡 데이터 소스 레지스트리:\n\n자동 수집: ${auto.length}개 / 전체: ${cats.reduce((a: number, c: any) => a + c.count, 0)}개\n\n${list}\n\n📡 API: /hub/sources/registry\n🔍 수동 수집: POST /hub/sources/collect { sourceId, query }` });
      } catch { return res.json({ reply: '소스 데이터를 불러올 수 없습니다.' }); }
    }

    // 피드 안내
    if (has('피드','feed','공개 데이터','open data') && !has('api 안내')) {
      return res.json({ reply: `🌐 공개 데이터 피드 11개:\n\n/feed → 전체 요약\n/feed/records → 기록물\n/feed/knowledge → 지식 그래프\n/feed/ai-trends → AI 도구 순위\n/feed/thesaurus → 시소러스 67개\n/feed/data-sources → 25+ 수집 소스 ★NEW\n/feed/sources · /feed/brm · /feed/isadg\n/feed/domains · /feed/k-skills\n\n누구나 GET으로 접근 가능!` });
    }

    // 내보내기
    if (has('내보내기','내보내','export','csv','다운로드','download')) {
      return res.json({ reply: `📥 데이터 내보내기:\n\n📋 기록물 CSV: /hub/export/records?format=csv\n📋 기록물 JSON: /hub/export/records?format=json\n🧠 지식 CSV: /hub/export/knowledge?format=csv\n📖 시소러스 CSV: /hub/export/thesaurus?format=csv\n\n브라우저에서 URL을 열면 바로 다운로드됩니다!` });
    }

    // NARA Record Group 검색
    if (has('RG','record group','레코드그룹') || (has('NARA','나라') && has('기록','문서','검색'))) {
      const rgFacts = await supaFetch('ontology_facts?type=eq.record-group&order=subject');
      if (Array.isArray(rgFacts) && rgFacts.length > 0) {
        const list = rgFacts.map((f:any) => `📁 ${f.subject}: ${f.object}`).join('\n');
        return res.json({ reply: `🇺🇸 NARA Record Groups (한국 관련):\n\n${list}\n\n총 ${rgFacts.length}개 RG` });
      }
      return res.json({ reply: 'NARA Record Group 데이터를 불러올 수 없습니다.' });
    }

    // UNESCO 세계기록유산
    if (has('유네스코','UNESCO','세계기록유산','세계기록','기록유산')) {
      const unesco = await supaFetch('ontology_facts?subject=ilike.%25UNESCO%25&order=subject');
      const records = (await supaFetch('ontology_facts?tags=cs.{UNESCO}&order=subject')) || [];
      if (Array.isArray(records) && records.length > 0) {
        const list = records.map((f:any) => `🏛️ ${f.subject}\n   ${f.object}`).join('\n\n');
        return res.json({ reply: `🏛️ UNESCO 세계기록유산 (한국):\n\n${list}\n\n총 ${records.length}건` });
      }
      return res.json({ reply: 'UNESCO 기록유산 데이터를 불러올 수 없습니다.' });
    }

    // 스마트 검색 (Vibe Query 패턴 — 위 모든 조건에 안 걸린 3글자 이상 입력)
    if (msg.length >= 3 && !has('안녕','하이','hi','hello','도움','help','메뉴')) {
      // 시소러스 기반 확장 검색
      const thesData = await supaFetch('thesaurus?select=term,synonyms');
      const expandedTerms = [msg];
      if (Array.isArray(thesData)) {
        for (const entry of thesData) {
          if (msg.includes(entry.term) || (entry.synonyms || []).some((s:string) => msg.includes(s.toLowerCase()))) {
            expandedTerms.push(entry.term, ...(entry.synonyms || []));
          }
        }
      }
      const searchTerms = [...new Set(expandedTerms)].slice(0, 5);
      const orFilter = searchTerms.map(t => `subject.ilike.%25${encodeURIComponent(t)}%25,object.ilike.%25${encodeURIComponent(t)}%25`).join(',');
      const results = await supaFetch(`ontology_facts?or=(${orFilter})&order=confidence.desc&limit=5`);
      if (Array.isArray(results) && results.length > 0) {
        const list = results.map((f:any) => `• ${f.subject} → ${f.predicate} → ${f.object} (${Math.round(f.confidence*100)}%)`).join('\n');
        return res.json({ reply: `🔍 "${message}" 검색 결과 (시소러스 확장):\n\n${list}\n\n💡 더 자세한 검색은 "기록물 검색: ${message}" 또는 "도움말"` });
      }
    }

    if (isGreeting) {
      return res.json({ reply: `안녕하세요! 👋 AI 워크스페이스예요.\n\n이런 것들을 할 수 있어요:\n📋 "기록물 보여줘"\n🏷️ "분류해줘: AI 교육 보고서"\n📋 "ISAD(G) 생성해줘"\n📈 "AI 트렌드"\n🌐 "의료 모드로 바꿔"\n📥 "내보내기"\n🇺🇸 "NARA RG 검색"\n🏛️ "유네스코 기록유산"\n💡 "도움말"` });
    }

    return res.json({ reply: `🤔 이런 건 할 수 있어요:\n\n• "기록물 보여줘" / "분류해줘: ..."\n• "ISAD(G) 생성" / "교육과정 설계"\n• "시소러스" / "진화 현황"\n• "NARA RG 검색" / "유네스코 기록유산"\n• "내보내기" / "피드 안내"\n• "트렌드" / "현황" / "도움말"\n\n또는 아무 키워드를 입력하면 스마트 검색!` });

  } catch (err: any) {
    return res.status(500).json({ reply: '오류가 발생했어요 😅\n잠시 후 다시 시도해주세요.' });
  }
}
