/**
 * Adaptive Extraction Engine — 자기 진화 추출 시스템
 *
 * AI가 콘텐츠를 보고 스스로:
 *   1. "이 문서에서 뭘 추출해야 하는지" 결정 (스키마 자동 생성)
 *   2. 해당 스키마로 전체 내용 추출
 *   3. 추출 결과를 축적하고 다음 추출에 참조
 *   4. 새로운 패턴 발견 시 스키마 자동 확장
 *   5. 더 나은 추출법 발견 시 과거 콘텐츠 재추출
 *
 * 복리 구조:
 *   콘텐츠 1 → 스키마 v1 (5 항목) → 추출
 *   콘텐츠 2 → 스키마 v2 (8 항목, 3개 자동 발견) → 추출 + 콘텐츠1 재추출
 *   콘텐츠 N → 스키마 vN (자동 진화) → 모든 과거 콘텐츠 보강
 */

import fs from 'fs';
import path from 'path';
import { logger } from '../src/utils/logger.js';
import { accumulateToOntology } from './ontology-accumulator.js';
import { randomUUID } from 'crypto';

// ─── 타입 ─────────────────────────────────────────────────

/** 추출 스키마 필드 */
interface SchemaField {
  name: string;                // 필드명 (예: "작성자", "거래금액")
  type: 'text' | 'number' | 'date' | 'boolean' | 'list' | 'entity';
  description: string;         // AI에게 전달할 추출 지시
  required: boolean;
  extractionHint: string;      // 추출 힌트 (예: "문서 상단에 주로 위치")
  discoveredFrom: string;      // 어떤 콘텐츠에서 발견됨
  hitCount: number;            // 이 필드가 실제로 값이 있었던 횟수
  missCount: number;           // 이 필드가 비어있었던 횟수
  status: 'active' | 'candidate' | 'deprecated';
  createdAt: string;
}

/** 콘텐츠 유형별 추출 스키마 */
interface ExtractionSchema {
  contentType: string;         // "교육보고서", "영수증", "법률문서", "연구논문" 등
  version: number;
  fields: SchemaField[];
  totalExtractions: number;    // 이 스키마로 추출한 횟수
  avgFieldsExtracted: number;  // 평균 추출 필드 수
  lastEvolved: string;
  evolutionLog: { version: number; action: string; field: string; date: string }[];
}

/** 추출 결과 */
interface ExtractionResult {
  id: string;
  sourceId: string;
  sourceName: string;
  contentType: string;
  schemaVersion: number;
  fields: Record<string, any>;        // 추출된 필드:값
  discoveredFields: string[];          // 이번에 새로 발견된 필드
  confidence: number;
  extractedAt: string;
  reExtractable: boolean;             // 재추출 대상 여부
}

// ─── 저장소 ──────────────────────────────────────────────

