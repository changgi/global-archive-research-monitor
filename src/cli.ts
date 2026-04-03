#!/usr/bin/env node
/**
 * Records AI CLI — 터미널에서 직접 스킬 실행
 *
 * 사용법:
 *   npx tsx src/cli.ts classify --title "보고서" --desc "설명"
 *   npx tsx src/cli.ts legal "비밀기록물 해제 절차"
 *   npx tsx src/cli.ts research "Korean War" --source NARA,TNA
 *   npx tsx src/cli.ts retention --scan-all
 *   npx tsx src/cli.ts status
 *   npx tsx src/cli.ts chat "질문"
 */

// Windows 환경 한글 깨짐 완전 방지 (최상단 import 필수)
import './utils/win-utf8.js';

import { Command } from 'commander';
import chalk from 'chalk';
import { config } from 'dotenv';
import { getDatabase } from './services/database.js';
import { getSkillEngine } from './services/skill-engine.js';
import { getAIService } from './services/ai.js';

config();

const program = new Command();

program
  .name('records-ai')
  .description('기록관리 AI 에이전트 워크스페이스 CLI')
  .version('1.0.0');

// ─── /classify ──────────────────────────────────────────────
program
  .command('classify')
  .description('기록물 자동 분류')
  .requiredOption('--title <title>', '기록물 제목')
  .requiredOption('--desc <description>', '기록물 설명')
  .option('--content <content>', '본문 요약')
  .option('--dept <department>', '부서명', '미지정')
  .option('--save', 'DB에 자동 저장', false)
  .action(async (opts) => {
    console.log(chalk.bold('\n🏷️  기록물 자동 분류\n'));
    console.log(chalk.dim(`제목: ${opts.title}`));
    console.log(chalk.dim(`설명: ${opts.desc}\n`));

    try {
      const engine = await getSkillEngine();
      const result = await engine.executeSkill('records-classifier', {
        title: opts.title,
        description: opts.desc,
        content: opts.content,
        department: opts.dept,
        autoSave: opts.save,
      });

      if (result.success && result.data) {
        const d = result.data as any;
        console.log(chalk.green(`분류: ${d.classification}`));
        console.log(chalk.green(`신뢰도: ${(d.confidence * 100).toFixed(1)}%`));
        console.log(chalk.green(`보존기간: ${d.suggestedRetention}`));
        console.log(chalk.dim(`\n근거: ${d.reasoning}`));
        console.log(chalk.dim(`키워드: ${d.suggestedKeywords?.join(', ')}`));
        if (d.record) {
          console.log(chalk.cyan(`\n✅ DB 저장 완료: ${d.record.id}`));
        }
      } else {
        console.log(chalk.red(`❌ 분류 실패: ${result.error}`));
      }

      console.log(chalk.dim(`\n⏱  ${result.executionTime.toFixed(0)}ms`));
    } catch (err: any) {
      console.error(chalk.red(`오류: ${err.message}`));
    }
  });

// ─── /legal ─────────────────────────────────────────────────
program
  .command('legal <query>')
  .description('공공기록물법 법률 자문')
  .option('--context <context>', '추가 맥락')
  .action(async (query, opts) => {
    console.log(chalk.bold('\n⚖️  법률 자문\n'));
    console.log(chalk.dim(`질의: ${query}\n`));

    try {
      const engine = await getSkillEngine();
      const result = await engine.executeSkill('legal-advisor', {
        query,
        context: opts.context,
      });

      if (result.success && result.data) {
        const d = result.data as any;
        console.log(chalk.green.bold('관련 조항:'));
        for (const art of d.relevantArticles || []) {
          console.log(chalk.cyan(`  ${art.law} ${art.article} — ${art.title}`));
          console.log(chalk.dim(`    ${art.content?.slice(0, 120)}...`));
        }
        console.log(chalk.green.bold('\n분석:'));
        console.log(`  ${d.analysis}`);
        console.log(chalk.green.bold('\n권고사항:'));
        for (const rec of d.recommendations || []) {
          console.log(chalk.yellow(`  • ${rec}`));
        }
        console.log(chalk.dim(`\n신뢰도: ${(d.confidence * 100).toFixed(1)}%`));
      } else {
        console.log(chalk.red(`❌ 자문 실패: ${result.error}`));
      }
    } catch (err: any) {
      console.error(chalk.red(`오류: ${err.message}`));
    }
  });

