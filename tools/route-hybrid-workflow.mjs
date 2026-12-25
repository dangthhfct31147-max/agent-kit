#!/usr/bin/env node
// Deterministic router for Hybrid 3-Client Workflow (Codex + Antigravity + Cursor).
// Auto-measures Git churn, module dependency DAG width (JS/TS + Python + Tarjan SCC),
// contract tests, empirical telemetry per task type, and client availability/fallback.
// Zero external dependencies. Safe to import or invoke via CLI.

if (!process.env.UV_THREADPOOL_SIZE) {
  process.env.UV_THREADPOOL_SIZE = '16';
}

import { execFile, execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import {
  createLooseObjectReader,
  fastContractDirtyCheck,
  fastGitLogNameOnly,
  fastWorktreeCount,
  parseGitIndex,
  resolveGitContext,
} from './fast-git.mjs';
import {
  DEFAULT_TELEMETRY_PATH,
  loadCodexSessionsForRepo,
  readTelemetryStore,
} from './telemetry-store.mjs';

const execFileAsync = promisify(execFile);
const CONTRACT_STATUS_PATHSPECS = [
  ':(icase)*contract*',
  ':(icase)*schema*',
  ':(icase)*types*',
  ':(icase)*interface*',
  ':(icase)*protocol*',
];

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const ALL_CLIENTS = ['codex', 'cursor', 'antigravity'];
const CODE_EXTS = new Set(['.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.py', '.go', '.rs', '.cs', '.css']);
const JS_EXTS = new Set(['.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx']);
const IGNORE_DIRS = new Set([
  '.git', 'node_modules', '.venv', 'venv', 'dist', 'build', '__pycache__', '.next', 'coverage',
  'backups', 'vendor', 'target', '.dist', '.codegraph', '.playwright-cli', '.playwright-mcp',
  '.codex', '.codex-logs', '.cursor', '.agents', '.21st', 'output', 'out', 'bin', 'obj', 'reliability-results',
]);
const CONTAINER_DIRS = new Set(['src', 'apps', 'packages']);
const CONTRACT_NAME_RE = /(contract|schema|types|interface|protocol)/i;
const CONTRACT_TEST_FILE_RE = /(?:^|\/)(?:contracts?|schemas?)\/.*\.test\.(?:m?js|cjs|ts)$|(?:contract|schema).*\.test\.(?:m?js|cjs|ts)$/i;

const PRIOR_SCORES = {
  'plan-architecture': { codex: 0.85, antigravity: 0.82, cursor: 0.72 },
  'backend-logic':     { codex: 0.84, cursor: 0.82, antigravity: 0.78 },
  'ui-frontend':       { antigravity: 0.84, cursor: 0.82, codex: 0.74 },
  'debug-regression':  { codex: 0.83, antigravity: 0.81, cursor: 0.79 },
  'review-audit':      { antigravity: 0.84, codex: 0.83, cursor: 0.74 },
  'general':           { codex: 0.80, cursor: 0.80, antigravity: 0.80 },
};

const MODEL_FAMILY = {
  codex: 'openai',
  cursor: 'claude-mixed',
  antigravity: 'gemini',
};

export function normalizeClientName(raw) {
  if (typeof raw !== 'string') return null;
  const s = raw.trim().toLowerCase().replace(/\([^)]*\)/g, '').trim();
  if (!s || s === 'none' || s === 'n/a') return null;
  if (/^(?:chatgpt\s*plus|chatgpt|openai|codex)$/.test(s)) return 'codex';
  if (/^(?:antigravity|anti|gemini)$/.test(s)) return 'antigravity';
  if (/^cursor$/.test(s)) return 'cursor';
  return null;
}

function parseClientList(raw) {
  if (!raw) return [];
  const items = Array.isArray(raw) ? raw : String(raw).split(/[,>|/]+/);
  const out = [];
  for (const item of items) {
    const c = normalizeClientName(item);
    if (c && !out.includes(c)) out.push(c);
  }
  return out;
}

function resolveEffectiveClients(availableClients, excludeClients) {
  const excluded = new Set(parseClientList(excludeClients));
  const base = availableClients && availableClients.length > 0
    ? parseClientList(availableClients)
    : [...ALL_CLIENTS];
  const effective = base.filter((c) => !excluded.has(c));
  const unavailable = ALL_CLIENTS.filter((c) => !effective.includes(c));
  return { effectiveAvailable: effective, unavailableClients: unavailable };
}

function walkCodeFiles(dir, baseDir = dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(ent.name)) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      walkCodeFiles(full, baseDir, out);
    } else if (ent.isFile() && CODE_EXTS.has(path.extname(ent.name).toLowerCase())) {
      out.push({ rel: path.relative(baseDir, full).replace(/\\/g, '/'), full });
    }
  }
  return out;
}

export function listRepoCodeFiles(repoPath) {
  const abs = path.resolve(repoPath);
  if (!fs.existsSync(abs)) return { method: 'missing', files: [] };
  try {
    const combined = execFileSync('git', ['-C', abs, 'ls-files', '-c', '-o', '--exclude-standard', '-z'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 16 * 1024 * 1024,
    });
    const seen = new Set();
    const files = [];
    for (const raw of combined.split('\0')) {
      if (!raw) continue;
      const rel = raw.replace(/\\/g, '/');
      if (seen.has(rel)) continue;
      seen.add(rel);
      const parts = rel.split('/');
      if (parts.some((p) => IGNORE_DIRS.has(p))) continue;
      if (!CODE_EXTS.has(path.extname(rel).toLowerCase())) continue;
      const full = path.join(abs, rel);
      if (fs.existsSync(full)) files.push({ rel, full });
    }
    return { method: 'git-ls-files', files };
  } catch {
    return { method: 'walk', files: walkCodeFiles(abs) };
  }
}

