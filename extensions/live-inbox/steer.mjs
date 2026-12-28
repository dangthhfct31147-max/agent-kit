#!/usr/bin/env node
// Unified CLI for sending mid-turn live updates to Antigravity, Codex, Claude Code, and Cursor.
// Usage:
//   steer "additional requirement..."
//   steer --pivot "switch to CSV export and remove the old JSON file"
//   steer --client antigravity --session <id> "..."
//   steer --list | --status
//   steer --clear [--session <id> | --repo <path> | --all]
//   steer --watch-file <path> [--client ...] [--repo ...] [--pivot]

import fs from 'node:fs';
import path from 'node:path';
import {
  VALID_CLIENTS,
  clearInbox,
  enqueueMessage,
  listSessions,
  resolveTargetSession,
} from './core.mjs';

function parseArgs(argv) {
  const opts = {
    kind: 'append',
    client: null,
    session: null,
    repo: null,
    json: false,
    list: false,
    clear: false,
    all: false,
    watchFile: null,
    help: false,
    words: [],
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--pivot' || a === '-p') opts.kind = 'pivot';
    else if (a === '--append' || a === '-a') opts.kind = 'append';
    else if (a === '--client' || a === '-c') opts.client = argv[++i] || null;
    else if (a === '--session' || a === '-s') opts.session = argv[++i] || null;
    else if (a === '--repo' || a === '-r') opts.repo = argv[++i] || null;
    else if (a === '--json') opts.json = true;
    else if (a === '--list' || a === '--status') opts.list = true;
    else if (a === '--clear') opts.clear = true;
    else if (a === '--all') opts.all = true;
    else if (a === '--watch-file' || a === '-w') opts.watchFile = argv[++i] || null;
    else if (a === '--help' || a === '-h') opts.help = true;
    else opts.words.push(a);
  }
  return opts;
}

function printHelp() {
  console.log(`steer — Send mid-turn updates (Mid-Turn Live Context Inbox)

Usage:
  steer "additional requirement"
  steer --pivot "redirect task and clean up conflicting artifacts"
  steer --client <antigravity|codex|claude|cursor> [--session <id>] [--repo <path>] "message"
  steer --list | --status [--client <name>] [--repo <path>] [--json]
  steer --clear [--session <id> | --repo <path> | --all] [--json]
  steer --watch-file <file.md> [--client <name>] [--repo <path>] [--pivot]
`);
}

function formatAge(sec) {
  if (sec < 60) return `${sec}s`;
  if (sec < 3600) return `${Math.floor(sec / 60)}m${sec % 60}s`;
  return `${Math.floor(sec / 3600)}h${Math.floor((sec % 3600) / 60)}m`;
}

function cmdList(opts) {
  const sessions = listSessions({ client: opts.client, repo: opts.repo });
  if (opts.json) {
    console.log(JSON.stringify({ ok: true, count: sessions.length, sessions }, null, 2));
    return;
  }
  if (sessions.length === 0) {
    console.log('No sessions recorded in Live Inbox yet.');
    return;
  }
  console.log('CLIENT      | STATE   | AGE    | PEND | SESSION                              | REPO');
  console.log('------------+---------+--------+------+--------------------------------------+-----------------------------');
  for (const s of sessions.slice(0, 20)) {
    const st = s.isActive ? 'running' : s.state || 'idle';
    console.log(
      `${s.client.padEnd(11)} | ${st.padEnd(7)} | ${formatAge(s.ageSec).padEnd(6)} | ${String(s.pendingCount).padStart(4)} | ${s.sessionId.slice(0, 36).padEnd(36)} | ${s.cwdNorm || '-'}`
    );
  }
}

function sendOne(opts, text) {
  const resolved = resolveTargetSession({
    client: opts.client,
    sessionId: opts.session,
    repo: opts.repo,
    cwd: process.cwd(),
  });
  const enq = enqueueMessage({
    sessionKey: resolved.mode === 'session' ? resolved.sessionKey : null,
    repoCwd: resolved.mode === 'repo' ? resolved.repoNorm : null,
    kind: opts.kind,
    text,
    source: 'steer-cli',
  });
  return {
    ok: true,
    id: enq.entry.id,
    kind: enq.entry.kind,
    targetMode: resolved.mode,
    sessionKey: resolved.sessionKey,
    reason: resolved.reason,
    inboxId: enq.inboxId,
  };
}

function cmdWatch(opts) {
  const filePath = path.resolve(opts.watchFile);
  if (!fs.existsSync(filePath)) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, '', 'utf8');
  }
  let lastSize = fs.statSync(filePath).size;
  console.log(`[live-inbox] Watching ${filePath} (offset=${lastSize}). Press Ctrl+C to stop.`);
  const tick = () => {
    try {
      const st = fs.statSync(filePath);
      if (st.size < lastSize) {
        lastSize = 0; // file truncated
      }
      if (st.size > lastSize) {
        const fd = fs.openSync(filePath, 'r');
        const len = st.size - lastSize;
        const buf = Buffer.alloc(len);
        fs.readSync(fd, buf, 0, len, lastSize);
        fs.closeSync(fd);
        lastSize = st.size;
        const chunk = buf.toString('utf8').trim();
        if (chunk) {
          const res = sendOne(opts, chunk);
          console.log(`[sent] ${res.kind.toUpperCase()} -> ${res.sessionKey} (id=${res.id}, reason=${res.reason})`);
        }
      }
    } catch (err) {
      console.error(`[watch-error] ${err.message}`);
    }
  };
  setInterval(tick, 300);
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }
  if (opts.client && !VALID_CLIENTS.has(opts.client.toLowerCase())) {
    throw new Error(`Invalid --client "${opts.client}". Expected: antigravity | codex | claude | cursor.`);
  }
  if (opts.list) {
    cmdList(opts);
    return;
  }
  if (opts.clear) {
    let sessionKey = null;
    if (opts.session) {
      const resolved = resolveTargetSession({ client: opts.client, sessionId: opts.session, repo: opts.repo, cwd: process.cwd() });
      sessionKey = resolved.sessionKey;
    }
    const res = clearInbox({ sessionKey, repo: opts.repo || (!opts.all && !sessionKey ? process.cwd() : null), all: opts.all });
    console.log(opts.json ? JSON.stringify({ ok: true, ...res }) : `Cleared ${res.removedFiles} inbox file(s).`);
    return;
  }
  if (opts.watchFile) {
    cmdWatch(opts);
    return;
  }
  const text = opts.words.join(' ').trim();
  if (!text) {
    printHelp();
    process.exit(1);
  }
  const res = sendOne(opts, text);
  if (opts.json) {
    console.log(JSON.stringify(res));
  } else {
    console.log(`Sent [${res.kind.toUpperCase()}] -> ${res.sessionKey} (${res.reason}, id=${res.id})`);
  }
}

try {
  main();
} catch (err) {
  console.error(`steer error: ${err.message}`);
  process.exit(1);
}
