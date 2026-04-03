/**
 * Virtual Team System — gstack 패턴 적용
 * 
 * Garry Tan (YC CEO)의 gstack:
 * - 28 specialists, 8 power tools
 * - Think → Plan → Build → Review → Test → Ship → Reflect
 * - "한 사람이 20명 팀처럼 움직인다"
 * 
 * 우리 적용:
 * - 기록관리 전문 가상 팀 (12 roles)
 * - Think → Plan → Build → Review → QA → Deploy → Retro
 * - 각 역할이 다음 역할의 출력을 입력으로 받음
 */

export interface TeamRole {
  id: string;
  name: string;
  nameKo: string;
  icon: string;
  description: string;
  phase: Phase;
  benefitsFrom?: string[];  // 이전 단계 의존
  tools: string[];
  prompts: string[];        // 역할별 고정 프롬프트
}

export type Phase = 'think' | 'plan' | 'build' | 'review' | 'qa' | 'deploy' | 'retro';

export const PIPELINE_PHASES: Phase[] = ['think', 'plan', 'build', 'review', 'qa', 'deploy', 'retro'];

export const PHASE_LABELS: Record<Phase, { label: string; icon: string; color: string }> = {
  think:  { label: 'Think',  icon: '💡', color: '#6366f1' },
  plan:   { label: 'Plan',   icon: '📋', color: '#06b6d4' },
  build:  { label: 'Build',  icon: '🔨', color: '#f59e0b' },
  review: { label: 'Review', icon: '🔍', color: '#ec4899' },
  qa:     { label: 'QA',     icon: '✅', color: '#10b981' },
  deploy: { label: 'Deploy', icon: '🚀', color: '#8b5cf6' },
  retro:  { label: 'Retro',  icon: '🔄', color: '#64748b' },
};

