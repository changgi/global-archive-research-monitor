/**
 * Strategic Compact — 전략적 /compact 제안 스크립트
 *
 * Stop Hook에서 호출되어 컨텍스트 윈도우 사용량과
 * 작업 패턴을 분석하여 /compact를 제안합니다.
 */

const fs = require('fs');
const path = require('path');

const THRESHOLD_WARN = 0.6;  // 60%
const THRESHOLD_SUGGEST = 0.7;  // 70%
const THRESHOLD_CRITICAL = 0.8;  // 80%

/**
 * 세션 패턴 분석하여 컴팩트 제안 여부 판단
 */
function shouldSuggestCompact(sessionData) {
  const reasons = [];

  // 1) 연속 읽기 후 쓰기 시작 감지
  if (sessionData.recentOps) {
    const ops = sessionData.recentOps;
    const lastReads = ops.filter((op, i) => i >= ops.length - 5 && op.type === 'Read').length;
    const lastWrite = ops[ops.length - 1]?.type === 'Write' || ops[ops.length - 1]?.type === 'Edit';
    if (lastReads >= 3 && lastWrite) {
      reasons.push('연구/탐색 후 구현 시작 — 컴팩트 적기');
    }
  }

  // 2) 테스트 통과 후 새 파일 생성 감지
  if (sessionData.lastTestResult === 'pass' && sessionData.newFilesCreated > 0) {
    reasons.push('마일스톤 완료 — 새 작업 전 컴팩트 권장');
  }

  // 3) 에러 해결 후 다른 작업
  if (sessionData.errorResolved && sessionData.topicChanged) {
    reasons.push('디버깅 완료 — 컨텍스트 정리 권장');
  }

  // 4) 긴 세션
  if (sessionData.messageCount > 30) {
    reasons.push('긴 세션 (30+ 메시지) — 컨텍스트 품질 저하 위험');
  }

  return {
    suggest: reasons.length > 0,
    reasons,
    level: reasons.length >= 2 ? 'strong' : 'mild',
  };
}

/**
 * 컨텍스트 사용량 레벨 판단
 */
function getContextLevel(usagePercent) {
  if (usagePercent >= THRESHOLD_CRITICAL) return { level: 'critical', emoji: '🔴', action: '/clear 필수 — 즉시 리셋' };
  if (usagePercent >= THRESHOLD_SUGGEST) return { level: 'suggest', emoji: '🟠', action: '/compact 권장 — 논리적 중단점 찾기' };
  if (usagePercent >= THRESHOLD_WARN) return { level: 'warn', emoji: '🟡', action: '모니터링 — 큰 작업 피하기' };
  return { level: 'ok', emoji: '🟢', action: '정상 작업' };
}

// CLI 실행
if (require.main === module) {
  const usage = parseFloat(process.argv[2] || '0.5');
  const level = getContextLevel(usage);
  console.log(`${level.emoji} 컨텍스트 ${(usage * 100).toFixed(0)}% — ${level.action}`);

  if (level.level === 'suggest' || level.level === 'critical') {
    console.log('\n💡 전략적 컴팩트 가이드:');
    console.log('  ✅ 연구 완료 후 → /compact');
    console.log('  ✅ 마일스톤 후 → /compact');
    console.log('  ✅ 디버깅 후 → /compact');
    console.log('  ❌ 구현 도중 → 하지 않기');
  }
}

module.exports = { shouldSuggestCompact, getContextLevel };
