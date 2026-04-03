#!/usr/bin/env npx ts-node
/**
 * continuous-learning 스킬 단독 실행
 * Usage: npx ts-node scripts/run-continuous-learning.ts "쿼리"
 */
import { run } from '../tools/skill-hub.js';

const query = process.argv[2] || '';
if (!query) { console.error('Usage: npx ts-node scripts/run-continuous-learning.ts "쿼리"'); process.exit(1); }

(async () => {
  const result = await run(query, { forceSkill: 'continuous-learning' });
  console.log(JSON.stringify(result, null, 2));
})();
