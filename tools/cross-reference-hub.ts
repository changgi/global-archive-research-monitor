/**
 * Cross-Reference Hub — 전체 시스템 교차참조 + 택소노미 + 자기개선 엔진
 *
 * 문제: 14개 독립 모듈이 아무도 서로 참조하지 않음
 * 해결: 중앙 허브가 모든 모듈을 연결, 교차 호출, 상호 개선
 *
 * 택소노미 3계층:
 * L1 — 수집(Collect) : auto-collector, voice-ai, session-memory
 * L2 — 가공(Process) : vibe-query, meta-ontology, design-system, agentic-workflow
 * L3 — 활용(Utilize)  : export-engine, timeseries-forecaster, ux-research, smart-agent
 * L0 — 기반(Foundation): self-evolving-core, plugin-system, shell-environment, agent-memory
 *
 * 교차참조 원칙:
 * 1. 모든 모듈은 Hub를 통해 다른 모듈에 접근
 * 2. 모듈 간 직접 import 대신 Hub.get()으로 느슨한 결합
 * 3. 자기개선: 각 모듈이 Hub에 피드백 → 다른 모듈이 학습
 */

// ─── 택소노미 정의 ────

export const SYSTEM_TAXONOMY = {
  // L0: 기반 (Foundation) — 시스템 존재의 토대
  foundation: {
    level: 0,
    description: '시스템 존재의 토대 — 진화, 플러그인, 환경, 기억',
    modules: {
      'self-evolving-core': { role: '자기진화 엔진', provides: ['evolve', 'cycle', 'fitness'], consumes: ['metrics', 'feedback'] },
      'plugin-system': { role: '플러그인 관리', provides: ['register', 'discover', 'execute'], consumes: ['modules'] },
      'shell-environment': { role: '실행 환경', provides: ['exec', 'sandbox', 'env'], consumes: ['commands'] },
      'agent-memory': { role: '에이전트 기억', provides: ['remember', 'recall', 'forget'], consumes: ['interactions'] },
    },
  },
  // L1: 수집 (Collect) — 외부에서 데이터/정보 획득
  collect: {
    level: 1,
    description: '외부에서 데이터 획득 — 자동 수집, 음성 입력, 세션 기억',
    modules: {
      'auto-collector': { role: '자동 데이터 수집', provides: ['records', 'trends', 'sources'], consumes: ['urls', 'schedules'] },
      'voice-ai-engine': { role: '음성→텍스트→기록물', provides: ['transcript', 'record-draft'], consumes: ['audio', 'hotwords'] },
      'session-memory': { role: '세션 영속 저장', provides: ['context', 'history', 'search'], consumes: ['messages'] },
      'content-ingestion': { role: '콘텐츠 수집/파싱', provides: ['parsed-content', 'entities'], consumes: ['documents', 'urls'] },
    },
  },
  // L2: 가공 (Process) — 수집 데이터를 지식으로 변환
  process: {
    level: 2,
    description: '수집 데이터를 지식으로 변환 — 분석, 분류, 검증, 구조화',
    modules: {
      'vibe-query-engine': { role: '자연어 의도→쿼리 변환', provides: ['intent', 'query', 'expanded-keywords'], consumes: ['text', 'thesaurus'] },
      'meta-ontology': { role: '9 Spaces 온톨로지 분류', provides: ['space-classification', 'edge-validation'], consumes: ['facts', 'relations'] },
      'design-system': { role: 'UI 토큰/검증/생성', provides: ['tokens', 'css-variables', 'validation'], consumes: ['css', 'design-md'] },
      'agentic-workflow': { role: '자연어→실행 계획 컴파일', provides: ['workflow', 'safe-outputs'], consumes: ['instructions', 'permissions'] },
      'ontology-learning': { role: '온톨로지 자동 학습', provides: ['new-facts', 'relations'], consumes: ['text', 'context'] },
      'compound-learning': { role: '복합 학습', provides: ['insights', 'patterns'], consumes: ['multi-source-data'] },
    },
  },
  // L3: 활용 (Utilize) — 가공된 지식을 최종 활용
  utilize: {
    level: 3,
    description: '가공된 지식을 최종 활용 — 내보내기, 예측, 평가, 실행',
    modules: {
      'export-engine': { role: 'CSV/JSON/HTML 내보내기', provides: ['csv', 'json', 'print-html'], consumes: ['records', 'facts', 'thesaurus'] },
      'timeseries-forecaster': { role: '시계열 예측', provides: ['forecast', 'backcast', 'decomposed'], consumes: ['time-series-data'] },
      'ux-research-framework': { role: 'UX 리서치/SUS 평가', provides: ['plan', 'sus-score', 'report'], consumes: ['responses', 'scenarios'] },
      'smart-agent': { role: '스마트 에이전트 실행', provides: ['actions', 'decisions'], consumes: ['context', 'tools'] },
      'tech-knowledge': { role: '기술 지식 베이스', provides: ['recommendations', 'comparisons'], consumes: ['queries'] },
    },
  },
} as const;

