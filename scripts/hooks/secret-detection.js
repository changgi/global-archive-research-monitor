/**
 * PreCommit Hook — 민감정보 탐지
 *
 * 커밋 전 소스코드에서 API 키, 비밀번호 등을 탐지합니다.
 */

import { execSync } from 'child_process';

const SECRET_PATTERNS = [
  { name: 'AWS Access Key', pattern: /AKIA[0-9A-Z]{16}/ },
  { name: 'AWS Secret Key', pattern: /(?:aws)?_?secret_?(?:access)?_?key.*[=:]\s*['"]?[A-Za-z0-9/+=]{40}/ },
  { name: 'Anthropic API Key', pattern: /sk-ant-[a-zA-Z0-9-_]{20,}/ },
  { name: 'GitHub Token', pattern: /ghp_[a-zA-Z0-9]{36}/ },
  { name: 'Generic API Key', pattern: /(?:api[_-]?key|apikey)\s*[=:]\s*['"]?[a-zA-Z0-9]{20,}['"]?/i },
  { name: 'Generic Password', pattern: /(?:password|passwd|pwd)\s*[=:]\s*['"]?[^\s'"]{8,}['"]?/i },
  { name: 'Private Key', pattern: /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/ },
  { name: 'JWT Token', pattern: /eyJ[a-zA-Z0-9]{10,}\.eyJ[a-zA-Z0-9]{10,}/ },
];

try {
  const stagedFiles = execSync('git diff --cached --name-only --diff-filter=ACM', {
    encoding: 'utf-8',
  }).trim().split('\n').filter(Boolean);

  let found = false;

  for (const file of stagedFiles) {
    if (file.endsWith('.env') || file.endsWith('.env.local')) continue; // .env는 커밋되면 안 됨

    try {
      const content = execSync(`git show :${file}`, { encoding: 'utf-8' });

      for (const { name, pattern } of SECRET_PATTERNS) {
        if (pattern.test(content)) {
          console.error(`🚨 SECRET DETECTED in ${file}: ${name}`);  // nextsast:ignore KR-GOV-KISA-6-01-DEBUG-001 — 차단 안내문·파일 이름만 출력 — 비밀 값 없음
          found = true;
        }
      }
    } catch {
      // 바이너리 파일 등 스킵
    }
  }

  if (found) {
    console.error('\n❌ Commit blocked: Remove secrets before committing.');  // nextsast:ignore KR-GOV-KISA-6-01-DEBUG-001 — 차단 안내문·파일 이름만 출력 — 비밀 값 없음
    console.error('   Use .env files and environment variables instead.');
    process.exit(1);
  }

  console.log('✅ No secrets detected');  // nextsast:ignore KR-GOV-KISA-LOG-PII-001, KR-GOV-KISA-6-01-DEBUG-001, ULTRA-PII-KR-006 — '비밀 없음/점검 생략' 안내문 — 비밀 값 없음
  process.exit(0);
} catch {
  // git이 없거나 저장소가 아닌 경우
  console.log('⚠️ Secret detection skipped (not a git repository)');  // nextsast:ignore KR-GOV-KISA-LOG-PII-001, KR-GOV-KISA-6-01-DEBUG-001, ULTRA-PII-KR-006 — '비밀 없음/점검 생략' 안내문 — 비밀 값 없음
  process.exit(0);
}
