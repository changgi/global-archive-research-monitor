/**
 * MetaOntology OS — OpenCrab에서 이식
 *
 * "충분히 진화한 AI 시스템은 결국 온톨로지 구조로 수렴한다" (Carcinization)
 *
 * 9 Spaces:
 * 1. subject — 행위자 (User, Team, Agent)
 * 2. resource — 대상 (Record, Document, Dataset)
 * 3. evidence — 증거 (TextUnit, LogEntry)
 * 4. concept — 개념 (Entity, Concept, Topic)
 * 5. claim — 주장 (Claim, Covariate)
 * 6. community — 커뮤니티 (Community, CommunityReport)
 * 7. outcome — 결과 (Outcome, KPI, Risk)
 * 8. lever — 레버 (조정 변수)
 * 9. policy — 정책 (Policy, Sensitivity, ApprovalRule)
 *
 * 우리 시스템 적용:
 * - ontology_facts를 9 Spaces로 분류
 * - MetaEdge 관계 문법으로 관계 유효성 검증
 * - 기록관리 도메인 특화 Space 매핑
 */

export interface MetaSpace {
  name: string;
  description: string;
  nodeTypes: string[];
  recordsAIMapping: string;  // 우리 시스템에서의 대응
}

export const META_SPACES: MetaSpace[] = [
  { name: 'subject', description: '행위자 — 의도와 권한을 가진 주체', nodeTypes: ['User', 'Team', 'Org', 'Agent'], recordsAIMapping: '사용자, 기록관리전문요원, AI 에이전트' },
  { name: 'resource', description: '대상 — 행위자가 작용하는 인공물', nodeTypes: ['Record', 'Document', 'File', 'Dataset', 'Tool', 'API'], recordsAIMapping: '기록물, 문서, 데이터세트' },
  { name: 'evidence', description: '증거 — 원시 관찰, 로그, 실증 기록', nodeTypes: ['TextUnit', 'LogEntry', 'Evidence'], recordsAIMapping: '활동로그, 수집데이터, 행위기록' },
  { name: 'concept', description: '개념 — 추상 지식: 엔티티, 범주, 주제', nodeTypes: ['Entity', 'Concept', 'Topic', 'Class'], recordsAIMapping: '온톨로지 팩트, 시소러스 용어, BRM 분류' },
  { name: 'claim', description: '주장 — 증거에서 도출된 단언', nodeTypes: ['Claim', 'Covariate'], recordsAIMapping: '분류 결과, 예측 결과, 평가 결과' },
  { name: 'community', description: '커뮤니티 — 관련 개념의 클러스터', nodeTypes: ['Community', 'CommunityReport'], recordsAIMapping: '도메인(8개), 태그 그룹' },
  { name: 'outcome', description: '결과 — 측정 가능한 성과/위험', nodeTypes: ['Outcome', 'KPI', 'Risk'], recordsAIMapping: '보존기간 만료, 시스템 통계, 트렌드' },
  { name: 'lever', description: '레버 — 결과에 영향을 주는 조정 변수', nodeTypes: ['Lever'], recordsAIMapping: '도메인 전환, 모델 선택, 보존기간 설정' },
  { name: 'policy', description: '정책 — 접근, 분류, 승인을 관장하는 규칙', nodeTypes: ['Policy', 'Sensitivity', 'ApprovalRule'], recordsAIMapping: '공공기록물법, RLS 정책, 보안 등급' },
];

// MetaEdge 관계 문법 — 어떤 Space 간에 어떤 관계가 유효한지
export const META_EDGES: { from: string; to: string; relations: string[] }[] = [
  { from: 'subject', to: 'resource', relations: ['owns', 'manages', 'can_view', 'can_edit', 'can_execute', 'can_approve'] },
  { from: 'resource', to: 'evidence', relations: ['contains', 'derived_from', 'logged_as'] },
  { from: 'evidence', to: 'concept', relations: ['mentions', 'describes', 'exemplifies'] },
  { from: 'evidence', to: 'claim', relations: ['supports', 'contradicts', 'timestamps'] },
  { from: 'concept', to: 'concept', relations: ['related_to', 'subclass_of', 'part_of', 'influences', 'depends_on'] },
  { from: 'concept', to: 'outcome', relations: ['contributes_to', 'constrains', 'predicts', 'degrades'] },
  { from: 'lever', to: 'outcome', relations: ['raises', 'lowers', 'stabilizes', 'optimizes'] },
  { from: 'lever', to: 'concept', relations: ['affects'] },
  { from: 'community', to: 'concept', relations: ['clusters', 'summarizes'] },
  { from: 'policy', to: 'resource', relations: ['protects', 'classifies', 'restricts'] },
  { from: 'policy', to: 'subject', relations: ['permits', 'denies', 'requires_approval'] },
];

// 온톨로지 팩트를 MetaSpace로 분류
export function classifyToSpace(fact: { subject: string; predicate: string; object: string; type: string }): string {
  const typeMap: Record<string, string> = {
    'person': 'subject', 'institution': 'subject', 'agent': 'subject',
    'record': 'resource', 'record-group': 'resource', 'system': 'resource',
    'log': 'evidence', 'observation': 'evidence',
    'concept': 'concept', 'technology': 'concept', 'standard': 'concept', 'technique': 'concept',
    'claim': 'claim', 'prediction': 'claim',
    'community': 'community', 'domain': 'community',
    'kpi': 'outcome', 'risk': 'outcome', 'event': 'outcome',
    'lever': 'lever', 'setting': 'lever',
    'policy': 'policy', 'law': 'policy', 'rule': 'policy',
  };
  return typeMap[fact.type] || 'concept';
}

// MetaEdge 관계 유효성 검증
export function validateRelation(fromSpace: string, toSpace: string, relation: string): boolean {
  const edge = META_EDGES.find(e => e.from === fromSpace && e.to === toSpace);
  return edge ? edge.relations.includes(relation) : false;
}

// MetaOntology 통계
export function getMetaStats(facts: { type: string }[]): Record<string, number> {
  const stats: Record<string, number> = {};
  for (const space of META_SPACES) stats[space.name] = 0;
  for (const fact of facts) {
    const space = classifyToSpace(fact as any);
    stats[space] = (stats[space] || 0) + 1;
  }
  return stats;
}

export const META_ONTOLOGY_VERSION = '1.0';
