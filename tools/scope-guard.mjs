#!/usr/bin/env node
// Deterministic 4-Line DoD scope-creep guard for AI coding agents.
// Compares changed files (from git or --files) against Scope / Out of scope patterns.
// Zero external dependencies (Node.js v24+ built-ins only).

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SENSITIVE_PATTERNS = [
  '.github/workflows/**',
  'benchmarks/**/webapp-*',
  'benchmarks/**/webapp-*/**',
  'package-lock.json',
  'pnpm-lock.yaml',
  'yarn.lock',
  '.env',
  '.env.*',
];

function normalizePosix(p) {
  return String(p ?? '')
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\.\//, '')
    .replace(/\/+/g, '/');
}

function splitPatterns(raw) {
  if (!raw) return [];
  const items = Array.isArray(raw) ? raw : String(raw).split(',');
  return items
    .map((s) => normalizePosix(s.replace(/^`|`$/g, '')))
    .filter((s) => s && !/^(?:none|n\/a|-)$/i.test(s));
}

function escapeRegexChar(ch) {
  return ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function matchGlob(filePath, pattern) {
  const file = normalizePosix(filePath);
  let pat = normalizePosix(pattern);
  if (!pat) return false;
  if (pat.endsWith('/')) pat = `${pat}**`;

  let re = '^';
  for (let i = 0; i < pat.length; i++) {
    const ch = pat[i];
    if (ch === '*') {
      if (pat[i + 1] === '*') {
        if (pat[i + 2] === '/') {
          re += '(?:.*/)?';
          i += 2;
        } else {
          re += '.*';
          i += 1;
        }
      } else {
        re += '[^/]*';
      }
    } else if (ch === '?') {
      re += '[^/]';
    } else {
      re += escapeRegexChar(ch);
    }
  }
  re += '$';
  return new RegExp(re).test(file);
}

function matchesAny(filePath, patterns) {
  return patterns.some((p) => matchGlob(filePath, p));
}

function extractEntriesFromDodLine(rhs) {
  const backticked = [];
  const btRe = /`([^`]+)`/g;
  let m;
  while ((m = btRe.exec(rhs)) !== null) {
    const v = m[1].trim();
    if (v && !/^(?:none|n\/a)$/i.test(v)) backticked.push(normalizePosix(v));
  }
  if (backticked.length > 0) return backticked;
  return splitPatterns(rhs);
}

export function parseDodText(text) {
  const scope = [];
  const outOfScope = [];
  const lines = String(text ?? '').split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim().replace(/^[-*]\s*/, '').replace(/^\*\*(.+?)\*\*/, '$1');
    const outM = /^Out\s+of\s+scope\s*:\s*(.+)$/i.exec(line);
    if (outM) {
      outOfScope.push(...extractEntriesFromDodLine(outM[1]));
      continue;
    }
    const scopeM = /^Scope\s*:\s*(.+)$/i.exec(line);
    if (scopeM) {
      scope.push(...extractEntriesFromDodLine(scopeM[1]));
    }
  }

  return {
    scope: [...new Set(scope)],
    outOfScope: [...new Set(outOfScope)],
  };
}

export function collectChangedFiles({ repo = process.cwd(), base = null, staged = false } = {}) {
  const abs = path.resolve(repo);
  const files = new Set();

  const runGit = (args) =>
    execFileSync('git', ['-C', abs, ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 16 * 1024 * 1024,
    });

  if (staged) {
    const out = runGit(['diff', '--cached', '--name-only']);
    for (const line of out.split(/\r?\n/)) {
      const f = normalizePosix(line);
      if (f) files.add(f);
    }
    return [...files].sort();
  }

  if (base) {
    const out = runGit(['diff', '--name-only', `${base}...HEAD`]);
    for (const line of out.split(/\r?\n/)) {
      const f = normalizePosix(line);
      if (f) files.add(f);
    }
  }

  const statusOut = runGit(['status', '--porcelain', '-uall']);
  for (const rawLine of statusOut.split(/\r?\n/)) {
    if (!rawLine || rawLine.length < 4) continue;
    let filePart = rawLine.slice(3).trim();
    if (filePart.includes(' -> ')) {
      filePart = filePart.split(' -> ').pop().trim();
    }
    if (filePart.startsWith('"') && filePart.endsWith('"')) {
      filePart = filePart.slice(1, -1);
    }
    const f = normalizePosix(filePart);
    if (f) files.add(f);
  }

  return [...files].sort();
}

export function evaluateScope({
  changedFiles = [],
  scope = [],
  outOfScope = [],
  maxFiles = 12,
} = {}) {
  const normalizedFiles = [...new Set(changedFiles.map(normalizePosix).filter(Boolean))].sort();
  const scopePatterns = [...new Set(splitPatterns(scope))];
  const outPatterns = [...new Set(splitPatterns(outOfScope))];
  const hasScope = scopePatterns.length > 0;

  const inScope = [];
  const outOfScopeHits = [];
  const forbidden = [];
  const sensitiveSideChanges = [];

  for (const file of normalizedFiles) {
    if (matchesAny(file, outPatterns)) {
      forbidden.push({ file, action: 'revert_or_split' });
    } else if (hasScope && !matchesAny(file, scopePatterns)) {
      outOfScopeHits.push({ file, action: 'split_or_justify' });
    } else {
      inScope.push({ file, action: 'keep' });
    }

    if (matchesAny(file, SENSITIVE_PATTERNS) && !(hasScope && matchesAny(file, scopePatterns))) {
      sensitiveSideChanges.push(file);
    }
  }

  const evaluatorGateRequired = normalizedFiles.length >= 10;
  const blastRadiusExceeded = normalizedFiles.length > maxFiles;
  const ok = forbidden.length === 0 && outOfScopeHits.length === 0;

  return {
    ok,
    changedCount: normalizedFiles.length,
    maxFiles,
    scopePatterns,
    outOfScopePatterns: outPatterns,
    inScope,
    outOfScope: outOfScopeHits,
    forbidden,
    signals: {
      evaluatorGateRequired,
      blastRadiusExceeded,
      sensitiveSideChanges,
    },
  };
}

function printHelp() {
  console.log([
    'scope-guard.mjs — Deterministic 4-Line DoD diff & scope-creep guard',
    '',
    'Usage:',
    '  node tools/scope-guard.mjs [options]',
    '',
    'Options:',
    '  --repo <path>              Target git repository (default: cwd)',
    '  --base <ref>               Include diff <ref>...HEAD alongside working tree',
    '  --staged                   Check staged changes only',
    '  --files <csv>              Explicit comma-separated changed file list',
    '  --scope <pattern>          Allowed path/glob pattern (repeatable or CSV)',
    '  --out-of-scope <pattern>   Forbidden path/glob pattern (repeatable or CSV)',
    '  --dod <file>               Parse Scope / Out of scope from a 4-Line DoD file',
    '  --max-files <n>            Warn when changed file count exceeds n (default: 12)',
    '  --json                     Emit JSON result',
    '  -h, --help                 Show this help text',
  ].join('\n'));
}

function parseCliArgs(argv) {
  const opts = {
    repo: process.cwd(),
    base: null,
    staged: false,
    files: null,
    scope: [],
    outOfScope: [],
    dod: null,
    maxFiles: 12,
    json: false,
    help: false,
    error: null,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h' || a === '--help') opts.help = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--staged') opts.staged = true;
    else if (a === '--repo' && argv[i + 1]) opts.repo = path.resolve(argv[++i]);
    else if (a === '--base' && argv[i + 1]) opts.base = argv[++i];
    else if (a === '--files' && argv[i + 1]) opts.files = splitPatterns(argv[++i]);
    else if (a === '--scope' && argv[i + 1]) opts.scope.push(...splitPatterns(argv[++i]));
    else if (a === '--out-of-scope' && argv[i + 1]) opts.outOfScope.push(...splitPatterns(argv[++i]));
    else if (a === '--dod' && argv[i + 1]) opts.dod = path.resolve(argv[++i]);
    else if (a === '--max-files' && argv[i + 1]) {
      const n = Number(argv[++i]);
      if (!Number.isFinite(n) || n < 1) {
        opts.error = 'INVALID_MAX_FILES';
        return opts;
      }
      opts.maxFiles = Math.floor(n);
    } else {
      opts.error = `UNKNOWN_ARG: ${a}`;
      return opts;
    }
  }
  return opts;
}

export function runScopeCli(argv = []) {
  const opts = parseCliArgs(argv);
  if (opts.help) {
    printHelp();
    return 0;
  }
  if (opts.error) {
    console.error(JSON.stringify({ ok: false, error: opts.error }));
    return 2;
  }

  let scope = [...opts.scope];
  let outOfScope = [...opts.outOfScope];
  if (opts.dod) {
    if (!fs.existsSync(opts.dod)) {
      console.error(JSON.stringify({ ok: false, error: `DOD_FILE_NOT_FOUND: ${opts.dod}` }));
      return 2;
    }
    const parsed = parseDodText(fs.readFileSync(opts.dod, 'utf8'));
    scope.push(...parsed.scope);
    outOfScope.push(...parsed.outOfScope);
  }

  let changedFiles;
  if (opts.files !== null) {
    changedFiles = opts.files;
  } else {
    try {
      changedFiles = collectChangedFiles({ repo: opts.repo, base: opts.base, staged: opts.staged });
    } catch (err) {
      console.error(JSON.stringify({ ok: false, error: `GIT_ERROR: ${err.message}` }));
      return 2;
    }
  }

  const result = evaluateScope({ changedFiles, scope, outOfScope, maxFiles: opts.maxFiles });
  if (opts.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    const status = result.ok ? 'PASS' : 'FAIL';
    console.log(
      `${status} (changed=${result.changedCount}, inScope=${result.inScope.length}, outOfScope=${result.outOfScope.length}, forbidden=${result.forbidden.length})`
    );
    for (const f of result.forbidden) console.log(`- FORBIDDEN [${f.action}]: ${f.file}`);
    for (const o of result.outOfScope) console.log(`- OUT_OF_SCOPE [${o.action}]: ${o.file}`);
    if (result.signals.evaluatorGateRequired) {
      console.log('- SIGNAL: evaluatorGateRequired (>= 10 changed files)');
    }
    if (result.signals.blastRadiusExceeded) {
      console.log(`- SIGNAL: blastRadiusExceeded (> ${result.maxFiles} changed files)`);
    }
    if (result.signals.sensitiveSideChanges.length > 0) {
      console.log(`- SIGNAL: sensitiveSideChanges=[${result.signals.sensitiveSideChanges.join(', ')}]`);
    }
  }
  return result.ok ? 0 : 1;
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isCli) {
  process.exit(runScopeCli(process.argv.slice(2)));
}
