/**
 * Skill Validator — 모든 스킬의 유효성을 검사하고 보고서 출력
 */

import fs from 'fs';
import path from 'path';
import { glob } from 'glob';
import matter from 'gray-matter';
import chalk from 'chalk';

interface ValidationResult {
  name: string;
  path: string;
  issues: string[];
  warnings: string[];
  score: number; // 0-100
}

async function validateSkill(skillDir: string): Promise<ValidationResult> {
  const name = path.basename(skillDir);
  const issues: string[] = [];
  const warnings: string[] = [];

  // 1) SKILL.md 존재 확인
  const skillMdPath = path.join(skillDir, 'SKILL.md');
  if (!fs.existsSync(skillMdPath)) {
    issues.push('SKILL.md 파일 없음');
    return { name, path: skillDir, issues, warnings, score: 0 };
  }

  // 2) Frontmatter 파싱
  const content = fs.readFileSync(skillMdPath, 'utf-8');
  const { data } = matter(content);

  if (!data.name) issues.push('name 필드 누락');
  if (!data.description) issues.push('description 필드 누락');
  else if (data.description.length < 20) warnings.push('description이 너무 짧음 (20자 미만)');
  if (!data.version) warnings.push('version 필드 누락 (기본값: 1.0.0)');
  if (!data.triggers || data.triggers.length === 0) issues.push('triggers 배열 없음 — 자동 매칭 불가');
  else if (data.triggers.length < 3) warnings.push('triggers가 3개 미만 — 매칭 정확도 저하 가능');

  // 3) scripts/ 디렉토리 확인
  const scriptsDir = path.join(skillDir, 'scripts');
  if (!fs.existsSync(scriptsDir)) {
    issues.push('scripts/ 디렉토리 없음');
  } else {
    const scripts = fs.readdirSync(scriptsDir).filter(f => f.endsWith('.ts') || f.endsWith('.js'));
    if (scripts.length === 0) {
      issues.push('scripts/ 내 실행 가능한 스크립트 없음');
    } else {
      // execute 함수 export 확인
      for (const script of scripts) {
        const scriptContent = fs.readFileSync(path.join(scriptsDir, script), 'utf-8');
        if (!scriptContent.includes('export async function execute') &&
            !scriptContent.includes('export function execute')) {
          warnings.push(`${script}: execute() 함수 export 없음`);
        }
      }
    }
  }

  // 4) references/ 디렉토리 확인 (선택)
  const refsDir = path.join(skillDir, 'references');
  if (!fs.existsSync(refsDir)) {
    warnings.push('references/ 디렉토리 없음 (참조 데이터 권장)');
  }

  // 점수 계산
  const maxScore = 100;
  const issueDeduction = issues.length * 25;
  const warningDeduction = warnings.length * 5;
  const score = Math.max(0, maxScore - issueDeduction - warningDeduction);

  return { name, path: skillDir, issues, warnings, score };
}

async function main() {
  console.log(chalk.bold('\n🔍 스킬 유효성 검사\n'));

  const skillsDir = path.resolve('./skills');
  if (!fs.existsSync(skillsDir)) {
    console.log(chalk.red('❌ skills/ 디렉토리를 찾을 수 없습니다.'));
    process.exit(1);
  }

  const skillDirs = await glob(`${skillsDir}/*/`);
  const results: ValidationResult[] = [];

  for (const dir of skillDirs) {
    const result = await validateSkill(dir);
    results.push(result);
  }

  // 결과 출력
  console.log(chalk.dim(`검사 대상: ${results.length}개 스킬\n`));

  for (const r of results) {
    const scoreColor = r.score >= 80 ? chalk.green : r.score >= 50 ? chalk.yellow : chalk.red;
    const icon = r.score >= 80 ? '✅' : r.score >= 50 ? '⚠️' : '❌';

    console.log(`${icon} ${chalk.bold(r.name)} — ${scoreColor(`${r.score}점`)}`);

    for (const issue of r.issues) {
      console.log(chalk.red(`   ✘ ${issue}`));
    }
    for (const warning of r.warnings) {
      console.log(chalk.yellow(`   ⚡ ${warning}`));
    }

    if (r.issues.length === 0 && r.warnings.length === 0) {
      console.log(chalk.dim('   모든 검사 통과'));
    }
    console.log('');
  }

  // 요약
  const passed = results.filter(r => r.score >= 80).length;
  const warned = results.filter(r => r.score >= 50 && r.score < 80).length;
  const failed = results.filter(r => r.score < 50).length;
  const avgScore = Math.round(results.reduce((s, r) => s + r.score, 0) / results.length);

  console.log(chalk.bold('─'.repeat(50)));
  console.log(chalk.bold(`\n평균 점수: ${avgScore}점`));
  console.log(`  ${chalk.green(`✅ ${passed} 통과`)}  ${chalk.yellow(`⚠️ ${warned} 경고`)}  ${chalk.red(`❌ ${failed} 실패`)}\n`);

  process.exit(failed > 0 ? 1 : 0);
}

main();
