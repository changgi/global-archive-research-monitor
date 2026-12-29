import { useState, useCallback, useEffect, useRef } from "react";

// ─── Theme ──────────────────────────────────────────────────
const T = {
  bg: "#060b16", surface: "#0c1322", card: "#111a2e", border: "#1b2744",
  accent: "#3d8bfd", purple: "#7c5cfc", green: "#0dd694", yellow: "#f0b429",
  red: "#f04848", pink: "#e54590", text: "#cdd6e4", dim: "#4e6182",
  muted: "#2a3a58",
};
const box = (extra = {}) => ({ background: T.card, border: `1px solid ${T.border}`, borderRadius: 10, padding: 14, ...extra });
const inp = { background: T.surface, border: `1px solid ${T.border}`, borderRadius: 7, padding: "9px 12px", color: T.text, fontSize: 13, outline: "none", width: "100%", boxSizing: "border-box" };
const btn = (c = T.accent) => ({ background: c, color: "#fff", border: "none", borderRadius: 7, padding: "9px 18px", cursor: "pointer", fontSize: 13, fontWeight: 600, whiteSpace: "nowrap" });
const tag = (c = T.dim) => ({ fontSize: 10, color: c, background: `${c}18`, padding: "2px 7px", borderRadius: 10, display: "inline-block" });
const lbl = { fontSize: 11, color: T.dim, marginBottom: 3 };

// ─── Mock Data ──────────────────────────────────────────────
const RECORDS = [
  { id: "REC-001", title: "2025년도 기록관리교육센터 운영 실적 보고서", cls: "일반문서", ret: "10년", st: "active", dept: "기록관리교육센터", kw: ["교육센터", "운영실적", "2025"] },
  { id: "REC-002", title: "AI 기록관리 역량강화 과정 교육교재", cls: "간행물", ret: "영구", st: "active", dept: "기록관리교육센터", kw: ["AI", "교육교재", "역량강화"] },
  { id: "REC-003", title: "공공기록물법 시행령 개정안 검토 의견서", cls: "일반문서", ret: "30년", st: "active", dept: "기록정책과", kw: ["공공기록물법", "시행령", "개정"] },
  { id: "REC-004", title: "수강생 만족도 설문조사 결과 (2026년 상반기)", cls: "일반문서", ret: "5년", st: "active", dept: "기록관리교육센터", kw: ["만족도", "설문", "교육평가"] },
  { id: "REC-005", title: "기록관리 전문인력 양성 중장기 발전계획", cls: "일반문서", ret: "영구", st: "active", dept: "국가기록원", kw: ["전문인력", "중장기", "발전계획"] },
  { id: "REC-006", title: "행정박물 실태조사 보고서 (대전광역시)", cls: "행정박물", ret: "준영구", st: "active", dept: "기록보존서비스과", kw: ["행정박물", "실태조사"] },
  { id: "REC-007", title: "전자기록물 장기보존포맷 변환 결과보고", cls: "전자기록물", ret: "30년", st: "active", dept: "기록보존서비스과", kw: ["PDF/A", "장기보존", "포맷변환"] },
  { id: "REC-008", title: "6.25 전쟁기 미군 노획문서 목록 (RG 242)", cls: "일반문서", ret: "영구", st: "preserved", dept: "대통령기록관", kw: ["한국전쟁", "NARA", "RG242"] },
  { id: "REC-009", title: "소방시설등 자체점검 결과보고서 (2025)", cls: "일반문서", ret: "5년", st: "active", dept: "기록관리교육센터", kw: ["소방", "안전", "점검"] },
  { id: "REC-010", title: "TNA Korea-related Records 조사 보고서", cls: "일반문서", ret: "영구", st: "active", dept: "국가기록원", kw: ["TNA", "영국", "해외기록"] },
];