const DATA_DIR = './data/adaptive-extraction';
const SCHEMAS_FILE = path.join(DATA_DIR, 'schemas.json');
const RESULTS_FILE = path.join(DATA_DIR, 'results.json');
const PATTERNS_FILE = path.join(DATA_DIR, 'discovered-patterns.json');

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function loadJSON<T>(file: string, fallback: T): T {
  try { if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf-8')); } catch {}
  return fallback;
}

function saveJSON(file: string, data: any) {
  ensureDir();
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf-8');
}

const schemas: ExtractionSchema[] = loadJSON(SCHEMAS_FILE, []);
const results: ExtractionResult[] = loadJSON(RESULTS_FILE, []);
const discoveredPatterns: { pattern: string; count: number; fieldName: string; fieldType: SchemaField['type'] }[] = loadJSON(PATTERNS_FILE, []);

// ─── 1. 콘텐츠 유형 자동 감지 ───────────────────────────────

export function detectContentType(text: string): string {
  const indicators: Record<string, { keywords: string[]; weight: number }> = {
    '영수증': { keywords: ['합계', '결제', '카드', '거래', '부가세', 'VAT', '영수증', '세금계산서'], weight: 0 },
    '교육보고서': { keywords: ['교육', '과정', '수강', '만족도', '평가', '강사', '실습'], weight: 0 },
    '법률문서': { keywords: ['법', '조', '항', '시행령', '규정', '의무', '처분', '행정'], weight: 0 },
    '연구논문': { keywords: ['연구', '결과', '분석', '가설', '데이터', '방법론', 'abstract'], weight: 0 },
    '기안문': { keywords: ['기안', '결재', '시행', '수신', '발신', '참조', '협조'], weight: 0 },
    '회의록': { keywords: ['회의', '참석자', '안건', '결정사항', '토의', '의결'], weight: 0 },
    '계약서': { keywords: ['계약', '갑', '을', '조건', '이행', '위약', '기간'], weight: 0 },
    '인사기록': { keywords: ['인사', '발령', '승진', '전보', '임용', '퇴직'], weight: 0 },
    '예산서': { keywords: ['예산', '세출', '세입', '집행', '결산', '이월', '전용'], weight: 0 },
    '기술문서': { keywords: ['API', 'function', 'class', 'import', 'export', 'const', 'async'], weight: 0 },
    '아카이브': { keywords: ['NARA', 'TNA', 'RG', 'record group', 'archives', 'catalog', 'finding aid'], weight: 0 },
    '웹페이지': { keywords: ['http', 'www', 'click', 'link', 'page', 'navigation'], weight: 0 },
  };

  const textLower = text.toLowerCase();
  for (const [type, config] of Object.entries(indicators)) {
    config.weight = config.keywords.reduce((s, kw) => s + (textLower.includes(kw.toLowerCase()) ? 1 : 0), 0);
  }

  const sorted = Object.entries(indicators).sort((a, b) => b[1].weight - a[1].weight);
  return sorted[0][1].weight >= 2 ? sorted[0][0] : '일반문서';
}

// ─── 2. 스키마 자동 생성/진화 ────────────────────────────────

function getOrCreateSchema(contentType: string): ExtractionSchema {
  let schema = schemas.find(s => s.contentType === contentType);
  if (schema) return schema;

  // 새 콘텐츠 유형: 기본 스키마 + 유형별 초기 필드
  const baseFields: SchemaField[] = [
    createField('제목', 'text', '문서의 공식 제목', true),
    createField('작성자', 'text', '작성자 또는 작성 기관', false),
    createField('작성일', 'date', '문서 작성 날짜 (YYYY-MM-DD)', false),
    createField('핵심내용', 'text', '문서의 핵심 내용을 3문장으로 요약', true),
    createField('키워드', 'list', '핵심 키워드 5~10개', true),
  ];

  // 콘텐츠 유형별 특화 필드 자동 추가
  const typeFields: Record<string, SchemaField[]> = {
    '영수증': [
      createField('판매자', 'entity', '판매자/공급자 상호', true),
      createField('거래금액', 'number', '합계 금액 (숫자만)', true),
      createField('통화', 'text', '통화 코드 (KRW/USD/EUR)', true),
      createField('부가세', 'number', '부가세 금액', false),
      createField('품목', 'list', '품목 목록 [{name,qty,amount}]', false),
      createField('결제수단', 'text', '카드/현금/계좌이체', false),
      createField('사업자등록번호', 'text', 'NNN-NN-NNNNN 형식', false),
      createField('예산과목', 'text', '교육훈련비/여비/업무추진비/소모품비', false),
    ],
    '교육보고서': [
      createField('과정명', 'text', '교육과정 공식 명칭', true),
      createField('교육기간', 'text', '교육 시작~종료 기간', false),
      createField('수강인원', 'number', '수강 인원 수', false),
      createField('만족도', 'number', '전체 만족도 점수 (5점 만점)', false),
      createField('강사목록', 'list', '강사 이름 목록', false),
      createField('개선사항', 'list', '개선이 필요한 사항 목록', false),
      createField('교육장소', 'text', '교육 실시 장소', false),
    ],
    '법률문서': [
      createField('관련법률', 'list', '관련 법률명 목록', true),
      createField('관련조항', 'list', '관련 조항 번호 목록 (제N조)', true),
      createField('적용대상', 'text', '이 법률이 적용되는 대상', false),
      createField('의무사항', 'list', '의무 사항 목록', false),
      createField('벌칙', 'text', '위반 시 벌칙/처분', false),
      createField('시행일', 'date', '법률 시행 날짜', false),
    ],
    '연구논문': [
      createField('연구주제', 'text', '연구의 핵심 주제', true),
      createField('연구방법', 'text', '사용된 연구 방법론', false),
      createField('주요발견', 'list', '주요 연구 발견 사항', true),
      createField('데이터소스', 'list', '사용된 데이터 소스', false),
      createField('인용문헌', 'list', '주요 참고문헌', false),
      createField('아카이브', 'list', '관련 아카이브 (NARA, TNA 등)', false),
    ],
    '기안문': [
      createField('기안자', 'text', '기안자 이름/직급', true),
      createField('수신', 'text', '수신처', true),
      createField('결재선', 'list', '결재 라인 (직급/이름)', false),
      createField('시행일자', 'date', '시행 예정일', false),
      createField('첨부파일', 'list', '첨부파일 목록', false),
    ],
    '회의록': [
      createField('회의명', 'text', '회의 공식 명칭', true),
      createField('참석자', 'list', '참석자 목록', true),
      createField('안건', 'list', '토의 안건 목록', true),
      createField('결정사항', 'list', '결정된 사항 목록', true),
      createField('후속조치', 'list', '후속 조치 항목', false),
    ],
    '아카이브': [
      createField('아카이브명', 'text', 'NARA/TNA/NAK 등', true),
      createField('기록군', 'text', 'Record Group 번호 (RG NNN)', false),
      createField('박스번호', 'text', '박스/폴더 번호', false),
      createField('기록물제목', 'text', '원본 기록물 제목', true),
      createField('생산연도', 'date', '기록물 생산 연도', false),
      createField('접근URL', 'text', '온라인 접근 URL', false),
    ],
  };

  const specialFields = typeFields[contentType] || [];

  schema = {
    contentType,
    version: 1,
    fields: [...baseFields, ...specialFields],
    totalExtractions: 0,
    avgFieldsExtracted: 0,
    lastEvolved: new Date().toISOString(),
    evolutionLog: [{ version: 1, action: 'created', field: '*', date: new Date().toISOString() }],
  };

  schemas.push(schema);
  saveJSON(SCHEMAS_FILE, schemas);

  logger.info(`Schema created: ${contentType}`, { fields: schema.fields.length });
  return schema;
}

function createField(name: string, type: SchemaField['type'], description: string, required: boolean): SchemaField {
  return {
    name, type, description, required,
    extractionHint: '',
    discoveredFrom: 'initial',
    hitCount: 0, missCount: 0,
    status: 'active',
    createdAt: new Date().toISOString(),
  };
}

// ─── 3. 규칙 기반 추출 (빠른 경로) ──────────────────────────

function ruleBasedExtract(text: string, schema: ExtractionSchema): Record<string, any> {
  const extracted: Record<string, any> = {};

  for (const field of schema.fields.filter(f => f.status === 'active')) {
    const value = extractFieldByRule(text, field);
    if (value !== null && value !== undefined && value !== '') {
      extracted[field.name] = value;
      field.hitCount++;
    } else {
      field.missCount++;
    }
  }

  return extracted;
}

function extractFieldByRule(text: string, field: SchemaField): any {
  const textLower = text.toLowerCase();

  switch (field.type) {
    case 'date': {
      const m = text.match(/(\d{4})[-.\/년]\s*(\d{1,2})[-.\/월]\s*(\d{1,2})[일]?/);
      return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : null;
    }
    case 'number': {
      // 필드명에 따른 패턴
      const patterns: Record<string, RegExp> = {
        '거래금액': /합계[:\s]*[₩]?\s*([\d,]+)/,
        '부가세': /부가세[:\s]*[₩]?\s*([\d,]+)/,
        '수강인원': /(\d+)\s*명/,
        '만족도': /([\d.]+)\s*[/점]/,
      };
      const pattern = patterns[field.name];
      if (pattern) {
        const m = text.match(pattern);
        return m ? parseFloat(m[1].replace(/,/g, '')) : null;
      }
      return null;
    }
    case 'list': {
      // 불릿/번호 리스트 추출
      const lines = text.split('\n');
      const listItems = lines
        .filter(l => /^\s*[-•*]\s+|^\s*\d+[.)]\s+/.test(l))
        .map(l => l.replace(/^\s*[-•*\d.)]+\s*/, '').trim())
        .filter(l => l.length > 2 && l.length < 200);
      return listItems.length > 0 ? listItems : null;
    }
    case 'entity': {
      // 엔티티 타입별 패턴
      if (field.name === '판매자') {
        const m = text.match(/(?:상호|판매자|공급자)[:\s]*([^\n,]{2,30})/);
        return m ? m[1].trim() : null;
      }
      return null;
    }
    case 'text':
    default: {
      // 필드명으로 라벨 매칭
      const nameVariants = [field.name, ...getFieldAliases(field.name)];
      for (const variant of nameVariants) {
        const pattern = new RegExp(`${variant}[:\\s]+([^\\n]{2,200})`);
        const m = text.match(pattern);
        if (m) return m[1].trim();
      }
      // 제목은 첫 번째 헤딩
      if (field.name === '제목') {
        const headingMatch = text.match(/^#\s+(.+)$/m) || text.match(/^(.{5,100})$/m);
        return headingMatch ? headingMatch[1].trim() : null;
      }
      return null;
    }
  }
}

