#!/usr/bin/env node
import { checkWorkingHours, formatCandidateTable, parseListOutput, runBoss } from './lib.mjs';

const args = process.argv.slice(2);
const unread = args.includes('--unread') || !args.includes('--all');

checkWorkingHours();

const { stdout } = await runBoss(['list', ...(unread ? ['--unread'] : [])]);
console.log(stdout);

const candidates = parseListOutput(stdout);
if (candidates.length === 0) {
  console.log('\n[scan] 无未读候选人。');
} else {
  console.log(`\n[scan] 解析出 ${candidates.length} 人：`);
  console.log(formatCandidateTable(candidates));
}
