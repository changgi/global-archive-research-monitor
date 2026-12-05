/**
 * auto-publish 스킬 진입점 — 수집 데이터를 배포 가능한 스킬 패키지로 발행한다.
 */
import { publishAllSkills, type PublishableSkill } from '../skill-publisher.js';

export type PublishAction = 'publish';

export interface PublishInput {
  action: PublishAction;
  facts?: unknown[];
  trends?: unknown[];
}

export interface PublishOutput {
  action: PublishAction;
  skills: PublishableSkill[];
  publishedAt: string;
}

export async function execute(input: PublishInput): Promise<PublishOutput> {
  if (input.action !== 'publish') {
    throw new Error(`알 수 없는 auto-publish 액션: ${String(input.action)}`);
  }
  const skills = publishAllSkills({
    facts: Array.isArray(input.facts) ? input.facts : [],
    trends: Array.isArray(input.trends) ? input.trends : [],
  } as unknown as Parameters<typeof publishAllSkills>[0]);
  return { action: 'publish', skills, publishedAt: new Date().toISOString() };
}
