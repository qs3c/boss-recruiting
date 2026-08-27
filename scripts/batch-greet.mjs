#!/usr/bin/env node
import {
  CONFIG,
  checkQuota,
  checkWorkingHours,
  logDaily,
  logLine,
  parseRecommendOutput,
  runBoss,
  sleepRandom,
} from './lib.mjs';

const BATCH_LIMIT_DEFAULT = CONFIG.BATCH_LIMIT_DEFAULT;
const BATCH_LIMIT_MAX = CONFIG.BATCH_LIMIT_MAX;

const argv = process.argv.slice(2);
function argValue(flag) {
  const i = argv.indexOf(flag);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : undefined;
}

const FLAGS_WITH_VALUE = ['--limit'];
const consumed = new Set();
for (const flag of FLAGS_WITH_VALUE) {
  const i = argv.indexOf(flag);
  if (i >= 0) {
    consumed.add(i);
    if (argv[i + 1]) consumed.add(i + 1);
  }
}
const jobKeyword = argv.find((a, i) => !a.startsWith('--') && !consumed.has(i));
const limitRaw = Number(argValue('--limit') ?? BATCH_LIMIT_DEFAULT);
const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(1, Math.floor(limitRaw)), BATCH_LIMIT_MAX) : BATCH_LIMIT_DEFAULT;
const execute = argv.includes('--execute');
const dryRun = !execute;

checkWorkingHours();

const quota = await checkQuota('greet');
if (!dryRun && quota.used >= quota.limit) {
  console.error(`[greet] 今日打招呼次数已达上限（${quota.used}/${quota.limit}），停止。`);
  process.exit(1);
}

console.log(`[greet] 读取推荐列表${jobKeyword ? `（岗位: ${jobKeyword}）` : ''}...`);
const { stdout } = await runBoss(['recommend', ...(jobKeyword ? [jobKeyword] : [])]);
console.log(stdout);

const candidates = parseRecommendOutput(stdout);
const seen = new Set();
const unique = candidates.filter((c) => {
  if (seen.has(c.name)) return false;
  seen.add(c.name);
  return true;
});
const greetable = unique.filter((c) => c.canGreet && !c.already);

if (greetable.length === 0) {
  console.log('[greet] 没有可打招呼的候选人。');
  process.exit(0);
}

const targets = greetable.slice(0, limit);
console.log(`\n[greet] 本次计划打招呼 ${targets.length} 人（可打招呼 ${greetable.length} 人，本次上限 ${limit}）：`);
targets.forEach((c) => console.log(`  - ${c.name}｜${c.salary || ''}｜${c.info || ''}｜优势: ${c.advantage || '（无）'}`));

if (dryRun) {
  console.log('\n[greet] dry-run 模式，未执行任何操作。确认后加 --execute 执行。');
  process.exit(0);
}

let failures = 0;
for (const c of targets) {
  const used = (await checkQuota('greet')).used;
  if (used >= quota.limit) {
    console.error(`[greet] 执行中达到今日上限（${used}/${quota.limit}），提前停止。`);
    await logDaily(`greet 提前停止（已达上限 ${used}/${quota.limit}）`);
    break;
  }
  try {
    const { stdout: out } = await runBoss(['greet', c.name]);
    console.log(`[greet] ${out.trim()}`);
    await logLine(`greet ${c.name} -> ${out.trim()}`);
    await logDaily(`greet ${c.name}`);
    failures = 0;
  } catch (e) {
    failures++;
    const msg = e instanceof Error ? e.message : String(e);
    console.error(`[greet] ${c.name} 失败: ${msg}`);
    await logLine(`greet ${c.name} 失败: ${msg}`);
    if (failures >= CONFIG.MAX_CONSECUTIVE_FAILURES) {
      console.error(`[greet] 连续失败 ${failures} 次，熔断停止。请人工检查。`);
      await logLine('熔断：连续失败 2 次，停止全部操作');
      process.exit(1);
    }
    continue;
  }
  if (targets[targets.length - 1] !== c) {
    await sleepRandom(CONFIG.GREET_GAP_MS[0], CONFIG.GREET_GAP_MS[1]);
  }
}

console.log('[greet] 完成。');