const ACTIVITY = [
  { icon: "🏷️", action: "자동 분류: 일반문서 (94.2%)", time: "11:30", who: "records-classifier" },
  { icon: "📅", action: "보존기간 스캔: 이관 3건 식별", time: "11:15", who: "retention-scheduler" },
  { icon: "⚖️", action: "법률 자문: 비밀기록물 해제 → 4건", time: "10:45", who: "legal-advisor" },
  { icon: "🔍", action: "NARA RG 331 검색 → 47건 발견", time: "10:20", who: "archive-researcher" },
  { icon: "📝", action: "기록물 생성: AI 역량강화 교재", time: "09:50", who: "교육기획팀" },
  { icon: "📦", action: "일괄 분류: 28건 처리 완료", time: "09:30", who: "batch-processor" },
];

const SKILLS = [
  { name: "records-classifier", desc: "기록물 자동 분류 및 ISAD(G) 메타데이터 추출", ver: "1.0.0", exec: 342, triggers: ["기록물 분류", "메타데이터", "자동 분류", "classify"] },
  { name: "legal-advisor", desc: "공공기록물법 기반 법률 자문", ver: "1.0.0", exec: 156, triggers: ["법률 자문", "공공기록물법", "법적 근거", "이관 규정"] },
  { name: "retention-scheduler", desc: "보존기간 산정 및 이관/폐기 스케줄링", ver: "1.0.0", exec: 89, triggers: ["보존기간", "이관 대상", "폐기 대상", "보존 스케줄"] },
  { name: "archive-researcher", desc: "NARA/TNA/국가기록원 아카이브 연구", ver: "1.0.0", exec: 214, triggers: ["NARA 검색", "TNA 검색", "아카이브 연구", "역사 기록물"] },
];

// ─── Helpers ────────────────────────────────────────────────
function Bar({ data, lk, vk, color, height = 18 }) {
  const mx = Math.max(...data.map(d => d[vk]));
  return <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
    {data.map((d, i) => <div key={i} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11 }}>
      <span style={{ width: 70, textAlign: "right", color: T.dim, flexShrink: 0 }}>{d[lk]}</span>
      <div style={{ flex: 1, background: T.surface, borderRadius: 3, height, overflow: "hidden" }}>
        <div style={{ width: `${(d[vk] / mx) * 100}%`, height: "100%", background: `linear-gradient(90deg,${color}44,${color})`, borderRadius: 3, display: "flex", alignItems: "center", justifyContent: "flex-end", paddingRight: 4, fontSize: 10, color: "#fff", fontWeight: 700 }}>{d[vk]}</div>
      </div>
    </div>)}
  </div>;
}

function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

// ─── Main ───────────────────────────────────────────────────
export default function App() {
  const [tab, setTab] = useState("overview");
  const tabs = [
    { id: "overview", l: "📊 개요" },
    { id: "records", l: "📁 기록물" },
    { id: "classify", l: "🏷️ 분류" },
    { id: "legal", l: "⚖️ 법률" },
    { id: "research", l: "🔍 연구" },
    { id: "skills", l: "🧩 스킬" },
    { id: "chat", l: "💬 채팅" },
  ];

  return <div style={{ minHeight: "100vh", background: T.bg, color: T.text, fontFamily: "'Pretendard','Noto Sans KR',system-ui,sans-serif" }}>
    {/* Header */}
    <header style={{ background: `linear-gradient(135deg,${T.surface},${T.card})`, borderBottom: `1px solid ${T.border}`, padding: "12px 18px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ width: 32, height: 32, borderRadius: 8, background: `linear-gradient(135deg,${T.accent},${T.purple})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>📋</div>
        <div>
          <div style={{ fontSize: 14, fontWeight: 700, letterSpacing: -0.3 }}>기록관리 AI 에이전트 워크스페이스</div>
          <div style={{ fontSize: 10, color: T.dim }}>Records AI Agent Workspace v1.0.0 — Claude Code Project Structure</div>
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 11 }}>
        <span style={{ ...tag(T.green), fontSize: 10 }}>● 서버 정상</span>
        <span style={{ color: T.dim }}>Skills: 4 | Vector: 11 docs | Scheduler: 2 tasks</span>
      </div>
    </header>

    {/* Tabs */}
    <nav style={{ display: "flex", borderBottom: `1px solid ${T.border}`, background: T.surface, paddingLeft: 8, overflowX: "auto" }}>
      {tabs.map(t => <button key={t.id} onClick={() => setTab(t.id)} style={{
        padding: "9px 14px", background: "transparent", border: "none",
        borderBottom: tab === t.id ? `2px solid ${T.accent}` : "2px solid transparent",
        color: tab === t.id ? T.text : T.dim, cursor: "pointer", fontSize: 12,
        fontWeight: tab === t.id ? 600 : 400, whiteSpace: "nowrap", transition: "all 0.15s",
      }}>{t.l}</button>)}
    </nav>

    <main style={{ padding: 14, maxWidth: 1100, margin: "0 auto" }}>
      {tab === "overview" && <OverviewTab />}
      {tab === "records" && <RecordsTab />}
      {tab === "classify" && <ClassifyTab />}
      {tab === "legal" && <LegalTab />}
      {tab === "research" && <ResearchTab />}
      {tab === "skills" && <SkillsTab />}
      {tab === "chat" && <ChatTab />}
    </main>
  </div>;
}

