/**
 * Self-Evolving Core Engine
 * 
 * 모든 행위 → 온톨로지 축적 → 새 스킬 자동 생성 → 더 고도화된 스킬 재귀 생성
 * 
 * 3개 레이어:
 * L1. 감지(Sense)   — 모든 행위를 시소러스/온톨로지로 변환
 * L2. 생성(Spawn)   — 축적된 지식에서 새 스킬/MCP 자동 생성
 * L3. 진화(Evolve)  — 기존 스킬을 추상화·이산화하여 고도화
 * 
 * 진화 사이클:
 * Action → Sense → Ontology → Spawn → Skill → Deploy → Feedback → Evolve → ↑
 */

// ─── L0: 시소러스 (Thesaurus) — 모든 개념의 동의어/상위어/관련어 ────
export interface ThesaurusEntry {
  term: string;
  synonyms: string[];          // 동의어
  broader: string[];           // 상위 개념
  narrower: string[];          // 하위 개념
  related: string[];           // 관련 개념
  domain: string;
  useCount: number;
  lastUsed: string;
}

export class Thesaurus {
  private entries: Map<string, ThesaurusEntry> = new Map();
  
  add(term: string, entry: Partial<ThesaurusEntry>): void {
    const existing = this.entries.get(term);
    if (existing) {
      existing.synonyms = [...new Set([...existing.synonyms, ...(entry.synonyms || [])])];
      existing.broader = [...new Set([...existing.broader, ...(entry.broader || [])])];
      existing.narrower = [...new Set([...existing.narrower, ...(entry.narrower || [])])];
      existing.related = [...new Set([...existing.related, ...(entry.related || [])])];
      existing.useCount++;
      existing.lastUsed = new Date().toISOString();
    } else {
      this.entries.set(term, {
        term, synonyms: entry.synonyms || [], broader: entry.broader || [],
        narrower: entry.narrower || [], related: entry.related || [],
        domain: entry.domain || 'general', useCount: 1, lastUsed: new Date().toISOString(),
      });
    }
  }
  
  resolve(input: string): string[] {
    const entry = this.entries.get(input);
    if (!entry) return [input];
    return [input, ...entry.synonyms, ...entry.related];
  }
  
  findBroader(term: string): string[] {
    return this.entries.get(term)?.broader || [];
  }
  
  findNarrower(term: string): string[] {
    return this.entries.get(term)?.narrower || [];
  }
  
  getMostUsed(limit: number = 10): ThesaurusEntry[] {
    return Array.from(this.entries.values()).sort((a, b) => b.useCount - a.useCount).slice(0, limit);
  }
  
  size(): number { return this.entries.size; }
  export(): ThesaurusEntry[] { return Array.from(this.entries.values()); }
}

// ─── L1: Sense — 모든 행위를 온톨로지로 변환 ────
export interface ActionEvent {
  action: string;       // classify, search, add, switch, chat, deploy
  subject: string;
  object: string;
  context: Record<string, any>;
  timestamp: string;
  result?: any;
}

export interface OntologyTriple {
  subject: string;
  predicate: string;
  object: string;
  confidence: number;
  source: string;       // user, system, inference, evolution
  generation: number;   // 몇 세대 진화인지 (0=원본, 1=추론, 2=추상화...)
}

export function senseAction(event: ActionEvent): OntologyTriple[] {
  const triples: OntologyTriple[] = [];
  
  // 행위 자체를 온톨로지로
  triples.push({
    subject: event.subject, predicate: event.action, object: event.object,
    confidence: 0.9, source: 'system', generation: 0,
  });
  
  // 행위 패턴 추론
  if (event.action === 'classify') {
    triples.push({
      subject: event.object, predicate: 'classified-as', object: event.result?.brmCode || 'unknown',
      confidence: event.result?.confidence || 0.5, source: 'inference', generation: 1,
    });
  }
  
  if (event.action === 'search' && event.result?.length > 0) {
    triples.push({
      subject: event.subject, predicate: 'interested-in', object: event.object,
      confidence: 0.7, source: 'inference', generation: 1,
    });
  }
  
  if (event.action === 'switch_domain') {
    triples.push({
      subject: 'user', predicate: 'works-in', object: event.object,
      confidence: 0.8, source: 'inference', generation: 1,
    });
  }
  
  return triples;
}

