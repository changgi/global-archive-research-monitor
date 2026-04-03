/**
 * Records AI Workspace — 시연용 데모 스크립트
 *
 * 실행: npx tsx scripts/demo.ts
 *
 * 전체 시스템의 핵심 기능을 순서대로 시연합니다.
 * API 키 없이도 동작하는 로컬 기능만 사용합니다.
 */

// Windows 환경 한글 깨짐 방지
if (process.platform === 'win32') {
  process.stdout.setDefaultEncoding?.('utf-8');
  process.stderr.setDefaultEncoding?.('utf-8');
}

import chalk from 'chalk';
import { getDatabase } from '../src/services/database.js';
import { getSkillEngine } from '../src/services/skill-engine.js';
import { getVectorSearch } from '../src/services/vector-search.js';
import { getRAGLegalService } from '../src/services/rag-legal.js';
import { collectMetrics } from '../src/services/monitor.js';
import { exportToCSV } from '../src/services/import-export.js';
import { nanoid } from 'nanoid';

function pause(ms: number) { return new Promise(r => setTimeout(r, ms)); }
function header(text: string) {
  console.log(chalk.bold.cyan(`\n${'═'.repeat(50)}`));
  console.log(chalk.bold.cyan(`  ${text}`));
  console.log(chalk.bold.cyan(`${'═'.repeat(50)}`));
}
function step(n: number, text: string) {
  console.log(chalk.bold.yellow(`\n▶ Step ${n}: ${text}`));
}

