/**
 * ISAD(G) Description Engine
 * 국제 기록물 기술규칙 기반 메타데이터 자동 생성
 * 
 * 7개 기술영역, 26개 기술요소
 */

// ISAD(G) 7개 기술영역
export const ISADG_AREAS = {
  identity: {
    name: '식별영역 (Identity Statement Area)',
    elements: [
      { id: '3.1.1', name: '참조코드', nameEn: 'Reference code(s)', required: true },
      { id: '3.1.2', name: '제목', nameEn: 'Title', required: true },
      { id: '3.1.3', name: '일자', nameEn: 'Date(s)', required: true },
      { id: '3.1.4', name: '기술계층', nameEn: 'Level of description', required: true },
      { id: '3.1.5', name: '기술단위의 규모와 매체', nameEn: 'Extent and medium', required: true },
    ],
  },
  context: {
    name: '배경영역 (Context Area)',
    elements: [
      { id: '3.2.1', name: '생산자명', nameEn: 'Name of creator(s)', required: true },
      { id: '3.2.2', name: '행정연혁/개인이력', nameEn: 'Administrative/Biographical history', required: false },
      { id: '3.2.3', name: '기록물이력', nameEn: 'Archival history', required: false },
      { id: '3.2.4', name: '수집/이관의 직접적 출처', nameEn: 'Immediate source of acquisition', required: false },
    ],
  },
  content: {
    name: '내용과 구조영역 (Content and Structure Area)',
    elements: [
      { id: '3.3.1', name: '범위와 내용', nameEn: 'Scope and content', required: true },
      { id: '3.3.2', name: '평가·폐기·처리일정 정보', nameEn: 'Appraisal, destruction and scheduling', required: false },
      { id: '3.3.3', name: '추가 수집 예정', nameEn: 'Accruals', required: false },
      { id: '3.3.4', name: '정리체계', nameEn: 'System of arrangement', required: false },
    ],
  },
  access: {
    name: '접근과 이용조건 영역 (Conditions of Access and Use Area)',
    elements: [
      { id: '3.4.1', name: '접근조건', nameEn: 'Conditions governing access', required: true },
      { id: '3.4.2', name: '복제조건', nameEn: 'Conditions governing reproduction', required: false },
      { id: '3.4.3', name: '언어/문자', nameEn: 'Language/scripts of material', required: false },
      { id: '3.4.4', name: '물리적 특성과 기술적 요건', nameEn: 'Physical characteristics', required: false },
      { id: '3.4.5', name: '검색도구', nameEn: 'Finding aids', required: false },
    ],
  },
  allied: {
    name: '연관자료 영역 (Allied Materials Area)',
    elements: [
      { id: '3.5.1', name: '원본의 존재와 위치', nameEn: 'Existence and location of originals', required: false },
      { id: '3.5.2', name: '사본의 존재와 위치', nameEn: 'Existence and location of copies', required: false },
      { id: '3.5.3', name: '관련 기술단위', nameEn: 'Related units of description', required: false },
      { id: '3.5.4', name: '출판물 안내', nameEn: 'Publication note', required: false },
    ],
  },
  notes: {
    name: '주기영역 (Notes Area)',
    elements: [
      { id: '3.6.1', name: '주기', nameEn: 'Note', required: false },
    ],
  },
  control: {
    name: '기술통제영역 (Description Control Area)',
    elements: [
      { id: '3.7.1', name: '기록전문가 주기', nameEn: "Archivist's note", required: false },
      { id: '3.7.2', name: '규칙과 관례', nameEn: 'Rules or conventions', required: false },
      { id: '3.7.3', name: '기술일자', nameEn: 'Date(s) of descriptions', required: false },
    ],
  },
};

export type DescriptionLevel = 'fonds' | 'sub-fonds' | 'series' | 'sub-series' | 'file' | 'item';

export interface ISADGRecord {
  referenceCode: string;      // 3.1.1
  title: string;              // 3.1.2
  dates: string;              // 3.1.3
  levelOfDescription: DescriptionLevel; // 3.1.4
  extentAndMedium: string;    // 3.1.5
  creator: string;            // 3.2.1
  scopeAndContent: string;    // 3.3.1
  accessConditions: string;   // 3.4.1
  language?: string;          // 3.4.3
  findingAids?: string;       // 3.4.5
  notes?: string;             // 3.6.1
  archivistNote?: string;     // 3.7.1
  dateOfDescription?: string; // 3.7.3
}

export function generateISADG(input: { title: string; creator: string; date?: string; description?: string }): ISADGRecord {
  const now = new Date().toISOString().slice(0, 10);
  return {
    referenceCode: `KR-NAK-${Date.now().toString(36).toUpperCase()}`,
    title: input.title,
    dates: input.date || now,
    levelOfDescription: 'file',
    extentAndMedium: '전자기록 1건',
    creator: input.creator,
    scopeAndContent: input.description || input.title,
    accessConditions: '공공기록물법에 의거 공개',
    language: '한국어',
    archivistNote: 'AI Agent Workspace 자동 생성',
    dateOfDescription: now,
  };
}

export function validateISADG(record: ISADGRecord): { valid: boolean; missing: string[]; score: number } {
  const required = ['referenceCode', 'title', 'dates', 'levelOfDescription', 'extentAndMedium', 'creator', 'scopeAndContent', 'accessConditions'];
  const missing = required.filter(f => !(record as any)[f]);
  const filled = Object.values(record).filter(v => v).length;
  const total = Object.keys(record).length;
  return { valid: missing.length === 0, missing, score: Math.round((filled / total) * 100) };
}

export function getRequiredElements(): { id: string; name: string; nameEn: string }[] {
  const result: { id: string; name: string; nameEn: string }[] = [];
  for (const area of Object.values(ISADG_AREAS)) {
    for (const el of area.elements) {
      if (el.required) result.push(el);
    }
  }
  return result;
}
