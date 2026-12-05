/**
 * records-ai 스킬 진입점 — 분류·ISAD(G)·보존기간 액션을 execute() 하나로 노출한다.
 * 구현은 상위 디렉터리의 엔진 모듈을 그대로 사용한다.
 */
import { classifyRecord, batchClassify } from '../classifier-engine.js';
import { generateISADG, validateISADG, getRequiredElements } from '../isadg-engine.js';
import { calculateExpiry, getUpcomingDisposals, type RetentionSchedule } from '../retention-scheduler.js';

export type RecordsAction =
  | 'classify'
  | 'batch-classify'
  | 'isadg'
  | 'isadg-validate'
  | 'isadg-elements'
  | 'expiry'
  | 'disposal';

export interface RecordsInput {
  action: RecordsAction;
  title?: string;
  description?: string;
  records?: { title: string; description?: string }[];
  creator?: string;
  date?: string;
  record?: Record<string, unknown>;
  createdAt?: string;
  retentionYears?: number;
  schedules?: RetentionSchedule[];
  withinDays?: number;
}

export async function execute(input: RecordsInput): Promise<unknown> {
  switch (input.action) {
    case 'classify':
      return classifyRecord(input.title ?? '', input.description);

    case 'batch-classify':
      return batchClassify(input.records ?? []);

    case 'isadg':
      return generateISADG({
        title: input.title ?? '',
        creator: input.creator ?? '',
        date: input.date,
        description: input.description,
      });

    case 'isadg-validate':
      return validateISADG((input.record ?? {}) as Parameters<typeof validateISADG>[0]);

    case 'isadg-elements':
      return getRequiredElements();

    case 'expiry':
      return calculateExpiry(input.createdAt ?? new Date().toISOString(), input.retentionYears ?? 5);

    case 'disposal':
      return getUpcomingDisposals(input.schedules ?? [], input.withinDays ?? 180);

    default:
      throw new Error(`알 수 없는 records-ai 액션: ${String(input.action)}`);
  }
}