// ─── /research ──────────────────────────────────────────────
program
  .command('research <query>')
  .description('아카이브 연구 검색')
  .option('--source <sources>', '소스 (NARA,TNA,NAK)', 'NARA,TNA,NAK')
  .option('--limit <n>', '결과 수', '10')
  .action(async (query, opts) => {
    const sources = opts.source.split(',');
    console.log(chalk.bold('\n🔍 아카이브 연구 검색\n'));
    console.log(chalk.dim(`검색어: ${query}`));
    console.log(chalk.dim(`소스: ${sources.join(', ')}\n`));

    try {
      const engine = await getSkillEngine();
      const result = await engine.executeSkill('archive-researcher', {
        query,
        sources,
        limit: parseInt(opts.limit),
      });

      if (result.success && result.data) {
        const d = result.data as any;
        console.log(chalk.green(`총 ${d.totalFound}건 발견\n`));

        for (const sourceResult of d.results || []) {
          console.log(chalk.cyan.bold(`[${sourceResult.source}] — ${sourceResult.totalFound}건`));
          for (const rec of sourceResult.results?.slice(0, 5) || []) {
            console.log(`  📄 ${rec.title}`);
            if (rec.date) console.log(chalk.dim(`     날짜: ${rec.date}`));
            if (rec.recordGroup) console.log(chalk.dim(`     RG: ${rec.recordGroup}`));
            if (rec.url) console.log(chalk.dim(`     ${rec.url}`));
          }
          console.log('');
        }
      } else {
        console.log(chalk.red(`❌ 검색 실패: ${result.error}`));
      }
    } catch (err: any) {
      console.error(chalk.red(`오류: ${err.message}`));
    }
  });

// ─── /retention ─────────────────────────────────────────────
program
  .command('retention')
  .description('보존기간 산정 및 스케줄링')
  .option('--id <recordId>', '특정 기록물 ID')
  .option('--scan-all', '전체 스캔', false)
  .option('--dept <department>', '부서 필터')
  .action(async (opts) => {
    console.log(chalk.bold('\n📅 보존기간 산정\n'));

    try {
      const engine = await getSkillEngine();
      const result = await engine.executeSkill('retention-scheduler', {
        recordId: opts.id,
        scanAll: opts.scanAll,
        department: opts.dept,
      });

      if (result.success && result.data) {
        const d = result.data as any;
        const s = d.summary;
        console.log(chalk.green(`총 ${s.total}건 평가 완료`));
        console.log(`  이관 필요: ${chalk.yellow(s.transferNeeded)}건`);
        console.log(`  폐기 필요: ${chalk.red(s.disposeNeeded)}건`);
        console.log(`  연장 필요: ${chalk.cyan(s.extendNeeded)}건`);
        console.log(`  조치 불필요: ${chalk.dim(s.noAction)}건`);

        if (d.pendingActions?.length > 0) {
          console.log(chalk.bold('\n대기 작업:'));
          for (const action of d.pendingActions) {
            const icon = action.type === 'transfer' ? '📤' : action.type === 'dispose' ? '🗑️' : '🔍';
            console.log(`  ${icon} [${action.priority}] ${action.recordTitle} — 기한: ${action.dueDate}`);
          }
        }
      } else {
        console.log(chalk.red(`❌ 산정 실패: ${result.error}`));
      }
    } catch (err: any) {
      console.error(chalk.red(`오류: ${err.message}`));
    }
  });

// ─── status ─────────────────────────────────────────────────
program
  .command('status')
  .description('시스템 상태 확인')
  .action(async () => {
    console.log(chalk.bold('\n📊 시스템 상태\n'));

    try {
      const db = getDatabase();
      const stats = db.getStats();
      const engine = await getSkillEngine();
      const skills = engine.listSkills();
      const validation = engine.validateSkills();

      console.log(chalk.cyan('데이터베이스:'));
      console.log(`  기록물: ${stats.totalRecords}건`);
      console.log(`  분류: ${(stats.byClassification as any[]).map((c: any) => `${c.type}(${c.count})`).join(', ')}`);

      console.log(chalk.cyan('\n스킬:'));
      for (const s of skills) {
        const isValid = validation.valid.includes(s.name);
        console.log(`  ${isValid ? '✅' : '❌'} ${s.name} v${s.version} — ${s.description.slice(0, 50)}`);
      }

      console.log(chalk.cyan('\n최근 활동:'));
      const activity = db.getRecentActivity(5);
      for (const a of activity) {
        console.log(chalk.dim(`  ${a.timestamp} — ${a.details}`));
      }
    } catch (err: any) {
      console.error(chalk.red(`오류: ${err.message}`));
    }
  });

// ─── chat ───────────────────────────────────────────────────
program
  .command('chat <message>')
  .description('AI 기록관리 채팅')
  .action(async (message) => {
    console.log(chalk.bold('\n💬 AI 채팅\n'));

    try {
      // 먼저 스킬 자동 매칭 시도
      const engine = await getSkillEngine();
      const matched = engine.matchSkill(message);

      if (matched) {
        console.log(chalk.cyan(`🧩 스킬 매칭: ${matched.definition.name}\n`));
      }

      const ai = getAIService();
      const response = await ai.chat(message);
      console.log(response);
    } catch (err: any) {
      console.error(chalk.red(`오류: ${err.message}`));
    }
  });

program.parse();