// ─── Overview ───────────────────────────────────────────────
function OverviewTab() {
  const clsData = [
    { t: "일반문서", c: 7 }, { t: "전자기록물", c: 1 }, { t: "간행물", c: 1 },
    { t: "행정박물", c: 1 },
  ];
  const retData = [
    { p: "영구", c: 4 }, { p: "준영구", c: 1 }, { p: "30년", c: 2 },
    { p: "10년", c: 1 }, { p: "5년", c: 2 },
  ];
  const pending = [
    { icon: "📤", type: "이관", title: "2015년 정보공개 처리대장", due: "04-15", pr: T.red },
    { icon: "🗑️", type: "폐기", title: "2022년 임시 회의자료", due: "04-01", pr: T.red },
    { icon: "🏷️", type: "분류", title: "미분류 기록물 12건", due: "03-31", pr: T.yellow },
    { icon: "🔍", type: "검토", title: "전자기록물 포맷변환 결과보고", due: "05-01", pr: T.green },
  ];

  return <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 10 }}>
      {[{ l: "기록물", v: "11", s: "+1 오늘", c: T.accent },
        { l: "스킬", v: "4", s: "전체 정상", c: T.green },
        { l: "대기 작업", v: "4", s: "이관1 폐기1", c: T.yellow },
        { l: "오늘 실행", v: "23", s: "스킬 호출", c: T.purple },
      ].map((k, i) => <div key={i} style={{ ...box(), borderLeft: `3px solid ${k.c}`, padding: "12px 14px" }}>
        <div style={lbl}>{k.l}</div>
        <div style={{ fontSize: 24, fontWeight: 700, color: k.c, letterSpacing: -1 }}>{k.v}</div>
        <div style={{ fontSize: 10, color: T.dim }}>{k.s}</div>
      </div>)}
    </div>

    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
      <div style={box()}><div style={{ ...lbl, fontWeight: 600, marginBottom: 8 }}>분류별 현황</div><Bar data={clsData} lk="t" vk="c" color={T.accent} /></div>
      <div style={box()}><div style={{ ...lbl, fontWeight: 600, marginBottom: 8 }}>보존기간별 현황</div><Bar data={retData} lk="p" vk="c" color={T.purple} /></div>
    </div>

    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
      <div style={box()}>
        <div style={{ ...lbl, fontWeight: 600, marginBottom: 8 }}>⏳ 대기 작업</div>
        {pending.map((p, i) => <div key={i} style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 8px", background: T.surface, borderRadius: 5, fontSize: 11, marginBottom: 3 }}>
          <span>{p.icon}</span><span style={{ color: p.pr, fontWeight: 600, width: 28 }}>{p.type}</span>
          <span style={{ flex: 1, color: T.text }}>{p.title}</span>
          <span style={{ color: T.dim, fontSize: 10 }}>~{p.due}</span>
        </div>)}
      </div>
      <div style={box()}>
        <div style={{ ...lbl, fontWeight: 600, marginBottom: 8 }}>📋 최근 활동</div>
        {ACTIVITY.map((a, i) => <div key={i} style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 8px", background: T.surface, borderRadius: 5, fontSize: 11, marginBottom: 3 }}>
          <span>{a.icon}</span><span style={{ flex: 1 }}>{a.action}</span>
          <span style={{ color: T.dim, fontSize: 10 }}>{a.time}</span>
        </div>)}
      </div>
    </div>
  </div>;
}

