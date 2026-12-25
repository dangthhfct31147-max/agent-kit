#!/usr/bin/env node
// Unified single-entrypoint dispatcher for Codex, Cursor, and Antigravity ops.
// Lets the active agent pick route / handoff / loop / rollback / status automatically.
// Zero external dependencies. Runs on both WSL and Windows.

import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { appendTelemetryEvent, syncCodexTelemetry } from './telemetry-store.mjs';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_TOOLING_DIR = path.resolve(THIS_DIR, '..');

const CORE_CURSOR_MCP = ['agentmemory', 'codegraph', 'context7', 'codex-apps'];
const OPTIONAL_CURSOR_MCP = ['railway', 'chrome-devtools', 'cua-driver', 'github'];
const CURSOR_MCP_PROFILES = {
  coding: [],
  ui: ['chrome-devtools', 'cua-driver'],
  deploy: ['github', 'railway'],
  full: ['railway', 'chrome-devtools', 'cua-driver', 'github'],
};

export function inspectOrApplyProfile(profileName = 'show', { apply = false, cursorMcpPath = null } = {}) {
  const isWsl = process.platform === 'linux' && fs.existsSync('/mnt/c/Users');
  const mcpPath = cursorMcpPath || (isWsl ? '/mnt/c/Users/LEGION/.cursor/mcp.json' : path.resolve(DEFAULT_TOOLING_DIR, '..', '.cursor', 'mcp.json'));
  if (!fs.existsSync(mcpPath)) return { ok: false, error: 'CURSOR_MCP_NOT_FOUND', mcpPath };
  const cfg = JSON.parse(fs.readFileSync(mcpPath, 'utf8'));
  const servers = cfg.mcpServers || {};
  const enabledBefore = Object.entries(servers).filter(([, v]) => !v.disabled).map(([k]) => k).sort();

  if (!profileName || profileName === 'show') {
    return { ok: true, mode: 'show', mcpPath, enabledBefore, core: CORE_CURSOR_MCP, profiles: CURSOR_MCP_PROFILES };
  }
  if (!Object.prototype.hasOwnProperty.call(CURSOR_MCP_PROFILES, profileName)) {
    return { ok: false, error: `UNKNOWN_PROFILE: ${profileName}`, available: Object.keys(CURSOR_MCP_PROFILES) };
  }

  const keepOptional = new Set(CURSOR_MCP_PROFILES[profileName]);
  const changes = [];
  for (const name of CORE_CURSOR_MCP) {
    if (servers[name] && servers[name].disabled) {
      changes.push({ server: name, from: 'disabled', to: 'enabled' });
      if (apply) servers[name].disabled = false;
    }
  }
  for (const name of OPTIONAL_CURSOR_MCP) {
    if (!servers[name]) continue;
    const shouldDisable = !keepOptional.has(name);
    if (Boolean(servers[name].disabled) !== shouldDisable) {
      changes.push({ server: name, from: servers[name].disabled ? 'disabled' : 'enabled', to: shouldDisable ? 'disabled' : 'enabled' });
      if (apply) servers[name].disabled = shouldDisable;
    }
  }
  if (apply && changes.length > 0) {
    fs.writeFileSync(mcpPath, JSON.stringify(cfg, null, 2) + '\n');
  }
  const enabledAfter = Object.entries(servers).filter(([, v]) => !v.disabled).map(([k]) => k).sort();
  return {
    ok: true,
    mode: apply ? 'apply' : 'dry-run',
    profile: profileName,
    mcpPath,
    enabledBefore,
    enabledAfter: apply ? enabledAfter : [...new Set([...enabledBefore.filter((n) => !changes.some((c) => c.server === n && c.to === 'disabled')), ...changes.filter((c) => c.to === 'enabled').map((c) => c.server)])].sort(),
    changes,
    confirmRequired: !apply && changes.length > 0,
  };
}