const JS_IMPORT_RE = /(?:(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?['"](\.[^'"]+)['"]|\b(?:require|import)\s*\(\s*['"](\.[^'"]+)['"]\s*\))/g;
const PY_FROM_RE = /^\s*from\s+(\.*[\w.]*)\s+import\b/gm;
const PY_IMP_RE = /^\s*import\s+([\w.,\s]+)/gm;

function extractJsImportSpecs(content) {
  const specs = [];
  JS_IMPORT_RE.lastIndex = 0;
  let m;
  while ((m = JS_IMPORT_RE.exec(content)) !== null) {
    specs.push(m[1] || m[2]);
  }
  return specs;
}

function extractPythonImportTargets(content, fromRel, knownFolders) {
  const targets = [];
  const fromDir = path.posix.dirname(fromRel);
  PY_FROM_RE.lastIndex = 0;
  let m;
  while ((m = PY_FROM_RE.exec(content)) !== null) {
    const mod = m[1];
    if (mod.startsWith('.')) {
      const dots = mod.match(/^\.+/)[0].length;
      const rest = mod.slice(dots).replace(/\./g, '/');
      let base = fromDir;
      for (let i = 1; i < dots; i++) base = path.posix.dirname(base);
      const target = path.posix.normalize(rest ? `${base}/${rest}` : base);
      const top = target.includes('/') ? target.split('/')[0] : target;
      if (top && top !== '.') targets.push(top);
    } else {
      const top = mod.split('.')[0];
      if (CONTRACT_NAME_RE.test(top) || knownFolders.has(top)) targets.push(top);
    }
  }
  PY_IMP_RE.lastIndex = 0;
  while ((m = PY_IMP_RE.exec(content)) !== null) {
    for (const part of m[1].split(',')) {
      const mod = part.trim().split(/\s+as\s+/)[0];
      const top = mod.split('.')[0];
      if (CONTRACT_NAME_RE.test(top) || knownFolders.has(top)) targets.push(top);
    }
  }
  return targets;
}

// Tarjan's SCC + longest-path topological layering to compute true DAG width
function computeDagMetrics(nodes, adjMap) {
  if (nodes.length === 0) {
    return { dagWidth: 1, criticalPathDepth: 0, sccCount: 0, cycles: [], levels: [] };
  }

  let index = 0;
  const indices = new Map();
  const lowlink = new Map();
  const onStack = new Set();
  const stack = [];
  const sccs = [];

  function strongConnect(v) {
    indices.set(v, index);
    lowlink.set(v, index);
    index++;
    stack.push(v);
    onStack.add(v);

    for (const w of adjMap.get(v) || []) {
      if (!indices.has(w)) {
        strongConnect(w);
        lowlink.set(v, Math.min(lowlink.get(v), lowlink.get(w)));
      } else if (onStack.has(w)) {
        lowlink.set(v, Math.min(lowlink.get(v), indices.get(w)));
      }
    }

    if (lowlink.get(v) === indices.get(v)) {
      const comp = [];
      let w;
      do {
        w = stack.pop();
        onStack.delete(w);
        comp.push(w);
      } while (w !== v);
      sccs.push(comp.sort());
    }
  }

  for (const n of nodes) {
    if (!indices.has(n)) strongConnect(n);
  }

  const nodeToScc = new Map();
  sccs.forEach((comp, id) => {
    for (const n of comp) nodeToScc.set(n, id);
  });

  const sccAdj = sccs.map(() => new Set());
  const inDegree = new Array(sccs.length).fill(0);
  for (const u of nodes) {
    const su = nodeToScc.get(u);
    for (const v of adjMap.get(u) || []) {
      const sv = nodeToScc.get(v);
      if (su !== sv && !sccAdj[su].has(sv)) {
        sccAdj[su].add(sv);
        inDegree[sv]++;
      }
    }
  }

  // Kahn longest-path layering
  const level = new Array(sccs.length).fill(0);
  const queue = [];
  for (let i = 0; i < sccs.length; i++) {
    if (inDegree[i] === 0) queue.push(i);
  }
  let head = 0;
  while (head < queue.length) {
    const u = queue[head++];
    for (const v of sccAdj[u]) {
      if (level[v] < level[u] + 1) level[v] = level[u] + 1;
      inDegree[v]--;
      if (inDegree[v] === 0) queue.push(v);
    }
  }

  const levelsMap = new Map();
  for (let i = 0; i < sccs.length; i++) {
    const lv = level[i];
    if (!levelsMap.has(lv)) levelsMap.set(lv, []);
    levelsMap.get(lv).push(sccs[i].length === 1 ? sccs[i][0] : sccs[i].join('+'));
  }

  const levels = [...levelsMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, members]) => members.sort());
  const dagWidth = levels.reduce((mx, lv) => Math.max(mx, lv.length), 1);
  const cycles = sccs.filter((c) => c.length > 1);

  return {
    dagWidth,
    criticalPathDepth: levels.length,
    sccCount: sccs.length,
    cycles,
    levels,
  };
}

function detectUnwrappedContainers(files) {
  const countsByTop = new Map();
  const childDirsByTop = new Map();
  let totalInFolders = 0;

  for (const f of files) {
    if (!f.rel.includes('/')) continue;
    const parts = f.rel.split('/');
    const top = parts[0];
    if (CONTRACT_NAME_RE.test(top)) continue;
    totalInFolders++;
    countsByTop.set(top, (countsByTop.get(top) || 0) + 1);
    if (parts.length >= 3) {
      if (!childDirsByTop.has(top)) childDirsByTop.set(top, new Set());
      childDirsByTop.get(top).add(parts[1]);
    }
  }

  const unwrapped = new Set();
  for (const [top, cnt] of countsByTop.entries()) {
    if (!CONTAINER_DIRS.has(top)) continue;
    const children = childDirsByTop.get(top);
    if (!children || children.size < 2) continue;
    if (cnt / Math.max(1, totalInFolders) >= 0.5 || children.size >= 3) {
      unwrapped.add(top);
    }
  }
  return unwrapped;
}

function toModuleKey(rel, unwrappedContainers) {
  if (!rel || !rel.includes('/')) return '.';
  const parts = rel.split('/');
  const top = parts[0];
  if (top === '.' || top === '..') return '.';
  if (CONTRACT_NAME_RE.test(top)) return top;
  if (unwrappedContainers.has(top) && parts.length >= 3) {
    return `${top}/${parts[1]}`;
  }
  return top;
}