// ─── Records ────────────────────────────────────────────────
function RecordsTab() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const filtered = RECORDS.filter(r => {
    if (filter !== "all" && r.cls !== filter) return false;
    if (search && !r.title.toLowerCase().includes(search.toLowerCase()) && !r.kw.some(k => k.includes(search))) return false;
    return true;
  });
  const clsOptions = ["all", ...new Set(RECORDS.map(r => r.cls))];

  return <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
    <div style={{ display: "flex", gap: 8 }}>
      <input style={{ ...inp, flex: 1 }} placeholder="검색 (제목, 키워드)..." value={search} onChange={e => setSearch(e.target.value)} />
      <select style={{ ...inp, width: 140 }} value={filter} onChange={e => setFilter(e.target.value)}>
        {clsOptions.map(o => <option key={o} value={o}>{o === "all" ? "전체 분류" : o}</option>)}
      </select>
    </div>
    <div style={{ fontSize: 12, color: T.dim }}>{filtered.length}건 조회</div>
    {filtered.map(r => <div key={r.id} style={{ ...box(), display: "flex", gap: 12, alignItems: "flex-start" }}>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{r.title}</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 4 }}>
          <span style={tag(T.accent)}>{r.cls}</span>
          <span style={tag(T.purple)}>{r.ret}</span>
          <span style={tag(r.st === "active" ? T.green : T.yellow)}>{r.st}</span>
        </div>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {r.kw.map(k => <span key={k} style={{ ...tag(), fontSize: 9 }}>{k}</span>)}
        </div>
      </div>
      <div style={{ textAlign: "right", fontSize: 10, color: T.dim, flexShrink: 0 }}>
        <div>{r.id}</div>
        <div>{r.dept}</div>
      </div>
    </div>)}
  </div>;
}

