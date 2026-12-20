// security-gate.mjs — Global Archive Research Monitor · 기록관리 AI 워크스페이스 보안 가드 게이트
// (Node 18+ · 의존성 0 · 오프라인 — 소스가 지키는 불변식을 읽어 확인한다)
//
// 지키는 것 (2026-12-17 security(shell,auth) 커밋이 세운 가드)
//   ① 공개 서버리스 진입점에 마운트되는 apiRouter 의 /shell/execute · /containers 라우트는 requireShellToolAccess 뒤에 있다
//   ② SHELL_TOOL_TOKEN 미설정이면 403 으로 닫히고(fail-closed), 토큰 비교는 crypto.timingSafeEqual
//   ③ tools/shell-environment.ts 는 execFileSync 인자 배열만 쓴다 — 셸 문자열(execSync·shell:true)로 컨테이너 이름·경로를 재해석하지 않는다
//   ④ 컨테이너 ID 는 randomUUID, Math.random() 으로 예측 가능한 이름을 만들지 않는다
//   ⑤ auth.ts 에 하드코딩 기본 계정(admin123)이 없다 — 계정은 AUTH_USERS 환경변수로만 받고, 없으면 503
//
// 실행: node tests/security-gate.mjs
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');

const api = read('src/services/api.ts');
const shell = read('tools/shell-environment.ts');
const auth = read('src/services/auth.ts');
const shellCode = shell.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');

let pass = 0;
let fail = 0;
function check(name, ok, detail = '') {
  if (ok) pass += 1; else fail += 1;
  console.log(`  ${ok ? '✓' : '✗'} ${name}${detail ? ' — ' + detail : ''}`);
}

console.log('보안 가드 게이트 — global-archive-research-monitor');

// ① 라우트 가드
check('POST /shell/execute 는 requireShellToolAccess 뒤에 있다',
  /apiRouter\.post\('\/shell\/execute',\s*requireShellToolAccess,/.test(api));
check('POST /containers 가 가드된다', /apiRouter\.post\('\/containers',\s*requireShellToolAccess,/.test(api));
check('GET /containers 가 가드된다', /apiRouter\.get\('\/containers',\s*requireShellToolAccess,/.test(api));
check('DELETE /containers/:id 가 가드된다', /apiRouter\.delete\('\/containers\/:id',\s*requireShellToolAccess,/.test(api));
const shellLike = api.match(/apiRouter\.(?:get|post|patch|delete|put)\('(?:[^']*shell[^']*|contains|containers[^']*)'/g) || [];
const unguarded = shellLike.filter((line) => !new RegExp(line.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ",\\s*requireShellToolAccess,").test(api));
check('셸·컨테이너 라우트에 가드 없는 것이 없다', unguarded.length === 0, unguarded.join(', '));

// ② requireShellToolAccess 본문
const gStart = api.indexOf('function requireShellToolAccess');
const gEnd = api.indexOf('// ─── Records CRUD');
const guard = gStart >= 0 && gEnd > gStart ? api.slice(gStart, gEnd) : '';
check('requireShellToolAccess 가 있다', guard.length > 0);
check('SHELL_TOOL_TOKEN 미설정이면 403 으로 닫힌다(fail-closed)',
  /if \(!expected\) \{\s*\n\s*res\.status\(403\)/.test(guard));
check('토큰 비교는 crypto.timingSafeEqual 을 쓴다', guard.includes('crypto.timingSafeEqual(a, b)'));

// ③ tools/shell-environment.ts
check('shell-environment 는 child_process 에서 execFileSync 만 가져온다',
  /import \{[^}]*\bexecFileSync\b[^}]*\} from 'child_process'/.test(shell));
check('shell-environment 에 execSync 가 없다', !/\bexecSync\s*\(/.test(shellCode));
check('shell-environment 에 셸 옵션(shell: true)이 없다', !/shell\s*:\s*true/.test(shellCode));
check('shell-environment 는 컨테이너 ID 에 randomUUID 를 쓴다', /randomUUID\(/.test(shellCode));
check('shell-environment 는 Math.random() 으로 이름을 만들지 않는다', !/Math\.random\(\)/.test(shellCode));

// ④ auth.ts
check('auth.ts 에 하드코딩 기본 계정(admin123)이 없다', !/admin123/.test(auth));
check('auth.ts 는 AUTH_USERS 환경변수로 계정을 읽는다', auth.includes('process.env.AUTH_USERS'));
check('auth.ts 는 계정 미설정이면 503 으로 닫힌다', /res\.status\(503\)/.test(auth));

console.log(`\n결과: 통과 ${pass} · 실패 ${fail}`);
process.exit(fail === 0 ? 0 : 1);
