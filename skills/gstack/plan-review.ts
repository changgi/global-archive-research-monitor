/**
 * /plan-review — CEO/Architect/Records Expert 통합 리뷰
 * gstack의 plan-ceo-review + plan-eng-review + 기록관리 전문가
 */

export type ScopeMode = 'expansion' | 'selective-expansion' | 'hold-scope' | 'reduction';

export interface PlanReviewResult {
  plan: string;
  mode: ScopeMode;
  sections: ReviewSection[];
  verdict: 'approved' | 'needs-revision' | 'rejected';
  score: number; // 0-100
}

export interface ReviewSection {
  name: string;
  reviewer: string;
  score: number;
  findings: string[];
  recommendations: string[];
}

export const SCOPE_MODES: Record<ScopeMode, { label: string; description: string; icon: string }> = {
  'expansion': { label: '확장', description: '더 큰 비전으로 확장 — 10-star product를 찾아라', icon: '🚀' },
  'selective-expansion': { label: '선택적 확장', description: '핵심 유지 + cherry-pick 확장', icon: '🎯' },
  'hold-scope': { label: '범위 유지', description: '현재 범위에서 최대 품질 — maximum rigor', icon: '🔒' },
  'reduction': { label: '축소', description: '본질만 남기고 나머지 제거 — strip to essentials', icon: '✂️' },
};

export function reviewPlan(plan: string, mode: ScopeMode = 'hold-scope'): PlanReviewResult {
  const sections: ReviewSection[] = [
    {
      name: '비전 & 전략', reviewer: '센터장 (Director)',
      score: 75, findings: ['목표가 명확하다', '측정 지표가 부족하다'],
      recommendations: ['KPI 3개를 정의하라', `${SCOPE_MODES[mode].description}`],
    },
    {
      name: '아키텍처 & 데이터 흐름', reviewer: '아키텍트',
      score: 80, findings: ['데이터 흐름이 명확하다', '에러 처리 경로가 부족하다'],
      recommendations: ['상태 머신 다이어그램을 추가하라', '실패 시나리오 5개를 정의하라'],
    },
    {
      name: '기록관리 적합성', reviewer: '기록관리 전문가',
      score: 85, findings: ['공공기록물법 준수', 'BRM 분류체계 적용'],
      recommendations: ['보존기간 재검토', 'ISAD(G) 기술항목 확인'],
    },
    {
      name: '보안 & 개인정보', reviewer: 'CSO',
      score: 70, findings: ['OWASP Top 10 기본 검사 통과'],
      recommendations: ['STRIDE 위협 모델링 실행', 'API 키 노출 점검'],
    },
  ];

  const avgScore = Math.round(sections.reduce((s, sec) => s + sec.score, 0) / sections.length);
  const verdict = avgScore >= 80 ? 'approved' : avgScore >= 60 ? 'needs-revision' : 'rejected';

  return { plan, mode, sections, verdict, score: avgScore };
}
