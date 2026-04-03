#!/usr/bin/env npx ts-node
/**
 * receipt-extractor 스킬 단독 실행
 * Usage: npx ts-node scripts/run-receipt-extractor.ts "쿼리"
 */
import { run } from '../tools/skill-hub.js';

const query = process.argv[2] || '';
if (!query) { console.error('Usage: npx ts-node scripts/run-receipt-extractor.ts "쿼리"'); process.exit(1); }

(async () => {
  const result = await run(query, { forceSkill: 'receipt-extractor' });
  console.log(JSON.stringify(result, null, 2));
})();
