/**
 * k-skill Hub — 한국 실생활 AI 스킬 통합
 * 
 * 출처: github.com/NomaDamas/k-skill
 * "한국인이면 무조건 쓸 때가 옵니다"
 * 
 * SRT/KTX 예매, 택배조회, 미세먼지, 로또, HWP, KBO 등
 * Claude Code / Codex / OpenCode 지원
 */

export interface KSkill {
  id: string;
  name: string;
  nameKo: string;
  category: 'transport' | 'logistics' | 'weather' | 'sports' | 'finance' | 'documents' | 'food' | 'utility';
  description: string;
  requiresAuth: boolean;
  prerequisites: string[];
  triggerPhrases: string[];
  endpoint?: string;
  installed: boolean;
}

// ─── 15개 k-skill 전체 정의 ────
export const K_SKILLS: KSkill[] = [
  {
    id: 'srt-booking', name: 'SRT Booking', nameKo: 'SRT 예매',
    category: 'transport', description: 'SRT 열차 조회, 예약, 확인, 취소',
    requiresAuth: true, prerequisites: ['Python 3.7+', 'SRTrain 계정'],
    triggerPhrases: ['SRT','에스알티','수서역','SRT 예매','고속열차'],
    installed: false,
  },
  {
    id: 'ktx-booking', name: 'KTX Booking', nameKo: 'KTX 예매',
    category: 'transport', description: 'KTX/Korail 열차 조회, 예약, 확인, 취소 (Dynapath anti-bot 대응)',
    requiresAuth: true, prerequisites: ['Python 3.7+', '코레일 계정'],
    triggerPhrases: ['KTX','케이티엑스','코레일','기차','열차 예매'],
    installed: false,
  },
  {
    id: 'seoul-subway-arrival', name: 'Seoul Subway', nameKo: '서울 지하철 도착정보',
    category: 'transport', description: '역 기준 실시간 도착 예정 열차 확인',
    requiresAuth: true, prerequisites: ['서울 열린데이터광장 API 키'],
    triggerPhrases: ['지하철','전철','몇 분 후','도착 시간','2호선','강남역'],
    installed: false,
  },
  {
    id: 'delivery-tracking', name: 'Delivery Tracking', nameKo: '택배 배송조회',
    category: 'logistics', description: 'CJ대한통운·우체국 공식 표면으로 배송 상태 조회',
    requiresAuth: false, prerequisites: ['Python 3', 'curl'],
    triggerPhrases: ['택배','배송','송장','CJ대한통운','우체국 택배','배송조회'],
    installed: false,
  },
  {
    id: 'fine-dust-location', name: 'Fine Dust', nameKo: '미세먼지 조회',
    category: 'weather', description: '에어코리아 기반 PM10/PM2.5 지역별 조회',
    requiresAuth: false, prerequisites: [],
    triggerPhrases: ['미세먼지','초미세먼지','공기질','대기질','PM2.5','PM10'],
    endpoint: 'https://k-skill-proxy.nomadamas.org/v1/fine-dust/report',
    installed: false,
  },
  {
    id: 'kbo-results', name: 'KBO Results', nameKo: 'KBO 경기 결과',
    category: 'sports', description: '날짜별 경기 일정, 결과, 팀별 필터링',
    requiresAuth: false, prerequisites: [],
    triggerPhrases: ['KBO','프로야구','야구 결과','두산','LG','삼성','기아'],
    installed: false,
  },
  {
    id: 'kleague-results', name: 'K League Results', nameKo: 'K리그 결과',
    category: 'sports', description: 'K리그1/K리그2 경기 결과, 순위 확인',
    requiresAuth: false, prerequisites: [],
    triggerPhrases: ['K리그','축구 결과','프로축구','FC서울','전북'],
    installed: false,
  },
  {
    id: 'toss-securities', name: 'Toss Securities', nameKo: '토스증권 조회',
    category: 'finance', description: 'tossctl 기반 계좌 요약, 포트폴리오, 시세, 관심종목',
    requiresAuth: true, prerequisites: ['tossctl', '토스 계정'],
    triggerPhrases: ['토스증권','주식','포트폴리오','시세','관심종목'],
    installed: false,
  },
  {
    id: 'lotto-results', name: 'Lotto Results', nameKo: '로또 당첨 확인',
    category: 'utility', description: '최신 회차, 특정 회차, 번호 대조',
    requiresAuth: false, prerequisites: ['Node.js 18+', 'k-lotto'],
    triggerPhrases: ['로또','당첨번호','복권','이번 주 로또'],
    installed: false,
  },
  {
    id: 'hwp', name: 'HWP Processing', nameKo: 'HWP 문서 처리',
    category: 'documents', description: '.hwp → JSON/Markdown/HTML 변환, 이미지 추출, 배치 처리',
    requiresAuth: false, prerequisites: ['Node.js 18+', '@ohah/hwpjs'],
    triggerPhrases: ['한글','HWP','hwp','한글 파일','한글 문서','hwp 변환'],
    installed: false,
  },
  {
    id: 'blue-ribbon-nearby', name: 'Blue Ribbon', nameKo: '블루리본 맛집',
    category: 'food', description: '현재 위치 기반 블루리본 서베이 맛집 검색',
    requiresAuth: false, prerequisites: [],
    triggerPhrases: ['맛집','블루리본','근처 맛집','추천 식당'],
    installed: false,
  },
  {
    id: 'kakao-bar-nearby', name: 'Kakao Bar', nameKo: '근처 술집 조회',
    category: 'food', description: '카카오맵 기준 영업상태·메뉴·좌석·전화번호 포함 술집 조회',
    requiresAuth: false, prerequisites: [],
    triggerPhrases: ['술집','근처 바','호프','이자카야','근처 술집'],
    installed: false,
  },
  {
    id: 'zipcode-search', name: 'Zipcode Search', nameKo: '우편번호 검색',
    category: 'utility', description: '주소 키워드로 공식 우체국 우편번호 조회',
    requiresAuth: false, prerequisites: [],
    triggerPhrases: ['우편번호','주소 검색','우체국','zipcode'],
    installed: false,
  },
  {
    id: 'daiso-product-search', name: 'Daiso Search', nameKo: '다이소 상품 조회',
    category: 'utility', description: '다이소몰 매장/상품/재고 확인',
    requiresAuth: false, prerequisites: [],
    triggerPhrases: ['다이소','다이소 재고','다이소 상품'],
    installed: false,
  },
  {
    id: 'kakaotalk-mac', name: 'KakaoTalk CLI', nameKo: '카카오톡 Mac',
    category: 'utility', description: 'macOS에서 카카오톡 대화 조회, 검색, 전송',
    requiresAuth: false, prerequisites: ['macOS', 'kakaocli'],
    triggerPhrases: ['카톡','카카오톡','카톡 보내','메시지 보내'],
    installed: false,
  },
];

