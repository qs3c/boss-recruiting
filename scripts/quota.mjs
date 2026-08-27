#!/usr/bin/env node
import { checkQuota, todayKey } from './lib.mjs';

const actions = ['greet', 'request-attachment-resume', 'preview'];
console.log(`今日（${todayKey()}）操作额度使用情况：`);
for (const a of actions) {
  const { used, limit } = await checkQuota(a);
  const limitText = Number.isFinite(limit) ? String(limit) : '∞';
  console.log(`  ${a}: ${used} / ${limitText}`);
}
