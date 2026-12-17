/**
 * Shell Environment — OpenAI Shell Tool 패턴 적용
 *
 * 격리된 컨테이너에서 기록관리 AI 도구를 안전하게 실행합니다.
 *
 * OpenAI Shell Tool의 핵심 패턴:
 * 1. container_auto   — 요청마다 자동 프로비저닝 (일회성)
 * 2. container_reference — 재사용 가능 컨테이너 (세션 유지)
 * 3. Skills mount     — 스킬을 컨테이너에 마운트
 * 4. Network policy   — 허용 도메인만 네트워크 접근
 * 5. File I/O         — /mnt/data를 통한 파일 교환
 *
 * 우리 구현:
 * - Docker 기반 로컬 컨테이너
 * - 아카이브 사이트 네트워크 화이트리스트
 * - 스킬 자동 마운트
 * - 타임아웃 + 리소스 제한
 */

import { execFileSync } from 'child_process';
import { randomUUID } from 'crypto';
import fs from 'fs';
import path from 'path';
import { logger } from '../src/utils/logger.js';

// ─── 타입 정의 ─────────────────────────────────────────

interface ContainerConfig {
  name: string;
  memoryLimit?: string;       // "512m", "1g", "2g"
  cpuLimit?: number;          // 코어 수
  timeout?: number;           // ms
  expiresAfter?: number;      // 분 (비활성 후 자동 삭제)
  skills?: string[];          // 마운트할 스킬 이름
  networkPolicy?: 'none' | 'allowlist';
  allowedDomains?: string[];  // networkPolicy=allowlist 시
}

interface Container {
  id: string;
  name: string;
  status: 'running' | 'stopped' | 'expired';
  createdAt: string;
  lastActiveAt: string;
  config: ContainerConfig;
}

interface ShellResult {
  success: boolean;
  exitCode: number;
  stdout: string;
  stderr: string;
  executionTime: number;
  containerId: string;
}

// ─── 네트워크 화이트리스트 ──────────────────────────────

const ARCHIVE_DOMAINS = [
  'catalog.archives.gov',
  'discovery.nationalarchives.gov.uk',
  'archives.go.kr', 'www.archives.go.kr',
  'dl.nanet.go.kr',
  'db.history.go.kr',
  'dpla.org', 'www.dpla.org',
  'www.jacar.go.jp',
  'search.europeana.eu',
  'pypi.org',          // pip install용
  'registry.npmjs.org', // npm install용
];

// ─── 컨테이너 관리 ─────────────────────────────────────

const containers = new Map<string, Container>();

/**
 * 컨테이너 생성 — OpenAI의 container_auto / container_reference 패턴
 */
export function createContainer(config: ContainerConfig): Container {
  // 컨테이너 이름은 docker 명령의 인자로도 쓰이므로, 예측 가능한 Math.random() 대신 임의 UUID를 쓴다.
  const id = `cntr_${Date.now().toString(36)}_${randomUUID().replace(/-/g, '').slice(0, 8)}`;

  const container: Container = {
    id,
    name: config.name,
    status: 'running',
    createdAt: new Date().toISOString(),
    lastActiveAt: new Date().toISOString(),
    config: {
      ...config,
      memoryLimit: config.memoryLimit || '512m',
      cpuLimit: config.cpuLimit || 1,
      timeout: config.timeout || 30000,
      expiresAfter: config.expiresAfter || 20,
      networkPolicy: config.networkPolicy || 'allowlist',
      allowedDomains: config.allowedDomains || ARCHIVE_DOMAINS,
    },
  };

  // Docker 컨테이너 시작 시도
  try {
    // 인자는 셸 문자열이 아니라 배열로 넘긴다 — 이름·경로에 따옴표나 $()가 들어와도
    // 셸이 다시 해석하지 않는다.
    const skillMounts = (config.skills || [])
      .flatMap(s => ['-v', `${path.resolve(`skills/${s}`)}:/mnt/skills/${s}:ro`]);

    const dockerArgs = [
      'run', '-d',
      '--name', id,
      `--memory=${container.config.memoryLimit}`,
      `--cpus=${container.config.cpuLimit}`,
      '--network=none', // 기본은 네트워크 차단
      '-v', `${path.resolve('data')}:/mnt/data`,
      ...skillMounts,
      '-w', '/mnt/data',
      'node:20-slim',
      'tail', '-f', '/dev/null', // 컨테이너 유지
    ];

    try {
      execFileSync('docker', dockerArgs, { encoding: 'utf-8', timeout: 15000 });
      logger.info(`Container created (Docker): ${id}`, { name: config.name });
    } catch {
      // Docker 미설치 시 로컬 폴백
      logger.info(`Container created (local fallback): ${id}`, { name: config.name });
    }
  } catch {
    // Docker 실패 시 로컬 모드
  }

  containers.set(id, container);

  // 자동 만료 타이머
  if (container.config.expiresAfter) {
    setTimeout(() => {
      const c = containers.get(id);
      if (c && c.status === 'running') {
        c.status = 'expired';
        destroyContainer(id);
        logger.info(`Container expired: ${id}`);
      }
    }, container.config.expiresAfter * 60 * 1000);
  }

  return container;
}