export function buildModuleDependencyGraph(files, repoPath, { contentsByFull = null } = {}) {
  const unwrappedContainers = detectUnwrappedContainers(files);
  const foldersWithCode = new Set();
  const topFoldersForPy = new Set();
  for (const f of files) {
    if (!f.rel.includes('/')) continue;
    const key = toModuleKey(f.rel, unwrappedContainers);
    if (key === '.' || CONTRACT_NAME_RE.test(key)) continue;
    foldersWithCode.add(key);
    topFoldersForPy.add(f.rel.split('/')[0]);
  }

  const adjMap = new Map();
  for (const folder of foldersWithCode) adjMap.set(folder, new Set());

  let totalEdges = 0;
  let crossEdges = 0;
  let contractEdges = 0;

  for (const f of files) {
    if (!f.rel.includes('/')) continue;
    const fromFolder = toModuleKey(f.rel, unwrappedContainers);
    if (fromFolder === '.' || CONTRACT_NAME_RE.test(fromFolder)) continue;
    const ext = path.extname(f.rel).toLowerCase();
    if (!JS_EXTS.has(ext) && ext !== '.py') continue;
    let content = '';
    if (contentsByFull && contentsByFull.has(f.full)) {
      content = contentsByFull.get(f.full);
    } else {
      try { content = fs.readFileSync(f.full, 'utf8'); } catch { continue; }
    }

    if (JS_EXTS.has(ext)) {
      for (const spec of extractJsImportSpecs(content)) {
        const resolved = path.relative(repoPath, path.resolve(path.dirname(f.full), spec)).replace(/\\/g, '/');
        const toFolder = toModuleKey(resolved, unwrappedContainers);
        if (toFolder === '.' || toFolder === '..') continue;
        if (CONTRACT_NAME_RE.test(toFolder)) {
          contractEdges++;
          continue;
        }
        totalEdges++;
        if (toFolder !== fromFolder) {
          crossEdges++;
          if (foldersWithCode.has(toFolder)) adjMap.get(fromFolder).add(toFolder);
        }
      }
    } else if (ext === '.py') {
      for (const toRaw of extractPythonImportTargets(content, f.rel, topFoldersForPy)) {
        const toFolder = toModuleKey(toRaw.includes('/') ? toRaw : `${toRaw}/_`, unwrappedContainers);
        if (CONTRACT_NAME_RE.test(toFolder)) {
          contractEdges++;
          continue;
        }
        totalEdges++;
        if (toFolder !== fromFolder) {
          crossEdges++;
          if (foldersWithCode.has(toFolder)) adjMap.get(fromFolder).add(toFolder);
        }
      }
    }
  }

  const nodes = [...foldersWithCode].sort();
  const dag = computeDagMetrics(nodes, adjMap);

  return {
    moduleFolderCount: nodes.length,
    unwrappedContainers: [...unwrappedContainers].sort(),
    nodes,
    totalEdges,
    crossEdges,
    contractEdges,
    crossRatio: totalEdges > 0 ? Number((crossEdges / totalEdges).toFixed(3)) : 0,
    ...dag,
  };
}

export function measureGitChurn(repoPath, { churnDays = 14, totalCodeFiles = null, existingCodeFileSet = null } = {}) {
  const abs = path.resolve(repoPath);
  if (!fs.existsSync(abs)) {
    return { available: false, reason: 'REPO_NOT_FOUND', churnPercent: null, touchedCodeFiles: 0, commitsInWindow: 0, contractModifiedInWindow: false, contractDirtyUncommitted: false };
  }

  let logOut = '';
  let commitCount = 0;
  try {
    logOut = execFileSync(
      'git',
      ['-C', abs, 'log', `--since=${churnDays} days ago`, '--name-only', '--pretty=format:===C==='],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 16 * 1024 * 1024 }
    );
  } catch (err) {
    const stderr = String(err?.stderr || '');
    const reason = /not a git repository/i.test(stderr) ? 'NOT_A_GIT_REPO' : 'GIT_LOG_FAILED';
    return { available: false, reason, churnPercent: null, touchedCodeFiles: 0, commitsInWindow: 0, contractModifiedInWindow: false, contractDirtyUncommitted: false };
  }

  const candidateCodeFiles = new Set();
  let contractModifiedInWindow = false;
  for (const line of logOut.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed === '===C===') { commitCount++; continue; }
    const norm = trimmed.replace(/\\/g, '/');
    if (CONTRACT_NAME_RE.test(norm)) contractModifiedInWindow = true;
    const ext = path.extname(norm).toLowerCase();
    if (CODE_EXTS.has(ext)) {
      candidateCodeFiles.add(norm);
    }
  }

  let touchedCount = 0;
  if (existingCodeFileSet) {
    for (const norm of candidateCodeFiles) {
      if (existingCodeFileSet.has(norm)) touchedCount++;
    }
  } else {
    for (const norm of candidateCodeFiles) {
      if (fs.existsSync(path.join(abs, norm))) touchedCount++;
    }
  }

  let contractDirtyUncommitted = false;
  try {
    const st = execFileSync('git', ['-C', abs, 'status', '--porcelain', '--', ...CONTRACT_STATUS_PATHSPECS], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    for (const line of st.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const filePart = line.slice(3).trim().replace(/\\/g, '/');
      if (CONTRACT_NAME_RE.test(filePart)) {
        contractDirtyUncommitted = true;
        break;
      }
    }
  } catch {}

  const denom = totalCodeFiles !== null && totalCodeFiles > 0 ? totalCodeFiles : Math.max(1, touchedCount);
  const churnPercent = Number(Math.min(100, (touchedCount / denom) * 100).toFixed(1));

  return {
    available: true,
    churnDays,
    commitsInWindow: commitCount,
    touchedCodeFiles: touchedCount,
    totalCodeFiles: denom,
    churnPercent,
    contractModifiedInWindow,
    contractDirtyUncommitted,
  };
}

export function verifyContractTests(repoPath, { files = null, runContractTests = false, contractCmd = null, timeoutMs = 15000 } = {}) {
  const abs = path.resolve(repoPath);
  const list = files || walkCodeFiles(abs);
  const contractTestFiles = list
    .map((f) => f.rel)
    .filter((rel) => CONTRACT_TEST_FILE_RE.test(rel))
    .sort();

  let npmScript = null;
  const pkgPath = path.join(abs, 'package.json');
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      if (pkg.scripts?.['test:contract']) npmScript = 'test:contract';
      else if (pkg.scripts?.['test:contracts']) npmScript = 'test:contracts';
    } catch {}
  }

  if (!runContractTests) {
    return {
      executed: false,
      status: contractCmd || contractTestFiles.length > 0 || npmScript ? 'DISCOVERED_NOT_RUN' : 'NO_CONTRACT_TESTS',
      passed: false,
      contractTestFiles,
      npmScript,
    };
  }

  const childEnv = { ...process.env };
  delete childEnv.NODE_TEST_CONTEXT;

  let res;
  let cmdLabel;
  if (contractCmd) {
    cmdLabel = contractCmd;
    res = spawnSync('bash', ['-c', contractCmd], { cwd: abs, env: childEnv, encoding: 'utf8', timeout: timeoutMs });
  } else if (contractTestFiles.length > 0) {
    const absTests = contractTestFiles.map((rel) => path.join(abs, rel));
    cmdLabel = `node --test ${contractTestFiles.join(' ')}`;
    res = spawnSync(process.execPath, ['--test', ...absTests], { cwd: abs, env: childEnv, encoding: 'utf8', timeout: timeoutMs });
  } else if (npmScript) {
    cmdLabel = `npm run ${npmScript}`;
    res = spawnSync('npm', ['run', npmScript], { cwd: abs, env: childEnv, encoding: 'utf8', timeout: timeoutMs });
  } else {
    return {
      executed: false,
      status: 'NO_CONTRACT_TESTS',
      passed: false,
      contractTestFiles,
      npmScript,
    };
  }

  const timedOut = Boolean(res.error && res.error.code === 'ETIMEDOUT');
  const passed = !timedOut && res.status === 0;
  return {
    executed: true,
    status: timedOut ? 'TIMEOUT' : passed ? 'PASS' : 'FAIL',
    passed,
    command: cmdLabel,
    exitCode: res.status,
    contractTestFiles,
    npmScript,
  };
}

