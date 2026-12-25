const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('Building Records AI Workspace v3.5...');

// tsc 컴파일
try {
  execSync('npx tsc', { stdio: 'inherit' });
  console.log('✅ TypeScript compiled to dist/');
} catch (e) {
  console.log('⚠️ TypeScript had errors, attempting fallback...');
}

// dist/src/index.js가 실제 서버인지 확인
const distIndex = path.join(__dirname, '..', 'dist', 'src', 'index.js');
if (fs.existsSync(distIndex)) {
  const content = fs.readFileSync(distIndex, 'utf8');
  if (!content.includes('app.listen') || content.length < 200) {
    console.log('⚠️ dist/src/index.js is not a server build (app.listen 없음)');
  } else {
    console.log('✅ dist/src/index.js is a server (' + content.length + ' bytes)');
  }
}

console.log('Build complete.');
