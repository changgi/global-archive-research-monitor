/**
 * Hook Profile System — 런타임 Hook 제어
 *
 * ECC의 ECC_HOOK_PROFILE / ECC_DISABLED_HOOKS 패턴을 구현합니다.
 * 환경 변수로 Hook의 엄격도를 제어할 수 있습니다.
 *
 * 사용법:
 *   export RECORDS_HOOK_PROFILE=minimal    # minimal | standard | strict
 *   export RECORDS_DISABLED_HOOKS="pre:bash:security,post:edit:lint"
 */

const PROFILES = {
  minimal: ['pre:bash:security', 'stop:session-end'],
  standard: ['pre:bash:security', 'pre:write:validate', 'post:write:lint', 'pre:commit:secrets', 'stop:session-end', 'stop:observe'],
  strict: ['pre:bash:security', 'pre:write:validate', 'post:write:lint', 'post:write:typecheck', 'pre:commit:secrets', 'pre:commit:audit', 'stop:session-end', 'stop:observe', 'stop:evaluate'],
};

/**
 * Hook 실행 여부 판단
 * @param hookId - Hook 식별자 (예: "pre:bash:security")
 * @returns true = 실행, false = 스킵
 */
export function shouldRunHook(hookId) {
  const profile = process.env.RECORDS_HOOK_PROFILE || 'standard';
  const disabledRaw = process.env.RECORDS_DISABLED_HOOKS || '';
  const disabled = new Set(disabledRaw.split(',').map(s => s.trim()).filter(Boolean));

  // 개별 비활성화 체크
  if (disabled.has(hookId)) {
    return false;
  }

  // 프로필 체크
  const allowedHooks = PROFILES[profile] || PROFILES.standard;
  return allowedHooks.includes(hookId);
}

/**
 * Hook 래퍼 — shouldRunHook 체크 후 실행
 */
export function withHookGuard(hookId, fn) {
  return async (...args) => {
    if (!shouldRunHook(hookId)) {
      return; // 스킵
    }
    return fn(...args);
  };
}

// CLI: 현재 프로필 출력
if (process.argv.includes('--status')) {
  const profile = process.env.RECORDS_HOOK_PROFILE || 'standard';
  const disabled = process.env.RECORDS_DISABLED_HOOKS || '(none)';
  console.log(`Hook Profile: ${profile}`);
  console.log(`Active hooks: ${(PROFILES[profile] || PROFILES.standard).join(', ')}`);
  console.log(`Disabled: ${disabled}`);
}