function detectWorktreeCount(repoPath) {
  try {
    const out = execFileSync('git', ['-C', repoPath, 'worktree', 'list', '--porcelain'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const matches = out.match(/^worktree\s+/gm);
    return matches ? matches.length : 1;
  } catch {
    return 0;
  }
}

function inferTaskTypeFromText(text) {
  const s = String(text || '');
  if (/(?:ui|ux|css|html|frontend|landing|dashboard|design|color|interface)/i.test(s)) return 'ui-frontend';
  if (/(?:plan|architect|contract|schema|architecture|roadmap)/i.test(s)) return 'plan-architecture';
  if (/(?:review|audit|critique|acceptance|cross-?check)/i.test(s)) return 'review-audit';
  if (/(?:bug|fix|debug|regression|error|crash|fail|revert)/i.test(s)) return 'debug-regression';
  if (/(?:api|backend|server|db|python|endpoint|module|logic)/i.test(s)) return 'backend-logic';
  return 'general';
}

function readTelemetryRecords({ repoPath = null, telemetryChat = null, telemetryLogs = [], includeSessionHistory = false, days = 30 } = {}) {
  const records = [];
  const sources = [];

  const pushJsonl = (filePath) => {
    if (!fs.existsSync(filePath)) return;
    sources.push(filePath);
    const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const obj = JSON.parse(line);
        const client = normalizeClientName(obj.client);
        if (!client) continue;
        records.push({
          client,
          taskType: obj.taskType || 'general',
          passed: obj.passed !== false,
          revisions: Number.isFinite(obj.revisions) ? obj.revisions : 0,
        });
      } catch {}
    }
  };

  const pushChatMessages = (messages, sourceLabel) => {
    if (!Array.isArray(messages) || messages.length === 0) return;
    sources.push(sourceLabel);
    for (const m of messages) {
      const client = normalizeClientName(m.client || 'codex');
      if (!client) continue;
      const text = String(m.text || '');
      const isRevision = /(?:still\s+broken|still\s+wrong|fix\s+again|try\s+again|redo\s+this)/i.test(text);
      records.push({
        client,
        taskType: m.taskType || inferTaskTypeFromText(text),
        passed: m.passed !== undefined ? Boolean(m.passed) : !isRevision,
        revisions: Number.isFinite(m.revisions) ? m.revisions : (isRevision ? 1 : 0),
      });
    }
  };

  for (const logPath of telemetryLogs || []) {
    if (!logPath || !fs.existsSync(logPath)) continue;
    if (logPath.endsWith('.jsonl')) {
      pushJsonl(logPath);
    } else if (logPath.endsWith('.json')) {
      try {
        const parsed = JSON.parse(fs.readFileSync(logPath, 'utf8'));
        if (Array.isArray(parsed)) {
          sources.push(logPath);
          for (const obj of parsed) {
            const client = normalizeClientName(obj.client);
            if (!client) continue;
            records.push({
              client,
              taskType: obj.taskType || 'general',
              passed: obj.passed !== false,
              revisions: Number.isFinite(obj.revisions) ? obj.revisions : 0,
            });
          }
        } else if (Array.isArray(parsed.records)) {
          sources.push(logPath);
          for (const obj of parsed.records) {
            const client = normalizeClientName(obj.client);
            if (!client) continue;
            records.push({
              client,
              taskType: obj.taskType || 'general',
              passed: obj.passed !== false,
              revisions: Number.isFinite(obj.revisions) ? obj.revisions : 0,
            });
          }
        } else if (Array.isArray(parsed.messages)) {
          pushChatMessages(parsed.messages, logPath);
        }
      } catch {}
    }
  }

  if (telemetryChat && fs.existsSync(telemetryChat)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(telemetryChat, 'utf8'));
      const msgs = Array.isArray(parsed) ? parsed : (parsed.messages || []);
      pushChatMessages(msgs, telemetryChat);
    } catch {}
  }

  if (repoPath && fs.existsSync(repoPath)) {
    const repoTelemetry = path.join(repoPath, '.agent-telemetry.jsonl');
    if (fs.existsSync(repoTelemetry) && !sources.includes(repoTelemetry)) {
      pushJsonl(repoTelemetry);
    }
  }

  if (fs.existsSync(DEFAULT_TELEMETRY_PATH)) {
    const globalRecords = readTelemetryStore({ storePath: DEFAULT_TELEMETRY_PATH, days });
    if (globalRecords.length > 0) {
      sources.push(DEFAULT_TELEMETRY_PATH);
      for (const obj of globalRecords) {
        const client = normalizeClientName(obj.client);
        if (!client) continue;
        records.push({
          client,
          taskType: obj.taskType || 'general',
          passed: obj.passed !== false,
          revisions: Number.isFinite(obj.revisions) ? obj.revisions : 0,
        });
      }
    }
  }

  if (includeSessionHistory && repoPath) {
    const loaded = loadCodexSessionsForRepo({ repoPath: path.resolve(repoPath), days, maxThreads: 20 });
    if (loaded.messages.length > 0) {
      pushChatMessages(loaded.messages, `session-history:${loaded.codexHome}`);
    }
  }

  return { records, sources };
}

export function scoreClientsFromTelemetry({
  taskType = 'general',
  availableClients = ALL_CLIENTS,
  excludeClients = [],
  records = null,
  repoPath = null,
  telemetryChat = null,
  telemetryLogs = [],
  includeSessionHistory = false,
  days = 30,
} = {}) {
  const { effectiveAvailable, unavailableClients } = resolveEffectiveClients(availableClients, excludeClients);
  const loaded = records
    ? { records, sources: ['inline'] }
    : readTelemetryRecords({ repoPath, telemetryChat, telemetryLogs, includeSessionHistory, days });

  const priors = PRIOR_SCORES[taskType] || PRIOR_SCORES.general;
  const statsByClient = new Map();
  for (const c of ALL_CLIENTS) statsByClient.set(c, { samples: 0, passed: 0, revisions: 0 });

  for (const r of loaded.records) {
    const c = normalizeClientName(r.client);
    if (!c || !statsByClient.has(c)) continue;
    if (taskType !== 'general' && r.taskType && r.taskType !== 'general' && r.taskType !== taskType) continue;
    const st = statsByClient.get(c);
    st.samples++;
    if (r.passed) st.passed++;
    st.revisions += Math.max(0, Number(r.revisions || 0));
  }

  const PRIOR_WEIGHT = 2;
  const rankedClients = effectiveAvailable.map((client) => {
    const st = statsByClient.get(client);
    const prior = priors[client] ?? 0.8;
    const empPassRate = st.samples > 0 ? st.passed / st.samples : null;
    const avgRevisions = st.samples > 0 ? st.revisions / st.samples : 0;
    const revPenalty = st.samples > 0 ? Math.min(0.25, avgRevisions * 0.05) : 0;
    const blended = (prior * PRIOR_WEIGHT + (st.samples > 0 ? st.passed : 0)) / (PRIOR_WEIGHT + st.samples) - revPenalty;
    const score = Number(Math.max(0, Math.min(1, blended)).toFixed(3));
    const confidence = st.samples >= 3 ? 'empirical' : st.samples > 0 ? 'blended' : 'prior_only';
    return {
      client,
      modelFamily: MODEL_FAMILY[client] || 'unknown',
      score,
      confidence,
      empiricalSamples: st.samples,
      empiricalPassRate: empPassRate !== null ? Number(empPassRate.toFixed(3)) : null,
      avgRevisions: Number(avgRevisions.toFixed(2)),
    };
  }).sort((a, b) => b.score - a.score);

  const recommendedPrimary = rankedClients[0]?.client || null;
  const primaryFamily = recommendedPrimary ? MODEL_FAMILY[recommendedPrimary] : null;
  const crossFamilyCandidate = rankedClients.find((r) => r.client !== recommendedPrimary && r.modelFamily !== primaryFamily);
  const recommendedVerifier = crossFamilyCandidate
    ? crossFamilyCandidate.client
    : recommendedPrimary
      ? 'same-client-fresh-context'
      : null;

  return {
    taskType,
    sources: loaded.sources,
    totalRecordsScanned: loaded.records.length,
    availableClients: effectiveAvailable,
    unavailableClients,
    rankedClients,
    recommendedPrimary,
    recommendedVerifier,
  };
}

