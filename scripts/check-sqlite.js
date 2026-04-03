/**
 * SQLite 드라이버 체크 — better-sqlite3 실패 시 sql.js 폴백 안내
 */
try {
  require('better-sqlite3');
  console.log('[✅] better-sqlite3 사용 가능 (네이티브, 최고 성능)');
} catch {
  console.log('[ℹ️] better-sqlite3 미설치 — sql.js (순수 JS) 모드로 동작합니다.');
  console.log('    Windows에서 better-sqlite3를 쓰려면:');
  console.log('    npm install --global windows-build-tools');
  console.log('    또는 Visual Studio Build Tools 설치 후 npm install');
  console.log('');
  console.log('    sql.js 모드도 모든 기능이 정상 동작합니다.');
}
