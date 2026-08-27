#!/usr/bin/env node
import { checkWorkingHours, parseRecommendOutput, runBoss } from './lib.mjs';

const argv = process.argv.slice(2);
const jobKeyword = argv.find((a, i) => !a.startsWith('--'));

checkWorkingHours();

const { stdout } = await runBoss(['recommend', ...(jobKeyword ? [jobKeyword] : [])]);
console.log(stdout);

const candidates = parseRecommendOutput(stdout);
const seen = new Set();
const unique = candidates.filter((c) => {
  if (seen.has(c.name)) return false;
  seen.add(c.name);
  return true;
});

if (unique.length === 0) {
  console.log('\n[recommend-scan] 推荐列表为空或未解析到候选人。');
} else {
  const greetable = unique.filter((c) => c.canGreet && !c.already);
  console.log(`\n[recommend-scan] 去重后 ${unique.length} 人（原始 ${candidates.length} 条），其中可打招呼 ${greetable.length} 人：`);
  unique.forEach((c, i) => {
    const status = c.already ? '已打过' : c.canGreet ? '可打招呼' : '不可打招呼';
    console.log(`[${i}] ${c.name}｜${c.salary || '薪资未知'}｜${c.info || ''}｜${status}`);
    if (c.advantage) console.log(`    优势: ${c.advantage.slice(0, 120)}${c.advantage.length > 120 ? '...' : ''}`);
  });
}