function finalizeRepoInspection(abs, discovered, files, topEntries, hasContracts, graph, gitChurn, pkgJson, worktreeCount, options) {
  const avgFilesPerModule = graph.moduleFolderCount > 0
    ? Number((files.length / graph.moduleFolderCount).toFixed(2))
    : files.length;

  let contractTest;
  if (!options.runContractTests) {
    const contractTestFiles = files
      .map((f) => f.rel)
      .filter((rel) => CONTRACT_TEST_FILE_RE.test(rel))
      .sort();
    let npmScript = null;
    if (pkgJson?.scripts?.['test:contract']) npmScript = 'test:contract';
    else if (pkgJson?.scripts?.['test:contracts']) npmScript = 'test:contracts';
    contractTest = {
      executed: false,
      status: options.contractCmd || contractTestFiles.length > 0 || npmScript ? 'DISCOVERED_NOT_RUN' : 'NO_CONTRACT_TESTS',
      passed: false,
      contractTestFiles,
      npmScript,
    };
  } else {
    contractTest = verifyContractTests(abs, {
      files,
      runContractTests: true,
      contractCmd: options.contractCmd || null,
      timeoutMs: options.contractTimeoutMs ?? 15000,
    });
  }

  const contractLockedAuto = Boolean(hasContracts && contractTest.passed && !gitChurn.contractDirtyUncommitted);

  const warnings = [];
  if (graph.moduleFolderCount >= 4 && avgFilesPerModule <= 2.5) {
    warnings.push(`OVER_FRAGMENTED: ~${avgFilesPerModule} code files/folder (recommend grouping 4-8 files/module to reduce cross-edges and local RAG blind spots)`);
  }
  if (!hasContracts) {
    warnings.push('NO_CONTRACTS_DETECTED: no clear contracts, schema, or types folder/file found');
  }
  if (graph.cycles.length > 0) {
    warnings.push(`CIRCULAR_MODULE_DEPS: ${graph.cycles.map((c) => c.join(' <-> ')).join('; ')}`);
  }
  if (options.runContractTests && contractTest.status === 'NO_CONTRACT_TESTS') {
    warnings.push('NO_CONTRACT_TESTS: no contract test file found to lock contracts/ automatically');
  } else if (options.runContractTests && contractTest.status === 'FAIL') {
    warnings.push(`CONTRACT_TEST_FAILED: ${contractTest.command}`);
  }
  if (gitChurn.contractDirtyUncommitted) {
    warnings.push('CONTRACT_DIRTY_UNCOMMITTED: contracts/ file has uncommitted changes');
  }

  return {
    repoPath: abs,
    fileDiscoveryMethod: discovered.method,
    codeFiles: files.length,
    moduleFolders: graph.moduleFolderCount,
    unwrappedContainers: graph.unwrappedContainers,
    avgFilesPerModule,
    crossFolderEdges: graph.crossEdges,
    totalModuleEdges: graph.totalEdges,
    contractEdges: graph.contractEdges,
    crossFolderRatio: graph.crossRatio,
    dagWidth: graph.dagWidth,
    criticalPathDepth: graph.criticalPathDepth,
    cycles: graph.cycles,
    levels: graph.levels,
    hasContracts,
    contractTest,
    contractLockedAuto,
    gitChurn,
    worktreeCount,
    warnings,
  };
}

