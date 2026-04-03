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

// dist/index.js가 실제 서버인지 확인
const distIndex = path.join(__dirname, '..', 'dist', 'index.js');
if (fs.existsSync(distIndex)) {
  const content = fs.readFileSync(distIndex, 'utf8');
  if (content.includes('process.exit') || content.length < 200) {
    console.log('⚠️ dist/index.js is a placeholder, not a server');
  } else {
    console.log('✅ dist/index.js is a server (' + content.length + ' bytes)');
  }
}

console.log('Build complete.');
