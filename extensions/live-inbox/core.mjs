#!/usr/bin/env node
// Shared Mid-Turn Live Context Inbox core (Node.js ESM, 0 dependencies).
// Works identically on Windows and WSL2 (DrvFs /mnt/<drive>/...).

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
export const VALID_CLIENTS = new Set(['antigravity', 'codex', 'claude', 'cursor']);

export const MAX_STOP_CONTINUATIONS = 3;
export const MAX_CONSUMED_IDS = 500;
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const ACTIVE_WINDOW_MS = 300 * 1000;

export function getStateDir() {
  if (process.env.LIVE_INBOX_STATE_DIR) {
    return path.resolve(process.env.LIVE_INBOX_STATE_DIR);
  }
  return path.join(os.homedir(), '.agent-kit', 'state', 'live-inbox');
}

export function getDirs(stateDir = getStateDir()) {
  return {
    root: stateDir,
    inboxes: path.join(stateDir, 'inboxes'),
    consumed: path.join(stateDir, 'consumed'),
    locks: path.join(stateDir, 'locks'),
    logs: path.join(stateDir, 'logs'),
    sessionsFile: path.join(stateDir, 'sessions.json'),
    eventsFile: path.join(stateDir, 'logs', 'events.jsonl'),
  };
}

export function ensureDirs(dirs = getDirs()) {
  for (const d of [dirs.root, dirs.inboxes, dirs.consumed, dirs.locks, dirs.logs]) {
    fs.mkdirSync(d, { recursive: true });
  }
}

/**
 * Normalize WSL (/mnt/d/projects/...) and Windows (D:\projects\... or D:/projects/...)
 * paths to a single comparable lowercase key: "d:/projects/...".
 */
export function normalizeCwd(rawPath) {
  if (!rawPath || typeof rawPath !== 'string') return '';
  let p = rawPath.trim();
  if (!p) return '';
  if (p.startsWith('file://')) {
    p = p.replace(/^file:\/\/\/?/, '');
    try { p = decodeURIComponent(p); } catch {}
    if (/^[a-zA-Z]:/.test(p)) {
      // keep Windows drive path
    } else if (!p.startsWith('/')) {
      p = '/' + p;
    }
  }
  p = p.replace(/\\/g, '/');
  const wslMatch = p.match(/^\/mnt\/([a-zA-Z])(\/.*)?$/);
  if (wslMatch) {
    p = `${wslMatch[1].toLowerCase()}:${wslMatch[2] || '/'}`;
  } else {
    const winMatch = p.match(/^([a-zA-Z]):(\/.*)?$/);
    if (winMatch) {
      p = `${winMatch[1].toLowerCase()}:${winMatch[2] || '/'}`;
    }
  }
  p = p.replace(/\/+/g, '/');
  if (p.length > 3 && p.endsWith('/')) {
    p = p.slice(0, -1);
  }
  return p.toLowerCase();
}

export function safeKey(raw) {
  const cleaned = String(raw || 'unknown').replace(/[^a-zA-Z0-9_.-]/g, '_');
  if (cleaned.length <= 100) return cleaned;
  const h = crypto.createHash('sha1').update(String(raw)).digest('hex').slice(0, 12);
  return `${cleaned.slice(0, 80)}_${h}`;
}

export function makeSessionKey(client, sessionId) {
  return `${String(client || 'unknown').toLowerCase()}:${String(sessionId || 'unknown')}`;
}

export function repoInboxId(cwd) {
  const norm = normalizeCwd(cwd);
  if (!norm) return null;
  const hash = crypto.createHash('sha1').update(norm).digest('hex').slice(0, 12);
  return `repo_${hash}`;
}

function sleepSync(ms) {
  const sab = new SharedArrayBuffer(4);
  Atomics.wait(new Int32Array(sab), 0, 0, ms);
}

export function withFileLock(lockPath, fn, { maxWaitMs = 500, staleMs = 10_000 } = {}) {
  fs.mkdirSync(path.dirname(lockPath), { recursive: true });
  const deadline = Date.now() + maxWaitMs;
  let fd = -1;
  let delay = 4;
  while (Date.now() <= deadline) {
    try {
      fd = fs.openSync(lockPath, 'wx');
      fs.writeSync(fd, `${process.pid}:${Date.now()}`);
      break;
    } catch (err) {
      if (err && err.code === 'EEXIST') {
        try {
          const st = fs.statSync(lockPath);
          if (Date.now() - st.mtimeMs > staleMs) {
            fs.unlinkSync(lockPath);
            continue;
          }
        } catch {}
        sleepSync(delay);
        delay = Math.min(delay * 2, 25);
        continue;
      }
      throw err;
    }
  }
  if (fd < 0) {
    // Fail-open soft fallback: run without blocking forever if lock cannot be acquired
    return fn();
  }
  try {
    return fn();
  } finally {
    try { fs.closeSync(fd); } catch {}
    try { fs.unlinkSync(lockPath); } catch {}
  }
}