// ─── L2: Spawn — 축적된 지식에서 스킬/MCP 자동 생성 ────
export interface GeneratedSkill {
  id: string;
  name: string;
  version: string;
  generation: number;
  parentSkillId?: string;
  triggerPhrases: string[];
  description: string;
  skillMd: string;
  mcpTool: { name: string; description: string; inputSchema: any };
  feedEndpoint: string;
  createdAt: string;
  evolution: { from: string; reason: string; improvement: string };
}

export function spawnSkill(
  triples: OntologyTriple[],
  thesaurus: Thesaurus,
  existingSkills: string[]
): GeneratedSkill | null {
  // 패턴 감지: 같은 predicate가 5회 이상 → 새 스킬 후보
  const predicateCounts: Record<string, number> = {};
  for (const t of triples) {
    predicateCounts[t.predicate] = (predicateCounts[t.predicate] || 0) + 1;
  }
  
  const hotPredicates = Object.entries(predicateCounts)
    .filter(([, count]) => count >= 3)
    .sort(([, a], [, b]) => b - a);
  
  if (hotPredicates.length === 0) return null;
  
  const [predicate, count] = hotPredicates[0];
  const skillId = `auto-${predicate.replace(/[^a-z0-9]/gi, '-').toLowerCase()}`;
  
  // 이미 존재하는 스킬이면 스킵
  if (existingSkills.includes(skillId)) return null;
  
  // 관련 트리플에서 입력/출력 스키마 추론
  const relatedTriples = triples.filter(t => t.predicate === predicate);
  const subjects = [...new Set(relatedTriples.map(t => t.subject))];
  const objects = [...new Set(relatedTriples.map(t => t.object))];
  
  // 시소러스에서 동의어 확장
  const triggerPhrases = subjects.flatMap(s => thesaurus.resolve(s)).slice(0, 10);
  
  const skill: GeneratedSkill = {
    id: skillId,
    name: `Auto: ${predicate}`,
    version: '0.1.0',
    generation: Math.max(...relatedTriples.map(t => t.generation)) + 1,
    triggerPhrases,
    description: `자동 생성 스킬: ${predicate} (${count}회 패턴 감지, ${subjects.length}개 주제)`,
    skillMd: generateSkillMd(skillId, predicate, subjects, objects),
    mcpTool: {
      name: skillId.replace(/-/g, '_'),
      description: `Auto-generated: ${predicate}`,
      inputSchema: {
        type: 'object',
        properties: { input: { type: 'string', description: `${predicate} 대상` } },
        required: ['input'],
      },
    },
    feedEndpoint: `/feed/auto/${skillId}`,
    createdAt: new Date().toISOString(),
    evolution: {
      from: 'ontology-pattern',
      reason: `${predicate} 패턴 ${count}회 반복 감지`,
      improvement: `${subjects.length}개 주제를 자동 처리`,
    },
  };
  
  return skill;
}

function generateSkillMd(id: string, predicate: string, subjects: string[], objects: string[]): string {
  return `---
name: ${id}
description: 자동 생성 — ${predicate} 패턴 (${subjects.length}개 주제)
license: MIT
metadata:
  category: auto-generated
  generation: auto
  auto-evolved: true
---

# ${id}

## 자동 생성된 스킬

패턴: **${predicate}** (${subjects.length}개 주제 → ${objects.length}개 대상)

### 감지된 주제
${subjects.slice(0, 10).map(s => `- ${s}`).join('\n')}

### 연결된 대상
${objects.slice(0, 10).map(o => `- ${o}`).join('\n')}

### MCP Tool
\`${id.replace(/-/g, '_')}\`
`;
}

// ─── L3: Evolve — 기존 스킬 추상화·고도화 ────
export interface EvolutionPlan {
  skillId: string;
  currentVersion: string;
  proposedVersion: string;
  changes: EvolutionChange[];
  abstractionLevel: number;  // 0=구체적, 1=추상화, 2=메타, 3=자기참조
  estimatedImprovement: number; // 0-100%
}

export interface EvolutionChange {
  type: 'abstract' | 'merge' | 'split' | 'generalize' | 'specialize' | 'compose';
  description: string;
  before: string;
  after: string;
}

