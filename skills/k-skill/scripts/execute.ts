/**
 * k-skill 스킬 진입점 — 카탈로그 조회·카테고리 분류·트리거 매칭을 execute()로 노출한다.
 */
import { K_SKILLS, getByCategory, getStats, matchSkill, type KSkill } from '../k-skill-hub.js';

export type KSkillAction = 'stats' | 'catalog' | 'category' | 'match';

export interface KSkillInput {
  action: KSkillAction;
  category?: KSkill['category'];
  input?: string;
}

export interface KSkillOutput {
  action: KSkillAction;
  result: unknown;
}

export async function execute(input: KSkillInput): Promise<KSkillOutput> {
  switch (input.action) {
    case 'stats':
      return { action: 'stats', result: getStats() };
    case 'catalog':
      return { action: 'catalog', result: K_SKILLS };
    case 'category':
      if (!input.category) throw new Error('category 액션에는 category가 필요합니다.');
      return { action: 'category', result: getByCategory(input.category) };
    case 'match':
      return { action: 'match', result: matchSkill(input.input ?? '') };
    default:
      throw new Error(`알 수 없는 k-skill 액션: ${String(input.action)}`);
  }
}
