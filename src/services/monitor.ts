/**
 * System Monitor — 메트릭 수집 및 모니터링
 *
 * /api/monitor 엔드포인트로 시스템 상태, 메트릭, 성능 데이터를 제공합니다.
 */

import os from 'os';
import fs from 'fs';
import { getDatabase } from './database.js';

interface SystemMetrics {
  timestamp: string;
  system: {
    hostname: string;
    platform: string;
    arch: string;
    nodeVersion: string;
    uptime: number;
    uptimeFormatted: string;
  };
  memory: {
    total: string;
    used: string;
    free: string;
    usagePercent: number;
    processRSS: string;
    processHeap: string;
  };
  cpu: {
    cores: number;
    model: string;
    loadAvg: number[];
  };
  database: {
    path: string;
    sizeBytes: number;
    sizeFormatted: string;
    totalRecords: number;
    totalActivityLogs: number;
  };
  api: {
    requestsTotal: number;
    requestsPerMinute: number;
    averageResponseMs: number;
    errorRate: number;
  };
}

// 간이 메트릭 카운터
const metrics = {
  requestsTotal: 0,
  requestErrors: 0,
  responseTimesMs: [] as number[],
  startedAt: Date.now(),
};

/** 요청 카운터 증가 */
export function trackRequest(durationMs: number, isError: boolean): void {
  metrics.requestsTotal++;
  if (isError) metrics.requestErrors++;
  metrics.responseTimesMs.push(durationMs);

  // 최근 1000개만 유지
  if (metrics.responseTimesMs.length > 1000) {
    metrics.responseTimesMs = metrics.responseTimesMs.slice(-500);
  }
}

/** 바이트 → 읽기 좋은 형식 */
function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

/** 초 → 시간 형식 */
function formatUptime(seconds: number): string {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const parts: string[] = [];
  if (d > 0) parts.push(`${d}d`);
  if (h > 0) parts.push(`${h}h`);
  if (m > 0) parts.push(`${m}m`);
  parts.push(`${s}s`);
  return parts.join(' ');
}

/** 시스템 메트릭 수집 */
export function collectMetrics(): SystemMetrics {
  const memUsage = process.memoryUsage();
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMem = totalMem - freeMem;

  const dbPath = process.env.DB_PATH || './data/records.db';
  let dbSize = 0;
  let totalRecords = 0;
  let totalLogs = 0;

  try {
    if (fs.existsSync(dbPath)) {
      dbSize = fs.statSync(dbPath).size;
    }
    const db = getDatabase();
    const stats = db.getStats();
    totalRecords = stats.totalRecords;
    totalLogs = db.getRecentActivity(10000).length;
  } catch { /* DB 접근 실패 시 0 */ }

  const uptimeSec = process.uptime();
  const elapsedMin = (Date.now() - metrics.startedAt) / 60000;
  const avgResponse = metrics.responseTimesMs.length > 0
    ? metrics.responseTimesMs.reduce((a, b) => a + b, 0) / metrics.responseTimesMs.length
    : 0;

  return {
    timestamp: new Date().toISOString(),
    system: {
      hostname: os.hostname(),
      platform: os.platform(),
      arch: os.arch(),
      nodeVersion: process.version,
      uptime: uptimeSec,
      uptimeFormatted: formatUptime(uptimeSec),
    },
    memory: {
      total: formatBytes(totalMem),
      used: formatBytes(usedMem),
      free: formatBytes(freeMem),
      usagePercent: Math.round((usedMem / totalMem) * 100),
      processRSS: formatBytes(memUsage.rss),
      processHeap: formatBytes(memUsage.heapUsed),
    },
    cpu: {
      cores: os.cpus().length,
      model: os.cpus()[0]?.model || 'Unknown',
      loadAvg: os.loadavg(),
    },
    database: {
      path: dbPath,
      sizeBytes: dbSize,
      sizeFormatted: formatBytes(dbSize),
      totalRecords,
      totalActivityLogs: totalLogs,
    },
    api: {
      requestsTotal: metrics.requestsTotal,
      requestsPerMinute: elapsedMin > 0 ? Math.round(metrics.requestsTotal / elapsedMin) : 0,
      averageResponseMs: Math.round(avgResponse * 100) / 100,
      errorRate: metrics.requestsTotal > 0
        ? Math.round((metrics.requestErrors / metrics.requestsTotal) * 10000) / 100
        : 0,
    },
  };
}