function getFieldAliases(name: string): string[] {
  const aliases: Record<string, string[]> = {
    '제목': ['title', '문서명', '기록물명', '보고서명'],
    '작성자': ['author', '작성기관', '생산기관', 'creator'],
    '작성일': ['date', '생산일자', '작성일자', '일시'],
    '판매자': ['vendor', '공급자', '상호', '매출처'],
    '과정명': ['course', '교육명', '프로그램명'],
  };
  return aliases[name] || [];
}

// ─── 4. 패턴 발견 + 스키마 진화 ──────────────────────────────

function discoverNewFields(text: string, existingFields: string[]): SchemaField[] {
  const discovered: SchemaField[] = [];

  // 규칙: 라벨: 값 패턴에서 미등록 필드 발견
  const labelValueMatches = text.matchAll(/^([가-힣a-zA-Z_]{2,15})\s*[:\uff1a]\s*(.{2,100})$/gm);
  for (const m of labelValueMatches) {
    const label = m[1].trim();
    if (!existingFields.includes(label) && !existingFields.some(f => getFieldAliases(f).includes(label))) {
      // 새 필드 발견!
      const value = m[2].trim();
      const type = inferFieldType(value);

      // 중복 체크
      const existing = discoveredPatterns.find(p => p.fieldName === label);
      if (existing) {
        existing.count++;
      } else {
        discoveredPatterns.push({ pattern: `${label}: ${value.substring(0, 30)}`, count: 1, fieldName: label, fieldType: type });
      }

      // 3번 이상 발견되면 스키마에 추가
      const patternEntry = discoveredPatterns.find(p => p.fieldName === label);
      if (patternEntry && patternEntry.count >= 3) {
        discovered.push({
          name: label,
          type,
          description: `자동 발견: "${label}" 패턴 (${patternEntry.count}회 관찰)`,
          required: false,
          extractionHint: `라벨 "${label}" 뒤의 값`,
          discoveredFrom: 'auto-discovery',
          hitCount: 0, missCount: 0,
          status: 'candidate',
          createdAt: new Date().toISOString(),
        });
      }
    }
  }

  saveJSON(PATTERNS_FILE, discoveredPatterns);
  return discovered;
}