export function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8').trim();
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function atomicWriteJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, filePath);
}

export function appendJsonl(filePath, entry) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.appendFileSync(filePath, JSON.stringify(entry) + '\n', 'utf8');
}

function readPendingFromFile(filePath, consumedSet) {
  const items = [];
  let corruptLines = 0;
  if (!fs.existsSync(filePath)) return { items, corruptLines };
  let text = '';
  try {
    text = fs.readFileSync(filePath, 'utf8');
  } catch {
    return { items, corruptLines };
  }
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    let obj;
    try {
      obj = JSON.parse(line);
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
        corruptLines++;
        continue;
      }
    } catch {
      corruptLines++;
      continue;
    }
    const id = String(obj.id || '');
    if (!id || consumedSet.has(id)) continue;
    items.push(obj);
  }
  return { items, corruptLines };
}

export function countPendingForSession(sessionKey, cwd, stateDir = getStateDir()) {
  const dirs = getDirs(stateDir);
  const consumedPath = path.join(dirs.consumed, `${safeKey(sessionKey)}.json`);
  const consumedState = readJsonSafe(consumedPath, { consumedIds: [] });
  const consumedSet = new Set(Array.isArray(consumedState.consumedIds) ? consumedState.consumedIds : []);
  let total = 0;
  total += readPendingFromFile(path.join(dirs.inboxes, `${safeKey(sessionKey)}.jsonl`), consumedSet).items.length;
  const rid = repoInboxId(cwd);
  if (rid) {
    total += readPendingFromFile(path.join(dirs.inboxes, `${rid}.jsonl`), consumedSet).items.length;
  }
  return total;
}

export function touchSession({ client, sessionId, cwd, state = 'running', event = '', stateDir = getStateDir() }) {
  if (!client || !sessionId) return null;
  const dirs = getDirs(stateDir);
  ensureDirs(dirs);
  const sessionKey = makeSessionKey(client, sessionId);
  const lockPath = path.join(dirs.locks, 'sessions.lock');
  const now = Date.now();
  const cwdNorm = normalizeCwd(cwd);

  return withFileLock(lockPath, () => {
    const db = readJsonSafe(dirs.sessionsFile, { sessions: {} });
    if (!db.sessions || typeof db.sessions !== 'object') db.sessions = {};

    // Prune stale sessions older than 7 days
    for (const [k, v] of Object.entries(db.sessions)) {
      if (!v || typeof v.lastSeen !== 'number' || now - v.lastSeen > SESSION_TTL_MS) {
        delete db.sessions[k];
      }
    }

    const prev = db.sessions[sessionKey] || {};
    db.sessions[sessionKey] = {
      sessionKey,
      client: String(client).toLowerCase(),
      sessionId: String(sessionId),
      cwd: cwd || prev.cwd || '',
      cwdNorm: cwdNorm || prev.cwdNorm || '',
      state,
      lastEvent: event || prev.lastEvent || '',
      lastSeen: now,
      createdAt: prev.createdAt || now,
    };
    atomicWriteJson(dirs.sessionsFile, db);
    return db.sessions[sessionKey];
  });
}

export function removeSession(sessionKey, stateDir = getStateDir()) {
  const dirs = getDirs(stateDir);
  const lockPath = path.join(dirs.locks, 'sessions.lock');
  return withFileLock(lockPath, () => {
    const db = readJsonSafe(dirs.sessionsFile, { sessions: {} });
    if (db.sessions && Object.prototype.hasOwnProperty.call(db.sessions, sessionKey)) {
      delete db.sessions[sessionKey];
      atomicWriteJson(dirs.sessionsFile, db);
      return true;
    }
    return false;
  });
}

export function listSessions({ client = null, repo = null, stateDir = getStateDir() } = {}) {
  const dirs = getDirs(stateDir);
  const db = readJsonSafe(dirs.sessionsFile, { sessions: {} });
  const now = Date.now();
  const clientFilter = client ? String(client).toLowerCase() : null;
  const repoNorm = repo ? normalizeCwd(repo) : null;

  const list = Object.values(db.sessions || {})
    .filter((s) => s && (!clientFilter || s.client === clientFilter))
    .filter((s) => !repoNorm || s.cwdNorm === repoNorm)
    .map((s) => ({
      ...s,
      ageSec: Math.round(Math.max(0, now - (s.lastSeen || 0)) / 1000),
      isActive: s.state === 'running' && now - (s.lastSeen || 0) <= ACTIVE_WINDOW_MS,
      pendingCount: countPendingForSession(s.sessionKey, s.cwd, stateDir),
    }))
    .sort((a, b) => (b.lastSeen || 0) - (a.lastSeen || 0));
  return list;
}