const SECRET_RULES = [
  /\bsk-[A-Za-z0-9_-]{20,}\b/g,
  /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g,
  /\bAQ\.Ab[A-Za-z0-9_-]{16,}\b/g,
  /\bBearer\s+[A-Za-z0-9._-]{16,}\b/gi,
  /\bAGENTMEMORY_SECRET\s*[:=]\s*["']?[0-9a-f]{16,}["']?/gi,
];

function redactSecrets(text) {
  let out = String(text ?? '');
  for (const re of SECRET_RULES) {
    out = out.replace(re, '[REDACTED]');
  }
  return out;
}

function renderProgressBar(done, total, width = 10) {
  if (!total || total <= 0) return `[${'░'.repeat(width)}] 0/0 (0%)`;
  const ratio = Math.max(0, Math.min(1, done / total));
  const filled = Math.round(ratio * width);
  const pct = Math.round(ratio * 100);
  return `[${'█'.repeat(filled)}${'░'.repeat(width - filled)}] ${done}/${total} (${pct}%)`;
}

export function collectRepoStatus(repoPath = process.cwd()) {
  const abs = path.resolve(repoPath);
  const result = {
    repoPath: abs,
    checkedAt: new Date().toISOString(),
    git: { isGit: false, branch: null, shortSha: null, dirtyCount: 0 },
    featureList: null,
    taskPlan: null,
    handoff: null,
  };

  if (!fs.existsSync(abs)) {
    result.error = 'REPO_NOT_FOUND';
    return result;
  }

  // 1. Git state
  try {
    execFileSync('git', ['-C', abs, 'rev-parse', '--is-inside-work-tree'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const branch = execFileSync('git', ['-C', abs, 'branch', '--show-current'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim() || 'detached';
    let shortSha = null;
    try {
      shortSha = execFileSync('git', ['-C', abs, 'rev-parse', '--short', 'HEAD'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim() || null;
    } catch {}
    const statusOut = execFileSync('git', ['-C', abs, 'status', '--porcelain'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const dirtyCount = statusOut.split(/\r?\n/).filter((l) => l.trim()).length;
    result.git = { isGit: true, branch, shortSha, dirtyCount };
  } catch {
    // Non-git directory is valid
  }

  // 2. feature_list.json
  const ffPath = path.join(abs, 'feature_list.json');
  if (fs.existsSync(ffPath)) {
    try {
      const data = JSON.parse(fs.readFileSync(ffPath, 'utf8'));
      const features = Array.isArray(data.features) ? data.features : [];
      const passed = features.filter((f) => f && f.passes === true).length;
      const total = features.length;
      const remaining = total - passed;
      const next = features.find((f) => f && f.passes !== true) || null;
      result.featureList = {
        file: ffPath,
        total,
        passed,
        remaining,
        nextFeatureId: next?.id || null,
        nextFeatureTitle: next?.title ? redactSecrets(next.title) : null,
        items: features.slice(0, 8).map((f) => ({
          id: f.id,
          title: redactSecrets(f.title || ''),
          passes: Boolean(f.passes),
        })),
      };
    } catch {
      result.featureList = { file: ffPath, error: 'INVALID_JSON' };
    }
  }

  // 3. task_plan.md (planning-with-files)
  const tpPath = path.join(abs, 'task_plan.md');
  if (fs.existsSync(tpPath)) {
    const content = fs.readFileSync(tpPath, 'utf8');
    const lines = content.split(/\r?\n/);
    let done = 0;
    let pending = 0;
    let nextStep = null;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (/^\s*-\s*\[[xX]\]\s+/.test(line)) done++;
      else if (/^\s*-\s*\[\s\]\s+/.test(line)) pending++;
      if (!nextStep && /^##\s*Next Step\b/i.test(line.trim())) {
        for (let j = i + 1; j < lines.length; j++) {
          const t = lines[j].trim();
          if (!t) continue;
          if (/^##\s+/.test(t)) break;
          nextStep = redactSecrets(t);
          break;
        }
      }
    }
    result.taskPlan = {
      file: tpPath,
      done,
      pending,
      total: done + pending,
      nextStep,
    };
  }

  // 4. .agent-handoff.md
  const hfPath = path.join(abs, '.agent-handoff.md');
  if (fs.existsSync(hfPath)) {
    const raw = fs.readFileSync(hfPath, 'utf8');
    const lines = raw.split(/\r?\n/);
    const getField = (re) => {
      const m = re.exec(raw);
      return m ? redactSecrets(m[1].trim()) : null;
    };
    const nextSteps = [];
    const startIdx = lines.findIndex((l) => /^#{1,3}\s*Next Steps/i.test(l.trim()));
    if (startIdx !== -1) {
      for (let i = startIdx + 1; i < lines.length; i++) {
        const t = lines[i].trim();
        if (/^#{1,3}\s+/.test(t)) break;
        if (/^(?:\d+\.|-)\s+/.test(t)) {
          nextSteps.push(redactSecrets(t));
        }
      }
    }
    result.handoff = {
      file: hfPath,
      clientTime: getField(/Client\s*&\s*Time:\*{0,2}\s*(.+)/i),
      modeContract: getField(/Mode\s*&\s*Contract:\*{0,2}\s*(.+)/i),
      availabilityLine: getField(/Available\s+Clients\s*&\s*Fallback:\*{0,2}\s*(.+)/i),
      nextSteps: nextSteps.slice(0, 6),
    };
  }

  return result;
}

export function formatStatusBoard(status) {
  const lines = [
    '=== Workspace Status (agent-ops status) ===',
    `Repo: ${status.repoPath}`,
  ];
  if (status.error) {
    lines.push(`Error: ${status.error}`);
    return lines.join('\n');
  }
  lines.push(
    status.git.isGit
      ? `Git: branch=${status.git.branch} · sha=${status.git.shortSha || 'none'} · dirty=${status.git.dirtyCount}`
      : 'Git: not a git repository'
  );

  let hasTracker = false;

  if (status.featureList) {
    hasTracker = true;
    if (status.featureList.error) {
      lines.push(`feature_list.json: Error (${status.featureList.error})`);
    } else {
      const fl = status.featureList;
      lines.push(`feature_list.json: ${renderProgressBar(fl.passed, fl.total)}`);
      if (fl.nextFeatureId) {
        lines.push(`  [>] Next: ${fl.nextFeatureId} — ${fl.nextFeatureTitle || ''}`);
      }
      for (const it of fl.items) {
        lines.push(`  ${it.passes ? '[x]' : '[ ]'} ${it.id}: ${it.title}`);
      }
    }
  }

  if (status.taskPlan) {
    hasTracker = true;
    const tp = status.taskPlan;
    lines.push(`task_plan.md: ${renderProgressBar(tp.done, tp.total)}`);
    if (tp.nextStep) lines.push(`  [>] Next Step: ${tp.nextStep}`);
  }

  if (status.handoff) {
    hasTracker = true;
    const hf = status.handoff;
    lines.push(`.agent-handoff.md: ${hf.clientTime || 'present'}`);
    if (hf.modeContract) lines.push(`  Mode: ${hf.modeContract}`);
    if (hf.availabilityLine) lines.push(`  Client: ${hf.availabilityLine}`);
    for (const s of hf.nextSteps) lines.push(`  - ${s}`);
  }

  if (!hasTracker) {
    lines.push('Progress: no feature_list.json, task_plan.md, or .agent-handoff.md found in this directory.');
  }
  return lines.join('\n');
}

export function listBackupsWithRestore(toolingDir = DEFAULT_TOOLING_DIR) {
  const backupsRoot = path.join(toolingDir, 'backups');
  if (!fs.existsSync(backupsRoot)) return [];
  const entries = fs.readdirSync(backupsRoot, { withFileTypes: true })
    .filter((ent) => ent.isDirectory())
    .map((ent) => {
      const dir = path.join(backupsRoot, ent.name);
      const restoreScript = path.join(dir, 'restore.mjs');
      if (!fs.existsSync(restoreScript)) return null;
      const stat = fs.statSync(restoreScript);
      return { name: ent.name, dir, restoreScript, mtimeMs: stat.mtimeMs };
    })
    .filter(Boolean)
    .sort((a, b) => {
      // Compare YYYY-MM-DD prefix desc first, then actual mtimeMs desc for same-day backups
      const da = (/^\d{4}-\d{2}-\d{2}/.exec(a.name)?.[0]) || '';
      const db = (/^\d{4}-\d{2}-\d{2}/.exec(b.name)?.[0]) || '';
      if (da !== db) return db.localeCompare(da);
      return b.mtimeMs - a.mtimeMs;
    });
  return entries;
}

export function resolveDispatch(argv = [], { toolingDir = DEFAULT_TOOLING_DIR, cwd = process.cwd() } = {}) {
  const [cmd, ...rest] = argv;
  if (!cmd || cmd === '--help' || cmd === '-h' || cmd === 'help') {
    return { action: 'help', exitCode: 0 };
  }

  if (cmd === 'list-backups') {
    return {
      action: 'list-backups',
      backups: listBackupsWithRestore(toolingDir).map(({ name, dir }) => ({ name, dir })),
    };
  }

  if (cmd === 'status') {
    let repoPath = cwd;
    let json = false;
    let watch = false;
    let intervalSec = 3;
    for (let i = 0; i < rest.length; i++) {
      const a = rest[i];
      if (a === '--json') { json = true; continue; }
      if (a === '--repo' && rest[i + 1]) { repoPath = path.resolve(rest[++i]); continue; }
      if (a === '--interval' && rest[i + 1]) {
        const n = Number(rest[++i]);
        if (Number.isFinite(n) && n >= 1) intervalSec = n;
        continue;
      }
      if (a === '--watch') {
        watch = true;
        if (rest[i + 1] && !rest[i + 1].startsWith('--') && Number.isFinite(Number(rest[i + 1]))) {
          const n = Number(rest[++i]);
          if (n >= 1) intervalSec = n;
        }
        continue;
      }
    }
    return { action: 'status', command: 'status', repoPath, json, watch, intervalSec, readOnly: true };
  }

  if (cmd === 'route') {
    const script = path.join(toolingDir, 'tools', 'route-hybrid-workflow.mjs');
    const args = [...rest];
    const hasScope = args.some((a) => a === '--repo' || a === '--files' || a === '--modules');
    if (!hasScope) args.unshift('--repo', cwd);
    return { action: 'exec', command: 'route', script, args, readOnly: true };
  }

  if (cmd === 'handoff') {
    const script = path.resolve(toolingDir, '..', '.agents', 'skills', 'handoff-checkpoint', 'scripts', 'validate-handoff.mjs');
    const hasTarget = rest.length > 0 && !rest[0].startsWith('--');
    const args = hasTarget ? [...rest] : [path.join(cwd, '.agent-handoff.md'), ...rest];
    return { action: 'exec', command: 'handoff', script, args, readOnly: true };
  }

  if (cmd === 'loop') {
    const script = path.join(toolingDir, 'tools', 'auto-regression-loop.mjs');
    const args = [...rest];
    const hasRepo = args.includes('--repo');
    if (!hasRepo) args.unshift('--repo', cwd);
    return { action: 'exec', command: 'loop', script, args, readOnly: true };
  }

  if (cmd === 'rollback') {
    const backups = listBackupsWithRestore(toolingDir);
    if (backups.length === 0) {
      return { action: 'error', error: 'NO_BACKUPS_FOUND', exitCode: 1 };
    }
    let backupName = null;
    let apply = false;
    for (let i = 0; i < rest.length; i++) {
      if (rest[i] === '--apply') { apply = true; continue; }
      if (rest[i] === '--backup' && rest[i + 1]) { backupName = rest[++i]; continue; }
      if (rest[i] === '--check') { apply = false; continue; }
    }
    const chosen = backupName
      ? backups.find((b) => b.name === backupName)
      : backups[0];
    if (!chosen) {
      return { action: 'error', error: `BACKUP_NOT_FOUND: ${backupName}`, available: backups.map((b) => b.name), exitCode: 1 };
    }
    return {
      action: 'exec',
      command: 'rollback',
      backupName: chosen.name,
      script: chosen.restoreScript,
      args: [apply ? '--restore' : '--check'],
      readOnly: !apply,
      confirmRequired: !apply,
    };
  }

  if (cmd === 'profile') {
    const profileName = (rest[0] && !rest[0].startsWith('--')) ? rest[0] : 'show';
    const apply = rest.includes('--apply');
    return { action: 'profile', command: 'profile', profileName, apply, readOnly: !apply };
  }

  if (cmd === 'sync-telemetry') {
    let days = 30;
    let json = false;
    for (let i = 0; i < rest.length; i++) {
      if (rest[i] === '--days' && rest[i + 1]) days = Number(rest[++i]);
      else if (rest[i] === '--json') json = true;
    }
    return { action: 'sync-telemetry', command: 'sync-telemetry', days, json, readOnly: false };
  }

  if (cmd === 'log-run') {
    const opts = { client: null, taskType: 'general', passed: true, revisions: 0, durationMs: null, repo: cwd };
    for (let i = 0; i < rest.length; i++) {
      const a = rest[i];
      if (a === '--client' && rest[i + 1]) opts.client = rest[++i];
      else if (a === '--task-type' && rest[i + 1]) opts.taskType = rest[++i];
      else if (a === '--passed' && rest[i + 1]) opts.passed = ['true', '1', 'yes'].includes(rest[++i].toLowerCase());
      else if (a === '--revisions' && rest[i + 1]) opts.revisions = Number(rest[++i]);
      else if (a === '--duration-ms' && rest[i + 1]) opts.durationMs = Number(rest[++i]);
      else if (a === '--repo' && rest[i + 1]) opts.repo = path.resolve(rest[++i]);
    }
    return { action: 'log-run', command: 'log-run', opts, readOnly: false };
  }

  return { action: 'error', error: `UNKNOWN_COMMAND: ${cmd}`, exitCode: 2 };
}

function printHelp() {
  console.log([
    'agent-ops.mjs — Single-entrypoint dispatcher for Codex, Cursor, and Antigravity',
    '',
    'Commands:',
    '  status [--repo <path>] [--json] [--watch [s]]       Show progress board (feature_list / task_plan / handoff / git)',
    '  route [flags...]                                    Route sequential/parallel mode + model tiers (default --repo .)',
    '  handoff [file] [flags...]                           Validate checkpoint & takeover (default .agent-handoff.md)',
    '  loop [flags...]                                     Detect repeated git/hunk/chat loops & classify',
    '  rollback [--backup <name>] [--apply]                Defaults to --check; pass --apply after user confirmation',
    '  profile [show|coding|ui|deploy|full] [--apply]      View/switch Cursor MCP profile (default dry-run)',
    '  sync-telemetry [--days 30] [--json]                 Sync anonymized Codex session metrics -> state/telemetry.jsonl',
    '  log-run --client <c> --task-type <t> --passed <b>   Append one telemetry outcome record',
    '  list-backups                                        List backups containing restore.mjs',
  ].join('\n'));
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isCli) {
  const plan = resolveDispatch(process.argv.slice(2));
  if (plan.action === 'help') {
    printHelp();
    process.exit(plan.exitCode);
  }
  if (plan.action === 'list-backups') {
    console.log(JSON.stringify(plan.backups, null, 2));
    process.exit(0);
  }
  if (plan.action === 'profile') {
    const out = inspectOrApplyProfile(plan.profileName, { apply: plan.apply });
    console.log(JSON.stringify(out, null, 2));
    process.exit(out.ok ? 0 : 1);
  }
  if (plan.action === 'sync-telemetry') {
    const out = syncCodexTelemetry({ days: plan.days });
    console.log(JSON.stringify(out, null, 2));
    process.exit(0);
  }
  if (plan.action === 'log-run') {
    const out = appendTelemetryEvent({ ...plan.opts, source: 'agent-ops-log-run' });
    console.log(JSON.stringify(out, null, 2));
    process.exit(out.appended ? 0 : 1);
  }
  if (plan.action === 'status') {
    const render = () => {
      const st = collectRepoStatus(plan.repoPath);
      if (plan.watch && process.stdout.isTTY) process.stdout.write('\x1Bc');
      console.log(plan.json ? JSON.stringify(st, null, 2) : formatStatusBoard(st));
    };
    render();
    if (plan.watch) {
      const timer = setInterval(render, plan.intervalSec * 1000);
      const stop = () => { clearInterval(timer); process.exit(0); };
      process.on('SIGINT', stop);
      process.on('SIGTERM', stop);
    } else {
      process.exit(0);
    }
  } else {
    if (plan.action === 'error') {
      console.error(JSON.stringify(plan));
      process.exit(plan.exitCode);
    }
    if (!fs.existsSync(plan.script)) {
      console.error(JSON.stringify({ ok: false, error: `SCRIPT_NOT_FOUND: ${plan.script}` }));
      process.exit(1);
    }
    if (plan.command === 'rollback' && plan.confirmRequired) {
      console.error(`[agent-ops] rollback dry-check on backup '${plan.backupName}' (read-only; confirm with the user before passing --apply).`);
    }
    const res = spawnSync(process.execPath, [plan.script, ...plan.args], { stdio: 'inherit' });
    process.exit(res.status ?? 1);
  }
}