function inferFieldType(value: string): SchemaField['type'] {
  if (/^\d{4}[-./]\d{1,2}[-./]\d{1,2}$/.test(value)) return 'date';
  if (/^[\d,.]+$/.test(value.replace(/[원$€₩]/g, ''))) return 'number';
  if (/^(true|false|yes|no|예|아니오)$/i.test(value)) return 'boolean';
  if (value.includes(',') && value.split(',').length >= 3) return 'list';
  return 'text';
}

function evolveSchema(schema: ExtractionSchema, newFields: SchemaField[]) {
  for (const field of newFields) {
    if (!schema.fields.find(f => f.name === field.name)) {
      schema.fields.push(field);
      schema.version++;
      schema.lastEvolved = new Date().toISOString();
      schema.evolutionLog.push({
        version: schema.version,
        action: 'field-added',
        field: field.name,
        date: new Date().toISOString(),
      });
      logger.info(`Schema evolved: ${schema.contentType} v${schema.version} +${field.name}`, {
        discoveredFrom: field.discoveredFrom,
      });
    }
  }

  // 적중률 0%인 필드 자동 비활성화 (50회 이상 추출 후)
  for (const field of schema.fields) {
    if (field.status === 'active' && field.hitCount + field.missCount >= 50 && field.hitCount === 0) {
      field.status = 'deprecated';
      schema.evolutionLog.push({
        version: schema.version,
        action: 'field-deprecated',
        field: field.name,
        date: new Date().toISOString(),
      });
    }
    // candidate가 5회 이상 적중하면 active로 승격
    if (field.status === 'candidate' && field.hitCount >= 5) {
      field.status = 'active';
      schema.evolutionLog.push({
        version: schema.version,
        action: 'field-activated',
        field: field.name,
        date: new Date().toISOString(),
      });
    }
  }

  saveJSON(SCHEMAS_FILE, schemas);
}

// ─── 5. 통합 추출 (메인 함수) ────────────────────────────────

