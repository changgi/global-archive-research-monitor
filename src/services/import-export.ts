/**
 * Import/Export Service — 기록물 CSV/JSON 양방향 변환
 *
 * 외부 시스템과의 데이터 교환을 위한 임포트/익스포트 서비스.
 */

import fs from 'fs';
import path from 'path';
import { getDatabase } from './database.js';
import { getVectorSearch } from './vector-search.js';
import { logger } from '../utils/logger.js';
import { nanoid } from 'nanoid';
import type { RecordEntry } from '../types/index.js';

interface ImportResult {
  total: number;
  imported: number;
  skipped: number;
  errors: { line: number; error: string }[];
}

interface ExportResult {
  filePath: string;
  format: string;
  recordCount: number;
  exportedAt: string;
}

/** CSV에서 기록물 임포트 */
export function importFromCSV(filePath: string, options: {
  autoClassify?: boolean;
  skipDuplicates?: boolean;
  defaultDepartment?: string;
} = {}): ImportResult {
  const { skipDuplicates = true, defaultDepartment = '미지정' } = options;

  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.trim().split('\n');

  if (lines.length < 2) {
    return { total: 0, imported: 0, skipped: 0, errors: [{ line: 0, error: '데이터 없음' }] };
  }

  // 헤더 파싱 (유연한 컬럼명 매핑)
  const rawHeaders = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, '').toLowerCase());
  const headerMap: Record<string, string> = {};
  const mappings: Record<string, string[]> = {
    title: ['title', '제목', '기록물명', 'record_title'],
    description: ['description', '설명', '내용', '기록물설명'],
    classification: ['classification', '분류', '유형', 'type'],
    retentionPeriod: ['retention_period', '보존기간', 'retention', '보존'],
    creator: ['creator', '생성자', '생산자', '작성자'],
    department: ['department', '부서', '부서명', '기관', '생산기관'],
    keywords: ['keywords', '키워드', '주제어', 'tags'],
    status: ['status', '상태'],
  };

  for (const [field, aliases] of Object.entries(mappings) as [string, string[]][]) {
    const idx = rawHeaders.findIndex(h => aliases.includes(h));
    if (idx >= 0) headerMap[field] = rawHeaders[idx];
  }

  const db = getDatabase();
  const result: ImportResult = { total: lines.length - 1, imported: 0, skipped: 0, errors: [] };

  for (let i = 1; i < lines.length; i++) {
    try {
      const values = parseCSVLine(lines[i]);
      const getValue = (field: string): string => {
        const header = headerMap[field];
        if (!header) return '';
        const idx = rawHeaders.indexOf(header);
        return idx >= 0 ? (values[idx] || '').trim() : '';
      };

      const title = getValue('title');
      if (!title) {
        result.skipped++;
        continue;
      }

      // 중복 체크
      if (skipDuplicates) {
        const existing = db.searchRecords({ query: title, limit: 1 });
        if (existing.records.some(r => r.title === title)) {
          result.skipped++;
          continue;
        }
      }

      const keywordsRaw = getValue('keywords');
      const keywords = keywordsRaw ? keywordsRaw.split(/[;,|]/).map(k => k.trim()).filter(Boolean) : [];

      db.createRecord({
        id: `REC-${nanoid(10)}`,
        title,
        classification: (getValue('classification') || '일반문서') as any,
        retentionPeriod: (getValue('retentionPeriod') || '5년') as any,
        status: (getValue('status') || 'active') as any,
        creator: getValue('creator') || 'import',
        department: getValue('department') || defaultDepartment,
        description: getValue('description') || '',
        keywords,
        fileCount: 0,
        metadata: {},
      });

      result.imported++;
    } catch (err: any) {
      result.errors.push({ line: i + 1, error: err.message });
    }
  }

  // 벡터 인덱스 갱신
  if (result.imported > 0) {
    try {
      const vs = getVectorSearch();
      const all = db.searchRecords({ query: '', limit: 5000 });
      vs.indexRecords(all.records);
    } catch { /* vector search optional */ }
  }

  logger.info('CSV import completed', result);
  return result;
}

/** JSON에서 기록물 임포트 */
export function importFromJSON(filePath: string): ImportResult {
  const content = fs.readFileSync(filePath, 'utf-8');
  const data = JSON.parse(content);
  const records = Array.isArray(data) ? data : data.records || [];

  const db = getDatabase();
  const result: ImportResult = { total: records.length, imported: 0, skipped: 0, errors: [] };

  for (let i = 0; i < records.length; i++) {
    try {
      const r = records[i];
      db.createRecord({
        id: r.id || `REC-${nanoid(10)}`,
        title: r.title,
        classification: r.classification || '일반문서',
        retentionPeriod: r.retentionPeriod || '5년',
        status: r.status || 'active',
        creator: r.creator || 'import',
        department: r.department || '미지정',
        description: r.description || '',
        keywords: r.keywords || [],
        fileCount: r.fileCount || 0,
        metadata: r.metadata || {},
      });
      result.imported++;
    } catch (err: any) {
      if (err.message.includes('UNIQUE constraint')) {
        result.skipped++;
      } else {
        result.errors.push({ line: i, error: err.message });
      }
    }
  }

  logger.info('JSON import completed', result);
  return result;
}

/** 기록물 CSV 익스포트 */
export function exportToCSV(outputPath: string, filters: any = {}): ExportResult {
  const db = getDatabase();
  const records = db.searchRecords({ query: '', filters, limit: 10000 });

  const headers = ['ID', '제목', '분류', '보존기간', '상태', '부서', '생성자', '생성일', '키워드', '파일수'];
  const rows = records.records.map(r => [
    r.id, r.title, r.classification, r.retentionPeriod, r.status,
    r.department, r.creator, r.createdAt,
    r.keywords.join(';'), String(r.fileCount),
  ].map(v => `"${(v || '').replace(/"/g, '""')}"`).join(','));

  const csv = [headers.join(','), ...rows].join('\n');

  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(outputPath, '\uFEFF' + csv); // BOM for Excel 한글 호환

  return {
    filePath: outputPath,
    format: 'csv',
    recordCount: records.total,
    exportedAt: new Date().toISOString(),
  };
}

/** 기록물 JSON 익스포트 */
export function exportToJSON(outputPath: string, filters: any = {}): ExportResult {
  const db = getDatabase();
  const records = db.searchRecords({ query: '', filters, limit: 10000 });

  const data = {
    exportedAt: new Date().toISOString(),
    totalRecords: records.total,
    records: records.records,
  };

  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(data, null, 2));

  return {
    filePath: outputPath,
    format: 'json',
    recordCount: records.total,
    exportedAt: new Date().toISOString(),
  };
}

/** CSV 라인 파서 (따옴표 처리) */
function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}
