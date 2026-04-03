/**
 * PreToolUse Hook — 파일 쓰기 유효성 검사
 *
 * 보호된 경로에 대한 쓰기를 차단합니다.
 */

const PROTECTED_PATHS = [
  /^\/etc\//,
  /^\/usr\//,
  /^\/var\/log\//,
  /^\/root\//,
  /node_modules\//,
  /\.git\//,
  /\.env$/,
  /\.env\.local$/,
];

const targetPath = process.argv[2] || '';

for (const pattern of PROTECTED_PATHS) {
  if (pattern.test(targetPath)) {
    console.error(`🚫 BLOCKED: Cannot write to protected path — ${targetPath}`);
    process.exit(1);
  }
}

console.log('✅ File write path validated');
process.exit(0);
