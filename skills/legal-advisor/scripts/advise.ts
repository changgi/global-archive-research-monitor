/**
 * legal-advisor — 공공기록물법 법률 자문 스킬
 */

import { getAIService } from '../../../src/services/ai.js';
import { getDatabase } from '../../../src/services/database.js';
import { skillLogger as log } from '../../../src/utils/logger.js';
import { nanoid } from 'nanoid';
import type { SkillResult, LegalAdvisoryResult } from '../../../src/types/index.js';

export async function execute(input: {
  query: string;
  context?: string;
}): Promise<SkillResult<LegalAdvisoryResult>> {
  const start = performance.now();

  try {
    log.info('Legal advisory request', { query: input.query.slice(0, 80) });

    const ai = getAIService();
    const result = await ai.getLegalAdvisory(
      input.context ? `${input.query}\n\n맥락: ${input.context}` : input.query
    );

    const db = getDatabase();
    db.logActivity({
      id: nanoid(),
      action: 'legal-advisory',
      userId: 'skill:legal-advisor',
      details: `법률 자문: "${input.query.slice(0, 60)}..." → ${result.relevantArticles.length}건 관련 조항`,
    });

    return {
      success: true,
      data: result,
      executionTime: performance.now() - start,
      skillName: 'legal-advisor',
      timestamp: new Date().toISOString(),
    };
  } catch (error: any) {
    log.error('Legal advisory failed', { error: error.message });
    return {
      success: false,
      error: error.message,
      executionTime: performance.now() - start,
      skillName: 'legal-advisor',
      timestamp: new Date().toISOString(),
    };
  }
}