export function resolveTargetSession({ client = null, sessionId = null, repo = null, cwd = null, stateDir = getStateDir() } = {}) {
  const all = listSessions({ stateDir });
  const clientFilter = client ? String(client).toLowerCase() : null;
  const repoNorm = normalizeCwd(repo || cwd || '');

  // 1. Explicit sessionId (exact or unique prefix, also accepts full client:sessionId key)
  if (sessionId) {
    const raw = String(sessionId).trim();
    const exact = all.find(
      (s) => s.sessionKey === raw || s.sessionId === raw
    );
    if (exact && (!clientFilter || exact.client === clientFilter)) {
      return { mode: 'session', target: exact, sessionKey: exact.sessionKey, reason: 'explicit_session' };
    }
    const prefixed = all.filter(
      (s) => (!clientFilter || s.client === clientFilter) && (s.sessionId.startsWith(raw) || s.sessionKey.startsWith(raw))
    );
    if (prefixed.length === 1) {
      return { mode: 'session', target: prefixed[0], sessionKey: prefixed[0].sessionKey, reason: 'explicit_prefix' };
    }
    if (prefixed.length > 1) {
      throw new Error(`Ambiguous session prefix "${raw}" (${prefixed.length} matches).`);
    }
    if (clientFilter) {
      return {
        mode: 'session',
        target: null,
        sessionKey: makeSessionKey(clientFilter, raw),
        reason: 'explicit_new_session',
      };
    }
    throw new Error(`Session "${raw}" not found in registry. Pass --client <antigravity|codex|claude|cursor> to pre-address it.`);
  }

  const now = Date.now();
  const isFresh = (s) => s.state === 'running' && now - (s.lastSeen || 0) <= ACTIVE_WINDOW_MS;

  // 2. Running session matching client (if provided) + repoNorm
  if (repoNorm) {
    const matchRepoRunning = all.find((s) => isFresh(s) && (!clientFilter || s.client === clientFilter) && s.cwdNorm === repoNorm);
    if (matchRepoRunning) {
      return { mode: 'session', target: matchRepoRunning, sessionKey: matchRepoRunning.sessionKey, reason: 'running_repo_match' };
    }
  }

  // 3. Running session matching client
  if (clientFilter) {
    const matchClientRunning = all.find((s) => isFresh(s) && s.client === clientFilter);
    if (matchClientRunning) {
      return { mode: 'session', target: matchClientRunning, sessionKey: matchClientRunning.sessionKey, reason: 'running_client_match' };
    }
  }

  // 4. Any running session within ACTIVE_WINDOW_MS
  const anyRunning = all.find((s) => isFresh(s));
  if (anyRunning && !clientFilter) {
    return { mode: 'session', target: anyRunning, sessionKey: anyRunning.sessionKey, reason: 'running_latest' };
  }

  // 5. Fallback to latest known session in same repo (if client matches or unset)
  if (repoNorm) {
    const latestRepo = all.find((s) => (!clientFilter || s.client === clientFilter) && s.cwdNorm === repoNorm);
    if (latestRepo) {
      return { mode: 'session', target: latestRepo, sessionKey: latestRepo.sessionKey, reason: 'latest_repo_fallback' };
    }
    const rid = repoInboxId(repoNorm);
    if (rid) {
      return { mode: 'repo', target: null, sessionKey: rid, repoNorm, reason: 'repo_inbox_fallback' };
    }
  }

  // 6. Fallback to latest known session for client
  if (clientFilter) {
    const latestClient = all.find((s) => s.client === clientFilter);
    if (latestClient) {
      return { mode: 'session', target: latestClient, sessionKey: latestClient.sessionKey, reason: 'latest_client_fallback' };
    }
  }

  throw new Error('No active or recent session found. Pass --session <id> --client <name> or --repo <path>.');
}