// ─── Classify ───────────────────────────────────────────────
function ClassifyTab() {
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const run = useCallback(async () => {
    if (!title || !desc) return;
    setLoading(true); setResult(null);
    await delay(1800);
    const cls = ["일반문서", "전자기록물", "간행물", "시청각기록물"][Math.floor(Math.random() * 4)];  // nextsast:ignore KR-GOV-KISA-2-09-RAND-001, ULTRA-CRYPTO-006 — 데모·시뮬레이션 표본 데이터(Math.random) — 보안 난수 아님
    const ret = ["영구", "준영구", "30년", "10년", "5년"][Math.floor(Math.random() * 5)];  // nextsast:ignore KR-GOV-KISA-2-09-RAND-001, ULTRA-CRYPTO-006 — 데모·시뮬레이션 표본 데이터(Math.random) — 보안 난수 아님
    setResult({
      classification: cls, confidence: 0.85 + Math.random() * 0.14,  // nextsast:ignore KR-GOV-KISA-2-09-RAND-001, ULTRA-CRYPTO-006 — 데모·시뮬레이션 표본 데이터(Math.random) — 보안 난수 아님
      retention: ret,
      keywords: title.split(/\s+/).filter(t => t.length > 1).concat(desc.split(/\s+/).filter(t => t.length > 2).slice(0, 3)),
      reasoning: `"${title}"의 제목과 설명을 분석하여 공공기록물법 시행령 별표1의 보존기간별 책정 기준을 적용하였습니다. 업무 성격, 법적 가치, 역사적 중요도를 종합적으로 판단한 결과입니다.`,
      metadata: { referenceCode: `NAK-${Date.now().toString(36).toUpperCase()}`, levelOfDescription: "건", languageOfMaterial: "kor" },
    });
    setLoading(false);
  }, [title, desc]);

  return <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
    <div style={box()}>
      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }}>🏷️ 기록물 자동 분류 — records-classifier 스킬</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <div><div style={lbl}>기록물 제목 *</div><input style={inp} placeholder="예: 2025년도 기록관리교육센터 운영 보고서" value={title} onChange={e => setTitle(e.target.value)} /></div>
        <div><div style={lbl}>설명 *</div><textarea style={{ ...inp, minHeight: 70, resize: "vertical" }} placeholder="기록물의 내용을 설명해주세요..." value={desc} onChange={e => setDesc(e.target.value)} /></div>
        <button onClick={run} disabled={loading || !title || !desc} style={{ ...btn(), opacity: loading ? 0.5 : 1, alignSelf: "flex-start" }}>{loading ? "⏳ 분석 중..." : "분류 실행"}</button>
      </div>
    </div>
    {result && <div style={{ ...box(), borderLeft: `3px solid ${T.green}` }}>
      <div style={{ fontSize: 13, fontWeight: 600, color: T.green, marginBottom: 10 }}>✅ 분류 결과</div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 10 }}>
        {[{ l: "분류", v: result.classification, c: T.accent }, { l: "신뢰도", v: `${(result.confidence * 100).toFixed(1)}%`, c: T.green }, { l: "보존기간", v: result.retention, c: T.purple }].map((x, i) =>
          <div key={i} style={{ background: T.surface, borderRadius: 6, padding: 10 }}><div style={lbl}>{x.l}</div><div style={{ fontSize: 17, fontWeight: 700, color: x.c }}>{x.v}</div></div>
        )}
      </div>
      <div style={{ marginBottom: 8 }}><div style={lbl}>추천 키워드</div><div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>{result.keywords.map((k, i) => <span key={i} style={tag(T.accent)}>{k}</span>)}</div></div>
      <div style={{ marginBottom: 8 }}><div style={lbl}>ISAD(G) 메타데이터</div><div style={{ fontSize: 11, color: T.dim }}>{JSON.stringify(result.metadata)}</div></div>
      <div><div style={lbl}>분류 근거</div><div style={{ fontSize: 12, color: "#8899ad", lineHeight: 1.5 }}>{result.reasoning}</div></div>
    </div>}
  </div>;
}

