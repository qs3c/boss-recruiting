import { spawn } from 'node:child_process';
import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SKILL_DIR = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const LOGS_DIR = path.join(SKILL_DIR, 'logs');

export const CONFIG = {
  WORK_HOURS: [9, 19],
  DAILY_LIMITS: { greet: 10, 'request-attachment-resume': 5, preview: 3 },
  GREET_GAP_MS: [60_000, 180_000],
  CANDIDATE_GAP_MS: [30_000, 90_000],
  SAME_SESSION_GAP_MS: [10_000, 30_000],
  MAX_CONSECUTIVE_FAILURES: 2,
  BATCH_LIMIT_DEFAULT: 3,
  BATCH_LIMIT_MAX: 5,
};

export function nowStamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

export function todayKey() {
  return nowStamp().slice(0, 10);
}

export function checkWorkingHours() {
  const h = new Date().getHours();
  const [start, end] = CONFIG.WORK_HOURS;
  if (h < start || h >= end) {
    throw new Error(`当前时间 ${h} 点不在工作时段（${start}:00-${end}:00），禁止操作。请在工作时段运行。`);
  }
}

export function sleepRandom(minMs, maxMs) {
  const ms = minMs + Math.floor(Math.random() * (maxMs - minMs + 1));
  return new Promise((r) => setTimeout(r, ms));
}

export async function logLine(line) {
  await mkdir(LOGS_DIR, { recursive: true });
  await appendFile(path.join(LOGS_DIR, 'operations.log'), `${nowStamp()} | ${line}\n`, 'utf8');
}

export async function logDaily(line) {
  await mkdir(LOGS_DIR, { recursive: true });
  await appendFile(path.join(LOGS_DIR, `daily-${todayKey()}.log`), `${nowStamp()} | ${line}\n`, 'utf8');
}

export function parseListOutput(stdout) {
  const candidates = [];
  for (const raw of stdout.split(/\r?\n/)) {
    const m = raw.match(/^\s*(\d+)\.\s+([^｜|]+?)\s*(?:[｜|](.*))?$/);
    if (!m) continue;
    const [idx, name, rest = ''] = [Number(m[1]), m[2].trim(), m[3] ?? ''];
    const job = rest.match(/^([^｜|]*)/)?.[1]?.trim() ?? '';
    const unread = rest.match(/未读:(\d+)/)?.[1] ? Number(rest.match(/未读:(\d+)/)[1]) : 0;
    const message = rest.match(/消息:(.*)$/)?.[1]?.trim() ?? '';
    candidates.push({ index: idx, name, job, unread, message });
  }
  return candidates;
}

export function parseRecommendOutput(stdout) {
  const candidates = [];
  const lines = stdout.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^\s*-\s*(\d+)\.\s+(.+)$/);
    if (!m) continue;
    const rest = m[2];
    const name = rest.split('｜')[0].replace(/\s*\|\s*看过$/, '').trim();
    const canGreet = /可打招呼/.test(rest);
    const already = /已打招呼/.test(rest);
    const salary = rest.match(/薪资:([^｜]*)/)?.[1]?.trim() ?? '';
    const info = rest.match(/信息:([^｜]*)/)?.[1]?.trim() ?? '';
    let advantage = '';
    if (i + 1 < lines.length && lines[i + 1].startsWith('    优势:')) {
      advantage = lines[i + 1].replace(/^\s*优势:\s*/, '').trim();
    }
    candidates.push({ index: Number(m[1]), name, salary, info, advantage, canGreet, already });
  }
  return candidates;
}

/**
 * 执行 boss 命令。
 * 已知问题：boss-cli 首次 spawn Chrome 后（固定调试端口 53470 无实例时）进程不退出，
 * Chrome 常驻后走 connect 模式可正常退出。这里用 watchdog 兜底：
 * - idleMs 内无新输出即判定命令完成，主动结束 boss 进程（Chrome 是 detached，不受影响）
 * - 同时有绝对超时
 */
export function runBoss(args, { idleMs = 20_000, timeoutMs = 180_000 } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn('boss', args, { shell: true, windowsHide: true });
    let stdout = '';
    let stderr = '';
    let settled = false;

    const finish = (fn) => {
      if (settled) return;
      settled = true;
      clearTimeout(idleTimer);
      clearTimeout(abortTimer);
      fn();
    };
    const idleTimer = setTimeout(() => {
      try { child.kill(); } catch { /* ignore */ }
      finish(() => resolve({ stdout, stderr, watchdog: true }));
    }, idleMs);
    const abortTimer = setTimeout(() => {
      try { child.kill(); } catch { /* ignore */ }
      finish(() => reject(new Error(`boss ${args.join(' ')} 超时（${timeoutMs}ms）。输出：${stdout.slice(-500)}`)));
    }, timeoutMs);

    child.stdout.on('data', (d) => {
      stdout += d;
      idleTimer.refresh();
    });
    child.stderr.on('data', (d) => {
      stderr += d;
      idleTimer.refresh();
    });
    child.on('error', (e) => finish(() => reject(e)));
    child.on('close', (code) => {
      if (code === 0) finish(() => resolve({ stdout, stderr, watchdog: false }));
      else finish(() => reject(new Error(`boss ${args.join(' ')} 失败（code ${code}）：${(stderr || stdout).slice(-800)}`)));
    });
  });
}

export function formatCandidateTable(candidates) {
  return candidates.map((c, i) => `[${i}] ${c.name}｜${c.job || ''}｜未读:${c.unread || 0}｜消息:${c.message || ''}`).join('\n');
}

export async function checkQuota(action) {
  try {
    const { readFile } = await import('node:fs/promises');
    const content = await readFile(path.join(LOGS_DIR, `daily-${todayKey()}.log`), 'utf8');
    const count = (content.match(new RegExp(action, 'g')) || []).length;
    const limit = CONFIG.DAILY_LIMITS[action];
    return { used: count, limit: limit ?? Infinity };
  } catch {
    return { used: 0, limit: CONFIG.DAILY_LIMITS[action] ?? Infinity };
  }
}