export function enqueueMessage({ sessionKey = null, repoCwd = null, kind = 'append', text = '', source = 'cli', stateDir = getStateDir() }) {
  const cleanedText = String(text || '').trim();
  if (!cleanedText) throw new Error('Message text cannot be empty.');
  const normKind = String(kind || 'append').toLowerCase() === 'pivot' ? 'pivot' : 'append';
  const dirs = getDirs(stateDir);
  ensureDirs(dirs);

  const inboxId = sessionKey ? safeKey(sessionKey) : repoInboxId(repoCwd);
  if (!inboxId) throw new Error('Missing target sessionKey or repoCwd.');

  const inboxPath = path.join(dirs.inboxes, `${inboxId}.jsonl`);
  const lockPath = path.join(dirs.locks, `inbox_${inboxId}.lock`);
  const now = Date.now();
  const entry = {
    id: `${now.toString(36)}_${crypto.randomBytes(4).toString('hex')}`,
    ts: now,
    kind: normKind,
    text: cleanedText,
    source,
  };

  withFileLock(lockPath, () => {
    appendJsonl(inboxPath, entry);
  });

  return { inboxId, inboxPath, entry };
}

export function formatLiveMessage(items) {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  const lines = [
    `[LIVE USER UPDATE — ${items.length} update(s) at ${hh}:${mm}:${ss}]`,
    'The user just sent a mid-turn update via Live Inbox:',
  ];
  items.forEach((item, idx) => {
    const isPivot = String(item.kind || 'append').toLowerCase() === 'pivot';
    const tag = isPivot
      ? '[PIVOT - REDIRECT: stop the previous direction, inspect in-progress diff/artifacts, and clean up conflicting files]'
      : '[APPEND]';
    lines.push(`${idx + 1}. ${tag} ${String(item.text || '').trim()}`);
  });
  lines.push('Apply these updates immediately in the current turn without losing valid progress already made.');
  return lines.join('\n');
}

export function logEvent(eventEntry, stateDir = getStateDir()) {
  try {
    const dirs = getDirs(stateDir);
    ensureDirs(dirs);
    // Privacy invariant: never log raw message text.
    const lockPath = path.join(dirs.locks, 'events_log.lock');
    withFileLock(lockPath, () => {
      appendJsonl(dirs.eventsFile, eventEntry);
    }, { maxWaitMs: 150 });
  } catch {}
}

export function drainMessages({
  client,
  sessionId,
  cwd = '',
  event = '',
  isStop = false,
  resetStopCount = false,
  stateDir = getStateDir(),
}) {
  const startHr = process.hrtime.bigint();
  const dirs = getDirs(stateDir);
  ensureDirs(dirs);

  const sessionKey = makeSessionKey(client, sessionId);
  const sk = safeKey(sessionKey);
  const consumedPath = path.join(dirs.consumed, `${sk}.json`);
  const lockPath = path.join(dirs.locks, `drain_${sk}.lock`);
  const sessionInboxPath = path.join(dirs.inboxes, `${sk}.jsonl`);
  const rid = repoInboxId(cwd);
  const repoInboxPath = rid ? path.join(dirs.inboxes, `${rid}.jsonl`) : null;

  const result = withFileLock(lockPath, () => {
    const state = readJsonSafe(consumedPath, { consumedIds: [], stopContinuedCount: 0 });
    const consumedIds = Array.isArray(state.consumedIds) ? state.consumedIds.slice() : [];
    const consumedSet = new Set(consumedIds);
    let stopContinuedCount = Number.isInteger(state.stopContinuedCount) ? state.stopContinuedCount : 0;
    let stateDirty = false;

    if (resetStopCount && stopContinuedCount !== 0) {
      stopContinuedCount = 0;
      stateDirty = true;
    }

    const items = [];
    let corruptLines = 0;

    // Fast existence check before reading files
    if (fs.existsSync(sessionInboxPath)) {
      const r1 = readPendingFromFile(sessionInboxPath, consumedSet);
      items.push(...r1.items);
      corruptLines += r1.corruptLines;
    }
    if (repoInboxPath && fs.existsSync(repoInboxPath)) {
      const r2 = readPendingFromFile(repoInboxPath, consumedSet);
      items.push(...r2.items);
      corruptLines += r2.corruptLines;
    }

    if (items.length === 0) {
      if (stateDirty) {
        atomicWriteJson(consumedPath, { consumedIds: consumedIds.slice(-MAX_CONSUMED_IDS), stopContinuedCount });
      }
      return {
        items: [],
        formattedText: '',
        hasPivot: false,
        deliveryLatenciesMs: [],
        corruptLines,
        skippedByCap: false,
      };
    }

    if (isStop && stopContinuedCount >= MAX_STOP_CONTINUATIONS) {
      return {
        items: [],
        formattedText: '',
        hasPivot: false,
        deliveryLatenciesMs: [],
        corruptLines,
        skippedByCap: true,
      };
    }

    // Preserve chronological order
    items.sort((a, b) => (Number(a.ts) || 0) - (Number(b.ts) || 0));

    const now = Date.now();
    const deliveryLatenciesMs = [];
    let hasPivot = false;
    for (const it of items) {
      if (typeof it.ts === 'number') {
        deliveryLatenciesMs.push(Math.round((now - it.ts) * 100) / 100);
      }
      if (String(it.kind || 'append').toLowerCase() === 'pivot') {
        hasPivot = true;
      }
      consumedIds.push(String(it.id));
      consumedSet.add(String(it.id));
    }
    if (isStop) stopContinuedCount++;

    atomicWriteJson(consumedPath, {
      consumedIds: consumedIds.slice(-MAX_CONSUMED_IDS),
      stopContinuedCount,
    });

    return {
      items,
      formattedText: formatLiveMessage(items),
      hasPivot,
      deliveryLatenciesMs,
      corruptLines,
      skippedByCap: false,
    };
  });

  const durationMs = Math.round(Number(process.hrtime.bigint() - startHr) / 1e4) / 100;
  if (result.items.length > 0 || result.corruptLines > 0 || result.skippedByCap) {
    logEvent(
      {
        ts: new Date().toISOString(),
        client: String(client || '').toLowerCase(),
        sessionKey,
        event,
        durationMs,
        injectedCount: result.items.length,
        hasPivot: result.hasPivot,
        deliveryLatenciesMs: result.deliveryLatenciesMs,
        corruptLines: result.corruptLines,
        skippedByCap: result.skippedByCap,
        isStop,
      },
      stateDir
    );
  }

  return { ...result, sessionKey, durationMs };
}

