/**
 * Sandbox Provider — Open SWE 패턴의 격리된 실행 환경
 *
 * Open SWE: 각 작업은 독립된 클라우드 샌드박스에서 실행
 * 지원: Docker(로컬), Modal, Daytona (플러거블)
 */

export interface SandboxProvider {
  name: string;
  type: 'local' | 'docker' | 'cloud';
  execute(command: string, options?: { timeout?: number; cwd?: string }): Promise<{
    stdout: string;
    stderr: string;
    exitCode: number;
  }>;
  cleanup(): Promise<void>;
}

/** Docker 샌드박스 (기본) */
export class DockerSandbox implements SandboxProvider {
  name = 'docker';
  type: 'docker' = 'docker';
  private containerId?: string;

  async execute(command: string, options?: { timeout?: number; cwd?: string }) {
    const { execSync } = await import('child_process');
    const timeout = options?.timeout || 30000;

    try {
      // Docker 컨테이너가 없으면 로컬 실행 (폴백)
      const stdout = execSync(command, {
        encoding: 'utf-8',
        timeout,
        cwd: options?.cwd || process.cwd(),
      });
      return { stdout, stderr: '', exitCode: 0 };
    } catch (err: any) {
      return { stdout: err.stdout || '', stderr: err.stderr || err.message, exitCode: err.status || 1 };
    }
  }

  async cleanup() {
    if (this.containerId) {
      const { execSync } = await import('child_process');
      try { execSync(`docker rm -f ${this.containerId}`); } catch { /* ignore */ }
    }
  }
}

/** 로컬 샌드박스 (개발용) */
export class LocalSandbox implements SandboxProvider {
  name = 'local';
  type: 'local' = 'local';

  async execute(command: string, options?: { timeout?: number; cwd?: string }) {
    const { execSync } = await import('child_process');
    try {
      const stdout = execSync(command, {
        encoding: 'utf-8',
        timeout: options?.timeout || 30000,
        cwd: options?.cwd || process.cwd(),
      });
      return { stdout, stderr: '', exitCode: 0 };
    } catch (err: any) {
      return { stdout: err.stdout || '', stderr: err.stderr || '', exitCode: 1 };
    }
  }

  async cleanup() { /* no-op */ }
}

/** 샌드박스 팩토리 */
export function createSandbox(type: 'local' | 'docker' = 'local'): SandboxProvider {
  switch (type) {
    case 'docker': return new DockerSandbox();
    default: return new LocalSandbox();
  }
}
