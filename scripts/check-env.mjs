#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SKILL_DIR = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const args = process.argv.slice(2);
const full = args.includes('--full');

const results = [];
function report(name, ok, detail, fix) {
  results.push({ name, ok, detail, fix });
}

// 1. Node 版本（脚本用到 ESM top-level await，需 >= 14.8；实际建议 >= 18）
const nodeMajor = Number(process.versions.node.split('.')[0]);
report('Node.js', nodeMajor >= 18, `v${process.versions.node}${nodeMajor >= 18 ? '' : '（建议 >= 18）'}`,
  nodeMajor >= 18 ? undefined : '到 https://nodejs.org 安装 Node.js 18 或更高版本');

// 2. boss-cli 是否安装
async function checkBossCli() {
  return new Promise((resolve) => {
    const child = spawn('boss', ['--version'], { shell: true, windowsHide: true });
    let out = '';
    const timer = setTimeout(() => {
      try { child.kill(); } catch { /* ignore */ }
      resolve({ ok: false, detail: '命令无响应（超时）' });
    }, 30_000);
    child.stdout?.on('data', (d) => { out += d; });
    child.stderr?.on('data', (d) => { out += d; });
    child.on('error', () => {
      clearTimeout(timer);
      resolve({ ok: false, detail: '未找到 boss 命令' });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ ok: code === 0, detail: out.trim().split(/\r?\n/)[0] || `exit ${code}` });
    });
  });
}
const bossCli = await checkBossCli();
report('boss-cli 安装', bossCli.ok, bossCli.detail || '未安装',
  bossCli.ok ? undefined : '运行：npm install -g @joohw/boss-cli@latest');

// 3. boss-cli 版本是否最新（仅当已安装）
if (bossCli.ok) {
  const hasUpdate = /有新版本|更新/.test(bossCli.detail ?? '');
  report('boss-cli 版本', !hasUpdate, bossCli.detail,
    hasUpdate ? '运行：boss update' : undefined);
}

// 4. Chrome 调试端口（boss-cli 默认 53470；首次会自动拉起，这里只是探测常驻状态）
async function checkChromePort() {
  try {
    const res = await fetch('http://127.0.0.1:53470/json/version', { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return { ok: false, detail: `端口响应异常（HTTP ${res.status}）` };
    const data = await res.json();
    return { ok: true, detail: `${data.Browser ?? 'Chrome'}（常驻中，命令可复用）` };
  } catch {
    return { ok: true, detail: '未启动（首次运行 boss 命令时会自动拉起 Chrome，属正常）' };
  }
}
const chrome = await checkChromePort();
report('Chrome 调试端口', chrome.ok, chrome.detail);

// 5. 话术模板就位（templates/ 不存在时提示走 bootstrap；存在则逐文件检查）
async function checkTemplate(file) {
  try {
    await access(path.join(SKILL_DIR, 'templates', file));
    return true;
  } catch {
    return false;
  }
}
const templatesDirReady = await checkTemplate('.bootstrap.json');
if (!templatesDirReady) {
  report('templates/ 初始化', false, '未初始化（首次使用，需 bootstrap 引导）',
    'agent 会自动把 templates.example/ 复制为 templates/ 并引导填充；参考 SKILL.md「首次使用引导」');
} else {
  for (const f of ['company.md', 'job.md', 'faq.md', 'greetings.md', 'messages.md']) {
    const ok = await checkTemplate(f);
    report(`模板 templates/${f}`, ok, ok ? '就位' : '缺失',
      ok ? undefined : `补齐文件：templates/${f}（可参考 templates.example/）`);
  }
}

// 6. 深度检查：登录态（--full 时跑一次 boss list）
if (full) {
  if (!bossCli.ok) {
    report('登录态（--full）', false, '跳过：boss-cli 未安装');
  } else {
    const list = await new Promise((resolve) => {
      const child = spawn('boss', ['list'], { shell: true, windowsHide: true });
      let out = '';
      const timer = setTimeout(() => {
        try { child.kill(); } catch { /* ignore */ }
        resolve({ ok: false, detail: '超时（可能首次拉起 Chrome，稍后重试）' });
      }, 90_000);
      child.stdout?.on('data', (d) => { out += d; });
      child.stderr?.on('data', (d) => { out += d; });
      child.on('error', () => { clearTimeout(timer); resolve({ ok: false, detail: '执行失败' }); });
      child.on('close', (code) => {
        clearTimeout(timer);
        const m = out.match(/沟通列表共\s*(\d+)\s*人/);
        resolve({ ok: code === 0 && !!m, detail: m ? `已登录，沟通列表 ${m[1]} 人` : (out.trim().split(/\r?\n/).slice(-2).join(' ') || `exit ${code}`) });
      });
    });
    report('Boss 登录态', list.ok, list.detail,
      list.ok ? undefined : '运行 boss login，在打开的浏览器里扫码/登录一次');
  }
}

// 输出
let failed = 0;
console.log('boss-recruiting 环境自检：\n');
for (const r of results) {
  const mark = r.ok ? 'PASS' : 'FAIL';
  if (!r.ok) failed++;
  console.log(`[${mark}] ${r.name}：${r.detail}`);
  if (!r.ok && r.fix) console.log(`       修复：${r.fix}`);
}
console.log(`\n${failed === 0 ? '环境就绪，可以开始使用。' : `有 ${failed} 项未就绪，按上面提示修复。`}`);
process.exit(failed === 0 ? 0 : 1);
