/**
 * Ralplan Consensus Loop — oh-my-codex에서 이식
 *
 * oh-my-codex의 핵심 워크플로우:
 * $deep-interview → $ralplan → $ralph → $team
 *
 * Ralplan: 계획을 작성 → 아키텍트 리뷰 → 비평가 리뷰 → 합의될 때까지 반복
 * 최대 3회 반복 후 강제 승인 (무한루프 방지)
 */

export type RalplanPhase = 'draft' | 'architect-review' | 'critic-review' | 'complete' | 'cancelled';
export type ReviewVerdict = 'approve' | 'iterate' | 'reject';

export interface RalplanState {
  phase: RalplanPhase;
  iteration: number;
  maxIterations: number;
  task: string;
  drafts: { summary: string; planPath?: string }[];
  architectReviews: { verdict: ReviewVerdict; summary: string }[];
  criticReviews: { verdict: ReviewVerdict; summary: string }[];
}

export function createRalplan(task: string, maxIterations: number = 3): RalplanState {
  return { phase: 'draft', iteration: 0, maxIterations, task, drafts: [], architectReviews: [], criticReviews: [] };
}

export function advancePhase(state: RalplanState, input: { verdict?: ReviewVerdict; summary: string }): RalplanState {
  const next = { ...state };

  switch (state.phase) {
    case 'draft':
      next.drafts.push({ summary: input.summary });
      next.phase = 'architect-review';
      break;
    case 'architect-review':
      next.architectReviews.push({ verdict: input.verdict || 'iterate', summary: input.summary });
      if (input.verdict === 'approve') { next.phase = 'critic-review'; }
      else if (input.verdict === 'reject') { next.phase = 'cancelled'; }
      else { next.iteration++; next.phase = next.iteration >= next.maxIterations ? 'complete' : 'draft'; }
      break;
    case 'critic-review':
      next.criticReviews.push({ verdict: input.verdict || 'iterate', summary: input.summary });
      if (input.verdict === 'approve') { next.phase = 'complete'; }
      else if (input.verdict === 'reject') { next.iteration++; next.phase = next.iteration >= next.maxIterations ? 'complete' : 'draft'; }
      else { next.iteration++; next.phase = next.iteration >= next.maxIterations ? 'complete' : 'draft'; }
      break;
  }
  return next;
}

export function getRalplanReport(state: RalplanState): string {
  return `📋 Ralplan 상태: ${state.phase} (반복 ${state.iteration}/${state.maxIterations})
📝 초안: ${state.drafts.length}개
🏗️ 아키텍트 리뷰: ${state.architectReviews.length}개 (${state.architectReviews.filter(r => r.verdict === 'approve').length} 승인)
🔍 비평가 리뷰: ${state.criticReviews.length}개 (${state.criticReviews.filter(r => r.verdict === 'approve').length} 승인)`;
}