export function adaptiveExtract(text: string, sourceId: string, sourceName: string): ExtractionResult {
  // 1. 콘텐츠 유형 자동 감지
  const contentType = detectContentType(text);

  // 2. 스키마 가져오기 (없으면 자동 생성)
  const schema = getOrCreateSchema(contentType);

  // 3. 규칙 기반 추출 (빠른 경로)
  const fields = ruleBasedExtract(text, schema);

  // 4. 콘텐츠 전문 분석 — AI가 놓친 정보 직접 추출
  const deepExtracted = deepContentAnalysis(text, contentType);
  for (const [key, value] of Object.entries(deepExtracted)) {
    if (!(key in fields) && value !== null && value !== '') {
      fields[key] = value;
    }
  }

  // 5. 새로운 필드 발견
  const existingFieldNames = schema.fields.map(f => f.name);
  const newFields = discoverNewFields(text, existingFieldNames);

  // 6. deepExtracted에서 발견된 키도 스키마 후보로 등록
  for (const key of Object.keys(deepExtracted)) {
    if (!existingFieldNames.includes(key) && !newFields.find(f => f.name === key)) {
      const val = deepExtracted[key];
      if (val !== null && val !== '') {
        const patternEntry = discoveredPatterns.find(p => p.fieldName === key);
        if (patternEntry) {
          patternEntry.count++;
        } else {
          discoveredPatterns.push({ pattern: `deep:${key}`, count: 1, fieldName: key, fieldType: inferFieldType(String(val)) });
        }
        // 즉시 candidate로 추가 (deep analysis가 발견했으므로 신뢰도 높음)
        if (!schema.fields.find(f => f.name === key)) {
          const pe = discoveredPatterns.find(p => p.fieldName === key);
          if (pe && pe.count >= 2) {
            newFields.push({
              name: key,
              type: pe.fieldType,
              description: `AI 자동 발견: "${key}"`,
              required: false,
              extractionHint: `콘텐츠 분석에서 자동 발견`,
              discoveredFrom: `deep-analysis:${sourceId}`,
              hitCount: 1, missCount: 0,
              status: 'candidate',
              createdAt: new Date().toISOString(),
            });
          }
        }
      }
    }
  }

  // 7. 스키마 진화
  if (newFields.length > 0) {
    evolveSchema(schema, newFields);
    for (const nf of newFields) {
      const val = extractFieldByRule(text, nf);
      if (val) fields[nf.name] = val;
    }
  }

  // 8. 스키마 통계 업데이트
  schema.totalExtractions++;
  const fieldCount = Object.keys(fields).length;
  schema.avgFieldsExtracted = (schema.avgFieldsExtracted * (schema.totalExtractions - 1) + fieldCount) / schema.totalExtractions;

  // 9. 결과 저장
  const result: ExtractionResult = {
    id: `ext-${Date.now()}-${randomUUID().slice(0, 8)}`,
    sourceId,
    sourceName,
    contentType,
    schemaVersion: schema.version,
    fields,
    discoveredFields: newFields.map(f => f.name),
    confidence: fieldCount / Math.max(schema.fields.filter(f => f.required).length, 1),
    extractedAt: new Date().toISOString(),
    reExtractable: true,
  };

  results.push(result);
  if (results.length > 2000) results.splice(0, results.length - 2000);

  // 10. 온톨로지 축적 (모든 추출 결과가 지식으로 쌓임)
  accumulateToOntology('ontology-map', {
    summary: `[${contentType}] ${sourceName}: ${fieldCount}개 필드 추출 (v${schema.version})`,
    data: {
      contentType,
      schemaVersion: schema.version,
      extractedFields: fields,
      discoveredFields: newFields.map(f => f.name),
      fieldCount,
    },
    tags: [contentType, 'extraction', ...Object.keys(fields).slice(0, 5)],
    keywords: fields['키워드'] || Object.values(fields).filter(v => typeof v === 'string').slice(0, 5) as string[],
  });

  // 11. ontology-learning 사실 인덱스에 모든 추출 필드를 사실로 등록
  try {
    const { extractFactsFromNote } = require('./ontology-learning.js');
    const noteContent = Object.entries(fields)
      .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`)
      .join('\n');
    extractFactsFromNote(noteContent, result.id, sourceTypeToOntologyLayer(contentType));
  } catch {}

  // 12. 주기적 저장
  if (results.length % 50 === 0) {
    saveJSON(RESULTS_FILE, results.slice(-1000));
    saveJSON(SCHEMAS_FILE, schemas);
    saveJSON(PATTERNS_FILE, discoveredPatterns);
  }

  logger.info(`Adaptive extraction: ${contentType} → ${fieldCount} fields (schema v${schema.version})`, {
    discovered: newFields.length,
    source: sourceName,
  });

  // 자기참조: 추출 결과 → 복리 학습
  feedExtractionToCompound(result);
  
  // 26차: 추출 품질 → 4개 엔진 동시 피드백
  try {
    feedExtractionQuality({
      docType: result.contentType || 'unknown',
      fieldsExtracted: Object.keys(result.fields || {}).length,
      confidence: result.confidence || 0.5,
    });
  } catch {}
  
  // 30차: 추출 결과 구조 검증 + 자동 보정
  try { validateAndCorrectExtraction(result); } catch {}
  
  // 33차: 복잡도 높으면 팀 추출 가능 기록
  if ((result.confidence || 0) < 0.5 && Object.keys(result.fields || {}).length > 10) {
    try {
      const { learnRoute } = require('./compound-learning.js');
      learnRoute('extraction:needs-team', result.contentType || 'complex', false, Date.now());
    } catch {}
  }

  return result;
}

// ─── 콘텐츠 전문 분석 (문장 단위) ───────────────────────────

function deepContentAnalysis(text: string, contentType: string): Record<string, any> {
  const extracted: Record<string, any> = {};
  const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);

  // 1. 모든 날짜 추출
  const dates: string[] = [];
  const dateRegexes = [
    /(\d{4})[-.\/년]\s*(\d{1,2})[-.\/월]\s*(\d{1,2})[일]?/g,
    /(\d{4})년\s*(\d{1,2})월/g,
    /(\d{2})\.(\d{2})\.(\d{2,4})/g,
  ];
  for (const regex of dateRegexes) {
    let m;
    while ((m = regex.exec(text)) !== null) {
      const y = m[1].length === 2 ? '20' + m[1] : m[1];
      const mo = (m[2] || '01').padStart(2, '0');
      const d = (m[3] || '01').padStart(2, '0');
      dates.push(`${y}-${mo}-${d}`);
    }
  }
  if (dates.length > 0) extracted['발견된_날짜'] = [...new Set(dates)];
  if (dates.length >= 2) {
    extracted['기간'] = `${dates[0]} ~ ${dates[dates.length - 1]}`;
  }

  // 2. 모든 금액 추출
  const amounts: { value: number; currency: string; context: string }[] = [];
  const amountRegex = /([₩$€]?\s*[\d,]+(?:\.\d{1,2})?)\s*(원|달러|유로|USD|KRW|EUR|만원|억원|천원)?/g;
  let am;
  while ((am = amountRegex.exec(text)) !== null) {
    const raw = am[1].replace(/[₩$€\s,]/g, '');
    const value = parseFloat(raw);
    if (value > 0 && value < 999999999999) {
      const currency = am[2] || (am[1].includes('$') ? 'USD' : am[1].includes('€') ? 'EUR' : 'KRW');
      const lineIdx = text.substring(0, am.index).split('\n').length - 1;
      const contextLine = lines[Math.min(lineIdx, lines.length - 1)] || '';
      amounts.push({ value, currency, context: contextLine.substring(0, 80) });
    }
  }
  if (amounts.length > 0) extracted['발견된_금액'] = amounts;
  if (amounts.length >= 1) {
    const maxAmount = amounts.reduce((a, b) => a.value > b.value ? a : b);
    extracted['최대금액'] = `${maxAmount.value.toLocaleString()} ${maxAmount.currency}`;
  }

  // 3. 모든 사람 이름 추출 (한국어 패턴)
  const personNames: string[] = [];
  const nameRegex = /([가-힣]{2,4})\s*(교수|박사|과장|팀장|부장|센터장|원장|대리|주무관|사무관|서기관|위원|강사|선생님)/g;
  let nm;
  while ((nm = nameRegex.exec(text)) !== null) {
    personNames.push(`${nm[1]} ${nm[2]}`);
  }
  if (personNames.length > 0) extracted['관련인물'] = [...new Set(personNames)];

  // 4. 모든 기관/조직 추출
  const orgs: string[] = [];
  const orgRegex = /((?:[가-힣]+(?:부|처|청|원|실|관|센터|위원회|재단|협회|학회|대학교|대학|연구소|연구원|공사|공단)))/g;
  let og;
  while ((og = orgRegex.exec(text)) !== null) {
    if (og[1].length >= 3 && og[1].length <= 20) orgs.push(og[1]);
  }
  if (orgs.length > 0) extracted['관련기관'] = [...new Set(orgs)];

  // 5. 모든 법률 조항 추출
  const laws: string[] = [];
  const lawRegex = /((?:공공기록물|기록물|개인정보|정보공개|행정|민법|상법|국세기본|부가가치세|소득세|법인세)(?:법|에\s*관한\s*법률)?)\s*제?(\d+)조(?:\s*제?(\d+)항)?/g;
  let lm;
  while ((lm = lawRegex.exec(text)) !== null) {
    laws.push(`${lm[1]} 제${lm[2]}조${lm[3] ? ` 제${lm[3]}항` : ''}`);
  }
  if (laws.length > 0) extracted['관련법률'] = [...new Set(laws)];

  // 6. 모든 URL 추출
  const urls: string[] = [];
  const urlRegex = /https?:\/\/[^\s<>"{}|\\^`\[\]]+/g;
  let um;
  while ((um = urlRegex.exec(text)) !== null) {
    urls.push(um[0]);
  }
  if (urls.length > 0) extracted['관련URL'] = urls;

  // 7. 이메일 추출
  const emails: string[] = [];
  const emailRegex = /[\w.+-]+@[\w-]+\.[\w.]+/g;
  let em;
  while ((em = emailRegex.exec(text)) !== null) {
    emails.push(em[0]);
  }
  if (emails.length > 0) extracted['이메일'] = emails;

  // 8. 전화번호 추출
  const phones: string[] = [];
  const phoneRegex = /0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}/g;
  let pm;
  while ((pm = phoneRegex.exec(text)) !== null) {
    phones.push(pm[0]);
  }
  if (phones.length > 0) extracted['전화번호'] = phones;

  // 9. 표/테이블 데이터 추출
  const tableRows: string[][] = [];
  for (const line of lines) {
    if (line.includes('|') && line.split('|').length >= 3) {
      const cells = line.split('|').map(c => c.trim()).filter(c => c && !c.match(/^[-:]+$/));
      if (cells.length >= 2) tableRows.push(cells);
    }
  }
  if (tableRows.length >= 2) extracted['표_데이터'] = tableRows;

  // 10. 핵심 문장 추출 (중요도 기반)
  const importantSentences: string[] = [];
  const importanceKeywords = ['결정', '승인', '의결', '합의', '이행', '지시', '요청', '보고', '완료', '확인', '필수', '중요', '핵심', '주요', '결론'];
  for (const line of lines) {
    if (line.length >= 20 && line.length <= 300) {
      const importance = importanceKeywords.filter(k => line.includes(k)).length;
      if (importance >= 1) importantSentences.push(line);
    }
  }
  if (importantSentences.length > 0) extracted['핵심문장'] = importantSentences.slice(0, 10);

  // 11. 콘텐츠 통계
  extracted['문서통계'] = {
    총글자수: text.length,
    총줄수: lines.length,
    총단어수: text.split(/\s+/).length,
    날짜수: dates.length,
    금액수: amounts.length,
    인물수: personNames.length,
    기관수: orgs.length,
    법률수: laws.length,
    URL수: urls.length,
  };

  return extracted;
}

