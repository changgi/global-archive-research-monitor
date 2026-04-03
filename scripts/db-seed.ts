/**
 * DB Seed — 샘플 기록물 데이터 생성
 */

import { getDatabase } from '../src/services/database.js';
import { nanoid } from 'nanoid';

const db = getDatabase();

const sampleRecords = [
  {
    id: `REC-${nanoid(10)}`,
    title: '2025년도 기록관리교육센터 운영 실적 보고서',
    classification: '일반문서' as const,
    retentionPeriod: '10년' as const,
    status: 'active' as const,
    creator: '교육운영팀',
    department: '기록관리교육센터',
    description: '2025년도 기록관리교육센터의 연간 운영 실적 및 성과 분석 보고서',
    keywords: ['교육센터', '운영실적', '성과분석', '2025'],
    fileCount: 3,
    metadata: { referenceCode: 'NAK-EDU-2025-001', levelOfDescription: '건' },
  },
  {
    id: `REC-${nanoid(10)}`,
    title: 'AI 기록관리 역량강화 과정 교육교재',
    classification: '간행물' as const,
    retentionPeriod: '영구' as const,
    status: 'active' as const,
    creator: '교육기획팀',
    department: '기록관리교육센터',
    description: '2026년 AI 기록관리 역량강화 과정 교육용 교재 (교수자용)',
    keywords: ['AI', '기록관리', '교육교재', '역량강화'],
    fileCount: 1,
    metadata: { referenceCode: 'NAK-EDU-2026-T01', levelOfDescription: '건', languageOfMaterial: 'kor' },
  },
  {
    id: `REC-${nanoid(10)}`,
    title: '공공기록물 관리에 관한 법률 시행령 개정안 검토 의견서',
    classification: '일반문서' as const,
    retentionPeriod: '30년' as const,
    status: 'active' as const,
    creator: '법제팀',
    department: '기록정책과',
    description: '공공기록물법 시행령 일부개정령안에 대한 관계기관 검토 의견 취합 및 분석',
    keywords: ['공공기록물법', '시행령', '개정', '검토의견'],
    fileCount: 5,
    metadata: { referenceCode: 'NAK-POL-2025-012', levelOfDescription: '건' },
  },
  {
    id: `REC-${nanoid(10)}`,
    title: '수강생 만족도 설문조사 결과 (2026년 상반기)',
    classification: '일반문서' as const,
    retentionPeriod: '5년' as const,
    status: 'active' as const,
    creator: '교육운영팀',
    department: '기록관리교육센터',
    description: '2026년 상반기 전체 교육과정 수강생 만족도 설문 원시데이터 및 분석 결과',
    keywords: ['만족도', '설문조사', '수강생', '교육평가'],
    fileCount: 2,
    metadata: { referenceCode: 'NAK-EDU-2026-S01' },
  },
  {
    id: `REC-${nanoid(10)}`,
    title: '기록관리 전문인력 양성 중장기 발전계획 (2025-2030)',
    classification: '일반문서' as const,
    retentionPeriod: '영구' as const,
    status: 'active' as const,
    creator: '기획조정과',
    department: '국가기록원',
    description: '기록관리 전문인력 양성을 위한 5개년 중장기 발전계획서',
    keywords: ['전문인력', '양성계획', '중장기', '발전계획'],
    fileCount: 1,
    metadata: { referenceCode: 'NAK-PLN-2025-001', levelOfDescription: '건' },
  },
  {
    id: `REC-${nanoid(10)}`,
    title: '행정박물 실태조사 보고서 (대전광역시)',
    classification: '행정박물' as const,
    retentionPeriod: '준영구' as const,
    status: 'active' as const,
    creator: '기록보존과',
    department: '기록보존서비스과',
    description: '대전광역시 소재 공공기관 행정박물 보유 현황 실태조사 및 관리방안',
    keywords: ['행정박물', '실태조사', '대전', '관리방안'],
    fileCount: 8,
    metadata: { referenceCode: 'NAK-PRE-2025-003' },
  },
  {
    id: `REC-${nanoid(10)}`,
    title: '전자기록물 장기보존포맷 변환 결과보고',
    classification: '전자기록물' as const,
    retentionPeriod: '30년' as const,
    status: 'active' as const,
    creator: '디지털기록팀',
    department: '기록보존서비스과',
    description: '2025년도 전자기록물 장기보존포맷(PDF/A-3) 일괄 변환 작업 결과 보고',
    keywords: ['장기보존', 'PDF/A', '전자기록물', '포맷변환'],
    fileCount: 4,
    metadata: { referenceCode: 'NAK-DIG-2025-007', physicalCharacteristics: 'PDF/A-3' },
  },
  {
    id: `REC-${nanoid(10)}`,
    title: '6.25 전쟁기 미군 노획문서 목록 (RG 242)',
    classification: '일반문서' as const,
    retentionPeriod: '영구' as const,
    status: 'preserved' as const,
    creator: '해외기록조사팀',
    department: '대통령기록관',
    description: 'NARA RG 242 소장 한국전쟁기 미군 노획 북한문서 목록 및 해제',
    keywords: ['한국전쟁', 'NARA', 'RG242', '노획문서', '북한'],
    fileCount: 12,
    metadata: {
      referenceCode: 'NAK-FOR-RG242-001',
      levelOfDescription: '시리즈',
      scopeAndContent: 'NARA Record Group 242에 포함된 한국전쟁기 미군이 노획한 북한 문서 컬렉션',
      relatedUnits: ['RG 331', 'RG 554'],
    },
  },
  {
    id: `REC-${nanoid(10)}`,
    title: '소방시설등 자체점검 결과보고서 (2025)',
    classification: '일반문서' as const,
    retentionPeriod: '5년' as const,
    status: 'active' as const,
    creator: '총무과',
    department: '기록관리교육센터',
    description: '기록관리교육센터 건물 소방시설 자체점검 결과 보고서',
    keywords: ['소방', '자체점검', '안전', '시설관리'],
    fileCount: 2,
    metadata: { referenceCode: 'NAK-EDU-FAC-2025-001' },
  },
  {
    id: `REC-${nanoid(10)}`,
    title: 'TNA Korea-related Records 조사 보고서',
    classification: '일반문서' as const,
    retentionPeriod: '영구' as const,
    status: 'active' as const,
    creator: '해외기록조사팀',
    department: '국가기록원',
    description: '영국 국립문서보관소(TNA) 소장 한국 관련 기록물 조사 및 분석 보고서',
    keywords: ['TNA', '영국', '해외기록', '한국관련기록물'],
    fileCount: 6,
    metadata: {
      referenceCode: 'NAK-FOR-TNA-2025-001',
      scopeAndContent: 'TNA에 소장된 한국 관련 외교문서, 군사기록, 식민지기록 등의 조사 보고서',
    },
  },
];

console.log('🌱 Seeding database...');

for (const record of sampleRecords) {
  try {
    db.createRecord(record);
    console.log(`  ✅ ${record.title}`);
  } catch (err: any) {
    console.error(`  ❌ ${record.title}: ${err.message}`);
  }
}

// 활동 로그 시드
const activities = [
  { action: 'create', details: '기록물 일괄 등록 (2026 교육과정 자료)' },
  { action: 'classify', details: '자동 분류 실행: 15건 처리' },
  { action: 'retention-scan', details: '보존기간 스캔: 이관 대상 3건 식별' },
  { action: 'legal-advisory', details: '법률 자문: 비밀기록물 해제 절차' },
  { action: 'archive-research', details: 'NARA RG 331 한국 관련 기록물 검색' },
];

for (const act of activities) {
  db.logActivity({
    id: nanoid(),
    action: act.action,
    userId: 'seed-script',
    details: act.details,
  });
}

console.log(`\n✅ Seeded ${sampleRecords.length} records and ${activities.length} activity logs`);
db.close();
