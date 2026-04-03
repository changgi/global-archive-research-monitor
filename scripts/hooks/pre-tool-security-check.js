/**
 * PreToolUse Hook — 보안 검사
 *
 * Bash 명령어 실행 전 위험한 패턴을 감지합니다.
 */

const BLOCKED_PATTERNS = [
  /rm\s+-rf\s+\//,
  /sudo\s+/,
  /chmod\s+777/,
  /curl.*\|\s*bash/,
  /wget.*\|\s*sh/,
  /eval\s*\(/,
  />(\/etc|\/usr|\/var)/,
  /DROP\s+TABLE/i,
  /DELETE\s+FROM\s+\w+\s*$/i, // WHERE 없는 DELETE
];

const input = process.argv[2] || '';

for (const pattern of BLOCKED_PATTERNS) {
  if (pattern.test(input)) {
    console.error(`🚫 BLOCKED: Dangerous pattern detected — ${pattern.source}`);
    process.exit(1);
  }
}

console.log('✅ Security check passed');
process.exit(0);
