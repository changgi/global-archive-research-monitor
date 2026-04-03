/**
 * Verification Loop — checkpoint / verify / eval 실행 엔진
 */

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { skillLogger as log } from '../../../src/utils/logger.js';
import type { SkillResult } from '../../../src/types/index.js';

interface VerifyStep {
  name: string;
  command: string;
  required: boolean;
  timeout: number;
}

interface VerifyResult {
  step: string;
  passed: boolean;
  output: string;
  duration: number;
}

interface CheckpointData {
  id: string;
  timestamp: string;
  gitHash?: string;
  files: string[];
  verifyResults?: VerifyResult[];
}

const CHECKPOINT_DIR = './data/checkpoints';
const VERIFY_STEPS: VerifyStep[] = [
  { name: 'build', command: 'npx tsc --noEmit', required: true, timeout: 30000 },
  { name: 'test', command: 'npx vitest run --reporter=verbose 2>&1 || true', required: true, timeout: 60000 },
  { name: 'lint', command: 'npx eslint src/ --ext .ts --max-warnings 20 2>&1 || true', required: false, timeout: 20000 },
  { name: 'security', command: 'node scripts/hooks/secret-detection.js 2>&1 || true', required: true, timeout: 10000 },
  { name: 'skills', command: 'npx tsx scripts/validate-skills.ts 2>&1 || true', required: false, timeout: 15000 },
];

/** Checkpoint: 현재 상태 저장 */
export async function checkpoint(): Promise<SkillResult<CheckpointData>> {
  const start = performance.now();

  try {
    if (!fs.existsSync(CHECKPOINT_DIR)) fs.mkdirSync(CHECKPOINT_DIR, { recursive: true });

    let gitHash: string | undefined;
    try { gitHash = execSync('git rev-parse --short HEAD', { encoding: 'utf-8' }).trim(); } catch { /* not a git repo */ }

    const id = `CP-${Date.now().toString(36)}`;
    const data: CheckpointData = {
      id,
      timestamp: new Date().toISOString(),
      gitHash,
      files: [],
    };

    // 변경된 파일 목록 캡처
    try {
      const staged = execSync('git diff --cached --name-only 2>/dev/null || echo ""', { encoding: 'utf-8' }).trim();
      const modified = execSync('git diff --name-only 2>/dev/null || echo ""', { encoding: 'utf-8' }).trim();
      data.files = [...new Set([...staged.split('\n'), ...modified.split('\n')].filter(Boolean))];
    } catch { /* not a git repo */ }

    fs.writeFileSync(
      path.join(CHECKPOINT_DIR, `${id}.json`),
      JSON.stringify(data, null, 2)
    );

    log.info(`Checkpoint saved: ${id}`, { gitHash, files: data.files.length });

    return {
      success: true, data,
      executionTime: performance.now() - start,
      skillName: 'verification-loop', timestamp: new Date().toISOString(),
    };
  } catch (error: any) {
    return {
      success: false, error: error.message,
      executionTime: performance.now() - start,
      skillName: 'verification-loop', timestamp: new Date().toISOString(),
    };
  }
}

/** Verify: 5단계 검증 실행 */
export async function verify(): Promise<SkillResult<{
  results: VerifyResult[];
  passed: boolean;
  summary: string;
}>> {
  const start = performance.now();
  const results: VerifyResult[] = [];

  for (const step of VERIFY_STEPS) {
    const stepStart = performance.now();
    let output = '';
    let passed = false;

    try {
      output = execSync(step.command, {
        encoding: 'utf-8',
        timeout: step.timeout,
        cwd: process.cwd(),
      });
      passed = !output.toLowerCase().includes('error') || !step.required;
    } catch (err: any) {
      output = err.stdout || err.message || 'Failed';
      passed = !step.required; // required 단계 실패 시 false
    }

    results.push({
      step: step.name,
      passed,
      output: output.slice(0, 500),
      duration: performance.now() - stepStart,
    });

    log.info(`Verify [${step.name}]: ${passed ? 'PASS' : 'FAIL'}`, {
      duration: `${(performance.now() - stepStart).toFixed(0)}ms`,
    });
  }

  const allPassed = results.filter(r => {
    const stepDef = VERIFY_STEPS.find(s => s.name === r.step);
    return stepDef?.required && !r.passed;
  }).length === 0;

  const summary = results.map(r =>
    `${r.passed ? '✅' : '❌'} ${r.step} (${r.duration.toFixed(0)}ms)`
  ).join('\n');

  return {
    success: true,
    data: { results, passed: allPassed, summary },
    executionTime: performance.now() - start,
    skillName: 'verification-loop', timestamp: new Date().toISOString(),
  };
}

/** Eval: 결과 평가 + 판정 */
export async function evaluate(criteria?: {
  minCoverage?: number;
  maxWarnings?: number;
}): Promise<SkillResult<{
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  score: number;
  details: string;
}>> {
  const start = performance.now();

  const verifyResult = await verify();
  if (!verifyResult.success || !verifyResult.data) {
    return {
      success: false, error: 'Verification failed',
      executionTime: performance.now() - start,
      skillName: 'verification-loop', timestamp: new Date().toISOString(),
    };
  }

  const { results, passed } = verifyResult.data;
  let score = 100;

  for (const r of results) {
    if (!r.passed) {
      const stepDef = VERIFY_STEPS.find(s => s.name === r.step);
      score -= stepDef?.required ? 25 : 10;
    }
  }

  score = Math.max(0, score);
  const grade = score >= 90 ? 'A' : score >= 80 ? 'B' : score >= 70 ? 'C' : score >= 60 ? 'D' : 'F';

  const details = `전체 판정: ${grade} (${score}점)\n` +
    `필수 검증: ${passed ? 'PASS' : 'FAIL'}\n\n` +
    verifyResult.data.summary;

  return {
    success: true,
    data: { grade, score, details },
    executionTime: performance.now() - start,
    skillName: 'verification-loop', timestamp: new Date().toISOString(),
  };
}
