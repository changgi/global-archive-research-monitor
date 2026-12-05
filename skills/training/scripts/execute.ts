/**
 * training 스킬 진입점 — 교육과정 설계를 execute()로 노출한다.
 */
import { designCurriculum, type Curriculum } from '../curriculum-designer.js';

export type TrainingAction = 'curriculum';

export interface TrainingInput {
  action: TrainingAction;
  topic: string;
  audience: string;
  duration: string;
  level: 'beginner' | 'intermediate' | 'advanced';
}

export async function execute(input: TrainingInput): Promise<Curriculum> {
  if (input.action !== 'curriculum') {
    throw new Error(`알 수 없는 training 액션: ${String(input.action)}`);
  }
  return designCurriculum({
    topic: input.topic,
    audience: input.audience,
    duration: input.duration,
    level: input.level,
  });
}