export async function inspectRepoForRoutingAsync(repoPath, options = {}) {
  const abs = path.resolve(repoPath);
  if (!fs.existsSync(abs)) {
    throw new Error(`REPO_NOT_FOUND: ${abs}`);
  }
  const churnDays = options.churnDays ?? 14;
  const disableFastGit = process.env.AGENT_DISABLE_FAST_GIT === '1';

  // Launch ALL independent repo reads concurrently at t=0 (no waterfall!)
  const contentsByFull = new Map();
  let indexEntries = null;
  let indexStat = null;
  let untrackedList = null;

  const topEntriesPromise = fsp.readdir(abs, { withFileTypes: true }).then((ents) => ents.filter((e) => !IGNORE_DIRS.has(e.name)));
  const pkgJsonPromise = fsp.readFile(path.join(abs, 'package.json'), 'utf8').then((s) => JSON.parse(s)).catch(() => null);
  const worktreeFastPromise = disableFastGit ? Promise.resolve(null) : fastWorktreeCount(abs);
  const fastLogPromise = disableFastGit ? Promise.resolve(null) : fastGitLogNameOnly(abs, { sinceDays: churnDays });
  const gitCtxPromise = disableFastGit ? Promise.resolve(null) : resolveGitContext(abs);
  const untrackedPromise = execFileAsync('git', ['-C', abs, 'ls-files', '-o', '--exclude-standard', '-z'], {
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  }).then((r) => r.stdout.split('\0').filter(Boolean)).catch(() => null);

  async function loadCandidateFiles(rawList, seen) {
    const candidates = [];
    for (const raw of rawList) {
      if (!raw) continue;
      const rel = raw.replace(/\\/g, '/');
      if (seen.has(rel)) continue;
      seen.add(rel);
      const parts = rel.split('/');
      if (parts.some((p) => IGNORE_DIRS.has(p))) continue;
      if (!CODE_EXTS.has(path.extname(rel).toLowerCase())) continue;
      candidates.push({ rel, full: path.join(abs, rel) });
    }
    const checked = await Promise.all(
      candidates.map(async (f) => {
        const ext = path.extname(f.rel).toLowerCase();
        if (f.rel.includes('/') && (JS_EXTS.has(ext) || ext === '.py')) {
          try {
            const content = await fsp.readFile(f.full, 'utf8');
            contentsByFull.set(f.full, content);
            return f;
          } catch {
            return null;
          }
        }
        try {
          await fsp.access(f.full);
          return f;
        } catch {
          return null;
        }
      })
    );
    return checked.filter(Boolean);
  }

  // As soon as gitCtx resolves (~5-15ms), read .git/index & tracked code files while fastLog & ls-files -o are still running!
  const trackedDiscoveryPromise = gitCtxPromise.then(async (gitCtx) => {
    if (!gitCtx || gitCtx.unborn) return null;
    try {
      const [idxBuf, idxSt] = await Promise.all([
        fsp.readFile(path.join(gitCtx.gitDir, 'index')),
        fsp.stat(path.join(gitCtx.gitDir, 'index'), { bigint: true }),
      ]);
      const parsedIdx = parseGitIndex(idxBuf, gitCtx.oidBytes);
      if (!parsedIdx) return null;
      indexEntries = parsedIdx;
      indexStat = idxSt;
      const seen = new Set();
      const trackedFiles = await loadCandidateFiles(parsedIdx.map((e) => e.name), seen);
      return { gitCtx, seen, trackedFiles };
    } catch {
      return null;
    }
  });

  const [topEntries, pkgJson, worktreeFast, fastLog, gitCtx, untracked, trackedRes] = await Promise.all([
    topEntriesPromise,
    pkgJsonPromise,
    worktreeFastPromise,
    fastLogPromise,
    gitCtxPromise,
    untrackedPromise,
    trackedDiscoveryPromise,
  ]);
  untrackedList = untracked;

  let discovered;
  if (trackedRes && untrackedList !== null) {
    const untrackedFiles = await loadCandidateFiles(untrackedList, trackedRes.seen);
    discovered = { method: 'git-ls-files', files: [...trackedRes.trackedFiles, ...untrackedFiles] };
  }

  if (!discovered) {
    try {
      const res = await execFileAsync('git', ['-C', abs, 'ls-files', '-c', '-o', '--exclude-standard', '-z'], {
        encoding: 'utf8',
        maxBuffer: 16 * 1024 * 1024,
      });
      const files = await loadCandidateFiles(res.stdout.split('\0'), new Set());
      discovered = { method: 'git-ls-files', files };
    } catch {
      const walked = walkCodeFiles(abs);
      await Promise.all(
        walked.map(async (f) => {
          const ext = path.extname(f.rel).toLowerCase();
          if (f.rel.includes('/') && (JS_EXTS.has(ext) || ext === '.py')) {
            try { contentsByFull.set(f.full, await fsp.readFile(f.full, 'utf8')); } catch {}
          }
        })
      );
      discovered = { method: 'walk', files: walked };
    }
  }

  const files = discovered.files;
  const existingCodeFileSet = new Set(files.map((f) => f.rel));
  const hasContracts = files.some((f) => CONTRACT_NAME_RE.test(f.rel))
    || topEntries.some((e) => CONTRACT_NAME_RE.test(e.name));

  // Finish worktreeCount and gitChurn in parallel
  const worktreePromise = worktreeFast !== null
    ? Promise.resolve(worktreeFast)
    : execFileAsync('git', ['-C', abs, 'worktree', 'list', '--porcelain'], { encoding: 'utf8' })
      .then((r) => {
        const m = r.stdout.match(/^worktree\s+/gm);
        return m ? m.length : 1;
      })
      .catch(() => 0);

  const churnPromise = (async () => {
    let commitsInWindow = 0;
    let contractModifiedInWindow = false;
    const candidateCodeFiles = new Set();

    if (fastLog) {
      commitsInWindow = fastLog.commits.length;
      for (const c of fastLog.commits) {
        for (const f of c.files) {
          const norm = f.replace(/\\/g, '/');
          if (CONTRACT_NAME_RE.test(norm)) contractModifiedInWindow = true;
          if (CODE_EXTS.has(path.extname(norm).toLowerCase())) candidateCodeFiles.add(norm);
        }
      }
    } else {
      let logOut = '';
      try {
        const r = await execFileAsync(
          'git',
          ['-C', abs, 'log', `--since=${churnDays} days ago`, '--name-only', '--pretty=format:===C==='],
          { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }
        );
        logOut = r.stdout;
      } catch (err) {
        const stderr = String(err?.stderr || '');
        const reason = /not a git repository/i.test(stderr) ? 'NOT_A_GIT_REPO' : 'GIT_LOG_FAILED';
        return { available: false, reason, churnPercent: null, touchedCodeFiles: 0, commitsInWindow: 0, contractModifiedInWindow: false, contractDirtyUncommitted: false };
      }
      for (const line of logOut.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        if (trimmed === '===C===') { commitsInWindow++; continue; }
        const norm = trimmed.replace(/\\/g, '/');
        if (CONTRACT_NAME_RE.test(norm)) contractModifiedInWindow = true;
        if (CODE_EXTS.has(path.extname(norm).toLowerCase())) candidateCodeFiles.add(norm);
      }
    }

    let touchedCount = 0;
    for (const norm of candidateCodeFiles) {
      if (existingCodeFileSet.has(norm)) touchedCount++;
    }

    let contractDirtyUncommitted = null;
    if (gitCtx && !gitCtx.unborn && indexEntries && indexStat) {
      const reader = fastLog?.reader || createLooseObjectReader(gitCtx.gitDir, gitCtx.oidBytes);
      contractDirtyUncommitted = await fastContractDirtyCheck(
        abs,
        gitCtx,
        reader,
        indexEntries,
        indexStat,
        untrackedList,
        CONTRACT_NAME_RE
      );
    }
    if (contractDirtyUncommitted === null) {
      contractDirtyUncommitted = false;
      try {
        const st = await execFileAsync(
          'git',
          ['-C', abs, 'status', '--porcelain', '--', ...CONTRACT_STATUS_PATHSPECS],
          { encoding: 'utf8' }
        );
        for (const line of st.stdout.split(/\r?\n/)) {
          if (!line.trim()) continue;
          const filePart = line.slice(3).trim().replace(/\\/g, '/');
          if (CONTRACT_NAME_RE.test(filePart)) {
            contractDirtyUncommitted = true;
            break;
          }
        }
      } catch {}
    }

    const denom = files.length > 0 ? files.length : Math.max(1, touchedCount);
    const churnPercent = Number(Math.min(100, (touchedCount / denom) * 100).toFixed(1));
    return {
      available: true,
      churnDays,
      commitsInWindow,
      touchedCodeFiles: touchedCount,
      totalCodeFiles: denom,
      churnPercent,
      contractModifiedInWindow,
      contractDirtyUncommitted,
    };
  })();

  const graph = buildModuleDependencyGraph(files, abs, { contentsByFull });
  const [gitChurn, worktreeCount] = await Promise.all([churnPromise, worktreePromise]);

  return finalizeRepoInspection(abs, discovered, files, topEntries, hasContracts, graph, gitChurn, pkgJson, worktreeCount, options);
}

