/**
 * Integration Triggers — Open SWE 패턴의 외부 서비스 호출 지점
 *
 * Open SWE: Slack 봇 멘션, Linear @openswe 댓글, GitHub PR 태그로 에이전트 호출
 * 우리 프로젝트: 기록관리 도메인에 맞춘 트리거 설정
 */

// ─── Slack 트리거 설정 ─────────────────────────────────

export const SLACK_CONFIG = {
  enabled: !!process.env.SLACK_BOT_TOKEN,
  botName: 'records-ai',
  triggerPatterns: [
    { pattern: /분류\s+(.+)/i, skill: 'records-classifier', extract: 'title' },
    { pattern: /법률\s+(.+)/i, skill: 'legal-advisor', extract: 'query' },
    { pattern: /보존기간\s+(.+)/i, skill: 'retention-scheduler', extract: 'query' },
    { pattern: /검색\s+(.+)/i, skill: 'archive-researcher', extract: 'query' },
    { pattern: /평가/i, skill: 'training-evaluator', extract: null },
    { pattern: /상태/i, skill: null, extract: null }, // 시스템 상태
  ],
  responseFormat: 'thread', // 'thread' | 'channel' | 'dm'

  /**
   * 워크플로우:
   * 1. Slack에서 @records-ai 멘션
   * 2. 메시지 패턴 매칭 → 스킬 실행
   * 3. 같은 스레드에 결과 답장
   * 4. PR 생성 시 링크 포함
   */
};

// ─── GitHub 트리거 설정 ────────────────────────────────

export const GITHUB_CONFIG = {
  enabled: !!process.env.GITHUB_TOKEN,
  triggerTag: '@records-ai',

  /**
   * Issue 트리거:
   * - Issue에 @records-ai 댓글 → 👀 반응 후 작업 시작
   * - 결과를 같은 Issue에 댓글로 포스팅
   *
   * PR 트리거:
   * - PR 리뷰에 @records-ai 태그 → 피드백 반영
   * - 같은 브랜치에 수정 커밋 후 푸시
   *
   * 자동 PR:
   * - 기록물 분류 완료 → 메타데이터 파일 생성 → PR 오픈
   * - 보존기간 스캔 완료 → 이관/폐기 대상 목록 → Issue 생성
   */

  webhookEvents: [
    'issue_comment.created',
    'pull_request_review_comment.created',
    'pull_request.opened',
  ],

  autoActions: {
    // 기록물 분류 완료 시 자동 PR
    onClassificationComplete: {
      action: 'open_pr',
      branch: 'records/auto-classify-{date}',
      title: '자동 분류 결과: {recordTitle}',
    },
    // 보존기간 스캔 시 자동 Issue
    onRetentionScanComplete: {
      action: 'open_issue',
      title: '보존기간 만료 기록물 ({count}건)',
      labels: ['retention', 'auto-generated'],
    },
  },
};

// ─── Linear 트리거 설정 ────────────────────────────────

export const LINEAR_CONFIG = {
  enabled: !!process.env.LINEAR_API_KEY,
  triggerTag: '@records-ai',

  /**
   * Linear Issue에 @records-ai 댓글 → 작업 시작
   * 결과를 같은 Issue에 댓글로 포스팅
   *
   * 라벨 기반 자동 할당:
   * - "기록물 분류" 라벨 → records-classifier 자동 실행
   * - "법률 검토" 라벨 → legal-advisor 자동 실행
   */

  labelMapping: {
    '기록물 분류': 'records-classifier',
    '법률 검토': 'legal-advisor',
    '보존기간': 'retention-scheduler',
    '아카이브 연구': 'archive-researcher',
    '교육 평가': 'training-evaluator',
  },
};

// ─── 통합 트리거 상태 ──────────────────────────────────

export function getTriggerStatus(): {
  slack: boolean;
  github: boolean;
  linear: boolean;
  telegram: boolean;
  discord: boolean;
} {
  return {
    slack: SLACK_CONFIG.enabled,
    github: GITHUB_CONFIG.enabled,
    linear: LINEAR_CONFIG.enabled,
    telegram: !!process.env.TELEGRAM_BOT_TOKEN,
    discord: !!process.env.DISCORD_BOT_TOKEN,
  };
}