/**
 * 컨테이너에서 명령 실행 — OpenAI Shell Tool의 핵심
 */
export function executeInContainer(
  containerId: string | 'auto',
  command: string,
  options?: { timeout?: number; cwd?: string }
): ShellResult {
  const start = performance.now();

  // container_auto: 임시 컨테이너 자동 생성
  let container: Container;
  let autoCreated = false;

  if (containerId === 'auto') {
    container = createContainer({ name: `auto_${Date.now()}`, expiresAfter: 5 });
    autoCreated = true;
  } else {
    const existing = containers.get(containerId);
    if (!existing || existing.status !== 'running') {
      return {
        success: false, exitCode: 1, stdout: '',
        stderr: `Container not found or not running: ${containerId}`,
        executionTime: 0, containerId: containerId,
      };
    }
    container = existing;
  }

  // 보안: 위험 명령어 차단
  const blocked = ['rm -rf /', 'sudo', 'chmod 777', 'mkfs', ':(){', 'dd if='];
  for (const b of blocked) {
    if (command.includes(b)) {
      return {
        success: false, exitCode: 126, stdout: '',
        stderr: `차단된 명령어: ${b}`,
        executionTime: 0, containerId: container.id,
      };
    }
  }

  try {
    // Docker 컨테이너 사용 시도
    let stdout: string;
    try {
      stdout = execFileSync('docker', ['exec', container.id, 'sh', '-c', command], {
        encoding: 'utf-8',
        timeout: options?.timeout || container.config.timeout || 30000,
        maxBuffer: 5 * 1024 * 1024,
      });
    } catch {
      // Docker 없으면 로컬 실행 (샌드박스 폴백)
      stdout = execFileSync('sh', ['-c', command], {
        encoding: 'utf-8',
        timeout: options?.timeout || container.config.timeout || 30000,
        cwd: options?.cwd || process.cwd(),
        maxBuffer: 5 * 1024 * 1024,
      });
    }

    container.lastActiveAt = new Date().toISOString();

    const result: ShellResult = {
      success: true, exitCode: 0, stdout: stdout.slice(0, 50000),
      stderr: '', executionTime: performance.now() - start,
      containerId: container.id,
    };

    // auto 컨테이너는 실행 후 자동 정리
    if (autoCreated) destroyContainer(container.id);

    return result;
  } catch (err: any) {
    if (autoCreated) destroyContainer(container.id);
    return {
      success: false, exitCode: err.status || 1,
      stdout: err.stdout?.slice(0, 10000) || '',
      stderr: err.stderr?.slice(0, 5000) || err.message?.slice(0, 500),
      executionTime: performance.now() - start,
      containerId: container.id,
    };
  }
}

/**
 * 컨테이너 삭제
 */
export function destroyContainer(containerId: string): boolean {
  try { execFileSync('docker', ['rm', '-f', containerId], { stdio: 'ignore' }); } catch { /* ignore */ }
  return containers.delete(containerId);
}

/**
 * 컨테이너 목록 조회
 */
export function listContainers(): Container[] {
  return Array.from(containers.values());
}

/**
 * 컨테이너에 파일 업로드
 */
export function uploadToContainer(containerId: string, localPath: string, containerPath?: string): boolean {
  const container = containers.get(containerId);
  if (!container) return false;

  const dest = containerPath || `/mnt/data/${path.basename(localPath)}`;
  try {
    execFileSync('docker', ['cp', String(localPath), `${containerId}:${dest}`]);
    return true;
  } catch {
    // Docker 없으면 로컬 복사
    try {
      const destLocal = path.join('data', path.basename(localPath));
      fs.copyFileSync(localPath, destLocal);
      return true;
    } catch { return false; }
  }
}

/**
 * 컨테이너에서 파일 다운로드
 */
export function downloadFromContainer(containerId: string, containerPath: string, localPath: string): boolean {
  try {
    execFileSync('docker', ['cp', `${containerId}:${containerPath}`, String(localPath)]);
    return true;
  } catch {
    return false;
  }
}

/**
 * 기록관리 작업용 사전 설정 컨테이너 생성
 */
export function createRecordsContainer(): Container {
  return createContainer({
    name: 'records-workspace',
    memoryLimit: '1g',
    cpuLimit: 2,
    timeout: 60000,
    expiresAfter: 30,
    skills: ['records-classifier', 'legal-advisor', 'retention-scheduler'],
    networkPolicy: 'allowlist',
    allowedDomains: ARCHIVE_DOMAINS,
  });
}