// ─── Legal ──────────────────────────────────────────────────
function LegalTab() {
  const [q, setQ] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const presets = ["비밀기록물 해제 절차", "전자기록물 장기보존포맷 의무", "보존기간 만료 후 폐기 절차", "기록관리 전문요원 배치 기준", "기록물 공개 원칙과 30년 비공개"];

  const ask = useCallback(async (query) => {
    const question = query || q;
    if (!question) return;
    setQ(question); setLoading(true); setResult(null);
    await delay(2000);
    setResult({
      articles: [
        { law: "공공기록물법", art: "제19조", title: "기록물의 보존기간", text: "영구, 준영구, 30년, 10년, 5년, 3년, 1년으로 구분" },
        { law: "공공기록물법", art: "제27조", title: "기록물의 폐기", text: "평가심의회의 심의를 거쳐 폐기 가능" },
        { law: "시행령", art: "제25조", title: "보존기간의 기산", text: "업무 종료 다음 연도 1월 1일부터 기산" },
        { law: "시행령", art: "제40조", title: "전자기록물의 장기보존", text: "보존포맷(PDF/A)으로 변환 의무" },
      ],
      analysis: `"${question}"에 대한 법적 검토 결과입니다. 관련 조항을 종합하면, 해당 사안은 공공기록물법과 시행령에 의해 규율되며, 기록물관리 전문요원의 심사와 기록물평가심의회의 심의 절차를 거쳐야 합니다.`,
      recommendations: [
        "기록물관리 전문요원에게 사전 검토를 의뢰하세요.",
        "관련 기록물의 보존기간 재책정 여부를 확인하세요.",
        "기록물평가심의회 심의 일정을 확인하세요.",
        "전자기록물의 경우 장기보존포맷 변환 여부도 점검하세요.",
      ],
      confidence: 0.87,
    });
    setLoading(false);
  }, [q]);

  return <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
    <div style={box()}>
      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }}>⚖️ 공공기록물법 법률 자문 — legal-advisor 스킬</div>
      <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
        <input style={{ ...inp, flex: 1 }} placeholder="법률 질의를 입력하세요..." value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === "Enter" && ask(null)} />
        <button onClick={() => ask(null)} disabled={loading} style={btn()}>{loading ? "분석..." : "자문 요청"}</button>
      </div>
      <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
        {presets.map(p => <button key={p} onClick={() => ask(p)} style={{ background: `${T.purple}12`, color: T.purple, border: `1px solid ${T.purple}25`, borderRadius: 12, padding: "3px 9px", fontSize: 10, cursor: "pointer" }}>{p}</button>)}
      </div>
    </div>
    {result && <div style={{ ...box(), borderLeft: `3px solid ${T.purple}` }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: T.purple }}>⚖️ 자문 결과</span>
        <span style={{ fontSize: 10, color: T.dim }}>신뢰도 {(result.confidence * 100).toFixed(0)}%</span>
      </div>
      <div style={{ marginBottom: 10 }}>
        <div style={{ ...lbl, fontWeight: 600, marginBottom: 6 }}>관련 법조항</div>
        {result.articles.map((a, i) => <div key={i} style={{ background: T.surface, borderRadius: 5, padding: 8, marginBottom: 4 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: T.accent }}>{a.law} {a.art} — {a.title}</div>
          <div style={{ fontSize: 11, color: T.dim, marginTop: 2 }}>{a.text}</div>
        </div>)}
      </div>
      <div style={{ marginBottom: 8 }}><div style={{ ...lbl, fontWeight: 600 }}>분석</div><div style={{ fontSize: 12, color: "#8899ad", lineHeight: 1.5 }}>{result.analysis}</div></div>
      <div><div style={{ ...lbl, fontWeight: 600 }}>권고사항</div>
        {result.recommendations.map((r, i) => <div key={i} style={{ fontSize: 12, color: T.yellow, marginBottom: 2 }}>💡 {r}</div>)}
      </div>
    </div>}
  </div>;
}

