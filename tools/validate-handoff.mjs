#!/usr/bin/env node
// Portable deterministic validator for .agent-handoff.md checkpoints (zero external dependencies).
// Usage:
//   node validate-handoff.mjs <path-to-.agent-handoff.md> [--json] [--available-clients csv] [--exclude-clients csv] [--resolve-for client]
//   node validate-handoff.mjs --help

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ALL_CLIENTS = ['codex', 'cursor', 'antigravity'];

const REQUIRED_PATTERNS = [
  { id: 'client_time', label: 'Client & Time', re: /Client\s*&\s*(?:Time|thời gian)/i },
  { id: 'git_state', label: 'Git state', re: /Git\s+state/i },
  { id: 'service_port', label: 'Service / port', re: /Service\s*\/\s*port/i },
  { id: 'changes', label: 'Key / Recent Changes', re: /(?:Key|Recent)\s+Changes|Thay đổi chính/i },
  { id: 'verifier', label: 'Verifier / Test Results', re: /verifier\s*\/\s*test|Verification/i },
  { id: 'next_steps', label: 'Next Steps & Blockers', re: /Next\s+Steps|Bước tiếp theo/i },
];

const SECRET_PATTERNS = [
  { id: 'openai_like_key', re: /\bsk-[A-Za-z0-9_-]{20,}\b/ },
  { id: 'github_pat', re: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/ },
  { id: 'google_api_key', re: /\bAQ\.Ab[A-Za-z0-9_-]{16,}\b/ },
  { id: 'bearer_token', re: /\bBearer\s+[A-Za-z0-9._-]{16,}\b/i },
  { id: 'agentmemory_secret_kv', re: /\bAGENTMEMORY_SECRET\s*[:=]\s*["']?[0-9a-f]{16,}/i },
];

const EXCLUSIVE_LOCK_RE = /\b(?:chỉ|riêng|độc quyền|only|exclusively)\s+(?:cho\s+|dành cho\s+)?(chatgpt\s+plus|chatgpt|openai|codex|cursor|antigravity|anti)\b/i;

const MACHINE_PATH_PATTERNS = [
  /[A-Za-z]:\\Users\\(?!<[^>]+>|\.\.\.)[^\\/:*?"<>|\s]+/g,
  /[A-Za-z]:\/Users\/(?!<[^>]+>|\.\.\.)[^/\s`'")\]]+/g,
  /\/mnt\/[a-z]\/Users\/(?!<[^>]+>|\.\.\.)[^/\s`'")\]]+/gi,
  /\/home\/(?!<[^>]+>|\.\.\.|path\/to\/)[^/\s`'")\]]+\//g,
  /(?<![A-Za-z:])\/Users\/(?!<[^>]+>|\.\.\.|path\/to\/)[^/\s`'")\]]+\//g,
];

const RUNNABLE_CMD_RE = /(?:^|\s|`)(?:node|npm|npx|bash|sh|git|python3?|pytest|go|cargo|make|\.\/[\w.-]+)\s+[^\n`]+/i;
const PLACEHOLDER_RE = /(?:<fill[^>]*>|<todo[^>]*>|<command>|\bTODO:|\bTBD\b|\bREPLACE_ME\b)/i;

function extractSectionText(text, headerRe) {
  const lines = text.split(/\r?\n/);
  const startIdx = lines.findIndex((l) => headerRe.test(l.trim()));
  if (startIdx === -1) return '';
  const body = [];
  for (let i = startIdx + 1; i < lines.length; i++) {
    if (/^#{1,3}\s+/.test(lines[i].trim())) break;
    body.push(lines[i]);
  }
  return body.join('\n');
}

function findMachinePaths(raw) {
  const hits = new Set();
  for (const re of MACHINE_PATH_PATTERNS) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(raw)) !== null) {
      hits.add(m[0]);
      if (hits.size >= 5) return [...hits];
    }
  }
  return [...hits];
}

export function normalizeClientName(raw) {
  if (typeof raw !== 'string') return null;
  const s = raw.trim().toLowerCase().replace(/\([^)]*\)/g, '').trim();
  if (!s || s === 'none' || s === 'n/a' || s === 'không có') return null;
  if (s === 'any' || s === 'any-available' || s === 'any available') return 'any';
  if (/^(?:chatgpt\s*plus|chatgpt|openai|codex)$/.test(s)) return 'codex';
  if (/^(?:antigravity|anti|gemini)$/.test(s)) return 'antigravity';
  if (/^cursor$/.test(s)) return 'cursor';
  return null;
}

function parseClientList(raw) {
  if (!raw) return [];
  const parts = Array.isArray(raw) ? raw : String(raw).split(/[,>|/]+/);
  const out = [];
  for (const p of parts) {
    const c = normalizeClientName(p);
    if (c && !out.includes(c)) out.push(c);
  }
  return out;
}

function parseAvailabilityMetadata(text) {
  const lineMatch = /(?:Available\s+Clients\s*&\s*Fallback|Client\s+khả\s+dụng\s*&\s*fallback):\*{0,2}\s*(.+)/i.exec(text);
  if (!lineMatch) {
    return { declared: false, available: [], unavailable: [], fallback: [] };
  }
  const line = lineMatch[1];
  const availM = /\bavailable:\s*([^·\n]+)/i.exec(line);
  const unavailM = /\bunavailable:\s*([^·\n]+)/i.exec(line);
  const fbM = /\bfallback:\s*([^·\n]+)/i.exec(line);
  return {
    declared: true,
    available: availM ? parseClientList(availM[1]).filter((c) => c !== 'any') : [],
    unavailable: unavailM ? parseClientList(unavailM[1]).filter((c) => c !== 'any') : [],
    fallback: fbM ? parseClientList(fbM[1]).filter((c) => c !== 'any') : [],
  };
}

function extractNextStepsLines(text) {
  const lines = text.split(/\r?\n/);
  const startIdx = lines.findIndex((l) => /^#{1,3}\s*(?:Next\s+Steps|Bước tiếp theo)/i.test(l.trim()));
  if (startIdx === -1) return [];
  const steps = [];
  for (let i = startIdx + 1; i < lines.length; i++) {
    const line = lines[i];
    if (/^#{1,3}\s+/.test(line.trim())) break;
    if (/^\s*(?:\d+\.|-)\s+/.test(line)) {
      const trimmed = line.trim();
      if (/^-\s*\*{0,2}(?:Blockers?|Điểm chặn)/i.test(trimmed)) continue;
      steps.push(trimmed);
    }
  }
  return steps;
}

function parseBracketMeta(line) {
  const m = /\[([^\]]+)\]/.exec(line);
  if (!m) return null;
  const inner = m[1];
  if (!/\b(role|preferred|owner|fallback|hard-pin|if-unavailable|reason)\s*:/i.test(inner)) {
    return null;
  }
  const fields = {};
  for (const part of inner.split('|')) {
    const colon = part.indexOf(':');
    if (colon === -1) continue;
    const key = part.slice(0, colon).trim().toLowerCase();
    const val = part.slice(colon + 1).trim();
    fields[key] = val;
  }
  return fields;
}

export function validateHandoffText(text, options = {}) {
  const raw = String(text ?? '');
  const lines = raw.split(/\r?\n/);
  const errors = [];
  const warnings = [];

  if (lines.length > 65) {
    errors.push(`TOO_LONG: ${lines.length} lines (max 65)`);
  } else if (lines.length > 60) {
    warnings.push(`NEAR_LIMIT: ${lines.length} lines (recommended <= 60)`);
  }

  for (const req of REQUIRED_PATTERNS) {
    if (!req.re.test(raw)) {
      errors.push(`MISSING_SECTION: ${req.label}`);
    }
  }

  for (const sec of SECRET_PATTERNS) {
    if (sec.re.test(raw)) {
      errors.push(`SECRET_DETECTED: ${sec.id}`);
    }
  }

  // Machine/personal path leak check
  const machinePaths = findMachinePaths(raw);
  if (!options.allowMachinePaths && machinePaths.length > 0) {
    for (const mp of machinePaths) {
      errors.push(`MACHINE_PATH_DETECTED: ${mp}`);
    }
  }

  // Cold-start readiness checks
  const verifierBody = extractSectionText(raw, /^#{1,3}\s*(?:verifier\s*\/\s*test|Verification)/i);
  const nextStepsBody = extractSectionText(raw, /^#{1,3}\s*(?:Next\s+Steps|Bước tiếp theo)/i);
  const hasRunnableCommand = RUNNABLE_CMD_RE.test(verifierBody) || RUNNABLE_CMD_RE.test(nextStepsBody);
  const placeholders = [];
  for (const line of lines) {
    const m = PLACEHOLDER_RE.exec(line);
    if (m && !placeholders.includes(m[0])) placeholders.push(m[0]);
  }
  const coldStart = {
    hasRunnableCommand,
    placeholders,
    ready: hasRunnableCommand && placeholders.length === 0,
  };
  if (!hasRunnableCommand) {
    const msg = 'COLD_START_NO_RUNNABLE_COMMAND: include at least one concrete command in Verifier or Next Steps';
    if (options.strictColdStart) errors.push(msg);
    else warnings.push(msg);
  }
  if (placeholders.length > 0) {
    const msg = `COLD_START_PLACEHOLDER: unresolved placeholder (${placeholders.join(', ')})`;
    if (options.strictColdStart) errors.push(msg);
    else warnings.push(msg);
  }

  // Parallel worktree safety locks
  const modeLine = /(?:Mode\s*&\s*Contract):\*{0,2}\s*(.+)/i.exec(raw)?.[1] || '';
  const isParallelMode = /(?:3-client|multi-client)-parallel-worktree/i.test(modeLine);
  if (isParallelMode) {
    const intMatch = /\bintegrator:\s*([^·\n]+)/i.exec(modeLine);
    const intVal = intMatch ? normalizeClientName(intMatch[1]) : null;
    if (!intVal || intVal === 'any') {
      errors.push('PARALLEL_LOCK_MISSING: integrator must name an active client');
    }
    if (!/\bWorktrees:\*{0,2}\s*.+/i.test(raw)) {
      errors.push('PARALLEL_LOCK_MISSING: Worktrees line is required for parallel mode');
    }
  }

  // Merge availability metadata from checkpoint + caller options
  const metaAvail = parseAvailabilityMetadata(raw);
  const optAvailable = options.availableClients ? parseClientList(options.availableClients).filter((c) => c !== 'any') : null;
  const optExcluded = options.excludeClients ? parseClientList(options.excludeClients).filter((c) => c !== 'any') : [];
  const resolveFor = options.resolveFor ? normalizeClientName(options.resolveFor) : null;

  const unavailableSet = new Set([...metaAvail.unavailable, ...optExcluded]);
  let effectiveAvailable;
  if (optAvailable && optAvailable.length > 0) {
    effectiveAvailable = optAvailable.filter((c) => !unavailableSet.has(c));
  } else if (metaAvail.available.length > 0) {
    effectiveAvailable = metaAvail.available.filter((c) => !unavailableSet.has(c));
  } else {
    effectiveAvailable = ALL_CLIENTS.filter((c) => !unavailableSet.has(c));
  }
  const effectiveAvailableSet = new Set(effectiveAvailable);
  for (const c of ALL_CLIENTS) {
    if (!effectiveAvailableSet.has(c)) unavailableSet.add(c);
  }
  const unavailable = ALL_CLIENTS.filter((c) => unavailableSet.has(c));

  const fallbackOrder = [
    ...metaAvail.fallback.filter((c) => effectiveAvailableSet.has(c)),
    ...effectiveAvailable.filter((c) => !metaAvail.fallback.includes(c)),
  ];

  // Parse step-level routing metadata & guard against single-client lock-in
  const stepLines = extractNextStepsLines(raw);
  const resolvedSteps = [];
  for (const line of stepLines) {
    const meta = parseBracketMeta(line);
    const hasHardPin = Boolean(meta && meta['hard-pin']);
    if (!hasHardPin && EXCLUSIVE_LOCK_RE.test(line)) {
      errors.push(`EXCLUSIVE_CLIENT_LOCK: "${line.slice(0, 80)}" pins one client without [hard-pin: ...] or fallback`);
    }
    if (hasHardPin) {
      const pinned = normalizeClientName(meta['hard-pin']);
      if (!meta.reason) warnings.push(`HARD_PIN_MISSING_REASON: ${line.slice(0, 80)}`);
      if (!meta['if-unavailable']) warnings.push(`HARD_PIN_MISSING_FALLBACK: ${line.slice(0, 80)}`);
      const availableForStep = pinned && effectiveAvailableSet.has(pinned);
      resolvedSteps.push({
        line,
        role: meta.role || null,
        assigned: availableForStep ? pinned : (resolveFor || fallbackOrder[0] || null),
        pinned,
        status: availableForStep ? 'assigned-pinned' : 'blocked-pinned-unavailable',
      });
      continue;
    }

    const preferred = meta?.preferred ? normalizeClientName(meta.preferred) : null;
    const stepFallback = meta?.fallback ? parseClientList(meta.fallback) : [];
    let assigned = null;
    if (resolveFor && resolveFor !== 'any' && effectiveAvailableSet.has(resolveFor)) {
      assigned = resolveFor;
    } else if (preferred && preferred !== 'any' && effectiveAvailableSet.has(preferred)) {
      assigned = preferred;
    } else {
      assigned = stepFallback.find((c) => c === 'any' || effectiveAvailableSet.has(c)) || fallbackOrder[0] || null;
      if (assigned === 'any') assigned = resolveFor || fallbackOrder[0] || null;
    }
    resolvedSteps.push({
      line,
      role: meta?.role || null,
      preferred,
      fallback: stepFallback,
      assigned,
      status: assigned ? 'ready' : 'no-client-available',
    });
  }

  return {
    ok: errors.length === 0,
    lineCount: lines.length,
    errors,
    warnings,
    coldStart,
    availability: {
      declared: metaAvail.declared,
      available: effectiveAvailable,
      unavailable,
      fallbackOrder,
    },
    resolvedSteps,
  };
}

function printHelp() {
  console.log([
    'validate-handoff.mjs — Deterministic validator for .agent-handoff.md checkpoints',
    '',
    'Usage:',
    '  node tools/validate-handoff.mjs <file> [options]',
    '',
    'Options:',
    '  --json                    Emit JSON result',
    '  --available-clients <csv> Comma-separated available clients (codex,cursor,antigravity)',
    '  --exclude-clients <csv>   Comma-separated unavailable clients to exclude',
    '  --resolve-for <client>    Resolve takeover assignments for the active client',
    '  --strict-cold-start       Fail when runnable command is missing or placeholders remain',
    '  --allow-machine-paths     Skip personal/machine path leak checks',
    '  -h, --help                Show this help text',
  ].join('\n'));
}

function parseCliArgs(argv) {
  const opts = { file: null, json: false, help: false, strictColdStart: false, allowMachinePaths: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h' || a === '--help') opts.help = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--strict-cold-start') opts.strictColdStart = true;
    else if (a === '--allow-machine-paths') opts.allowMachinePaths = true;
    else if (a === '--available-clients' && argv[i + 1]) opts.availableClients = argv[++i];
    else if (a === '--exclude-clients' && argv[i + 1]) opts.excludeClients = argv[++i];
    else if (a === '--resolve-for' && argv[i + 1]) opts.resolveFor = argv[++i];
    else if (!a.startsWith('--') && !opts.file) opts.file = a;
  }
  return opts;
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isCli) {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    process.exit(0);
  }
  if (!opts.file) {
    printHelp();
    process.exit(2);
  }
  const abs = path.resolve(opts.file);
  if (!fs.existsSync(abs)) {
    const err = { ok: false, errors: [`FILE_NOT_FOUND: ${abs}`] };
    console.error(opts.json ? JSON.stringify(err, null, 2) : `FAIL: FILE_NOT_FOUND: ${abs}`);
    process.exit(1);
  }
  const result = validateHandoffText(fs.readFileSync(abs, 'utf8'), {
    availableClients: opts.availableClients,
    excludeClients: opts.excludeClients,
    resolveFor: opts.resolveFor,
    strictColdStart: opts.strictColdStart,
    allowMachinePaths: opts.allowMachinePaths,
  });
  if (opts.json) {
    console.log(JSON.stringify(result, null, 2));
  } else if (result.ok) {
    console.log(`PASS (${result.lineCount} lines) available=[${result.availability.available.join(',')}] warnings=${result.warnings.length}`);
    for (const w of result.warnings) console.log(`- WARN: ${w}`);
  } else {
    console.log(`FAIL (${result.lineCount} lines)`);
    for (const e of result.errors) console.log(`- ${e}`);
    for (const w of result.warnings) console.log(`- WARN: ${w}`);
  }
  process.exit(result.ok ? 0 : 1);
}
