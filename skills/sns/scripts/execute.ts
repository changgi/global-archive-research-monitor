/**
 * sns 스킬 진입점 — 캐러셀·스레드 생성을 execute()로 노출한다.
 */
import { generateCarousel, generateThread, type SNSContent } from '../content-generator.js';

export type SnsAction = 'carousel' | 'thread';

export interface SnsInput {
  action: SnsAction;
  topic: string;
  points: string[];
  style?: 'dark' | 'light';
}

export async function execute(input: SnsInput): Promise<SNSContent> {
  const points = Array.isArray(input.points) ? input.points : [];
  switch (input.action) {
    case 'carousel':
      return generateCarousel(input.topic, points, input.style || 'dark');
    case 'thread':
      return generateThread(input.topic, points);
    default:
      throw new Error(`알 수 없는 sns 액션: ${String(input.action)}`);
  }
}
