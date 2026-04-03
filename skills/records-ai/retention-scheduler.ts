/**
 * Retention Scheduler
 * 공공기록물법 시행령 별표1 기반 보존기간 관리
 */

export interface RetentionSchedule {
  recordId: string;
  title: string;
  retentionYears: number;
  createdAt: string;
  expiresAt: string;
  status: 'active' | 'review-pending' | 'disposal-ready' | 'extended' | 'permanent';
  legalBasis: string;
  reviewHistory: { date: string; action: string; by: string }[];
}

export const RETENTION_PERIODS = [
  { years: 1, label: '1년', description: '단순 접수·처리 문서, 일시적 업무 참고자료' },
  { years: 3, label: '3년', description: '통상적 업무 처리 기록, 경미한 민원 처리' },
  { years: 5, label: '5년', description: '일반 업무 보고서, 교육·연수 관련 기록' },
  { years: 10, label: '10년', description: '주요 정책·사업 관련 기록, 계약·예산 관련' },
  { years: 30, label: '30년', description: '법률·인사·감사 관련 기록, 허가·인가' },
  { years: 9999, label: '영구', description: '헌법·법령, 대통령기록, 외교·국방, 중요 정책' },
];

export function calculateExpiry(createdAt: string, retentionYears: number): string {
  if (retentionYears >= 9999) return '9999-12-31';
  const date = new Date(createdAt);
  date.setFullYear(date.getFullYear() + retentionYears);
  return date.toISOString().slice(0, 10);
}

export function getStatus(schedule: RetentionSchedule): RetentionSchedule['status'] {
  if (schedule.retentionYears >= 9999) return 'permanent';
  const now = new Date();
  const expiry = new Date(schedule.expiresAt);
  const reviewDate = new Date(expiry);
  reviewDate.setMonth(reviewDate.getMonth() - 6);
  
  if (now >= expiry) return 'disposal-ready';
  if (now >= reviewDate) return 'review-pending';
  return 'active';
}

export function getUpcomingDisposals(schedules: RetentionSchedule[], withinDays: number = 180): RetentionSchedule[] {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() + withinDays);
  return schedules.filter(s => {
    if (s.retentionYears >= 9999) return false;
    return new Date(s.expiresAt) <= cutoff;
  }).sort((a, b) => new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime());
}
