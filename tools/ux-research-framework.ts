/**
 * UX Research Framework — 7단계 체계적 사용자 검증
 *
 * 1. Study Goal — 스터디 목표
 * 2. Methodology — 검증 방식
 * 3. Hypothesis — 가설 설정
 * 4. Questions — 리서치 질문
 * 5. Scenarios — 시나리오
 * 6. Demographic — 데모그래픽
 * 7. Sample Size — 참여자 수
 *
 * 기록관리 적용:
 * - AI 교육과정 만족도 평가 (교육센터 2026년 1기)
 * - 시스템 사용성 테스트 (Records AI 웹 UI)
 * - 기록관리 전문요원 업무 분석
 */

export interface UXResearchPlan {
  studyGoal: string;
  methodology: 'usability-test' | 'interview' | 'survey' | 'a-b-test' | 'diary-study' | 'card-sort';
  hypothesis: string;
  questions: { type: 'open' | 'closed' | 'rating'; question: string }[];
  scenarios: { name: string; steps: string[]; successCriteria: string }[];
  demographic: { criteria: string; value: string }[];
  sampleSize: { minimum: number; ideal: number; justification: string };
}

// 사전 정의 리서치 템플릿
export const RESEARCH_TEMPLATES: Record<string, Partial<UXResearchPlan>> = {
  'education-evaluation': {
    studyGoal: 'AI 기록관리 교육과정 효과성 및 만족도 평가',
    methodology: 'survey',
    hypothesis: '실습 중심 AI 교육이 이론 중심 교육 대비 업무 적용도 30% 이상 향상',
    questions: [
      { type: 'rating', question: '교육 내용의 업무 관련성은 어느 정도입니까? (1-5)' },
      { type: 'rating', question: '강사의 전문성에 대한 만족도는? (1-5)' },
      { type: 'rating', question: '실습 시간은 충분했습니까? (1-5)' },
      { type: 'open', question: '가장 유용했던 교육 내용은 무엇입니까?' },
      { type: 'open', question: '개선이 필요한 부분은 무엇입니까?' },
      { type: 'closed', question: 'AI 도구를 업무에 즉시 활용할 의향이 있습니까? (예/아니오)' },
    ],
    demographic: [
      { criteria: '직급', value: '6급~9급 공무원' },
      { criteria: '경력', value: '기록관리 분야 2년 이상' },
      { criteria: '기관 유형', value: '중앙행정기관, 지방자치단체, 교육청' },
    ],
    sampleSize: { minimum: 20, ideal: 30, justification: '통계적 유의성 확보 (95% 신뢰수준, 오차범위 ±5%)' },
  },
  'system-usability': {
    studyGoal: 'Records AI Workspace 웹 UI 사용성 평가',
    methodology: 'usability-test',
    hypothesis: '다크 테마 UI가 라이트 테마 대비 작업 완료 시간 20% 단축 및 오류율 감소',
    questions: [
      { type: 'open', question: '기록물 검색 시 가장 어려운 점은?' },
      { type: 'rating', question: '채팅 명령의 직관성은? (1-5)' },
      { type: 'open', question: '없었으면 하는 기능은?' },
    ],
    scenarios: [
      { name: '기록물 검색', steps: ['홈에서 기록물 탭 이동', '검색창에 키워드 입력', '결과에서 상세 보기'], successCriteria: '30초 이내 원하는 기록물 찾기' },
      { name: 'BRM 분류', steps: ['채팅 FAB 클릭', '"분류해줘: ..." 입력', '분류 결과 확인'], successCriteria: '1분 이내 정확한 분류 결과' },
      { name: '도메인 전환', steps: ['분야 탭 이동', '의료 모드 클릭', '전환 확인'], successCriteria: '10초 이내 전환 + 시각적 확인' },
    ],
    sampleSize: { minimum: 5, ideal: 8, justification: 'Nielsen: 5명이면 사용성 문제의 85% 발견' },
  },
};

// 리서치 플랜 생성
export function generateResearchPlan(templateId: string, customGoal?: string): UXResearchPlan {
  const template = RESEARCH_TEMPLATES[templateId] || RESEARCH_TEMPLATES['system-usability'];
  return {
    studyGoal: customGoal || template.studyGoal || '',
    methodology: template.methodology || 'usability-test',
    hypothesis: template.hypothesis || '',
    questions: template.questions || [],
    scenarios: template.scenarios || [],
    demographic: template.demographic || [],
    sampleSize: template.sampleSize || { minimum: 5, ideal: 10, justification: '' },
  };
}

// SUS (System Usability Scale) 점수 계산
export function calculateSUS(responses: number[]): { score: number; grade: string; percentile: string } {
  if (responses.length !== 10) return { score: 0, grade: 'N/A', percentile: 'N/A' };
  // SUS: 홀수 문항 (n-1), 짝수 문항 (5-n), 합계 × 2.5
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += i % 2 === 0 ? responses[i] - 1 : 5 - responses[i];
  }
  const score = sum * 2.5;
  const grade = score >= 80.3 ? 'A' : score >= 68 ? 'B' : score >= 51 ? 'C' : score >= 25 ? 'D' : 'F';
  const percentile = score >= 80.3 ? 'Top 10%' : score >= 68 ? 'Top 30%' : score >= 50 ? '평균' : 'Below Average';
  return { score: Math.round(score * 10) / 10, grade, percentile };
}

export const UX_RESEARCH_VERSION = '1.0';