// ─── Research ───────────────────────────────────────────────
function ResearchTab() {
  const [q, setQ] = useState("");
  const [src, setSrc] = useState({ NARA: true, TNA: true, NAK: true });
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);

  const search = useCallback(async () => {
    if (!q) return;
    setLoading(true); setResults(null);
    await delay(2200);
    const active = Object.entries(src).filter(([, v]) => v).map(([k]) => k);
    setResults(active.map(s => ({
      source: s, total: 10 + Math.floor(Math.random() * 70),  // nextsast:ignore KR-GOV-KISA-2-09-RAND-001, ULTRA-CRYPTO-006 — 데모·시뮬레이션 표본 데이터(Math.random) — 보안 난수 아님
      records: Array.from({ length: 5 }, (_, i) => ({
        title: `${q} — ${s} Record #${i + 1}`,
        date: `${1940 + Math.floor(Math.random() * 20)}`,  // nextsast:ignore KR-GOV-KISA-2-09-RAND-001, ULTRA-CRYPTO-006 — 데모·시뮬레이션 표본 데이터(Math.random) — 보안 난수 아님
        rg: s === "NARA" ? `RG ${[242, 331, 338, 407, 554][i % 5]}` : null,
        url: s === "NARA" ? `https://catalog.archives.gov/id/${100000 + i}` : s === "TNA" ? `https://discovery.nationalarchives.gov.uk/details/r/D${i}` : `https://archives.go.kr/id/${i}`,
      }))
    })));
    setLoading(false);
  }, [q, src]);

  return <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
    <div style={box()}>
      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }}>🔍 아카이브 연구 검색 — archive-researcher 스킬</div>
      <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
        <input style={{ ...inp, flex: 1 }} placeholder="검색어 (예: Korean War armistice, 독립운동)" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === "Enter" && search()} />
        <button onClick={search} disabled={loading} style={btn()}>{loading ? "검색 중..." : "검색"}</button>
      </div>
      <div style={{ display: "flex", gap: 12 }}>
        {["NARA", "TNA", "NAK"].map(s => <label key={s} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, cursor: "pointer", color: src[s] ? T.text : T.dim }}>
          <input type="checkbox" checked={src[s]} onChange={() => setSrc(p => ({ ...p, [s]: !p[s] }))} style={{ accentColor: T.accent }} />{s}
        </label>)}
      </div>
    </div>
    {results?.map(r => <div key={r.source} style={{ ...box(), borderLeft: `3px solid ${r.source === "NARA" ? T.accent : r.source === "TNA" ? T.purple : T.green}` }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
        <span style={{ fontWeight: 700, color: r.source === "NARA" ? T.accent : r.source === "TNA" ? T.purple : T.green }}>[{r.source}]</span>
        <span style={{ fontSize: 10, color: T.dim }}>{r.total}건</span>
      </div>
      {r.records.map((rec, i) => <div key={i} style={{ background: T.surface, borderRadius: 5, padding: 8, marginBottom: 3, fontSize: 12 }}>
        <div style={{ fontWeight: 500 }}>📄 {rec.title}</div>
        <div style={{ display: "flex", gap: 10, marginTop: 2, fontSize: 10, color: T.dim }}>
          <span>{rec.date}</span>{rec.rg && <span style={{ color: T.accent }}>{rec.rg}</span>}
          <a href={rec.url} target="_blank" rel="noopener" style={{ color: T.accent, textDecoration: "none" }}>링크→</a>
        </div>
      </div>)}
    </div>)}
  </div>;
}

// ─── Skills ─────────────────────────────────────────────────
function SkillsTab() {
  return <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
      {SKILLS.map(s => <div key={s.name} style={{ ...box(), display: "flex", flexDirection: "column", gap: 6 }}>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <span style={{ fontWeight: 700, fontSize: 13 }}>{s.name}</span>
          <span style={tag(T.green)}>v{s.ver}</span>
        </div>
        <div style={{ fontSize: 12, color: T.dim }}>{s.desc}</div>
        <div style={{ fontSize: 11, color: T.dim }}>실행 <b style={{ color: T.accent }}>{s.exec}</b>회 · 상태 <b style={{ color: T.green }}>정상</b></div>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>{s.triggers.map(t => <span key={t} style={{ ...tag(), fontSize: 9 }}>{t}</span>)}</div>
      </div>)}
    </div>
    <div style={box()}>
      <div style={{ ...lbl, fontWeight: 600, marginBottom: 6 }}>스킬 실행 아키텍처</div>
      <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, flexWrap: "wrap", justifyContent: "center" }}>
        {["사용자 입력", "→", "Skill Engine", "→", "트리거 매칭", "→", "PreToolUse", "→", "스킬 실행", "→", "Claude API", "→", "DB 저장", "→", "PostToolUse", "→", "결과"].map((s, i) =>
          <span key={i} style={s === "→" ? { color: T.accent, fontSize: 11 } : { background: T.surface, padding: "3px 7px", borderRadius: 4, color: T.dim }}>{s}</span>
        )}
      </div>
    </div>
  </div>;
}

