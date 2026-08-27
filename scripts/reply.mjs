#!/usr/bin/env node
import {
  CONFIG,
  checkWorkingHours,
  logDaily,
  logLine,
  runBoss,
  sleepRandom,
} from './lib.mjs';

const argv = process.argv.slice(2);
function argValues(flag) {
  const values = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === flag && argv[i + 1]) {
      values.push(argv[i + 1]);
      i++;
    }
  }
  return values;
}

const dryRun = !argv.includes('--execute');
const toValues = argValues('--to');

if (toValues.length === 0) {
  console.error('用法：node reply.mjs --to "姓名|话术" [--to "姓名2|话术2"] [--execute]');
  console.error('  默认 dry-run：只打印计划；加 --execute 才真正发送。');
  process.exit(1);
}

const tasks = toValues.map((v, i) => {
  const idx = v.indexOf('|');
  if (idx <= 0) {
    console.error(`第 ${i + 1} 个 --to 格式错误（应为"姓名|话术"）：${v}`);
    process.exit(1);
  }
  return { name: v.slice(0, idx).trim(), text: v.slice(idx + 1).trim() };
});

if (!dryRun) checkWorkingHours();

console.log(`[reply] 计划回复 ${tasks.length} 人${dryRun ? '（dry-run）' : '（执行）'}：`);
tasks.forEach((t) => console.log(`  - ${t.name}：${t.text}`));

if (dryRun) {
  console.log('\n[reply] dry-run 模式，未执行任何操作。确认后加 --execute 执行。');
  process.exit(0);
}

let sendFailures = 0;
for (const t of tasks) {
  let chatOk = false;
  for (let attempt = 1; attempt <= 2 && !chatOk; attempt++) {
    try {
      const chat = await runBoss(['chat', t.name]);
      console.log(`[reply] chat ${t.name}（第 ${attempt} 次）：${chat.stdout.trim() || chat.stderr.trim()}`);
      await logLine(`chat ${t.name}${attempt > 1 ? `（重试 ${attempt}）` : ''} 成功`);
      chatOk = true;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error(`[reply] chat ${t.name} 第 ${attempt} 次失败：${msg}`);
      await logLine(`chat ${t.name} 第 ${attempt} 次失败：${msg}`);
      if (attempt < 2) await sleepRandom(CONFIG.SAME_SESSION_GAP_MS[0], CONFIG.SAME_SESSION_GAP_MS[1]);
    }
  }
  if (!chatOk) {
    console.error(`[reply] chat ${t.name} 连续失败，跳过该候选人（不发送）。`);
    await logLine(`chat ${t.name} 连续失败，跳过`);
    continue;
  }

  await sleepRandom(CONFIG.SAME_SESSION_GAP_MS[0], CONFIG.SAME_SESSION_GAP_MS[1]);

  try {
    const send = await runBoss(['send', '--text', t.text]);
    console.log(`[reply] send ${t.name}：${send.stdout.trim() || send.stderr.trim()}`);
    await logLine(`send ${t.name} -> ${t.text}`);
    await logDaily(`send ${t.name}`);
    sendFailures = 0;
  } catch (e) {
    sendFailures++;
    const msg = e instanceof Error ? e.message : String(e);
    console.error(`[reply] send ${t.name} 失败：${msg}`);
    await logLine(`send ${t.name} 失败：${msg}`);
    if (sendFailures >= CONFIG.MAX_CONSECUTIVE_FAILURES) {
      console.error(`[reply] send 连续失败 ${sendFailures} 次，熔断停止。`);
      await logLine('熔断：send 连续失败 2 次，停止全部操作');
      process.exit(1);
    }
  }

  await sleepRandom(CONFIG.CANDIDATE_GAP_MS[0], CONFIG.CANDIDATE_GAP_MS[1]);
}

console.log('[reply] 完成。');