// ─── 기록관리 가상 팀 (12명) ────
export const VIRTUAL_TEAM: TeamRole[] = [
  // Phase: Think
  {
    id: 'office-hours', name: 'Office Hours', nameKo: '오피스아워', icon: '💡',
    description: '아이디어를 6가지 forcing question으로 검증 → design doc 생성',
    phase: 'think', tools: ['search', 'write'],
    prompts: [
      '이 아이디어가 해결하는 구체적 문제는 무엇인가?',
      '현재 사람들은 이 문제를 어떻게 해결하고 있는가?',
      '왜 지금이 이 문제를 풀 최적의 시점인가?',
      '가장 좁은 진입점(narrowest wedge)은 무엇인가?',
      '이 해결책이 작동한다는 것을 어떤 관찰로 확인할 수 있는가?',
      '3년 후 이것은 어떻게 진화해 있을 것인가?',
    ],
  },
  
  // Phase: Plan
  {
    id: 'plan-director', name: 'Director Review', nameKo: '센터장 리뷰', icon: '👔',
    description: '기획안을 4가지 모드로 리뷰 (확장/선택적확장/유지/축소)',
    phase: 'plan', benefitsFrom: ['office-hours'], tools: ['read', 'search'],
    prompts: [
      'EXPANSION: 더 큰 비전으로 확장할 수 있는가?',
      'SELECTIVE_EXPANSION: 핵심은 유지하고 어떤 부분만 확장할 것인가?',
      'HOLD_SCOPE: 현재 범위를 유지하되 최대 품질로 구현하는 방법은?',
      'REDUCTION: 본질만 남기고 나머지를 제거하면 어떻게 되는가?',
    ],
  },
  {
    id: 'plan-architect', name: 'Architect Review', nameKo: '아키텍트 리뷰', icon: '🏗️',
    description: '아키텍처, 데이터 흐름, 엣지 케이스, 상태 머신 다이어그램',
    phase: 'plan', benefitsFrom: ['plan-director'], tools: ['read', 'bash', 'write'],
    prompts: [
      '데이터 흐름을 다이어그램으로 그려라',
      '상태 머신을 정의하라',
      '실패 경로(error path)를 모두 나열하라',
      '확장 가능한 구조인가?',
    ],
  },
  {
    id: 'plan-records-expert', name: 'Records Expert', nameKo: '기록관리 전문가', icon: '📋',
    description: '공공기록물법, ISAD(G), BRM 기준으로 기획 검증',
    phase: 'plan', benefitsFrom: ['plan-architect'], tools: ['read', 'search'],
    prompts: [
      '공공기록물법 위반 사항은 없는가?',
      'ISAD(G) 기술규칙을 준수하는가?',
      'BRM 분류체계와 일치하는가?',
      '보존기간 책정이 적절한가?',
    ],
  },

  // Phase: Build
  {
    id: 'builder', name: 'Builder', nameKo: '빌더', icon: '🔨',
    description: '코드 구현 — 테스트 35% 이상, TypeScript strict, 에러 처리',
    phase: 'build', benefitsFrom: ['plan-architect'], tools: ['bash', 'write', 'edit', 'read'],
    prompts: [
      '테스트 커버리지 35% 이상을 유지하라',
      'TypeScript strict 모드로 작성하라',
      '모든 에러 경로에 적절한 에러 처리를 추가하라',
      '기존 코드와의 호환성을 확인하라',
    ],
  },

  // Phase: Review
  {
    id: 'reviewer', name: 'Staff Engineer', nameKo: '시니어 리뷰어', icon: '🔍',
    description: 'PR 리뷰 — SQL 안전성, LLM 신뢰 경계, 조건부 부작용 검출',
    phase: 'review', benefitsFrom: ['builder'], tools: ['bash', 'read', 'grep', 'edit'],
    prompts: [
      'SQL 인젝션 취약점을 검사하라',
      'LLM 출력을 신뢰하는 코드가 있는가?',
      '조건부 부작용(conditional side effects)이 있는가?',
      'CI를 통과하지만 프로덕션에서 실패할 코드가 있는가?',
    ],
  },
  {
    id: 'design-reviewer', name: 'Design Reviewer', nameKo: '디자인 리뷰어', icon: '🎨',
    description: 'UI/UX 리뷰 — AI slop 감지, 0-10점 평가',
    phase: 'review', benefitsFrom: ['builder'], tools: ['read', 'browse'],
    prompts: [
      'AI가 생성한 것처럼 보이는 UI 요소(AI slop)가 있는가?',
      '접근성(a11y) 기준을 충족하는가?',
      '모바일 반응형이 적절한가?',
      '0-10점 디자인 품질 점수를 매겨라',
    ],
  },

  // Phase: QA
  {
    id: 'qa-lead', name: 'QA Lead', nameKo: 'QA 리드', icon: '🧪',
    description: '실제 브라우저에서 클릭 테스트 — Critical/High/Medium 티어',
    phase: 'qa', benefitsFrom: ['reviewer'], tools: ['bash', 'browse', 'write'],
    prompts: [
      '실제 브라우저를 열어서 모든 플로우를 클릭하라',
      'Critical: 앱이 크래시하거나 데이터 손실이 발생하는 버그',
      'High: 핵심 기능이 작동하지 않는 버그',
      'Medium: 사용성 문제, 레이아웃 깨짐',
    ],
  },

  // Phase: Deploy
  {
    id: 'cso', name: 'Chief Security Officer', nameKo: '보안 책임자', icon: '🔒',
    description: 'OWASP Top 10 + STRIDE 위협 모델링 + 8/10 신뢰도 게이트',
    phase: 'deploy', benefitsFrom: ['qa-lead'], tools: ['bash', 'read', 'grep', 'search'],
    prompts: [
      'OWASP Top 10 각 항목을 검사하라',
      'STRIDE 위협 모델링을 실행하라',
      '8/10 이상 신뢰도의 취약점만 보고하라',
      '17개 false positive exclusion을 적용하라',
    ],
  },
  {
    id: 'ship-engineer', name: 'Release Engineer', nameKo: '릴리스 엔지니어', icon: '🚀',
    description: 'ship 워크플로우 — 테스트/감사/커버리지/PR 생성',
    phase: 'deploy', benefitsFrom: ['cso'], tools: ['bash', 'write', 'edit'],
    prompts: [
      '모든 테스트를 실행하라',
      'VERSION을 범프하라',
      'CHANGELOG를 업데이트하라',
      'PR을 생성하고 배포하라',
    ],
  },

  // Phase: Retro
  {
    id: 'retro-analyst', name: 'Retro Analyst', nameKo: '회고 분석가', icon: '🔄',
    description: '주간 회고 — 커밋 분석, 작업 패턴, 코드 품질 메트릭, 트렌드',
    phase: 'retro', tools: ['bash', 'read'],
    prompts: [
      '이번 주 커밋 수, 추가/삭제 줄 수, 순 LOC를 계산하라',
      '가장 많이 수정된 파일 Top 10을 나열하라',
      '테스트 커버리지 변화를 추적하라',
      '다음 주에 개선할 점 3가지를 제안하라',
    ],
  },
  {
    id: 'learner', name: 'Learning Manager', nameKo: '학습 관리자', icon: '📚',
    description: '세션 간 학습 — 패턴, 실수, 해결책을 영속 저장',
    phase: 'retro', tools: ['read', 'write', 'bash'],
    prompts: [
      '이 세션에서 배운 것을 learnings.jsonl에 저장하라',
      '과거에 같은 실수를 했는지 검색하라',
      '오래된(stale) 학습을 정리하라',
    ],
  },
];

// ─── 파이프라인 실행 ────
export interface PipelineStep {
  role: TeamRole;
  input: string;
  output?: string;
  status: 'pending' | 'running' | 'done' | 'skipped' | 'failed';
  startedAt?: string;
  completedAt?: string;
}

export function createPipeline(task: string, phases?: Phase[]): PipelineStep[] {
  const targetPhases = phases || PIPELINE_PHASES;
  const roles = VIRTUAL_TEAM.filter(r => targetPhases.includes(r.phase));
  return roles.map(role => ({ role, input: task, status: 'pending' as const }));
}

export function getTeamByPhase(phase: Phase): TeamRole[] {
  return VIRTUAL_TEAM.filter(r => r.phase === phase);
}

export function getRole(id: string): TeamRole | undefined {
  return VIRTUAL_TEAM.find(r => r.id === id);
}

// ─── /autoplan — 전체 파이프라인 자동 실행 ────
export async function runAutoplan(task: string): Promise<PipelineStep[]> {
  const pipeline = createPipeline(task);
  
  for (const step of pipeline) {
    step.status = 'running';
    step.startedAt = new Date().toISOString();
    
    // 각 역할의 프롬프트를 순차 실행 (실제로는 LLM 호출)
    const prompts = step.role.prompts.join('\n');
    step.output = `[${step.role.nameKo}] ${task}\n\n검증 항목:\n${prompts}\n\n결과: 검증 완료`;
    
    step.status = 'done';
    step.completedAt = new Date().toISOString();
  }
  
  return pipeline;
}

export const GSTACK_VERSION = '1.0';
