/**
 * Continuous Learning — Observation Hook
 *
 * PreToolUse/PostToolUse에서 호출되어 도구 사용을 JSONL로 기록합니다.
 * ECC의 observe.sh를 Node.js로 구현 (Windows 호환).
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const STORE_DIR = process.env.LEARNING_STORE || './data/homunculus';
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

interface Observation {
  timestamp: string;
  phase: 'pre' | 'post';
  toolName: string;
  toolInput?: any;
  toolOutput?: any;
  projectId: string;
  sessionId: string;
}

/** 프로젝트 ID 생성 (디렉토리 해시) */
function getProjectId(): string {
  const cwd = process.cwd();
  return crypto.createHash('sha256').update(cwd).digest('hex').slice(0, 12);
}

/** 관찰 기록 */
export function recordObservation(phase: 'pre' | 'post', toolData: any): void {
  try {
    const projectId = getProjectId();
    const storeDir = path.join(STORE_DIR, 'projects', projectId);

    if (!fs.existsSync(storeDir)) {
      fs.mkdirSync(storeDir, { recursive: true });
    }

    const obsPath = path.join(storeDir, 'observations.jsonl');

    // 파일 크기 체크 → 아카이브
    if (fs.existsSync(obsPath)) {
      const stat = fs.statSync(obsPath);
      if (stat.size > MAX_FILE_SIZE) {
        const archiveDir = path.join(storeDir, 'archive');
        if (!fs.existsSync(archiveDir)) fs.mkdirSync(archiveDir, { recursive: true });
        const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        fs.renameSync(obsPath, path.join(archiveDir, `observations-${ts}.jsonl`));
      }
    }

    const observation: Observation = {
      timestamp: new Date().toISOString(),
      phase,
      toolName: toolData.tool_name || toolData.toolName || 'unknown',
      toolInput: phase === 'pre' ? toolData.tool_input : undefined,
      toolOutput: phase === 'post' ? summarizeOutput(toolData.tool_output) : undefined,
      projectId,
      sessionId: process.env.CLAUDE_SESSION_ID || 'unknown',
    };

    fs.appendFileSync(obsPath, JSON.stringify(observation) + '\n');
  } catch {
    // 관찰 실패는 무시 (메인 플로우 방해 금지)
  }
}

/** 출력 요약 (토큰 절약) */
function summarizeOutput(output: any): string | undefined {
  if (!output) return undefined;
  const str = typeof output === 'string' ? output : JSON.stringify(output);
  return str.length > 500 ? str.slice(0, 500) + '...[truncated]' : str;
}

/** CLI: stdin에서 Hook 데이터 읽기 */
if (process.argv[2] === '--hook') {
  const phase = (process.argv[3] || 'pre') as 'pre' | 'post';
  let data = '';
  process.stdin.on('data', (chunk) => (data += chunk));
  process.stdin.on('end', () => {
    try {
      const toolData = JSON.parse(data);
      recordObservation(phase, toolData);
      process.stdout.write(data); // passthrough
    } catch {
      process.stdout.write(data);
    }
  });
}