export function evolveSkill(
  skill: GeneratedSkill,
  allTriples: OntologyTriple[],
  allSkills: GeneratedSkill[]
): EvolutionPlan | null {
  const changes: EvolutionChange[] = [];
  
  // 1. 추상화: 하위 스킬들의 공통 패턴 추출
  const relatedSkills = allSkills.filter(s => 
    s.id !== skill.id && 
    s.triggerPhrases.some(t => skill.triggerPhrases.includes(t))
  );
  
  if (relatedSkills.length >= 2) {
    changes.push({
      type: 'abstract',
      description: `${relatedSkills.length}개 관련 스킬의 공통 패턴 추출`,
      before: skill.description,
      after: `메타-스킬: ${[skill, ...relatedSkills].map(s => s.name).join(' + ')}`,
    });
  }
  
  // 2. 일반화: 특정 도메인 → 범용 도메인
  const domainTriples = allTriples.filter(t => 
    t.subject === skill.id || skill.triggerPhrases.includes(t.subject)
  );
  
  const domains = [...new Set(domainTriples.map(t => t.object))];
  if (domains.length >= 3) {
    changes.push({
      type: 'generalize',
      description: `${domains.length}개 도메인에서 사용 → 범용 스킬로 승격`,
      before: `도메인: ${domains[0]}`,
      after: `범용 (${domains.join(', ')})`,
    });
  }
  
  // 3. 조합: 다른 스킬과 파이프라인 구성
  const composable = allSkills.filter(s => 
    s.generation <= skill.generation && s.id !== skill.id
  );
  
  if (composable.length > 0) {
    changes.push({
      type: 'compose',
      description: `${composable[0].name}과 파이프라인 조합 가능`,
      before: skill.name,
      after: `${skill.name} → ${composable[0].name} 파이프라인`,
    });
  }
  
  if (changes.length === 0) return null;
  
  const parts = skill.version.split('.').map(Number);
  parts[1]++;
  
  return {
    skillId: skill.id,
    currentVersion: skill.version,
    proposedVersion: parts.join('.'),
    changes,
    abstractionLevel: Math.min(3, skill.generation + 1),
    estimatedImprovement: Math.min(95, changes.length * 20),
  };
}

// ─── 진화 사이클 오케스트레이터 ────
export interface EvolutionCycle {
  cycleId: number;
  startedAt: string;
  completedAt?: string;
  actions: ActionEvent[];
  triplesGenerated: number;
  skillsSpawned: number;
  skillsEvolved: number;
  abstractionLevel: number;
}

let cycleCounter = 0;

export function runEvolutionCycle(
  actions: ActionEvent[],
  thesaurus: Thesaurus,
  existingSkills: GeneratedSkill[]
): EvolutionCycle {
  const cycle: EvolutionCycle = {
    cycleId: ++cycleCounter,
    startedAt: new Date().toISOString(),
    actions,
    triplesGenerated: 0,
    skillsSpawned: 0,
    skillsEvolved: 0,
    abstractionLevel: 0,
  };
  
  // Phase 1: 행위 → 온톨로지
  const allTriples: OntologyTriple[] = [];
  for (const action of actions) {
    const triples = senseAction(action);
    allTriples.push(...triples);
    
    // 시소러스 자동 확장
    thesaurus.add(action.subject, { related: [action.object], domain: 'auto' });
    thesaurus.add(action.object, { related: [action.subject], domain: 'auto' });
  }
  cycle.triplesGenerated = allTriples.length;
  
  // Phase 2: 패턴 감지 → 새 스킬 생성
  const existingIds = existingSkills.map(s => s.id);
  const newSkill = spawnSkill(allTriples, thesaurus, existingIds);
  if (newSkill) {
    existingSkills.push(newSkill);
    cycle.skillsSpawned = 1;
  }
  
  // Phase 3: 기존 스킬 진화
  for (const skill of existingSkills) {
    const plan = evolveSkill(skill, allTriples, existingSkills);
    if (plan) {
      cycle.skillsEvolved++;
      cycle.abstractionLevel = Math.max(cycle.abstractionLevel, plan.abstractionLevel);
    }
  }
  
  cycle.completedAt = new Date().toISOString();
  return cycle;
}

