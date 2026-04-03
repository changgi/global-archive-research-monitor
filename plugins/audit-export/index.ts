/**
 * Audit Export Plugin — 감사 로그 내보내기
 *
 * 활동 로그와 시스템 감사 데이터를 Excel(JSON), PDF용 HTML로 내보냅니다.
 */

import fs from 'fs';
import path from 'path';
import { getDatabase } from '../../src/services/database.js';
import { logger } from '../../src/utils/logger.js';

interface ExportOptions {
  format: 'json' | 'csv' | 'html';
  dateRange?: { start: string; end: string };
  actions?: string[];
  outputDir?: string;
  limit?: number;
}

interface AuditReport {
  filePath: string;
  format: string;
  recordCount: number;
  generatedAt: string;
  dateRange?: { start: string; end: string };
}

/** 감사 로그 내보내기 */
export async function exportAuditLog(options: ExportOptions): Promise<AuditReport> {
  const {
    format = 'json',
    dateRange,
    actions,
    outputDir = './data/exports',
    limit = 5000,
  } = options;

  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

  const db = getDatabase();
  let logs = db.getRecentActivity(limit);

  // 날짜 필터
  if (dateRange) {
    logs = logs.filter((log) => {
      const ts = new Date(log.timestamp).getTime();
      return ts >= new Date(dateRange.start).getTime() &&
             ts <= new Date(dateRange.end).getTime();
    });
  }

  // 액션 필터
  if (actions && actions.length > 0) {
    logs = logs.filter((log) => actions.includes(log.action));
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  let filePath: string;

  switch (format) {
    case 'json': {
      filePath = path.join(outputDir, `audit-${timestamp}.json`);
      const report = {
        exportedAt: new Date().toISOString(),
        totalRecords: logs.length,
        dateRange,
        filters: { actions },
        logs: logs.map((log) => ({
          id: log.id,
          action: log.action,
          recordId: log.recordId,
          userId: log.userId,
          timestamp: log.timestamp,
          details: log.details,
        })),
      };
      fs.writeFileSync(filePath, JSON.stringify(report, null, 2));
      break;
    }

    case 'csv': {
      filePath = path.join(outputDir, `audit-${timestamp}.csv`);
      const headers = 'ID,Action,RecordID,UserID,Timestamp,Details';
      const rows = logs.map((log) =>
        `"${log.id}","${log.action}","${log.recordId || ''}","${log.userId}","${log.timestamp}","${(log.details || '').replace(/"/g, '""')}"`
      );
      fs.writeFileSync(filePath, [headers, ...rows].join('\n'));
      break;
    }

    case 'html': {
      filePath = path.join(outputDir, `audit-${timestamp}.html`);
      const html = generateHTMLReport(logs, dateRange);
      fs.writeFileSync(filePath, html);
      break;
    }

    default:
      throw new Error(`Unsupported format: ${format}`);
  }

  const report: AuditReport = {
    filePath,
    format,
    recordCount: logs.length,
    generatedAt: new Date().toISOString(),
    dateRange,
  };

  logger.info('Audit log exported', { format, records: logs.length, path: filePath });
  return report;
}

/** HTML 보고서 생성 */
function generateHTMLReport(
  logs: any[],
  dateRange?: { start: string; end: string },
): string {
  const actionStats = new Map<string, number>();
  for (const log of logs) {
    actionStats.set(log.action, (actionStats.get(log.action) || 0) + 1);
  }

  const statsRows = Array.from(actionStats.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([action, count]) => `<tr><td>${action}</td><td>${count}</td></tr>`)
    .join('');

  const logRows = logs.slice(0, 200).map((log) => `
    <tr>
      <td style="font-size:11px;color:#666">${log.timestamp}</td>
      <td><span class="badge badge-${log.action}">${log.action}</span></td>
      <td>${log.recordId || '-'}</td>
      <td>${log.userId}</td>
      <td>${log.details || '-'}</td>
    </tr>
  `).join('');

  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<title>감사 로그 보고서</title>
<style>
  body { font-family: 'Pretendard', sans-serif; margin: 0; padding: 20px; background: #f5f7fa; color: #333; }
  .container { max-width: 1000px; margin: 0 auto; }
  h1 { font-size: 22px; color: #1a1a2e; border-bottom: 2px solid #3b82f6; padding-bottom: 8px; }
  h2 { font-size: 16px; color: #475569; margin-top: 24px; }
  .meta { font-size: 12px; color: #666; margin-bottom: 16px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th { background: #f1f5f9; padding: 8px 10px; text-align: left; font-size: 12px; color: #475569; border-bottom: 2px solid #e2e8f0; }
  td { padding: 6px 10px; font-size: 12px; border-bottom: 1px solid #e2e8f0; }
  .badge { display: inline-block; padding: 2px 8px; border-radius: 10px; font-size: 10px; font-weight: 600; }
  .badge-auto-classify { background: #dbeafe; color: #1d4ed8; }
  .badge-retention-scan { background: #fef3c7; color: #92400e; }
  .badge-legal-advisory { background: #f3e8ff; color: #7c3aed; }
  .badge-archive-research { background: #d1fae5; color: #065f46; }
  .badge-create { background: #e0f2fe; color: #0369a1; }
  .badge-batch-classify { background: #fce7f3; color: #be185d; }
  .summary { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin: 16px 0; }
  .summary-card { background: white; border-radius: 8px; padding: 14px; box-shadow: 0 1px 3px rgba(0,0,0,0.08); }
  .summary-card .label { font-size: 11px; color: #94a3b8; }
  .summary-card .value { font-size: 24px; font-weight: 700; color: #1e293b; }
</style>
</head>
<body>
<div class="container">
  <h1>📋 감사 로그 보고서</h1>
  <div class="meta">
    생성일시: ${new Date().toLocaleString('ko-KR')}
    ${dateRange ? ` | 기간: ${dateRange.start} ~ ${dateRange.end}` : ''}
    | 총 ${logs.length}건
  </div>

  <div class="summary">
    <div class="summary-card"><div class="label">총 로그 수</div><div class="value">${logs.length}</div></div>
    <div class="summary-card"><div class="label">액션 유형</div><div class="value">${actionStats.size}</div></div>
    <div class="summary-card"><div class="label">사용자 수</div><div class="value">${new Set(logs.map(l => l.userId)).size}</div></div>
  </div>

  <h2>액션별 통계</h2>
  <table><thead><tr><th>액션</th><th>횟수</th></tr></thead><tbody>${statsRows}</tbody></table>

  <h2>상세 로그 (최근 200건)</h2>
  <table>
    <thead><tr><th>시간</th><th>액션</th><th>기록물 ID</th><th>사용자</th><th>상세</th></tr></thead>
    <tbody>${logRows}</tbody>
  </table>

  <div class="meta" style="margin-top: 24px; text-align: center;">
    Records AI Agent Workspace — 국가기록원 기록관리교육센터
  </div>
</div>
</body>
</html>`;
}

/** 기록물 현황 보고서 내보내기 */
export async function exportRecordsReport(options: {
  format: 'json' | 'csv' | 'html';
  outputDir?: string;
}): Promise<AuditReport> {
  const { format = 'json', outputDir = './data/exports' } = options;
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

  const db = getDatabase();
  const stats = db.getStats();
  const allRecords = db.searchRecords({ query: '', limit: 5000 });

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  let filePath: string;

  if (format === 'json') {
    filePath = path.join(outputDir, `records-report-${timestamp}.json`);
    fs.writeFileSync(filePath, JSON.stringify({
      exportedAt: new Date().toISOString(),
      stats,
      records: allRecords.records,
    }, null, 2));
  } else if (format === 'csv') {
    filePath = path.join(outputDir, `records-report-${timestamp}.csv`);
    const headers = 'ID,Title,Classification,RetentionPeriod,Status,Department,Creator,CreatedAt,Keywords';
    const rows = allRecords.records.map((r) =>
      `"${r.id}","${r.title}","${r.classification}","${r.retentionPeriod}","${r.status}","${r.department}","${r.creator}","${r.createdAt}","${r.keywords.join(';')}"`
    );
    fs.writeFileSync(filePath, [headers, ...rows].join('\n'));
  } else {
    filePath = path.join(outputDir, `records-report-${timestamp}.html`);
    // 간이 HTML 보고서
    fs.writeFileSync(filePath, `<html><body><h1>기록물 현황 보고서</h1><p>총 ${allRecords.total}건</p></body></html>`);
  }

  return {
    filePath,
    format,
    recordCount: allRecords.total,
    generatedAt: new Date().toISOString(),
  };
}
