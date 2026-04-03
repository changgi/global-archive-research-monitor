/**
 * /qa — QA 시스템 (3티어 테스트)
 * gstack의 Quick/Standard/Exhaustive 티어 + health score
 */

export type QATier = 'quick' | 'standard' | 'exhaustive';
export type BugSeverity = 'critical' | 'high' | 'medium' | 'low' | 'cosmetic';

export interface QABug {
  id: string;
  severity: BugSeverity;
  title: string;
  description: string;
  location: string;
  autoFixable: boolean;
  fixed?: boolean;
}

export interface QAReport {
  tier: QATier;
  url: string;
  healthScore: { before: number; after: number };
  bugs: QABug[];
  fixedCount: number;
  remainingCount: number;
  shipReady: boolean;
  summary: string;
}

export const QA_TIERS: Record<QATier, { severities: BugSeverity[]; description: string }> = {
  quick: { severities: ['critical', 'high'], description: 'Critical + High 버그만 검사 (빠른 스캔)' },
  standard: { severities: ['critical', 'high', 'medium'], description: 'Critical + High + Medium (표준 QA)' },
  exhaustive: { severities: ['critical', 'high', 'medium', 'low', 'cosmetic'], description: '모든 레벨 + 코스메틱 (완전 검사)' },
};

export function runQA(url: string, tier: QATier = 'standard'): QAReport {
  const targetSeverities = QA_TIERS[tier].severities;
  
  // 시뮬레이션 — 실제로는 브라우저 테스트
  const allBugs: QABug[] = [
    { id: 'BUG-001', severity: 'high', title: '채팅 입력 후 스크롤 안 됨', description: '새 메시지 후 자동 스크롤이 작동하지 않음', location: 'public/index.html:chatMsgs', autoFixable: true },
    { id: 'BUG-002', severity: 'medium', title: '도메인 전환 시 UI 갱신 지연', description: '분야 전환 후 홈 화면 통계가 즉시 반영 안 됨', location: 'public/index.html:switchDomain', autoFixable: true },
    { id: 'BUG-003', severity: 'low', title: '모바일에서 탭 텍스트 잘림', description: '작은 화면에서 상단 네비게이션 텍스트 잘림', location: 'public/index.html:nav', autoFixable: true },
    { id: 'BUG-004', severity: 'cosmetic', title: '트렌드 바 색상 불일치', description: '상승/하락 색상이 일관적이지 않음', location: 'public/index.html:trends', autoFixable: true },
  ];

  const bugs = allBugs.filter(b => targetSeverities.includes(b.severity));
  const fixedCount = bugs.filter(b => b.autoFixable).length;

  return {
    tier, url,
    healthScore: { before: 72, after: 72 + fixedCount * 5 },
    bugs,
    fixedCount,
    remainingCount: bugs.length - fixedCount,
    shipReady: !bugs.some(b => b.severity === 'critical'),
    summary: `${tier} QA: ${bugs.length}건 발견, ${fixedCount}건 자동 수정 가능`,
  };
}