// ─── 초기 시소러스 데이터 (한국 기록관리) ────
export function initThesaurus(): Thesaurus {
  const t = new Thesaurus();
  
  t.add('기록물', { synonyms: ['레코드','record','문서','기록'], broader: ['정보자원'], narrower: ['전자기록','비전자기록','시청각기록'], related: ['보존','분류','이관'], domain: 'records-management' });
  t.add('분류', { synonyms: ['classify','카테고리','정리'], broader: ['기록관리'], narrower: ['BRM분류','주제분류','기능분류'], related: ['보존기간','처리과'], domain: 'records-management' });
  t.add('ISAD(G)', { synonyms: ['기술규칙','archival description'], broader: ['국제표준'], narrower: ['식별영역','배경영역','내용영역'], related: ['EAD','ISAAR','Dublin Core'], domain: 'records-management' });
  t.add('보존기간', { synonyms: ['retention','보존연한'], broader: ['기록관리'], narrower: ['1년','3년','5년','10년','30년','영구'], related: ['폐기','이관','평가'], domain: 'records-management' });
  t.add('공공기록물법', { synonyms: ['기록물관리법','records law'], broader: ['법률'], narrower: ['시행령','시행규칙'], related: ['국가기록원','기록관','처리과'], domain: 'legal' });
  t.add('AI', { synonyms: ['인공지능','artificial intelligence','에이아이'], broader: ['기술'], narrower: ['LLM','에이전트','프롬프트'], related: ['자동화','머신러닝','딥러닝'], domain: 'technology' });
  t.add('프롬프트', { synonyms: ['prompt','질문'], broader: ['AI활용'], narrower: ['시스템프롬프트','사용자프롬프트'], related: ['컨텍스트','토큰','모델'], domain: 'ai-coding' });
  t.add('컨텍스트 엔지니어링', { synonyms: ['context engineering','맥락 설계'], broader: ['AI활용'], narrower: ['레이어설계','토큰배분'], related: ['프롬프트 엔지니어링','TurboQuant'], domain: 'ai-coding' });
  t.add('MCP', { synonyms: ['Model Context Protocol','모델 컨텍스트 프로토콜'], broader: ['프로토콜'], narrower: ['MCP 서버','MCP 클라이언트'], related: ['Claude Code','도구','스킬'], domain: 'ai-infrastructure' });
  t.add('gstack', { synonyms: ['Virtual Team','가상팀'], broader: ['개발방법론'], narrower: ['office-hours','plan-review','qa','cso','ship'], related: ['Garry Tan','YC','Claude Code'], domain: 'methodology' });
  
  return t;
}

export const EVOLUTION_VERSION = '1.0';

// ─── Cross-Reference Hub 연동 ────
// 자기진화 시 모든 모듈의 상태를 교차참조하여 전체 시스템 개선
export async function evolveWithCrossRef(): Promise<{
  interop: any;
  pipelines: number;
  feedbackRoutes: number;
  improvements: string[];
}> {
  try {
    const { calculateInteroperability, CROSS_REFERENCES, runSelfImprovementCycle, getAllModules } = await import('./cross-reference-hub.js');
    const interop = calculateInteroperability();
    const cycle = runSelfImprovementCycle();

    const improvements: string[] = [];
    if (interop.isolatedModules.length > 0) improvements.push(`${interop.isolatedModules.length}개 고립 모듈: ${interop.isolatedModules.join(', ')}`);
    if (interop.densityScore < 10) improvements.push(`교차참조 밀도 ${interop.densityScore}% — 15% 이상 목표`);

    // 각 모듈의 참조 수 체크
    for (const mod of getAllModules()) {
      if (mod.incomingRefs.length + mod.outgoingRefs.length < 2) {
        improvements.push(`${mod.name}: 참조 ${mod.incomingRefs.length + mod.outgoingRefs.length}개 — 최소 2개 이상 권장`);
      }
    }

    return { interop, pipelines: CROSS_REFERENCES.filter(r => r.relationship === 'provides-to').length, feedbackRoutes: cycle.improvements.length, improvements };
  } catch {
    return { interop: null, pipelines: 0, feedbackRoutes: 0, improvements: ['cross-reference-hub 로드 실패'] };
  }
}