export function inspectRepoForRouting(repoPath, options = {}) {
  const abs = path.resolve(repoPath);
  if (!fs.existsSync(abs)) {
    throw new Error(`REPO_NOT_FOUND: ${abs}`);
  }
  const discovered = listRepoCodeFiles(abs);
  const files = discovered.files;
  const topEntries = fs.readdirSync(abs, { withFileTypes: true }).filter((e) => !IGNORE_DIRS.has(e.name));
  const hasContracts = files.some((f) => CONTRACT_NAME_RE.test(f.rel))
    || topEntries.some((e) => CONTRACT_NAME_RE.test(e.name));

  const graph = buildModuleDependencyGraph(files, abs);
  const existingCodeFileSet = new Set(files.map((f) => f.rel));
  const gitChurn = measureGitChurn(abs, {
    churnDays: options.churnDays ?? 14,
    totalCodeFiles: files.length,
    existingCodeFileSet,
  });
  let pkgJson = null;
  const pkgPath = path.join(abs, 'package.json');
  if (fs.existsSync(pkgPath)) {
    try { pkgJson = JSON.parse(fs.readFileSync(pkgPath, 'utf8')); } catch {}
  }
  const worktreeCount = detectWorktreeCount(abs);
  return finalizeRepoInspection(abs, discovered, files, topEntries, hasContracts, graph, gitChurn, pkgJson, worktreeCount, options);
}

export function decideHybridRoute(input = {}) {
  const files = Number.isFinite(input.files) ? Math.max(0, Math.round(input.files)) : null;
  const rawModules = Number.isFinite(input.modules) ? Math.max(0, Math.round(input.modules)) : null;
  const cohesiveModules = rawModules !== null
    ? rawModules
    : files !== null
      ? Math.max(1, Math.ceil(files / 6))
      : 1;

  const churn = Number.isFinite(input.churn) ? Number(input.churn) : 0;
  const dagWidth = Number.isFinite(input.dagWidth) ? Math.max(1, Math.round(input.dagWidth)) : 1;
  const contractLocked = Boolean(input.contractLocked);
  const worktreesReady = Boolean(input.worktreesReady);
  const crossClientQuota = Boolean(input.crossClientQuota);
  const nonOverlappingSlices = input.nonOverlappingSlices !== false;

  const { effectiveAvailable, unavailableClients } = resolveEffectiveClients(
    input.availableClients,
    input.excludeClients
  );
  const effectiveSet = new Set(effectiveAvailable);

  const integratorRaw = typeof input.integrator === 'string' ? input.integrator.trim().toLowerCase() : 'none';
  const normalizedIntegrator = normalizeClientName(integratorRaw);
  const integratorValid = Boolean(normalizedIntegrator && effectiveSet.has(normalizedIntegrator));
  const integratorUnavailable = Boolean(normalizedIntegrator && !effectiveSet.has(normalizedIntegrator));

  const telemetry = input.telemetry || scoreClientsFromTelemetry({
    taskType: input.taskType || 'general',
    availableClients: effectiveAvailable,
    excludeClients: unavailableClients,
  });
  const fallbackOrder = (telemetry.rankedClients || []).map((r) => r.client);
  const suggestedIntegrator = fallbackOrder[0] || null;

  const reasons = [];
  const warnings = [...(input.warnings ?? [])];
  let blockedReason = null;

  const safetyLocks = {
    contractLocked,
    worktreesReady,
    nonOverlappingSlices,
    integratorAssigned: integratorValid,
    availableClientCount: effectiveAvailable.length,
  };

  if (cohesiveModules <= 6) {
    reasons.push(`cohesiveModules=${cohesiveModules} <= 6 (small/medium: hybrid-seq is cheaper and less error-prone than parallel)`);
  }
  if (churn >= 15) {
    reasons.push(`churn=${churn}% >= 15% (spec still changing: parallel runs risk rework and discards)`);
  }
  if (dagWidth <= 1) {
    reasons.push(`dagWidth=${dagWidth} <= 1 (sequential dependency chain: no speedup from parallel execution)`);
  }

  let mode = 'hybrid-seq';
  let missingLocks = [];

  if (reasons.length === 0) {
    if (!contractLocked) {
      blockedReason = 'CONTRACT_NOT_LOCKED';
      reasons.push('contracts/ + contract tests are not locked before coding -> blocking parallel execution');
      mode = 'hybrid-seq';
    } else if (crossClientQuota) {
      if (effectiveAvailable.length < 2) {
        blockedReason = 'INSUFFICIENT_AVAILABLE_CLIENTS';
        mode = effectiveAvailable.length === 1 ? 'single-client-subagent' : 'hybrid-seq';
        reasons.push(`Only ${effectiveAvailable.length} client(s) available (${effectiveAvailable.join(', ') || 'none'}) -> downgrading to ${mode}`);
      } else {
        const requiredWorktrees = effectiveAvailable.length;
        if (!worktreesReady) {
          missingLocks.push(`worktreesReady (requires ${requiredWorktrees} isolated git worktrees + branches)`);
        }
        if (!nonOverlappingSlices) {
          missingLocks.push('nonOverlappingSlices (requires disjoint vertical file ownership)');
        }
        if (!integratorValid) {
          if (integratorUnavailable) {
            missingLocks.push(`integrator '${normalizedIntegrator}' is unavailable; choose from [${effectiveAvailable.join(', ')}]${suggestedIntegrator ? ` (suggested: ${suggestedIntegrator})` : ''}`);
          } else {
            missingLocks.push(`integrator (must assign exactly 1 from ${effectiveAvailable.join('|')})`);
          }
        }

        if (missingLocks.length === 0) {
          mode = effectiveAvailable.length >= 3 ? '3-client-parallel-worktree' : 'multi-client-parallel-worktree';
          reasons.push(`cohesiveModules=${cohesiveModules} > 6, churn=${churn}% < 15%, dagWidth=${dagWidth} >= 2 and all 4 hard locks met (${effectiveAvailable.length} clients available)`);
        } else {
          blockedReason = 'MISSING_3CLIENT_PARALLEL_LOCKS';
          mode = 'single-client-subagent';
          reasons.push(`Missing parallel locks (${missingLocks.join('; ')}) -> falling back to single-client-subagent (branch confirmation required)`);
        }
      }
    } else {
      mode = 'single-client-subagent';
      reasons.push(`cohesiveModules=${cohesiveModules} > 6, churn=${churn}% < 15%, dagWidth=${dagWidth} >= 2, contracts locked -> preferring single-client subagents (branch confirmation required)`);
    }
  }

  let recommendedRoleMap;
  if (mode === '3-client-parallel-worktree' || mode === 'multi-client-parallel-worktree') {
    recommendedRoleMap = { integrator: normalizedIntegrator, fallbackOrder };
    effectiveAvailable.forEach((client, idx) => {
      recommendedRoleMap[client] = `worktree-${String.fromCharCode(65 + idx)} (module slice ${String.fromCharCode(65 + idx)})`;
    });
  } else if (mode === 'single-client-subagent') {
    recommendedRoleMap = {
      primary: telemetry.recommendedPrimary || '1 available client',
      verifier: telemetry.recommendedVerifier || 'same-client-fresh-context',
      fallbackOrder,
      handoff: 'use .agent-handoff.md (role + fallback) when switching clients or hitting quota',
    };
  } else {
    recommendedRoleMap = {
      planAndContracts: telemetry.recommendedPrimary || '1 available client',
      implementModules: `${telemetry.recommendedPrimary || '1 primary agent'} (reset context after each 4-8 file module)`,
      verifyAndUi: telemetry.recommendedVerifier || 'same-client-fresh-context',
      fallbackOrder,
    };
  }

  const taskType = input.taskType || 'general';
  let recommendedTier = 'builder';
  if (/(?:triage|status|search|classify|lint|summary)/i.test(taskType)) {
    recommendedTier = 'scout';
  } else if (taskType === 'plan-architecture' || taskType === 'review-audit' || !contractLocked || churn >= 15) {
    recommendedTier = 'architect';
  }

  const modelTierPlan = {
    recommendedTier,
    tiers: {
      scout: 'Flash-Lite / Mini (search, triage, summary, lint)',
      builder: 'Execution / Sonnet / Codex (locked module implementation)',
      architect: 'Planning / Neon High / Opus (architecture, contracts/, critical review)',
    },
    prefixCacheTip: 'Keep static system rules and contracts at the prompt head to maximize Prompt Cache hits',
  };

  return {
    mode,
    blockedReason,
    missingLocks,
    reasons,
    warnings,
    safetyLocks,
    availableClients: effectiveAvailable,
    unavailableClients,
    suggestedIntegrator,
    recommendedRoleMap,
    modelTierPlan,
    telemetry,
    metrics: {
      files,
      cohesiveModules,
      churn,
      dagWidth,
    },
  };
}