// ─── Chat ───────────────────────────────────────────────────
function ChatTab() {
  const [msgs, setMsgs] = useState([{ role: "ai", text: "안녕하세요! 기록관리 AI 에이전트입니다.\n\n사용 가능한 스킬:\n🏷️ records-classifier — 기록물 분류\n⚖️ legal-advisor — 법률 자문\n📅 retention-scheduler — 보존기간 산정\n🔍 archive-researcher — 아카이브 연구\n\n무엇을 도와드릴까요?" }]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs]);

  const send = useCallback(async () => {
    if (!input.trim() || loading) return;
    const msg = input.trim();
    setInput("");
    setMsgs(p => [...p, { role: "user", text: msg }]);
    setLoading(true);
    await delay(1500);

    let res = "";
    const m = msg.toLowerCase();
    if (m.includes("분류") || m.includes("classify")) {
      res = "🧩 **records-classifier** 스킬 매칭!\n\n분류 결과:\n• 분류: 일반문서\n• 신뢰도: 93.7%\n• 보존기간: 10년\n• 키워드: 교육, 운영, 보고서\n• ISAD(G): {referenceCode: \"NAK-EDU-2026\"}";
    } else if (m.includes("법") || m.includes("공공기록물") || m.includes("legal")) {
      res = "🧩 **legal-advisor** 스킬 매칭!\n\n관련 조항:\n• 공공기록물법 제19조 (보존기간)\n• 시행령 제25조 (기산)\n• 시행령 제40조 (전자기록물 장기보존)\n\n보존기간은 업무 종료 다음 연도 1/1부터 기산합니다.";
    } else if (m.includes("nara") || m.includes("tna") || m.includes("아카이브") || m.includes("연구") || m.includes("검색")) {
      res = "🧩 **archive-researcher** 스킬 매칭!\n\n검색 결과:\n• NARA: RG 331 — 47건\n• NARA: RG 242 — 23건\n• TNA: FO 371 — 12건\n\n주요 발견: 한국전쟁 관련 미군 작전 문서, 휴전협정 관련 기록물";
    } else if (m.includes("보존") || m.includes("이관") || m.includes("폐기") || m.includes("retention")) {
      res = "🧩 **retention-scheduler** 스킬 매칭!\n\n스캔 결과:\n• 총 11건 평가\n• 이관 대상: 2건\n• 폐기 대상: 1건\n• 검토 필요: 3건\n• 조치 불필요: 5건\n\n⚠️ 긴급: 2015년 정보공개 처리대장 이관 기한 임박";
    } else {
      res = "기록관리 관련 질문에 답변드리겠습니다.\n\n다음 키워드로 스킬을 호출할 수 있습니다:\n• \"분류\" → records-classifier\n• \"법률\"/\"공공기록물법\" → legal-advisor\n• \"보존기간\"/\"이관\" → retention-scheduler\n• \"NARA\"/\"아카이브\" → archive-researcher\n\n예: \"이 기록물을 분류해줘\" 또는 \"공공기록물법 폐기 절차\"";
    }
    setMsgs(p => [...p, { role: "ai", text: res }]);
    setLoading(false);
  }, [input, loading]);

  return <div style={{ ...box(), display: "flex", flexDirection: "column", height: "calc(100vh - 170px)" }}>
    <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8, paddingBottom: 8 }}>
      {msgs.map((m, i) => <div key={i} style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start" }}>
        <div style={{ maxWidth: "80%", padding: "8px 12px", borderRadius: 10, background: m.role === "user" ? T.accent : T.surface, fontSize: 12, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{m.text}</div>
      </div>)}
      {loading && <div style={{ padding: "8px 12px", background: T.surface, borderRadius: 10, fontSize: 12, color: T.dim, alignSelf: "flex-start" }}>⏳ 분석 중...</div>}
      <div ref={endRef} />
    </div>
    <div style={{ borderTop: `1px solid ${T.border}`, paddingTop: 8, display: "flex", gap: 8 }}>
      <input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === "Enter" && send()} placeholder="질문 입력... (예: 이 기록물을 분류해줘)" style={{ flex: 1, ...inp }} />
      <button onClick={send} disabled={loading} style={btn()}>전송</button>
    </div>
  </div>;
}
