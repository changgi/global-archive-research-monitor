/**
 * Records Classifier Engine
 * BRM 정부기능분류체계 기반 자동 분류 + 보존기간 추천
 * 
 * 입력: 기록물 제목/설명/메타데이터
 * 출력: BRM 분류코드, 보존기간, 신뢰도, 근거 법령
 */

// BRM 정부기능분류체계 (대분류 16개)
export const BRM_CATEGORIES = {
  A01: { code: 'A01', name: '일반공공행정', sub: ['정부기능분류','인사관리','재무관리','감사','법무'] },
  A02: { code: 'A02', name: '공공질서및안전', sub: ['법원','검찰','경찰','소방','재난관리'] },
  A03: { code: 'A03', name: '통일외교', sub: ['통일','외교','재외동포'] },
  A04: { code: 'A04', name: '국방', sub: ['병무관리','전력관리','방위산업'] },
  A05: { code: 'A05', name: '교육', sub: ['유아교육','초중등교육','고등교육','평생교육'] },
  A06: { code: 'A06', name: '문화체육관광', sub: ['문화예술','체육','관광'] },
  A07: { code: 'A07', name: '환경', sub: ['대기','수질','폐기물','자연환경'] },
  A08: { code: 'A08', name: '사회복지', sub: ['기초생활보장','장애인복지','노인복지','아동복지'] },
  A09: { code: 'A09', name: '보건', sub: ['식품안전','보건의료','건강보험'] },
  A10: { code: 'A10', name: '농림수산', sub: ['농업','임업','수산업'] },
  A11: { code: 'A11', name: '산업중소기업에너지', sub: ['산업진흥','중소기업','에너지'] },
  A12: { code: 'A12', name: '교통물류', sub: ['도로','철도','항공','해운'] },
  A13: { code: 'A13', name: '통신', sub: ['정보통신','방송','우정'] },
  A14: { code: 'A14', name: '국토관리', sub: ['수자원','건설','주택'] },
  A15: { code: 'A15', name: '과학기술', sub: ['기초과학','응용기술','과학기술인력'] },
  A16: { code: 'A16', name: '재정세제금융', sub: ['조세','재정','금융'] },
};

// 보존기간 기준
export const RETENTION_RULES: { pattern: RegExp; years: number; basis: string }[] = [
  { pattern: /법률|조례|규정|지침|고시|훈령/, years: 30, basis: '공공기록물법 시행령 별표1' },
  { pattern: /감사|조사|수사|재판|소송/, years: 30, basis: '감사원법, 공공기록물법 시행령' },
  { pattern: /인사|임용|퇴직|징계|포상/, years: 30, basis: '공공기록물법 시행령 별표1' },
  { pattern: /계약|입찰|조달|구매/, years: 10, basis: '국가계약법, 공공기록물법' },
  { pattern: /예산|결산|회계|세입|세출/, years: 10, basis: '국가재정법, 공공기록물법' },
  { pattern: /교육|연수|훈련|학습/, years: 5, basis: '공공기록물법 시행령' },
  { pattern: /보고서|현황|통계|분석/, years: 5, basis: '공공기록물법 시행령' },
  { pattern: /회의|회의록|의사록/, years: 10, basis: '공공기록물법 시행령' },
  { pattern: /민원|청원|진정|건의/, years: 5, basis: '민원처리법, 공공기록물법' },
  { pattern: /허가|인가|특허|등록|면허/, years: 30, basis: '행정절차법, 공공기록물법' },
  { pattern: /일지|대장|명부|목록/, years: 5, basis: '공공기록물법 시행령' },
  { pattern: /홍보|보도|안내|공지/, years: 3, basis: '공공기록물법 시행령' },
  { pattern: /출장|여비|교통비/, years: 3, basis: '공무원여비규정' },
  { pattern: /외교|조약|국제|UN/, years: -1, basis: '영구보존 (외교통상부 기록물관리지침)' },
  { pattern: /헌법|대통령|국무회의/, years: -1, basis: '영구보존 (대통령기록관리법)' },
];