function parseBool(v) {
  if (v === undefined) return undefined;
  const s = String(v).trim().toLowerCase();
  return ['1', 'true', 'yes', 'y'].includes(s);
}

function parseCliArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--json') { opts.json = true; continue; }
    if (arg === '--no-contract-check') { opts.noContractCheck = true; continue; }
    if (arg === '--include-session-history') { opts.includeSessionHistory = true; continue; }
    if (!arg.startsWith('--')) continue;
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith('--')) {
      opts[key] = next;
      i++;
    } else {
      opts[key] = 'true';
    }
  }
  return opts;
}

export async function runRouteCli(argv = []) {
  const opts = parseCliArgs(argv);
  const churnDays = opts['churn-days'] !== undefined ? Number(opts['churn-days']) : 14;
  const availableClients = opts['available-clients'] ? parseClientList(opts['available-clients']) : ALL_CLIENTS;
  const excludeClients = opts['exclude-clients'] ? parseClientList(opts['exclude-clients']) : [];
  const taskType = opts['task-type'] || 'general';
  const telemetryLogs = opts['telemetry-logs'] ? opts['telemetry-logs'].split(',').map((s) => s.trim()).filter(Boolean) : [];

  const repoStatsPromise = opts.repo
    ? inspectRepoForRoutingAsync(opts.repo, {
      churnDays,
      runContractTests: !opts.noContractCheck,
      contractCmd: opts['contract-cmd'] || null,
    })
    : Promise.resolve(null);

  const telemetry = scoreClientsFromTelemetry({
    taskType,
    availableClients,
    excludeClients,
    repoPath: opts.repo ? path.resolve(opts.repo) : null,
    telemetryChat: opts['telemetry-chat'] || null,
    telemetryLogs,
    includeSessionHistory: Boolean(opts.includeSessionHistory),
    days: churnDays,
  });

  const repoStats = await repoStatsPromise;

  const { effectiveAvailable } = resolveEffectiveClients(availableClients, excludeClients);
  const autoChurn = repoStats?.gitChurn?.available ? repoStats.gitChurn.churnPercent : 0;
  const autoDagWidth = repoStats?.dagWidth ?? 1;
  const minWorktrees = Math.max(2, effectiveAvailable.length);

  const input = {
    files: opts.files !== undefined ? Number(opts.files) : repoStats?.codeFiles,
    modules: opts.modules !== undefined ? Number(opts.modules) : undefined,
    churn: opts.churn !== undefined ? Number(opts.churn) : autoChurn,
    dagWidth: opts['dag-width'] !== undefined ? Number(opts['dag-width']) : autoDagWidth,
    contractLocked: parseBool(opts['contract-locked']) ?? Boolean(repoStats?.contractLockedAuto),
    worktreesReady: parseBool(opts['worktrees-ready']) ?? (repoStats ? repoStats.worktreeCount >= minWorktrees : false),
    crossClientQuota: parseBool(opts['cross-client-quota']) ?? false,
    nonOverlappingSlices: parseBool(opts['non-overlapping-slices']) ?? true,
    integrator: opts.integrator ?? 'none',
    availableClients,
    excludeClients,
    taskType,
    telemetry,
    warnings: repoStats?.warnings ?? [],
  };

  const decision = decideHybridRoute(input);
  if (repoStats) decision.repoInspection = repoStats;

  if (opts.json) {
    console.log(JSON.stringify(decision, null, 2));
  } else {
    console.log(`MODE: ${decision.mode}${decision.blockedReason ? ` (blocked: ${decision.blockedReason})` : ''}`);
    console.log(`- Available clients: ${decision.availableClients.join(', ') || 'none'}${decision.unavailableClients.length ? ` (unavailable: ${decision.unavailableClients.join(', ')})` : ''}`);
    console.log(`- Recommended (${taskType}): primary=${decision.telemetry.recommendedPrimary}, verifier=${decision.telemetry.recommendedVerifier}`);
    if (repoStats) {
      console.log(`- Measured: files=${repoStats.codeFiles}, modules=${repoStats.moduleFolders}, dagWidth=${repoStats.dagWidth}, churn=${repoStats.gitChurn.available ? `${repoStats.gitChurn.churnPercent}%` : repoStats.gitChurn.reason}, contract=${repoStats.contractTest.status}`);
    }
    for (const r of decision.reasons) console.log(`- Reason: ${r}`);
    for (const w of decision.warnings) console.log(`- Warn: ${w}`);
    for (const m of decision.missingLocks) console.log(`- Missing lock: ${m}`);
  }
  return 0;
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isCli) {
  await runRouteCli(process.argv.slice(2));
}
