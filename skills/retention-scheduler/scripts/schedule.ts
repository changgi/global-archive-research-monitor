/**
 * retention-scheduler — 보존기간 산정 및 이관/폐기 스케줄링 스킬
 */

import { getAIService } from '../../../src/services/ai.js';
import { getDatabase } from '../../../src/services/database.js';
import { skillLogger as log } from '../../../src/utils/logger.js';
import { nanoid } from 'nanoid';
import type { SkillResult, RetentionAssessment, PendingAction } from '../../../src/types/index.js';

interface SchedulerInput {
  /** 특정 기록물 ID (단일 평가) */
  recordId?: string;
  /** 전체 스캔 모드 */
  scanAll?: boolean;
  /** 부서 필터 */
  department?: string;
}

interface SchedulerOutput {
  assessments: RetentionAssessment[];
  pendingActions: PendingAction[];
  summary: {
    total: number;
    transferNeeded: number;
    disposeNeeded: number;
    extendNeeded: number;
    noAction: number;
  };
}

export async function execute(input: SchedulerInput): Promise<SkillResult<SchedulerOutput>> {
  const start = performance.now();

  try {
    const db = getDatabase();
    const ai = getAIService();

    let records: any[] = [];

    if (input.recordId) {
      const record = db.getRecord(input.recordId);  // nextsast:ignore ULTRA-GOV-003 — 스킬 입력 레코드 ID로 조회 — 레코드별 소유권 없는 단일 기관 워크스페이스, 인증은 라우트 계층
      if (!record) throw new Error(`기록물을 찾을 수 없습니다: ${input.recordId}`);
      records = [record];
    } else {
      const result = db.searchRecords({
        query: '',
        filters: {
          status: 'active',
          ...(input.department ? { department: input.department } : {}),
        },
        limit: input.scanAll ? 1000 : 50,
      });
      records = result.records;
    }

    log.info('Retention assessment started', { count: records.length });

    const assessments: RetentionAssessment[] = [];
    const pendingActions: PendingAction[] = [];

    for (const record of records) {
      try {
        const assessment = await ai.assessRetention(record);
        assessments.push(assessment);

        if (assessment.actionRequired !== 'none') {
          const priorityMap: Record<string, 'high' | 'medium' | 'low'> = {
            dispose: 'high',
            transfer: 'high',
            extend: 'medium',
          };

          pendingActions.push({
            id: nanoid(),
            type: assessment.actionRequired === 'extend' ? 'review' : assessment.actionRequired as any,
            recordId: record.id,
            recordTitle: record.title,
            dueDate: assessment.dueDate || new Date(Date.now() + 90 * 86400000).toISOString().split('T')[0],
            priority: priorityMap[assessment.actionRequired] || 'low',
          });
        }
      } catch (err: any) {
        log.warn('Assessment failed for record', { id: record.id, error: err.message });
      }
    }

    const summary = {
      total: assessments.length,
      transferNeeded: assessments.filter(a => a.actionRequired === 'transfer').length,
      disposeNeeded: assessments.filter(a => a.actionRequired === 'dispose').length,
      extendNeeded: assessments.filter(a => a.actionRequired === 'extend').length,
      noAction: assessments.filter(a => a.actionRequired === 'none').length,
    };

    db.logActivity({
      id: nanoid(),
      action: 'retention-scan',
      userId: 'skill:retention-scheduler',
      details: `보존기간 스캔 완료: ${summary.total}건 평가, 이관 ${summary.transferNeeded}건, 폐기 ${summary.disposeNeeded}건`,
    });

    log.info('Retention assessment completed', summary);

    return {
      success: true,
      data: { assessments, pendingActions, summary },
      executionTime: performance.now() - start,
      skillName: 'retention-scheduler',
      timestamp: new Date().toISOString(),
    };
  } catch (error: any) {
    log.error('Retention scheduling failed', { error: error.message });
    return {
      success: false,
      error: error.message,
      executionTime: performance.now() - start,
      skillName: 'retention-scheduler',
      timestamp: new Date().toISOString(),
    };
  }
}