// ─── 교차참조 매트릭스 ────

export interface CrossReference {
  from: string;
  to: string;
  relationship: 'provides-to' | 'consumes-from' | 'improves' | 'validates' | 'triggers';
  dataFlow: string;
}

export const CROSS_REFERENCES: CrossReference[] = [
  // L1→L2: 수집→가공
  { from: 'voice-ai-engine', to: 'vibe-query-engine', relationship: 'provides-to', dataFlow: 'transcript.text → intent analysis' },
  { from: 'voice-ai-engine', to: 'meta-ontology', relationship: 'provides-to', dataFlow: 'entities → space classification' },
  { from: 'session-memory', to: 'vibe-query-engine', relationship: 'provides-to', dataFlow: 'history context → improved intent' },
  { from: 'session-memory', to: 'smart-agent', relationship: 'provides-to', dataFlow: 'past interactions → context-aware decisions' },
  { from: 'auto-collector', to: 'ontology-learning', relationship: 'provides-to', dataFlow: 'collected data → new facts' },
  { from: 'auto-collector', to: 'timeseries-forecaster', relationship: 'provides-to', dataFlow: 'trend data → forecast input' },
  { from: 'content-ingestion', to: 'vibe-query-engine', relationship: 'provides-to', dataFlow: 'parsed content → searchable index' },

  // L2→L3: 가공→활용
  { from: 'vibe-query-engine', to: 'export-engine', relationship: 'provides-to', dataFlow: 'expanded queries → filtered export' },
  { from: 'vibe-query-engine', to: 'smart-agent', relationship: 'provides-to', dataFlow: 'intent+entities → agent actions' },
  { from: 'meta-ontology', to: 'export-engine', relationship: 'provides-to', dataFlow: 'space-classified facts → structured export' },
  { from: 'meta-ontology', to: 'ux-research-framework', relationship: 'provides-to', dataFlow: 'concept taxonomy → research questions' },
  { from: 'design-system', to: 'export-engine', relationship: 'provides-to', dataFlow: 'tokens → styled HTML export' },
  { from: 'agentic-workflow', to: 'smart-agent', relationship: 'triggers', dataFlow: 'compiled plan → execution' },
  { from: 'ontology-learning', to: 'tech-knowledge', relationship: 'provides-to', dataFlow: 'new facts → knowledge base update' },

  // L3→L0: 활용→기반 (자기개선 피드백 루프)
  { from: 'ux-research-framework', to: 'self-evolving-core', relationship: 'improves', dataFlow: 'SUS score → fitness metric → evolution' },
  { from: 'export-engine', to: 'self-evolving-core', relationship: 'improves', dataFlow: 'export count → usage metric' },
  { from: 'timeseries-forecaster', to: 'self-evolving-core', relationship: 'improves', dataFlow: 'forecast accuracy → model fitness' },
  { from: 'smart-agent', to: 'agent-memory', relationship: 'provides-to', dataFlow: 'decisions → memory storage' },
  { from: 'smart-agent', to: 'session-memory', relationship: 'provides-to', dataFlow: 'interactions → session log' },

  // L0→L1: 기반→수집 (자기개선 드라이브)
  { from: 'self-evolving-core', to: 'auto-collector', relationship: 'triggers', dataFlow: 'evolution cycle → data refresh' },
  { from: 'self-evolving-core', to: 'ontology-learning', relationship: 'triggers', dataFlow: 'fitness gap → targeted learning' },
  { from: 'plugin-system', to: 'agentic-workflow', relationship: 'provides-to', dataFlow: 'registered plugins → workflow steps' },
  { from: 'agent-memory', to: 'vibe-query-engine', relationship: 'provides-to', dataFlow: 'past queries → improved ranking' },

  // 교차 레벨 (상호운용)
  { from: 'design-system', to: 'ux-research-framework', relationship: 'validates', dataFlow: 'design tokens → SUS test scenarios' },
  { from: 'voice-ai-engine', to: 'session-memory', relationship: 'provides-to', dataFlow: 'voice commands → memory log' },
  { from: 'agentic-workflow', to: 'self-evolving-core', relationship: 'improves', dataFlow: 'workflow success rate → fitness' },
  { from: 'meta-ontology', to: 'design-system', relationship: 'validates', dataFlow: '9 Spaces → UI section taxonomy' },
];