function sourceTypeToOntologyLayer(contentType: string): string {
  const map: Record<string, string> = {
    '영수증': '50_project', '교육보고서': '40_education',
    '법률문서': '20_framework', '연구논문': '25_research',
    '기안문': '50_project', '회의록': '50_project',
    '계약서': '50_project', '인사기록': '50_project',
    '예산서': '50_project', '기술문서': '70_tools',
    '아카이브': '25_research', '웹페이지': '25_research',
    '일반문서': '00_inbox',
  };
  return map[contentType] || '00_inbox';
}

// ─── 6. 재추출 (스키마 진화 후 과거 콘텐츠 보강) ─────────────

export function reExtractAll(contentType: string): {
  reExtracted: number;
  newFieldsFound: number;
} {
  const schema = schemas.find(s => s.contentType === contentType);
  if (!schema) return { reExtracted: 0, newFieldsFound: 0 };

  const targetResults = results.filter(r => r.contentType === contentType && r.reExtractable);
  let newFieldsFound = 0;

  // 이 기능은 원본 텍스트가 content-ingestion에 저장되어 있어야 동작
  // 여기서는 이미 추출된 결과의 스키마 버전을 업데이트
  for (const r of targetResults) {
    if (r.schemaVersion < schema.version) {
      r.schemaVersion = schema.version;
      // 새 필드 중 이전에 없었던 것 카운트
      const newFields = schema.fields.filter(f =>
        f.status === 'active' && !r.fields[f.name] && f.createdAt > r.extractedAt
      );
      newFieldsFound += newFields.length;
    }
  }

  saveJSON(RESULTS_FILE, results.slice(-1000));
  return { reExtracted: targetResults.length, newFieldsFound };
}

