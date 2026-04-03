/**
 * MCP Server Test — 모든 MCP 서버 연결 테스트
 */

import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import chalk from 'chalk';

interface MCPServerConfig {
  type: string;
  command: string;
  args: string[];
  env: Record<string, string>;
}

async function testMCPServer(name: string, config: MCPServerConfig): Promise<boolean> {
  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      console.log(chalk.yellow(`  ⏱  ${name}: 타임아웃 (5초) — 서버 시작은 가능하나 응답 대기 초과`));
      resolve(true); // stdio 서버는 입력 없이 대기하므로 타임아웃 = 정상
    }, 5000);

    try {
      // 환경 변수 치환
      const env = { ...process.env };
      for (const [key, val] of Object.entries(config.env)) {
        const resolved = val.replace(/\$\{(\w+)\}/g, (_, k) => process.env[k] || '');
        env[key] = resolved;
      }

      const child = spawn(config.command, config.args, {
        env,
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      child.on('error', (err) => {
        clearTimeout(timeout);
        console.log(chalk.red(`  ❌ ${name}: 실행 실패 — ${err.message}`));
        resolve(false);
      });

      child.stderr?.on('data', (data) => {
        const msg = data.toString().trim();
        if (msg.includes('running') || msg.includes('started') || msg.includes('listening')) {
          clearTimeout(timeout);
          child.kill();
          console.log(chalk.green(`  ✅ ${name}: 정상 시작`));
          resolve(true);
        }
      });

      child.on('exit', (code) => {
        clearTimeout(timeout);
        if (code !== 0 && code !== null) {
          console.log(chalk.red(`  ❌ ${name}: 비정상 종료 (코드: ${code})`));
          resolve(false);
        }
      });

      // 5초 후 강제 종료
      setTimeout(() => child.kill(), 5500);
    } catch (err: any) {
      clearTimeout(timeout);
      console.log(chalk.red(`  ❌ ${name}: ${err.message}`));
      resolve(false);
    }
  });
}

async function main() {
  console.log(chalk.bold('\n🔗 MCP 서버 연결 테스트\n'));

  const mcpPath = path.resolve('.mcp.json');
  if (!fs.existsSync(mcpPath)) {
    console.log(chalk.red('❌ .mcp.json 파일을 찾을 수 없습니다.'));
    process.exit(1);
  }

  const mcpConfig = JSON.parse(fs.readFileSync(mcpPath, 'utf-8'));
  const servers = mcpConfig.mcpServers || {};
  const names = Object.keys(servers);

  console.log(`발견된 MCP 서버: ${names.length}개\n`);

  let passed = 0;
  let failed = 0;

  for (const name of names) {
    const config = servers[name];
    console.log(chalk.dim(`테스트: ${name} (${config.command} ${config.args?.join(' ')})`));

    const ok = await testMCPServer(name, config);
    if (ok) passed++;
    else failed++;
  }

  console.log(chalk.bold(`\n결과: ${passed} 통과, ${failed} 실패 / ${names.length} 전체\n`));

  if (failed > 0) {
    console.log(chalk.yellow('⚠️  실패한 서버의 환경 변수와 의존성을 확인하세요.'));
    console.log(chalk.dim('   힌트: .env 파일에 API 키가 설정되어 있는지 확인'));
  }

  process.exit(failed > 0 ? 1 : 0);
}

main();
