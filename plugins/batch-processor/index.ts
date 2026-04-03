/**
 * Batch Processor Plugin — 대량 기록물 일괄 처리
 *
 * CSV/JSON 파일로부터 기록물을 일괄 분류하거나 보존기간을 일괄 재평가합니다.
 * 동시 처리 수(concurrency)와 재시도 로직을 지원합니다.
 */

import fs from 'fs';
import path from 'path';
import { nanoid } from 'nanoid';
import { getSkillEngine } from '../../src/services/skill-engine.js';
import { getDatabase } from '../../src/services/database.js';
import { logger } from '../../src/utils/logger.js';

interface BatchJob {
  id: string;
  type: 'classify' | 'retention';
  status: 'pending' | 'running' | 'completed' | 'failed';
  totalItems: number;
  processedItems: number;
  successCount: number;
  failCount: number;
  startedAt?: string;
  completedAt?: string;
  results: BatchItemResult[];
  errors: { index: number; error: string }[];
}

interface BatchItemResult {
  index: number;
  recordId?: string;
  title: string;
  result: any;
  success: boolean;
}

interface BatchClassifyInput {
  title: string;
  description: string;
  content?: string;
  creator?: string;
  department?: string;
}

// 진행 중인 작업 관리
const activeJobs = new Map<string, BatchJob>();

/** 동시 실행 제어 */
async function parallelMap<T, R>(
  items: T[],
  fn: (item: T, index: number) => Promise<R>,
  concurrency: number,
): Promise<R[]> {
  const results: R[] = [];
  const executing = new Set<Promise<void>>();

  for (let i = 0; i < items.length; i++) {
    const promise = fn(items[i], i).then((result) => {
      results[i] = result;
    });

    const wrapped = promise.then(() => { executing.delete(wrapped); });
    executing.add(wrapped);

    if (executing.size >= concurrency) {
      await Promise.race(executing);
    }
  }

  await Promise.all(executing);
  return results;
}

/** 일괄 분류 실행 */
export async function batchClassify(
  items: BatchClassifyInput[],
  options: {
    concurrency?: number;
    autoSave?: boolean;
    retryOnFailure?: boolean;
    maxRetries?: number;
  } = {},
): Promise<BatchJob> {
  const {
    concurrency = 5,
    autoSave = true,
    retryOnFailure = true,
    maxRetries = 2,
  } = options;

  const job: BatchJob = {
    id: `BATCH-${nanoid(8)}`,
    type: 'classify',
    status: 'running',
    totalItems: items.length,
    processedItems: 0,
    successCount: 0,
    failCount: 0,
    startedAt: new Date().toISOString(),
    results: [],
    errors: [],
  };

  activeJobs.set(job.id, job);
  logger.info(`Batch classify started: ${job.id}`, { total: items.length, concurrency });

  const engine = await getSkillEngine();

  await parallelMap(
    items,
    async (item, index) => {
      let lastError = '';

      for (let attempt = 0; attempt <= (retryOnFailure ? maxRetries : 0); attempt++) {
        try {
          const result = await engine.executeSkill('records-classifier', {
            title: item.title,
            description: item.description,
            content: item.content,
            creator: item.creator,
            department: item.department,
            autoSave,
          });

          if (result.success) {
            job.results.push({
              index,
              recordId: (result.data as any)?.record?.id,
              title: item.title,
              result: result.data,
              success: true,
            });
            job.successCount++;
            job.processedItems++;
            return;
          }

          lastError = result.error || '알 수 없는 오류';
        } catch (err: any) {
          lastError = err.message;
        }

        // 재시도 전 대기
        if (attempt < maxRetries) {
          await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
        }
      }

      // 모든 재시도 실패
      job.errors.push({ index, error: lastError });
      job.results.push({ index, title: item.title, result: null, success: false });
      job.failCount++;
      job.processedItems++;
    },
    concurrency,
  );

  job.status = job.failCount === 0 ? 'completed' : job.failCount === job.totalItems ? 'failed' : 'completed';
  job.completedAt = new Date().toISOString();

  // 활동 로그
  const db = getDatabase();
  db.logActivity({
    id: nanoid(),
    action: 'batch-classify',
    userId: 'plugin:batch-processor',
    details: `일괄 분류 완료: ${job.successCount}/${job.totalItems} 성공 (${job.failCount} 실패)`,
  });

  logger.info(`Batch classify completed: ${job.id}`, {
    success: job.successCount,
    fail: job.failCount,
    duration: Date.now() - new Date(job.startedAt!).getTime(),
  });

  return job;
}

/** 일괄 보존기간 재평가 */
export async function batchRetentionScan(
  options: {
    department?: string;
    concurrency?: number;
  } = {},
): Promise<BatchJob> {
  const { department, concurrency = 3 } = options;

  const db = getDatabase();
  const records = db.searchRecords({
    query: '',
    filters: { status: 'active', ...(department ? { department } : {}) },
    limit: 1000,
  });

  const job: BatchJob = {
    id: `BATCH-${nanoid(8)}`,
    type: 'retention',
    status: 'running',
    totalItems: records.total,
    processedItems: 0,
    successCount: 0,
    failCount: 0,
    startedAt: new Date().toISOString(),
    results: [],
    errors: [],
  };

  activeJobs.set(job.id, job);
  const engine = await getSkillEngine();

  await parallelMap(
    records.records,
    async (record, index) => {
      try {
        const result = await engine.executeSkill('retention-scheduler', {
          recordId: record.id,
        });

        job.results.push({
          index,
          recordId: record.id,
          title: record.title,
          result: result.data,
          success: result.success,
        });

        if (result.success) job.successCount++;
        else job.failCount++;
      } catch (err: any) {
        job.errors.push({ index, error: err.message });
        job.failCount++;
      }
      job.processedItems++;
    },
    concurrency,
  );

  job.status = 'completed';
  job.completedAt = new Date().toISOString();
  return job;
}

/** 작업 조회 */
export function getJob(jobId: string): BatchJob | undefined {
  return activeJobs.get(jobId);
}

/** 활성 작업 목록 */
export function listJobs(): BatchJob[] {
  return Array.from(activeJobs.values());
}

/** CSV 파일에서 분류 입력 파싱 */
export function parseCSV(filePath: string): BatchClassifyInput[] {
  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.trim().split('\n');
  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());

  return lines.slice(1).map((line) => {
    const values = line.split(',').map((v) => v.trim().replace(/^"|"$/g, ''));
    const obj: any = {};
    headers.forEach((h, i) => { obj[h] = values[i]; });

    return {
      title: obj.title || obj['제목'] || '',
      description: obj.description || obj['설명'] || '',
      content: obj.content || obj['내용'],
      creator: obj.creator || obj['생성자'],
      department: obj.department || obj['부서'],
    };
  }).filter((item) => item.title);
}
