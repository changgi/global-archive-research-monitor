/**
 * gstack 스킬 진입점 — 가상 개발팀 액션을 하나의 execute()로 노출한다.
 * 구현은 상위 디렉터리의 모듈을 그대로 사용한다.
 */
import { runOfficeHours } from '../office-hours.js';
import { reviewPlan, type ScopeMode } from '../plan-review.js';
import { runQA, type QATier } from '../qa-system.js';
import { runSecurityAudit } from '../cso-security.js';
import { prepareShip, type ShipConfig } from '../ship-deploy.js';
import { generateRetro } from '../retro-analyst.js';
import { INITIAL_LEARNINGS } from '../learn-system.js';
import { createRalplan, getRalplanReport } from '../ralplan-consensus.js';

export type GstackAction =
  | 'office-hours'
  | 'plan-review'
  | 'qa'
  | 'security'
  | 'ship'
  | 'retro'
  | 'learn'
  | 'ralplan';

export interface GstackInput {
  action: GstackAction;
  idea?: string;
  plan?: string;
  url?: string;
  task?: string;
  period?: string;
  mode?: string;
  tier?: QATier;
  config?: ShipConfig;
}

export async function execute(input: GstackInput): Promise<unknown> {
  switch (input.action) {
    case 'office-hours':
      return runOfficeHours(input.idea ?? '', (input.mode as 'startup' | 'builder' | 'records') || 'builder');

    case 'plan-review':
      return reviewPlan(input.plan ?? '', (input.mode as ScopeMode) || 'hold-scope');

    case 'qa':
      return runQA(input.url ?? '', input.tier || 'standard');

    case 'security':
      return runSecurityAudit(input.mode === 'comprehensive' ? 'comprehensive' : 'daily');

    case 'ship':
      return prepareShip(input.config);

    case 'retro':
      return generateRetro(input.period || 'this-week');

    case 'learn':
      return { seeded: INITIAL_LEARNINGS.length, learnings: INITIAL_LEARNINGS };

    case 'ralplan': {
      const state = createRalplan(input.task ?? '');
      return { state, report: getRalplanReport(state) };
    }

    default:
      throw new Error(`알 수 없는 gstack 액션: ${String(input.action)}`);
  }
}
