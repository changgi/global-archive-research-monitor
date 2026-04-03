const fs = require('fs');
const path = require('path');
const hookDir = path.join('.git', 'hooks');
if (!fs.existsSync(hookDir)) {
  console.log('No .git directory found. Skipping hooks install.');
  process.exit(0);
}
const preCommit = `#!/bin/sh\nnpx tsc --noEmit\n`;
fs.writeFileSync(path.join(hookDir, 'pre-commit'), preCommit, { mode: 0o755 });
console.log('Git hooks installed.');
