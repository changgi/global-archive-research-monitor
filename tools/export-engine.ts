/**
 * Export Engine — 차량 운행 일지 프로젝트에서 이식
 * 
 * 기록물, 온톨로지, 시소러스를 CSV/JSON으로 내보내기
 * + 3.1운동 학술논문 HTML 프로젝트에서 인쇄용 HTML 생성 이식
 */

export interface ExportConfig {
  format: 'csv' | 'json' | 'html';
  table: 'records' | 'ontology_facts' | 'thesaurus' | 'all';
  filters?: Record<string, string>;
  includeMetadata?: boolean;
}

export function toCSV(data: any[], columns?: string[]): string {
  if (!data.length) return '';
  const cols = columns || Object.keys(data[0]);
  const header = cols.join(',');
  const rows = data.map(row => 
    cols.map(c => {
      const val = row[c];
      if (val === null || val === undefined) return '';
      const str = typeof val === 'object' ? JSON.stringify(val) : String(val);
      return str.includes(',') || str.includes('"') || str.includes('\n')
        ? '"' + str.replace(/"/g, '""') + '"' : str;
    }).join(',')
  );
  return [header, ...rows].join('\n');
}

export function toJSON(data: any[], pretty: boolean = true): string {
  return pretty ? JSON.stringify(data, null, 2) : JSON.stringify(data);
}

export function toPrintHTML(title: string, data: any[], columns: { key: string; label: string }[]): string {
  // 3.1운동 학술논문 HTML에서 이식한 인쇄용 레이아웃
  const rows = data.map(row =>
    '<tr>' + columns.map(c => `<td style="padding:6px 10px;border:1px solid #ddd;font-size:12px">${row[c.key] ?? ''}</td>`).join('') + '</tr>'
  ).join('\n');
  
  return `<!DOCTYPE html><html><head><meta charset="UTF-8">
<title>${title}</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;700&display=swap');
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:'Noto Sans KR',sans-serif;padding:20px;color:#1e293b}
  h1{font-size:18px;font-weight:700;margin-bottom:4px}
  .meta{font-size:12px;color:#64748b;margin-bottom:16px}
  table{width:100%;border-collapse:collapse}
  th{background:#f1f5f9;padding:8px 10px;border:1px solid #ddd;font-size:12px;font-weight:700;text-align:left}
  @media print{body{padding:0}h1{font-size:14px}.meta{font-size:10px}th,td{font-size:10px;padding:4px 6px}}
</style></head><body>
<h1>${title}</h1>
<div class="meta">생성일: ${new Date().toISOString().slice(0,10)} · 총 ${data.length}건 · Records AI Workspace v3.5</div>
<table>
<tr>${columns.map(c => `<th>${c.label}</th>`).join('')}</tr>
${rows}
</table>
<script>window.onload=()=>window.print()</script>
</body></html>`;
}

// 기록물 내보내기 컬럼 정의
export const RECORD_COLUMNS = [
  { key: 'title', label: '제목' },
  { key: 'category', label: '분류' },
  { key: 'retention_years', label: '보존기간' },
  { key: 'status', label: '상태' },
  { key: 'created_at', label: '생성일' },
];

export const FACT_COLUMNS = [
  { key: 'subject', label: '주제' },
  { key: 'predicate', label: '술어' },
  { key: 'object', label: '대상' },
  { key: 'confidence', label: '신뢰도' },
  { key: 'layer', label: '계층' },
];

export const THESAURUS_COLUMNS = [
  { key: 'term', label: '용어' },
  { key: 'synonyms', label: '동의어' },
  { key: 'broader', label: '상위어' },
  { key: 'narrower', label: '하위어' },
  { key: 'related', label: '관련어' },
  { key: 'domain', label: '도메인' },
];

export const EXPORT_VERSION = '1.0';
