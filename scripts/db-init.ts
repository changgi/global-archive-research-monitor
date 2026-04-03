/**
 * DB Init — 데이터베이스 초기화 (마이그레이션 + 시드 통합)
 */

import chalk from 'chalk';
import { execSync } from 'child_process';

console.log(chalk.bold('\n🗄️  Records AI Workspace — 데이터베이스 초기화\n'));

try {
  // 1) 마이그레이션 실행
  console.log(chalk.dim('1) 마이그레이션 실행...'));
  execSync('npx tsx scripts/db-migrate.ts', { stdio: 'inherit' });

  // 2) 기록물 시드 데이터
  console.log(chalk.dim('\n2) 기록물 시드 데이터 생성...'));
  execSync('npx tsx scripts/db-seed.ts', { stdio: 'inherit' });

  // 3) 법률 참조 시드 데이터
  console.log(chalk.dim('\n3) 법률 참조 데이터 시드...'));
  execSync('npx tsx scripts/seed-legal-refs.ts', { stdio: 'inherit' });

  console.log(chalk.bold.green('\n✅ 데이터베이스 초기화 완료!\n'));
} catch (err: any) {
  console.error(chalk.red(`\n❌ 초기화 실패: ${err.message}\n`));
  process.exit(1);
}