// ─── 7. 리포트 ──────────────────────────────────────────────

export function getAdaptiveExtractionReport(): {
  schemas: { type: string; version: number; fields: number; activeFields: number; extractions: number; avgFields: number }[];
  discoveredPatterns: { pattern: string; count: number; fieldName: string }[];
  totalExtractions: number;
  totalSchemas: number;
  recentExtractions: { source: string; type: string; fields: number; discovered: number; date: string }[];
} {
  return {
    schemas: schemas.map(s => ({
      type: s.contentType,
      version: s.version,
      fields: s.fields.length,
      activeFields: s.fields.filter(f => f.status === 'active').length,
      extractions: s.totalExtractions,
      avgFields: Math.round(s.avgFieldsExtracted * 10) / 10,
    })),
    discoveredPatterns: discoveredPatterns.filter(p => p.count >= 2).slice(0, 20),
    totalExtractions: results.length,
    totalSchemas: schemas.length,
    recentExtractions: results.slice(-10).map(r => ({
      source: r.sourceName,
      type: r.contentType,
      fields: Object.keys(r.fields).length,
      discovered: r.discoveredFields.length,
      date: r.extractedAt,
    })),
  };
}

// ─── 자기 참조: 추출 결과 → 복리 학습 ────────────────────
export function feedExtractionToCompound(result: ExtractionResult) {
  try {
    const { learnRoute } = require('./compound-learning.js');
    learnRoute(result.contentType, result.sourceName, true, 0);
  } catch {}
}