export function clearInbox({ sessionKey = null, repo = null, all = false, stateDir = getStateDir() } = {}) {
  const dirs = getDirs(stateDir);
  if (!fs.existsSync(dirs.inboxes)) return { removedFiles: 0 };
  let removedFiles = 0;

  if (all) {
    for (const f of fs.readdirSync(dirs.inboxes)) {
      if (f.endsWith('.jsonl')) {
        fs.rmSync(path.join(dirs.inboxes, f), { force: true });
        removedFiles++;
      }
    }
    return { removedFiles };
  }
  if (sessionKey) {
    const p = path.join(dirs.inboxes, `${safeKey(sessionKey)}.jsonl`);
    if (fs.existsSync(p)) {
      fs.rmSync(p, { force: true });
      removedFiles++;
    }
  }
  if (repo) {
    const rid = repoInboxId(repo);
    if (rid) {
      const p = path.join(dirs.inboxes, `${rid}.jsonl`);
      if (fs.existsSync(p)) {
        fs.rmSync(p, { force: true });
        removedFiles++;
      }
    }
  }
  return { removedFiles };
}

export function listPendingMessages(sessionKey, cwd = '', stateDir = getStateDir()) {
  const dirs = getDirs(stateDir);
  if (!sessionKey) return [];
  const consumedPath = path.join(dirs.consumed, `${safeKey(sessionKey)}.json`);
  const consumedState = readJsonSafe(consumedPath, { consumedIds: [] });
  const consumedSet = new Set(Array.isArray(consumedState.consumedIds) ? consumedState.consumedIds : []);
  const items = [];
  items.push(...readPendingFromFile(path.join(dirs.inboxes, `${safeKey(sessionKey)}.jsonl`), consumedSet).items);
  const rid = repoInboxId(cwd);
  if (rid) {
    items.push(...readPendingFromFile(path.join(dirs.inboxes, `${rid}.jsonl`), consumedSet).items);
  }
  items.sort((a, b) => (Number(a.ts) || 0) - (Number(b.ts) || 0));
  return items.map((it) => ({
    id: String(it.id || ''),
    ts: Number(it.ts) || 0,
    kind: String(it.kind || 'append').toLowerCase() === 'pivot' ? 'pivot' : 'append',
    text: String(it.text || ''),
    source: String(it.source || ''),
  }));
}

export function readRecentEvents(limit = 15, stateDir = getStateDir()) {
  const dirs = getDirs(stateDir);
  if (!fs.existsSync(dirs.eventsFile)) return [];
  try {
    const raw = fs.readFileSync(dirs.eventsFile, 'utf8');
    const lines = raw.split(/\r?\n/).filter((l) => l.trim());
    const slice = lines.slice(-Math.max(1, limit)).reverse();
    const out = [];
    for (const line of slice) {
      try {
        const obj = JSON.parse(line);
        if (obj && typeof obj === 'object') out.push(obj);
      } catch {}
    }
    return out;
  } catch {
    return [];
  }
}
