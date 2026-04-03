/**
 * Agentic Workflow Engine — GitHub gh-aw 패턴 적용
 *
 * gh-aw 핵심: 자연어 Markdown → GitHub Actions YAML 컴파일
 * "What(무엇)만 선언, How(어떻게)는 AI가 결정"
 *
 * 3중 보안:
 * 1. Squid Proxy — 아웃바운드 화이트리스트
 * 2. API Proxy Sidecar — 키 격리
 * 3. Safe-outputs — 읽기 전용 기본, 제안서만 출력
 *
 * 우리 시스템 적용:
 * - 기록관리 자동화를 자연어로 선언
 * - "매일 아침 보존기간 만료 기록물을 확인하고 알림" → 자동 워크플로우
 */

export interface AgenticWorkflow {
  name: string;
  trigger: { type: 'schedule' | 'event' | 'manual'; cron?: string; event?: string };
  permissions: { [resource: string]: 'read' | 'write' };
  instruction: string;  // 자연어 지시
  compiled?: string;    // 컴파일된 실행 계획
}

export const PRESET_WORKFLOWS: AgenticWorkflow[] = [
  {
    name: '보존기간 만료 알림',
    trigger: { type: 'schedule', cron: '0 9 * * 1-5' },
    permissions: { records: 'read', notifications: 'write' },
    instruction: '매일 아침 9시에 보존기간이 180일 이내에 만료되는 기록물을 찾아서 목록을 생성하고, 담당자에게 알림을 보내세요.',
  },
  {
    name: '자동 분류 파이프라인',
    trigger: { type: 'event', event: 'record.created' },
    permissions: { records: 'read', classification: 'write' },
    instruction: '새 기록물이 등록되면 BRM 16대분류로 자동 분류하고, ISAD(G) 기술을 생성하고, 보존기간을 산정하세요.',
  },
  {
    name: '주간 온톨로지 보고서',
    trigger: { type: 'schedule', cron: '0 8 * * 1' },
    permissions: { facts: 'read', thesaurus: 'read' },
    instruction: '매주 월요일 아침에 지난 주 추가된 온톨로지 팩트 수, 시소러스 확장 현황, 진화 사이클 통계를 요약 보고서로 작성하세요.',
  },
  {
    name: 'AI 트렌드 일일 수집',
    trigger: { type: 'schedule', cron: '0 7 * * *' },
    permissions: { external: 'read', trends: 'write' },
    instruction: 'HN AI 뉴스와 AI 뭐슐랭 데이터를 수집하고, 전일 대비 변화를 분석하고, 급등/급락 도구에 대해 알림을 보내세요.',
  },
  {
    name: '보안 감사',
    trigger: { type: 'schedule', cron: '0 2 * * 0' },
    permissions: { system: 'read', security: 'write' },
    instruction: 'OWASP Top 10 + STRIDE 체크리스트로 시스템을 검사하고, CSO 보안 보고서를 생성하세요. 8/10 미만이면 긴급 알림.',
  },
];

// 자연어 → 실행 계획 컴파일
export function compileWorkflow(wf: AgenticWorkflow): string {
  const steps: string[] = [];
  const keywords = wf.instruction.toLowerCase();

  if (keywords.includes('보존기간') || keywords.includes('만료')) steps.push('retention-check → filter-expiring → generate-list → notify');
  if (keywords.includes('분류')) steps.push('extract-text → classify-brm → generate-isadg → calculate-retention → save');
  if (keywords.includes('온톨로지') || keywords.includes('보고서')) steps.push('query-facts → query-thesaurus → aggregate-stats → generate-report');
  if (keywords.includes('수집') || keywords.includes('트렌드')) steps.push('fetch-hn → fetch-whatchelin → compare-previous → detect-anomalies → save');
  if (keywords.includes('보안') || keywords.includes('감사')) steps.push('scan-owasp → scan-stride → calculate-score → generate-report → alert-if-low');

  wf.compiled = steps.join('\n');
  return wf.compiled || 'manual-execution-required';
}

// Safe-outputs: 읽기 전용 기본, 쓰기는 제안서만
export interface SafeOutput {
  action: 'create' | 'update' | 'delete' | 'notify';
  target: string;
  data: any;
  requiresApproval: boolean;
}

export function createSafeOutput(action: SafeOutput['action'], target: string, data: any): SafeOutput {
  return { action, target, data, requiresApproval: action !== 'notify' };
}

export const AGENTIC_WORKFLOW_VERSION = '1.0';