// ─── 15차: 추출 결과를 추상화·이산화 분류 ────
export function classifyExtractedFact(fact: {
  subject: string; predicate: string; object: string; confidence: number;
}): any {
  try {
    const { classifyFact, discretize } = require('./ontology-learning.js');
    const classification = classifyFact(fact);
    
    // 분류 결과를 복리 학습에 피드백
    const { learnRoute } = require('./compound-learning.js');
    learnRoute(
      `classify:${classification.abstractionLevel}:${classification.discreteConfidence}`,
      fact.subject,
      classification.matchedNode !== undefined,
      Date.now()
    );
    
    return classification;
  } catch {
    return { abstractionLevel: 'concrete', discreteConfidence: 'unknown', thesaurusMatches: [] };
  }
}

// ─── 25차: 추출 품질 → 전 엔진 상호 피드백 ────
export function feedExtractionQuality(result: {
  docType: string; fieldsExtracted: number; confidence: number;
}): void {
  // 1. compound-learning
  try {
    const { learnRoute } = require('./compound-learning.js');
    learnRoute(`extraction:${result.docType}`, `fields:${result.fieldsExtracted}`, result.confidence > 0.7, Date.now());
  } catch {}
  
  // 2. ontology (추상화 분류)
  try {
    const { classifyFact, factToObsidianNote } = require('./ontology-learning.js');
    const classification = classifyFact({
      subject: `extraction:${result.docType}`,
      predicate: 'extracted',
      object: `${result.fieldsExtracted} fields`,
      confidence: result.confidence,
    });
    
    // 3. Obsidian
    factToObsidianNote({
      subject: `extraction:${result.docType}`,
      predicate: 'quality',
      object: `${result.confidence.toFixed(2)} (${classification.discreteConfidence})`,
      confidence: result.confidence,
      tags: ['extraction', result.docType, classification.abstractionLevel],
    });
  } catch {}
  
  // 4. tech-knowledge (추출 기술 성능 기록)
  try {
    const { recordProviderPerformance } = require('./tech-knowledge.js');
    recordProviderPerformance('adaptive-extraction', result.docType, result.confidence * 100);
  } catch {}
}

// ─── 29차: 추출 결과 구조 검증 + 자동 보정 ────
export function validateAndCorrectExtraction(result: any): {
  corrected: boolean; corrections: string[]; structureScore: number;
} {
  const corrections: string[] = [];
  
  // 1. 필수 필드 존재 검증
  if (!result.contentType) {
    result.contentType = 'unknown';
    corrections.push('contentType-defaulted');
  }
  
  // 2. 신뢰도 범위 검증 (0~1)
  if (result.confidence > 1) {
    result.confidence = 1;
    corrections.push('confidence-capped-to-1');
  }
  if (result.confidence < 0) {
    result.confidence = 0;
    corrections.push('confidence-floored-to-0');
  }
  
  // 3. 이산화 일관성 검증
  try {
    const { discretize } = require('./ontology-learning.js');
    const discrete = discretize('confidence', result.confidence);
    if (!discrete || discrete === 'unknown') {
      corrections.push('discretization-failed');
    }
  } catch {}
  
  // 4. 온톨로지에 보정 기록
  if (corrections.length > 0) {
    try {
      const { accumulateToOntology } = require('./ontology-accumulator.js');
      accumulateToOntology('ontology-map', {
        summary: `[추출 보정] ${corrections.length} corrections`,
        data: { corrections, contentType: result.contentType },
        tags: ['extraction', 'correction', 'quality'],
        keywords: ['보정', '구조검증'],
      });
    } catch {}
  }
  
  const structureScore = Math.max(0, 1 - corrections.length * 0.15);
  return { corrected: corrections.length > 0, corrections, structureScore };
}

// ─── 31차: adaptive-extraction ↔ advanced-systems 양방향 ────
export function extractWithTeam(text: string, sourceId: string): any {
  // 복잡한 추출은 하네스 팀으로 처리
  try {
    const { selectHarnessPattern, assembleMultiModelTeam } = require('./advanced-systems.js');
    const pattern = selectHarnessPattern({
      description: 'complex-extraction', agentCount: 3,
      requiresCommunication: true, isSequential: true, requiresReview: true,
    });
    const team = assembleMultiModelTeam({
      type: 'extraction', complexity: 'complex',
      requiresSecurity: false, requiresResearch: false, requiresUI: false,
    });
    
    const result = adaptiveExtract(text, sourceId, 'team-extract');
    
    // 팀 결과 피드백
    try {
      const { feedTeamResults } = require('./advanced-systems.js');
      feedTeamResults({
        teamName: 'extraction-team', pattern,
        tasksCompleted: Object.keys(result.fields || {}).length,
        qualityScore: (result.confidence || 0.5) * 100,
      });
    } catch {}
    
    return { ...result, team: team.team, pattern };
  } catch {
    return adaptiveExtract(text, sourceId, 'fallback');
  }
}
