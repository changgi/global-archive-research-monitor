/**
 * Stats Dashboard Plugin — 통계 리포트 자동 생성
 *
 * 주기적으로 기록물 현황, 스킬 실행 통계, 시스템 상태를
 * HTML/JSON 리포트로 자동 생성합니다.
 */

import fs from 'fs';
import path from 'path';
import { getDatabase } from '../../src/services/database.js';
import { logger } from '../../src/utils/logger.js';

interface StatsReport {
  generatedAt: string;
  period: string;
  records: {
    total: number;
    byClassification: { type: string; count: number }[];
    byRetention: { period: string; count: number }[];
    byStatus: { status: string; count: number }[];
    byDepartment: { dept: string; count: number }[];
    recentlyCreated: number;
  };
  activity: {
    total: number;
    byAction: { action: string; count: number }[];
    topUsers: { user: string; count: number }[];
  };
  skills: {
    totalExecutions: number;
    bySkill: { skill: string; count: number }[];
  };
}

/** 통계 수집 */
export function collectStats(daysBack = 30): StatsReport {
  const db = getDatabase();
  const stats = db.getStats();
  const activity = db.getRecentActivity(10000);
  const cutoffDate = new Date(Date.now() - daysBack * 86400000).toISOString();

  // 부서별 통계
  const deptMap = new Map<string, number>();
  const allRecords = db.searchRecords({ query: '', limit: 10000 });
  for (const r of allRecords.records) {
    deptMap.set(r.department, (deptMap.get(r.department) || 0) + 1);
  }
  const byDepartment = Array.from(deptMap.entries())
    .map(([dept, count]) => ({ dept, count }))
    .sort((a, b) => b.count - a.count);

  // 최근 N일 생성 수
  const recentlyCreated = allRecords.records.filter(
    r => r.createdAt >= cutoffDate
  ).length;

  // 활동 통계
  const actionMap = new Map<string, number>();
  const userMap = new Map<string, number>();
  const skillExecMap = new Map<string, number>();

  for (const log of activity) {
    actionMap.set(log.action, (actionMap.get(log.action) || 0) + 1);
    userMap.set(log.userId, (userMap.get(log.userId) || 0) + 1);

    if (log.userId.startsWith('skill:')) {
      const skillName = log.userId.replace('skill:', '');
      skillExecMap.set(skillName, (skillExecMap.get(skillName) || 0) + 1);
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    period: `최근 ${daysBack}일`,
    records: {
      total: stats.totalRecords,
      byClassification: stats.byClassification as any[],
      byRetention: stats.byRetention as any[],
      byStatus: stats.byStatus as any[],
      byDepartment,
      recentlyCreated,
    },
    activity: {
      total: activity.length,
      byAction: Array.from(actionMap.entries())
        .map(([action, count]) => ({ action, count }))
        .sort((a, b) => b.count - a.count),
      topUsers: Array.from(userMap.entries())
        .map(([user, count]) => ({ user, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10),
    },
    skills: {
      totalExecutions: Array.from(skillExecMap.values()).reduce((a, b) => a + b, 0),
      bySkill: Array.from(skillExecMap.entries())
        .map(([skill, count]) => ({ skill, count }))
        .sort((a, b) => b.count - a.count),
    },
  };
}

/** JSON 리포트 생성 */
export function generateJSONReport(daysBack = 30, outputDir = './data/exports'): string {
  const report = collectStats(daysBack);
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

  const fileName = `stats-report-${new Date().toISOString().slice(0, 10)}.json`;
  const filePath = path.join(outputDir, fileName);
  fs.writeFileSync(filePath, JSON.stringify(report, null, 2));

  logger.info('Stats JSON report generated', { path: filePath });
  return filePath;
}

/** HTML 리포트 생성 */
export function generateHTMLReport(daysBack = 30, outputDir = './data/exports'): string {
  const report = collectStats(daysBack);
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

  const fileName = `stats-report-${new Date().toISOString().slice(0, 10)}.html`;
  const filePath = path.join(outputDir, fileName);

  const classRows = report.records.byClassification
    .map(c => `<tr><td>${(c as any).type || (c as any).classification}</td><td>${c.count}</td></tr>`).join('');
  const deptRows = report.records.byDepartment
    .map(d => `<tr><td>${d.dept}</td><td>${d.count}</td></tr>`).join('');
  const actRows = report.activity.byAction
    .map(a => `<tr><td>${a.action}</td><td>${a.count}</td></tr>`).join('');

  const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<title>기록관리 통계 리포트 — ${report.period}</title>
<style>
  body { font-family: 'Pretendard','맑은 고딕',sans-serif; margin: 0; padding: 20px; background: #f0f4f8; color: #333; }
  .container { max-width: 900px; margin: 0 auto; }
  h1 { font-size: 20px; color: #1e3a5f; border-bottom: 2px solid #2563eb; padding-bottom: 6px; }
  h2 { font-size: 15px; color: #475569; margin-top: 20px; }
  .cards { display: grid; grid-template-columns: repeat(4,1fr); gap: 10px; margin: 14px 0; }
  .card { background: #fff; border-radius: 8px; padding: 14px; text-align: center; box-shadow: 0 1px 3px rgba(0,0,0,0.08); }
  .card .v { font-size: 28px; font-weight: 800; color: #2563eb; }
  .card .l { font-size: 11px; color: #94a3b8; }
  table { width: 100%; border-collapse: collapse; margin: 8px 0; font-size: 13px; }
  th { background: #2563eb; color: #fff; padding: 6px 10px; text-align: left; }
  td { padding: 5px 10px; border-bottom: 1px solid #e2e8f0; }
  .meta { font-size: 11px; color: #94a3b8; text-align: center; margin-top: 20px; }
</style>
</head>
<body>
<div class="container">
  <h1>📊 기록관리 통계 리포트</h1>
  <p style="font-size:12px;color:#666">생성: ${new Date(report.generatedAt).toLocaleString('ko-KR')} | ${report.period}</p>

  <div class="cards">
    <div class="card"><div class="v">${report.records.total}</div><div class="l">전체 기록물</div></div>
    <div class="card"><div class="v" style="color:#059669">${report.records.recentlyCreated}</div><div class="l">최근 생성</div></div>
    <div class="card"><div class="v" style="color:#7c3aed">${report.activity.total}</div><div class="l">활동 로그</div></div>
    <div class="card"><div class="v" style="color:#d97706">${report.skills.totalExecutions}</div><div class="l">스킬 실행</div></div>
  </div>

  <h2>분류별 현황</h2>
  <table><tr><th>분류</th><th>건수</th></tr>${classRows}</table>

  <h2>부서별 현황</h2>
  <table><tr><th>부서</th><th>건수</th></tr>${deptRows}</table>

  <h2>활동 유형별 통계</h2>
  <table><tr><th>활동</th><th>횟수</th></tr>${actRows}</table>

  <div class="meta">Records AI Agent Workspace — 국가기록원 기록관리교육센터</div>
</div>
</body>
</html>`;

  fs.writeFileSync(filePath, html);
  logger.info('Stats HTML report generated', { path: filePath });
  return filePath;
}