// ─── 카테고리별 분류 ────
export function getByCategory(category: KSkill['category']): KSkill[] {
  return K_SKILLS.filter(s => s.category === category);
}

// ─── 트리거 매칭 (퍼지) ────
export function matchSkill(input: string): KSkill | null {
  const msg = input.toLowerCase();
  for (const skill of K_SKILLS) {
    if (skill.triggerPhrases.some(t => msg.includes(t.toLowerCase()))) {
      return skill;
    }
  }
  return null;
}

// ─── 카테고리 라벨 ────
export const CATEGORY_LABELS: Record<KSkill['category'], { icon: string; label: string }> = {
  transport: { icon: '🚄', label: '교통' },
  logistics: { icon: '📦', label: '택배/물류' },
  weather: { icon: '🌤️', label: '날씨/환경' },
  sports: { icon: '⚾', label: '스포츠' },
  finance: { icon: '💰', label: '금융' },
  documents: { icon: '📄', label: '문서' },
  food: { icon: '🍜', label: '맛집/음식' },
  utility: { icon: '🔧', label: '유틸리티' },
};

// ─── 통계 ────
export function getStats() {
  return {
    total: K_SKILLS.length,
    byCategory: Object.entries(CATEGORY_LABELS).map(([cat, label]) => ({
      category: cat, ...label, count: K_SKILLS.filter(s => s.category === cat).length,
    })),
    requiresAuth: K_SKILLS.filter(s => s.requiresAuth).length,
    noAuth: K_SKILLS.filter(s => !s.requiresAuth).length,
  };
}