async function main() {
  console.log(chalk.bold.bgBlue.white('\n  📋 Records AI Agent Workspace — 라이브 데모  \n'));
  console.log(chalk.dim('Claude Code Project Structure 기반 기록관리 AI 에이전트 시스템\n'));
  await pause(500);

  // ─── Step 1: 시스템 상태 ────────────────────────────
  header('1. 시스템 상태 확인');
  const metrics = collectMetrics();
  console.log(`  🖥️  Platform: ${metrics.system.platform} (${metrics.system.arch})`);
  console.log(`  📦 Node.js: ${metrics.system.nodeVersion}`);
  console.log(`  💾 Memory: ${metrics.memory.processRSS}`);
  await pause(300);

  // ─── Step 2: DB 초기화 ──────────────────────────────
  step(2, '데이터베이스 초기화');
  const db = getDatabase();
  const stats = db.getStats();
  console.log(`  📊 기록물: ${stats.totalRecords}건`);
  console.log(`  📋 분류: ${(stats.byClassification as any[]).map((c: any) => `${c.type}(${c.count})`).join(', ')}`);
  console.log(`  📅 보존: ${(stats.byRetention as any[]).map((c: any) => `${c.period}(${c.count})`).join(', ')}`);
  await pause(300);

  // ─── Step 3: 스킬 엔진 ──────────────────────────────
  step(3, '스킬 엔진 로딩');
  const engine = await getSkillEngine('./skills');
  const skills = engine.listSkills();
  for (const s of skills) {
    console.log(`  🧩 ${chalk.green(s.name)} v${s.version} — ${s.triggers.length} triggers`);
  }
  const validation = engine.validateSkills();
  console.log(`  ✅ 유효성: ${validation.valid.length}/${skills.length} 통과`);
  await pause(300);

  // ─── Step 4: 스킬 매칭 시연 ─────────────────────────
  step(4, '스킬 자동 매칭 시연');
  const matchTests = [
    { input: '이 기록물을 분류해주세요', expected: 'records-classifier' },
    { input: '공공기록물법 관련 법률 자문', expected: 'legal-advisor' },
    { input: '보존기간 산정이 필요합니다', expected: 'retention-scheduler' },
    { input: 'NARA에서 한국전쟁 기록 검색', expected: 'archive-researcher' },
    { input: '한글 문서 분류해줘', expected: 'hwpx-parser' },
    { input: '오늘 날씨가 좋네요', expected: null },
  ];

  for (const test of matchTests) {
    const matched = engine.matchSkill(test.input);
    const result = matched?.definition.name || null;
    const ok = result === test.expected;
    const icon = ok ? chalk.green('✅') : chalk.red('❌');
    console.log(`  ${icon} "${test.input}" → ${result || '(없음)'}`);
  }
  await pause(300);

  // ─── Step 5: 기록물 생성 ────────────────────────────
  step(5, '기록물 생성 (실시간)');
  const newRecord = db.createRecord({
    id: `REC-DEMO-${nanoid(6)}`,
    title: '2026년 AI 기록관리 역량강화 교육 운영 결과보고서',
    classification: '일반문서',
    retentionPeriod: '10년',
    status: 'active',
    creator: 'demo-script',
    department: '기록관리교육센터',
    description: 'AI 기록관리 역량강화 과정 교육 운영 실적 및 수강생 만족도 분석',
    keywords: ['AI', '기록관리', '교육', '역량강화', '결과보고'],
    fileCount: 3,
    metadata: { referenceCode: 'NAK-EDU-2026-DEMO' },
  });
  console.log(`  📄 생성됨: ${chalk.cyan(newRecord.id)}`);
  console.log(`  제목: ${newRecord.title}`);
  console.log(`  분류: ${newRecord.classification} | 보존기간: ${newRecord.retentionPeriod}`);
  await pause(300);

  // ─── Step 6: 벡터 인덱싱 + 시맨틱 검색 ──────────────
  step(6, '벡터 인덱싱 + 시맨틱 검색');
  const vs = getVectorSearch();
  const allRecords = db.searchRecords({ query: '', limit: 100 });
  vs.indexRecords(allRecords.records);
  console.log(`  📊 인덱스: ${vs.getStats().totalDocuments} docs, ${vs.getStats().uniqueTerms} terms`);

  console.log(chalk.dim('\n  검색: "AI 교육과정 역량강화"'));
  const searchResults = vs.search('AI 교육과정 역량강화', 5);
  for (const r of searchResults.slice(0, 3)) {
    const isNew = r.recordId === newRecord.id;
    const mark = isNew ? chalk.yellow('⭐') : '  ';
    console.log(`  ${mark} [${r.score.toFixed(3)}] ${r.title}`);
  }

  console.log(chalk.dim('\n  유사 기록물 추천:'));
  const similar = vs.findSimilar(newRecord.id, 3);
  for (const s of similar) {
    console.log(`  📄 [${s.score.toFixed(3)}] ${s.title}`);
  }
  await pause(300);

  // ─── Step 7: RAG 법률 자문 ──────────────────────────
  step(7, 'RAG 법률 자문 (벡터 기반)');
  const rag = getRAGLegalService();

  const legalQueries = [
    '전자기록물의 장기보존포맷 변환 의무',
    '기록관리 전문요원 배치 기준',
    '보존기간의 기산 방법',
  ];

  for (const q of legalQueries) {
    const result = await rag.advise(q);
    console.log(`\n  ${chalk.magenta('Q:')} ${q}`);
    for (const a of result.relevantArticles.slice(0, 2)) {
      console.log(`  📖 ${a.law} ${a.article} — ${a.title} ${chalk.dim(`[${a.score}]`)}`);
    }
  }
  await pause(300);

  // ─── Step 8: CSV 익스포트 ───────────────────────────
  step(8, 'CSV 익스포트');
  const csvResult = exportToCSV('./data/exports/demo-export.csv');
  console.log(`  📁 ${csvResult.recordCount}건 → ${csvResult.filePath}`);
  await pause(300);

  // ─── Step 9: 최종 통계 ──────────────────────────────
  step(9, '최종 통계');
  const finalStats = db.getStats();
  const logs = db.getRecentActivity(100);
  console.log(`  📊 기록물: ${finalStats.totalRecords}건`);
  console.log(`  📋 활동 로그: ${logs.length}건`);
  console.log(`  🧩 스킬: ${skills.length}종 (유효: ${validation.valid.length})`);
  console.log(`  🔍 벡터 인덱스: ${vs.getStats().totalDocuments} docs`);
  console.log(`  ⚖️ RAG 법률: ${rag.getStats().totalArticles} 조항`);

  db.close();

  console.log(chalk.bold.bgGreen.white('\n  ✅ 데모 완료!  \n'));
  console.log(chalk.dim('  실행 방법: npm install && bash scripts/setup.sh && npm run dev'));
  console.log(chalk.dim('  Swagger: http://localhost:3200/api/docs'));
  console.log(chalk.dim('  대시보드: records-ai-dashboard-final.jsx\n'));
}

main().catch(e => console.error(chalk.red(`오류: ${e.message}`)));