// ─── Hub API ────

export interface ModuleInfo {
  name: string;
  layer: string;
  level: number;
  role: string;
  provides: string[];
  consumes: string[];
  incomingRefs: string[];
  outgoingRefs: string[];
}

export function getModuleInfo(moduleName: string): ModuleInfo | null {
  for (const [layerName, layer] of Object.entries(SYSTEM_TAXONOMY)) {
    const mod = (layer.modules as Record<string, any>)[moduleName];
    if (mod) {
      const incoming = CROSS_REFERENCES.filter(r => r.to === moduleName).map(r => `${r.from} (${r.relationship})`);
      const outgoing = CROSS_REFERENCES.filter(r => r.from === moduleName).map(r => `${r.to} (${r.relationship})`);
      return { name: moduleName, layer: layerName, level: layer.level, role: mod.role, provides: mod.provides, consumes: mod.consumes, incomingRefs: incoming, outgoingRefs: outgoing };
    }
  }
  return null;
}

export function getAllModules(): ModuleInfo[] {
  const modules: ModuleInfo[] = [];
  for (const [layerName, layer] of Object.entries(SYSTEM_TAXONOMY)) {
    for (const [name, mod] of Object.entries(layer.modules as Record<string, any>)) {
      const incoming = CROSS_REFERENCES.filter(r => r.to === name).map(r => `${r.from} (${r.relationship})`);
      const outgoing = CROSS_REFERENCES.filter(r => r.from === name).map(r => `${r.to} (${r.relationship})`);
      modules.push({ name, layer: layerName, level: layer.level, role: mod.role, provides: mod.provides, consumes: mod.consumes, incomingRefs: incoming, outgoingRefs: outgoing });
    }
  }
  return modules;
}

// 교차참조 밀도 계산 (상호운용성 지표)
export function calculateInteroperability(): {
  totalModules: number;
  totalRefs: number;
  avgRefsPerModule: number;
  isolatedModules: string[];
  densityScore: number;  // 0-100
  selfImprovementLoops: number;
} {
  const allMods = getAllModules();
  const connected = new Set<string>();
  let selfImproveLoops = 0;

  for (const ref of CROSS_REFERENCES) {
    connected.add(ref.from);
    connected.add(ref.to);
    if (ref.relationship === 'improves') selfImproveLoops++;
  }

  const isolated = allMods.filter(m => !connected.has(m.name)).map(m => m.name);
  const maxRefs = allMods.length * (allMods.length - 1);
  const density = Math.round((CROSS_REFERENCES.length / maxRefs) * 100 * 10) / 10;

  return {
    totalModules: allMods.length,
    totalRefs: CROSS_REFERENCES.length,
    avgRefsPerModule: Math.round((CROSS_REFERENCES.length * 2 / allMods.length) * 10) / 10,
    isolatedModules: isolated,
    densityScore: density,
    selfImprovementLoops: selfImproveLoops,
  };
}

// 자기개선 사이클: 피드백 루프 실행
export function runSelfImprovementCycle(): {
  cycle: number;
  improvements: { module: string; metric: string; action: string }[];
} {
  const improvements: { module: string; metric: string; action: string }[] = [];

  // L3→L0 피드백 루프에서 개선점 추출
  const feedbackRefs = CROSS_REFERENCES.filter(r => r.relationship === 'improves');
  for (const ref of feedbackRefs) {
    improvements.push({
      module: ref.from,
      metric: ref.dataFlow.split('→')[0].trim(),
      action: `${ref.from}의 ${ref.dataFlow.split('→')[0].trim()}를 ${ref.to}에 피드백하여 개선`,
    });
  }

  return { cycle: Date.now(), improvements };
}

// 경로 탐색: 모듈 A에서 모듈 B까지의 데이터 흐름 경로
export function findDataPath(from: string, to: string, maxDepth: number = 5): string[][] {
  const paths: string[][] = [];

  function dfs(current: string, target: string, path: string[], depth: number) {
    if (depth > maxDepth) return;
    if (current === target) { paths.push([...path]); return; }
    for (const ref of CROSS_REFERENCES.filter(r => r.from === current)) {
      if (!path.includes(ref.to)) {
        path.push(ref.to);
        dfs(ref.to, target, path, depth + 1);
        path.pop();
      }
    }
  }

  dfs(from, to, [from], 0);
  return paths;
}

export const CROSS_REFERENCE_VERSION = '1.0';
