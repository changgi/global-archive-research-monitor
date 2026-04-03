/**
 * records-classifier — 기록물 자동 분류 스킬
 *
 * 공공기록물법 분류체계 + ISAD(G) 메타데이터 자동 생성
 */

import { getAIService } from '../../../src/services/ai.js';
import { getDatabase } from '../../../src/services/database.js';
import { skillLogger as log } from '../../../src/utils/logger.js';
import { nanoid } from 'nanoid';
import type { SkillResult, Record } from '../../../src/types/index.js';

interface ClassifyInput {
  title: string;
  description: string;
  content?: string;
  creator?: string;
  department?: string;
  autoSave?: boolean;
}

interface ClassifyOutput {
  record?: Record;
  classification: string;
  confidence: number;
  reasoning: string;
  suggestedKeywords: string[];
  suggestedRetention: string;
}

export async function execute(input: ClassifyInput): Promise<SkillResult<ClassifyOutput>> {
  const start = performance.now();
  const skillName = 'records-classifier';

  try {
    log.info('Classifying record', { title: input.title });

    const ai = getAIService();
    const result = await ai.classifyRecord({
      title: input.title,
      description: input.description,
      content: input.content,
    });

    let record: Record | undefined;

    if (input.autoSave) {
      const db = getDatabase();
      record = db.createRecord({
        id: `REC-${nanoid(10)}`,
        title: input.title,
        classification: result.classification,
        retentionPeriod: result.suggestedRetention as any,
        status: 'active',
        creator: input.creator || 'system',
        department: input.department || '미지정',
        description: input.description,
        keywords: result.suggestedKeywords,
        fileCount: 0,
        metadata: {},
      });

      db.logActivity({
        id: nanoid(),
        action: 'auto-classify',
        recordId: record.id,
        userId: 'skill:records-classifier',
        details: `자동 분류 완료: ${result.classification} (신뢰도: ${(result.confidence * 100).toFixed(1)}%)`,
      });

      log.info('Record classified and saved', { id: record.id, classification: result.classification });
    }

    return {
      success: true,
      data: { record, ...result },
      executionTime: performance.now() - start,
      skillName,
      timestamp: new Date().toISOString(),
    };
  } catch (error: any) {
    log.error('Classification failed', { error: error.message });
    return {
      success: false,
      error: error.message,
      executionTime: performance.now() - start,
      skillName,
      timestamp: new Date().toISOString(),
    };
  }
}
