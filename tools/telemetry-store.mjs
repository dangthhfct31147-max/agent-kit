#!/usr/bin/env node
// Cross-OS (WSL <-> Windows) telemetry store & Codex session-history bridge.
// Stores anonymized run metrics only (no message text, no credentials).
// Zero external dependencies.

import { execFile, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_TELEMETRY_PATH = process.env.AGENT_TELEMETRY_PATH || path.resolve(THIS_DIR, '..', '.agent-telemetry.jsonl');
const SESSION_HISTORY_SCRIPT = process.env.AGENT_SESSION_HISTORY_SCRIPT || path.join(os.homedir(), '.codex', 'skills', 'build-partner', 'scripts', 'session-history.mjs');

export function normalizeCrossOsPath(p) {
  if (!p || typeof p !== 'string') return '';
  let s = p.trim().replace(/\\/g, '/').replace(/\/+$/g, '');
  // Windows drive D:/projects -> /d/projects
  const winM = /^([A-Za-z]):\/(.*)$/.exec(s);
  if (winM) return `/${winM[1].toLowerCase()}/${winM[2].toLowerCase()}`;
  // WSL mount /mnt/d/projects -> /d/projects
  const wslM = /^\/mnt\/([A-Za-z])\/(.*)$/.exec(s);
  if (wslM) return `/${wslM[1].toLowerCase()}/${wslM[2].toLowerCase()}`;
  return s.toLowerCase();
}

function hasSessionFiles(codexHome) {
  const sessDir = path.join(codexHome, 'sessions');
  if (!fs.existsSync(sessDir)) return false;
  const stack = [sessDir];
  while (stack.length > 0) {
    const dir = stack.pop();
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { continue; }
    for (const ent of entries) {
      if (ent.isFile() && /\.jsonl(?:\.zst)?$/.test(ent.name)) return true;
      if (ent.isDirectory()) stack.push(path.join(dir, ent.name));
    }
  }
  return false;
}

export function resolveDefaultCodexHome(explicitHome = null, { env = process.env } = {}) {
  if (explicitHome) return path.resolve(explicitHome);
  if (env.CODEX_HOME) return path.resolve(env.CODEX_HOME);
  return path.join(os.homedir(), '.codex');
}

function inferTaskTypeFromText(text) {
  const s = String(text || '');
  if (/(?:ui|ux|css|html|frontend|landing|dashboard|design|color|interface|layout|hero|palette)/i.test(s)) return 'ui-frontend';
  if (/(?:plan|architect|contract|schema|architecture|roadmap)/i.test(s)) return 'plan-architecture';
  if (/(?:review|audit|critique|acceptance|cross-?check)/i.test(s)) return 'review-audit';
  if (/(?:bug|fix|debug|regression|error|crash|fail|revert|freeze|throws)/i.test(s)) return 'debug-regression';
  if (/(?:api|backend|server|db|python|endpoint|module|logic)/i.test(s)) return 'backend-logic';
  return 'general';
}

function isRevisionSignal(text) {
  return /(?:still\s+broken|still\s+wrong|still\s+failing|still\s+ugly|not\s+right|not\s+working|fix\s+again|try\s+again|redo\s+this)/i.test(String(text || ''));
}

export function loadCodexSessionsForRepo({
  repoPath = null,
  days = 30,
  codexHome = null,
  exclude = null,
  maxThreads = 15,
  maxSessions = 200,
} = {}) {
  if (!fs.existsSync(SESSION_HISTORY_SCRIPT)) {
    return {
      codexHome: null,
      totalListedThreads: 0,
      matchedThreads: 0,
      threads: [],
      messages: [],
      readErrors: [{ code: 'SESSION_HISTORY_SCRIPT_MISSING', file: SESSION_HISTORY_SCRIPT }],
    };
  }
  const resolvedHome = resolveDefaultCodexHome(codexHome);
  const listArgs = [SESSION_HISTORY_SCRIPT, '--codex-home', resolvedHome, '--list', '--days', String(days), '--max-sessions', String(maxSessions)];
  if (exclude) listArgs.push('--exclude', exclude);

  let listed;
  try {
    const out = execFileSync(process.execPath, listArgs, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    listed = JSON.parse(out);
  } catch (err) {
    return {
      codexHome: resolvedHome,
      totalListedThreads: 0,
      matchedThreads: 0,
      threads: [],
      messages: [],
      readErrors: [{ code: 'SESSION_HISTORY_LIST_FAILED', message: err.message }],
    };
  }

  const sessions = Array.isArray(listed.sessions) ? listed.sessions : [];
  const readErrors = Array.isArray(listed.readErrors) ? [...listed.readErrors] : [];
  const targetNorm = repoPath ? normalizeCrossOsPath(repoPath) : null;

  const seenThreads = new Set();
  const matched = [];
  for (const s of sessions) {
    if (!s.threadId || seenThreads.has(s.threadId)) continue;
    if (targetNorm && normalizeCrossOsPath(s.cwd) !== targetNorm) continue;
    seenThreads.add(s.threadId);
    matched.push(s);
  }

  const chosen = matched.slice(0, maxThreads);
  const messages = [];
  for (const s of chosen) {
    const tArgs = [
      SESSION_HISTORY_SCRIPT,
      '--codex-home', resolvedHome,
      '--thread', s.threadId,
      '--days', String(days),
      '--role', 'user',
      '--limit', '40',
    ];
    if (exclude) tArgs.push('--exclude', exclude);
    try {
      const out = execFileSync(process.execPath, tArgs, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
      const parsed = JSON.parse(out);
      if (Array.isArray(parsed.messages)) {
        for (const m of parsed.messages) messages.push(m);
      }
      if (Array.isArray(parsed.readErrors)) {
        for (const e of parsed.readErrors) readErrors.push(e);
      }
    } catch (err) {
      readErrors.push({ code: 'THREAD_READ_FAILED', threadId: s.threadId, message: err.message });
    }
  }

  return {
    codexHome: resolvedHome,
    totalListedThreads: listed.matchingThreads ?? sessions.length,
    matchedThreads: matched.length,
    threads: chosen.map((s) => ({ threadId: s.threadId, cwd: s.cwd, modifiedAt: s.modifiedAt })),
    messages,
    readErrors,
  };
}

function loadExistingIds(storePath) {
  const ids = new Set();
  if (!fs.existsSync(storePath)) return ids;
  const lines = fs.readFileSync(storePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    if (!line.trim()) continue;
    try {
      const obj = JSON.parse(line);
      if (obj && obj.id) ids.add(String(obj.id));
    } catch {}
  }
  return ids;
}

export function appendTelemetryEvent(event, storePath = DEFAULT_TELEMETRY_PATH) {
  if (!event || !event.client) {
    return { appended: false, reason: 'MISSING_CLIENT' };
  }
  const absStore = path.resolve(storePath);
  fs.mkdirSync(path.dirname(absStore), { recursive: true });

  const id = event.id ? String(event.id) : null;
  if (id) {
    const existing = loadExistingIds(absStore);
    if (existing.has(id)) return { appended: false, reason: 'DUPLICATE_ID', id };
  }

  const record = {
    ts: event.ts || new Date().toISOString(),
    id: id || `${event.client}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    client: String(event.client).trim().toLowerCase(),
    taskType: event.taskType || 'general',
    repo: event.repo ? normalizeCrossOsPath(event.repo) : null,
    passed: event.passed !== false,
    mLevel: Number.isFinite(event.mLevel) ? event.mLevel : null,
    revisions: Number.isFinite(event.revisions) ? Math.max(0, Math.round(event.revisions)) : 0,
    durationMs: Number.isFinite(event.durationMs) ? Math.round(event.durationMs) : null,
    source: event.source || 'manual',
  };

  fs.appendFileSync(absStore, JSON.stringify(record) + '\n', 'utf8');
  return { appended: true, record };
}

export function readTelemetryStore({ storePath = DEFAULT_TELEMETRY_PATH, repoPath = null, days = null } = {}) {
  const absStore = path.resolve(storePath);
  if (!fs.existsSync(absStore)) return [];
  const cutoff = Number.isFinite(days) ? Date.now() - days * 86400000 : null;
  const repoNorm = repoPath ? normalizeCrossOsPath(repoPath) : null;
  const out = [];
  const lines = fs.readFileSync(absStore, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    if (!line.trim()) continue;
    try {
      const rec = JSON.parse(line);
      if (cutoff !== null) {
        const ts = Date.parse(rec.ts);
        if (Number.isFinite(ts) && ts < cutoff) continue;
      }
      if (repoNorm && rec.repo && normalizeCrossOsPath(rec.repo) !== repoNorm) continue;
      out.push(rec);
    } catch {}
  }
  return out;
}

export async function loadCodexSessionsForRepoAsync({
  repoPath = null,
  days = 30,
  codexHome = null,
  exclude = null,
  maxThreads = 15,
  maxSessions = 200,
  concurrency = 8,
} = {}) {
  if (!fs.existsSync(SESSION_HISTORY_SCRIPT)) {
    return {
      codexHome: null,
      totalListedThreads: 0,
      matchedThreads: 0,
      threads: [],
      messages: [],
      readErrors: [{ code: 'SESSION_HISTORY_SCRIPT_MISSING', file: SESSION_HISTORY_SCRIPT }],
    };
  }
  const resolvedHome = resolveDefaultCodexHome(codexHome);
  const listArgs = [SESSION_HISTORY_SCRIPT, '--codex-home', resolvedHome, '--list', '--days', String(days), '--max-sessions', String(maxSessions)];
  if (exclude) listArgs.push('--exclude', exclude);

  let listed;
  try {
    const { stdout } = await execFileAsync(process.execPath, listArgs, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
    listed = JSON.parse(stdout);
  } catch (err) {
    return {
      codexHome: resolvedHome,
      totalListedThreads: 0,
      matchedThreads: 0,
      threads: [],
      messages: [],
      readErrors: [{ code: 'SESSION_HISTORY_LIST_FAILED', message: err.message }],
    };
  }

  const sessions = Array.isArray(listed.sessions) ? listed.sessions : [];
  const readErrors = Array.isArray(listed.readErrors) ? [...listed.readErrors] : [];
  const targetNorm = repoPath ? normalizeCrossOsPath(repoPath) : null;

  const seenThreads = new Set();
  const matched = [];
  for (const s of sessions) {
    if (!s.threadId || seenThreads.has(s.threadId)) continue;
    if (targetNorm && normalizeCrossOsPath(s.cwd) !== targetNorm) continue;
    seenThreads.add(s.threadId);
    matched.push(s);
  }

  const chosen = matched.slice(0, maxThreads);
  const threadResults = new Array(chosen.length);
  let nextIdx = 0;
  const workerCount = Math.max(1, Math.min(concurrency, chosen.length));

  async function worker() {
    while (true) {
      const idx = nextIdx++;
      if (idx >= chosen.length) break;
      const s = chosen[idx];
      const tArgs = [
        SESSION_HISTORY_SCRIPT,
        '--codex-home', resolvedHome,
        '--thread', s.threadId,
        '--days', String(days),
        '--role', 'user',
        '--limit', '40',
      ];
      if (exclude) tArgs.push('--exclude', exclude);
      try {
        const { stdout } = await execFileAsync(process.execPath, tArgs, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
        const parsed = JSON.parse(stdout);
        threadResults[idx] = {
          messages: Array.isArray(parsed.messages) ? parsed.messages : [],
          readErrors: Array.isArray(parsed.readErrors) ? parsed.readErrors : [],
        };
      } catch (err) {
        threadResults[idx] = {
          messages: [],
          readErrors: [{ code: 'THREAD_READ_FAILED', threadId: s.threadId, message: err.message }],
        };
      }
    }
  }

  if (chosen.length > 0) {
    await Promise.all(Array.from({ length: workerCount }, () => worker()));
  }

  const messages = [];
  for (const tr of threadResults) {
    if (!tr) continue;
    for (const m of tr.messages) messages.push(m);
    for (const e of tr.readErrors) readErrors.push(e);
  }

  return {
    codexHome: resolvedHome,
    totalListedThreads: listed.matchingThreads ?? sessions.length,
    matchedThreads: matched.length,
    threads: chosen.map((s) => ({ threadId: s.threadId, cwd: s.cwd, modifiedAt: s.modifiedAt })),
    messages,
    readErrors,
  };
}

function buildTelemetryRecord(event) {
  const id = event.id ? String(event.id) : null;
  return {
    ts: event.ts || new Date().toISOString(),
    id: id || `${event.client}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    client: String(event.client).trim().toLowerCase(),
    taskType: event.taskType || 'general',
    repo: event.repo ? normalizeCrossOsPath(event.repo) : null,
    passed: event.passed !== false,
    mLevel: Number.isFinite(event.mLevel) ? event.mLevel : null,
    revisions: Number.isFinite(event.revisions) ? Math.max(0, Math.round(event.revisions)) : 0,
    durationMs: Number.isFinite(event.durationMs) ? Math.round(event.durationMs) : null,
    source: event.source || 'manual',
  };
}

function finalizeSyncTelemetry(loaded, storePath) {
  const absStore = path.resolve(storePath);
  fs.mkdirSync(path.dirname(absStore), { recursive: true });
  const existingIds = loadExistingIds(absStore);

  const byThread = new Map();
  for (const m of loaded.messages) {
    const tid = m.threadId || 'unknown';
    if (!byThread.has(tid)) byThread.set(tid, { cwd: m.cwd, texts: [], latestTs: m.timestamp || null });
    const grp = byThread.get(tid);
    if (typeof m.text === 'string') grp.texts.push(m.text);
    if (m.timestamp && (!grp.latestTs || Date.parse(m.timestamp) > Date.parse(grp.latestTs))) {
      grp.latestTs = m.timestamp;
    }
  }

  let appended = 0;
  let duplicates = 0;
  const newLines = [];
  for (const [tid, grp] of byThread.entries()) {
    const id = `codex:${tid}`;
    if (existingIds.has(id)) {
      duplicates++;
      continue;
    }
    const combined = grp.texts.join(' ');
    const revisions = grp.texts.filter(isRevisionSignal).length;
    const taskType = inferTaskTypeFromText(combined);
    const record = buildTelemetryRecord({
      ts: grp.latestTs || new Date().toISOString(),
      id,
      client: 'codex',
      taskType,
      repo: grp.cwd || null,
      passed: revisions <= 2,
      revisions,
      source: 'codex-session-history',
    });
    existingIds.add(id);
    newLines.push(JSON.stringify(record) + '\n');
    appended++;
  }

  if (newLines.length > 0) {
    fs.appendFileSync(absStore, newLines.join(''), 'utf8');
  }

  return {
    codexHome: loaded.codexHome,
    totalListedThreads: loaded.totalListedThreads,
    scannedThreads: byThread.size,
    appended,
    duplicates,
    readErrors: loaded.readErrors.length,
    storePath: absStore,
  };
}

export function syncCodexTelemetry({ days = 30, codexHome = null, storePath = DEFAULT_TELEMETRY_PATH, maxThreads = 40 } = {}) {
  const loaded = loadCodexSessionsForRepo({
    repoPath: null,
    days,
    codexHome,
    maxThreads,
    maxSessions: 200,
  });
  return finalizeSyncTelemetry(loaded, storePath);
}

export async function syncCodexTelemetryAsync({ days = 30, codexHome = null, storePath = DEFAULT_TELEMETRY_PATH, maxThreads = 40, concurrency = 8 } = {}) {
  const loaded = await loadCodexSessionsForRepoAsync({
    repoPath: null,
    days,
    codexHome,
    maxThreads,
    maxSessions: 200,
    concurrency,
  });
  return finalizeSyncTelemetry(loaded, storePath);
}