export interface ClassificationResult {
  title: string;
  brmCode: string;
  brmName: string;
  subCategory: string;
  retentionYears: number;
  retentionBasis: string;
  confidence: number;
  keywords: string[];
  suggestions: string[];
}

export function classifyRecord(title: string, description?: string): ClassificationResult {
  const text = `${title} ${description || ''}`.toLowerCase();
  const keywords: string[] = [];

  // BRM 분류 매칭
  let bestMatch = { code: 'A01', name: '일반공공행정', sub: '기타', score: 0 };
  
  const keywordMap: Record<string, { code: string; sub: string; weight: number }> = {
    '교육': { code: 'A05', sub: '평생교육', weight: 3 },
    '연수': { code: 'A05', sub: '평생교육', weight: 3 },
    '훈련': { code: 'A05', sub: '평생교육', weight: 2 },
    '기록': { code: 'A01', sub: '정부기능분류', weight: 2 },
    '기록물': { code: 'A01', sub: '정부기능분류', weight: 3 },
    '보존': { code: 'A01', sub: '정부기능분류', weight: 2 },
    '의료': { code: 'A09', sub: '보건의료', weight: 3 },
    '환자': { code: 'A09', sub: '보건의료', weight: 3 },
    '법률': { code: 'A01', sub: '법무', weight: 3 },
    '법원': { code: 'A02', sub: '법원', weight: 3 },
    '예산': { code: 'A16', sub: '재정', weight: 3 },
    '세금': { code: 'A16', sub: '조세', weight: 3 },
    '보안': { code: 'A02', sub: '경찰', weight: 2 },
    '통신': { code: 'A13', sub: '정보통신', weight: 2 },
    'ai': { code: 'A15', sub: '응용기술', weight: 2 },
    '연구': { code: 'A15', sub: '기초과학', weight: 2 },
    '환경': { code: 'A07', sub: '자연환경', weight: 3 },
    '복지': { code: 'A08', sub: '기초생활보장', weight: 3 },
    '농업': { code: 'A10', sub: '농업', weight: 3 },
    '도로': { code: 'A12', sub: '도로', weight: 3 },
    '외교': { code: 'A03', sub: '외교', weight: 3 },
    '국방': { code: 'A04', sub: '병무관리', weight: 3 },
  };

  for (const [kw, match] of Object.entries(keywordMap)) {
    if (text.includes(kw)) {
      keywords.push(kw);
      if (match.weight > bestMatch.score) {
        bestMatch = { code: match.code, name: BRM_CATEGORIES[match.code as keyof typeof BRM_CATEGORIES]?.name || '기타', sub: match.sub, score: match.weight };
      }
    }
  }

  // 보존기간 매칭
  let retention = { years: 5, basis: '공공기록물법 시행령 (기본)' };
  for (const rule of RETENTION_RULES) {
    if (rule.pattern.test(text)) {
      retention = { years: rule.years, basis: rule.basis };
      break;
    }
  }

  const confidence = Math.min(0.95, 0.5 + keywords.length * 0.1);

  return {
    title,
    brmCode: bestMatch.code,
    brmName: bestMatch.name,
    subCategory: bestMatch.sub,
    retentionYears: retention.years === -1 ? 9999 : retention.years,
    retentionBasis: retention.basis,
    confidence,
    keywords,
    suggestions: [
      `BRM ${bestMatch.code} (${bestMatch.name}) 분류 권장`,
      `보존기간: ${retention.years === -1 ? '영구' : retention.years + '년'} (${retention.basis})`,
      keywords.length < 2 ? '키워드가 부족합니다. 설명을 추가해주세요.' : '',
    ].filter(Boolean),
  };
}

// 일괄 분류
export function batchClassify(records: { title: string; description?: string }[]): ClassificationResult[] {
  return records.map(r => classifyRecord(r.title, r.description));
}
