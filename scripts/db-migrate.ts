/**
 * DB Migration System — 스키마 버전 관리
 *
 * data/migrations/ 디렉토리의 SQL 파일을 순차 실행합니다.
 * 파일명 규칙: 001_init.sql, 002_add_vectors.sql, ...
 */

import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import chalk from 'chalk';

const DB_PATH = process.env.DB_PATH || './data/records.db';
const MIGRATIONS_DIR = './data/migrations';

function ensureMigrationsTable(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS _migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

function getAppliedMigrations(db: Database.Database): Set<string> {
  const rows = db.prepare('SELECT name FROM _migrations ORDER BY id').all() as any[];
  return new Set(rows.map(r => r.name));
}

function getMigrationFiles(): string[] {
  if (!fs.existsSync(MIGRATIONS_DIR)) {
    fs.mkdirSync(MIGRATIONS_DIR, { recursive: true });
    return [];
  }

  return fs.readdirSync(MIGRATIONS_DIR)
    .filter(f => f.endsWith('.sql'))
    .sort();
}

async function main() {
  console.log(chalk.bold('\n🗄️  데이터베이스 마이그레이션\n'));

  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  ensureMigrationsTable(db);
  const applied = getAppliedMigrations(db);
  const files = getMigrationFiles();

  if (files.length === 0) {
    console.log(chalk.dim('마이그레이션 파일이 없습니다.'));
    console.log(chalk.dim(`디렉토리: ${MIGRATIONS_DIR}`));
    console.log(chalk.dim('파일명 예시: 001_init.sql, 002_add_index.sql'));
    db.close();
    return;
  }

  console.log(`발견된 마이그레이션: ${files.length}개`);
  console.log(`적용 완료: ${applied.size}개\n`);

  let newCount = 0;

  for (const file of files) {
    if (applied.has(file)) {
      console.log(chalk.dim(`  ⏭  ${file} (이미 적용됨)`));
      continue;
    }

    const sqlPath = path.join(MIGRATIONS_DIR, file);
    const sql = fs.readFileSync(sqlPath, 'utf-8');

    try {
      db.exec('BEGIN');
      db.exec(sql);
      db.prepare('INSERT INTO _migrations (name) VALUES (?)').run(file);
      db.exec('COMMIT');
      console.log(chalk.green(`  ✅ ${file} — 적용 완료`));
      newCount++;
    } catch (err: any) {
      db.exec('ROLLBACK');
      console.log(chalk.red(`  ❌ ${file} — 실패: ${err.message}`));
      db.close();
      process.exit(1);
    }
  }

  db.close();

  if (newCount === 0) {
    console.log(chalk.dim('\n모든 마이그레이션이 이미 적용되어 있습니다.'));
  } else {
    console.log(chalk.green(`\n✅ ${newCount}개 마이그레이션 적용 완료`));
  }
}

main();
