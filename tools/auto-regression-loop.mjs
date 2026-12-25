#!/usr/bin/env node
// Closed-loop regression drafter + human-collaboration detector.
// Layer 1: Git repair commits (>= 2), Git hunk-overlap hotspots (>= 3),
//          and chat dissatisfaction/target-repeat loops (> 2).
// Layer 2: Optional --judge-cmd micro-judge hook for ambiguous cases.
// Zero external dependencies.

if (!process.env.UV_THREADPOOL_SIZE) {
  process.env.UV_THREADPOOL_SIZE = '16';
}

import { execFile, execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { catalog } from './codex-regression/catalog.mjs';
import { fastGitLogNameOnly } from './fast-git.mjs';
import { loadCodexSessionsForRepo } from './telemetry-store.mjs';

const execFileAsync = promisify(execFile);

const CATALOG_IDS = new Set(catalog.map(([id]) => id));
const CATALOG_LABELS = new Map(catalog.map(([id, label]) => [id, label]));

const SECRET_RULES = [
  /\bsk-[A-Za-z0-9_-]{20,}\b/g,
  /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g,
  /\bAQ\.Ab[A-Za-z0-9_-]{16,}\b/g,
  /\bBearer\s+[A-Za-z0-9._-]{16,}\b/gi,
  /\bAGENTMEMORY_SECRET\s*[:=]\s*["']?[0-9a-f]{16,}["']?/gi,
];

const ANY_SECRET_RE = /(?:\bsk-[A-Za-z0-9_-]{20,}\b|\bgh[pousr]_[A-Za-z0-9]{20,}\b|\bAQ\.Ab[A-Za-z0-9_-]{16,}\b|\bBearer\s+[A-Za-z0-9._-]{16,}\b|\bAGENTMEMORY_SECRET\s*[:=]\s*["']?[0-9a-f]{16,}["']?)/i;

export function redactSecrets(text) {
  const s = String(text ?? '');
  if (!ANY_SECRET_RE.test(s)) return s;
  let out = s;
  for (const re of SECRET_RULES) {
    re.lastIndex = 0;
    out = out.replace(re, '[REDACTED]');
  }
  return out;
}

const REPAIR_COMMIT_RE = /^(?:revert\b|fix(?:\([^)]*\))?!?:|hotfix\b|bugfix\b)/i;

// Strong dissatisfaction / failure / rejection cues (VN + EN, natural phrasing)
const DISSATISFACTION_RE = /(?:still\s+broken|still\s+wrong|still\s+ugly|still\s+failing|still\s+feels?\s+off|feels?\s+(?:a\s+bit\s+)?(?:cramped|off|wrong|cluttered)|not\s+quite|another\s+direction|fix\s+again|try\s+again|looks?\s+bad|ugly|don'?t\s+like|not\s+right|throws?\b|cannot\s+read\s+properties)/i;

// Neutral edit cues (only count toward a loop if backed by dissatisfaction OR repeated same target)
const NEUTRAL_EDIT_RE = /(?:tweak|adjust|redo\b|revert\b|rework\b|revise\b|reorder\b)/i;

const TOPIC_BUCKETS = [
  { id: 'ui_visual', re: /(?:webpage|homepage|interface|layout|whitespace|ui\b|ux\b|color|font|typography|style|design|theme|header|hero|button|banner|css|tailwind|visual|aesthetic|palette|cramped|hierarchy|brand)/i },
  { id: 'layout_responsive', re: /(?:layout|responsive|mobile|narrow|overflow|clipped|scroll|alignment|grid|flex)/i },
  { id: 'auth_access', re: /(?:login|auth|token|oauth|cookie|session|401|403|permission|credential|api\s*key|captcha|mfa|quota)/i },
  { id: 'api_contract', re: /(?:api\b|contract|schema|endpoint|payload|json|500|502|504|404|timeout|request|response|cors|fetch|status\s*code)/i },
  { id: 'data_persist', re: /(?:save|persist|reload|reopen|database|db\b|sqlite|cache|state|sync|duplicate)/i },
  { id: 'export_media', re: /(?:video|audio|media|mp4|play|seek|export|download|pdf|docx|slide|pptx|image|render|glyph)/i },
  { id: 'biz_rule', re: /(?:accounting|discount|tax|vat\b|formula|policy|business\s+rule|recalculate)/i },
  { id: 'build_test', re: /(?:test|unit\s*test|build|compile|crash|exception|traceback|syntax|typeerror|referenceerror|throws|checkout|npm\s+run|pytest|jest|lint)/i },
  { id: 'workflow_config', re: /(?:config|env|mcp|hook|plugin|skill|rule|handoff|worktree|branch|git\s+push|path)/i },
];

const TECHNICAL_DEFECT_RE = /(?:crash|exception|traceback|error\b|fail|failed|timeout|404|500|502|504|401|403|null|undefined|nan\b|typeerror|referenceerror|syntaxerror|throws?\b|cannot\s+read\s+properties|freeze|revert|hotfix|bugfix|data\s+loss|clipped|overflow|duplicate|broken|regression|mismatch|contract|schema)/i;

const HUMAN_GAP_RULES = [
  {
    gapType: 'subjective_aesthetic_design',
    re: /(?:looks?\s+bad|ugly|don'?t\s+like\s+(?:the\s+)?(?:look|design|style|ui|color)|cramped|visual\s+hierarchy|palette|feels?\s+off|aesthetic|brand|another\s+direction|vibe|feel)/i,
    askUser: [
      'Share 1-2 screenshots or reference URLs matching the visual direction you want.',
      'Confirm 3 quick choices: color palette (light/dark, accent), density (minimal/detailed), and font/style.',
      'Or ask the agent for 2-3 short mockup options to pick from before continuing implementation.',
    ],
  },
  {
    gapType: 'missing_external_access_or_credential',
    re: /(?:login|credential|token|api\s*key|oauth|captcha|mfa|2fa|permission\s+denied|401|403|quota|subscription|payment)/i,
    askUser: [
      'Authenticate directly on the target provider or client (the agent never bypasses CAPTCHAs, MFA, or copies credentials).',
      'If an account/subscription is paused, specify an alternate client or account for handoff.',
    ],
  },
  {
    gapType: 'missing_domain_data_or_repro',
    re: /(?:can'?t\s+reproduce|no\s+log|sample\s+data|real\s+env|production\s+only)/i,
    askUser: [
      'Provide a sanitized input sample or a log/screenshot captured when the failure occurred.',
      'Specify the exact environment (Windows/WSL/browser, runtime version) and minimal reproduction steps.',
    ],
  },
  {
    gapType: 'ambiguous_requirements_or_tradeoff',
    re: /(?:trade-?off|ambiguous|unclear|not\s+what\s+i\s+meant|expected\s+different|accounting|discount|tax|vat\b|formula)/i,
    askUser: [
      'Restate the 4-line DoD (Goal / Scope / Done when / Out of scope).',
      'Share 1-2 golden input -> expected output examples or the exact rule/formula for tests.',
    ],
  },
];

const STOP_WORDS = new Set([
  'fix', 'edit', 'update', 'change', 'make', 'page', 'help', 'please',
  'the', 'and', 'for', 'this', 'that', 'with',
]);

function contentTokens(text) {
  return new Set(
    String(text || '')
      .toLowerCase()
      .split(/[^\p{L}\p{N}_]+/u)
      .filter((t) => t.length >= 3 && !STOP_WORDS.has(t))
  );
}

function avgPairwiseJaccard(texts) {
  if (texts.length < 2) return 0;
  const sets = texts.map(contentTokens);
  let sum = 0;
  let pairs = 0;
  for (let i = 0; i < sets.length; i++) {
    for (let j = i + 1; j < sets.length; j++) {
      const a = sets[i];
      const b = sets[j];
      if (a.size === 0 && b.size === 0) continue;
      let inter = 0;
      for (const tok of a) if (b.has(tok)) inter++;
      const union = a.size + b.size - inter;
      sum += union > 0 ? inter / union : 0;
      pairs++;
    }
  }
  return pairs > 0 ? sum / pairs : 0;
}

function inferTopicBucket(text) {
  for (const b of TOPIC_BUCKETS) {
    if (b.re.test(text)) return b.id;
  }
  return 'general';
}

function inferFailureBucket(subject, files = []) {
  const hay = `${subject} ${files.join(' ')}`;
  if (/revert/i.test(subject)) return 'revert';
  if (/(?:auth|login|token|oauth|401|403|perm)/i.test(hay)) return 'auth';
  if (/(?:persist|save|reload|db|sqlite|storage|cache)/i.test(hay)) return 'persist';
  if (/(?:contract|schema|types|interface|api|500|504|404|timeout)/i.test(hay)) return 'contract';
  if (/(?:layout|css|ui|style|responsive|mobile|clip)/i.test(hay)) return 'layout';
  if (/(?:video|audio|media|export|pdf|slide|render)/i.test(hay)) return 'export_media';
  if (/(?:retry|duplicate|race|lock|worktree)/i.test(hay)) return 'retry';
  if (/(?:path|cwd|env|config|hook|mcp)/i.test(hay)) return 'config_path';
  if (/(?:test|spec|build|lint)/i.test(hay)) return 'build_test';
  return 'logic';
}

function extractCommitScope(subject) {
  const m = /^(?:fix|revert|hotfix|bugfix)\(([^)]+)\)/i.exec(subject.trim());
  if (m) return m[1].trim().toLowerCase();
  const rev = /^revert\s+["']?(?:fix|feat|refactor)?(?:\(([^)]+)\))?/i.exec(subject.trim());
  if (rev && rev[1]) return rev[1].trim().toLowerCase();
  return null;
}

function mapToCatalogId(bucket, text) {
  if (bucket === 'auth' || /\b(?:401|403|permission|unauthorized)\b/i.test(text)) return 'permissions';
  if (bucket === 'persist' || /(?:persist|reload|reopen|data\s+loss)/i.test(text)) return 'persist';
  if (bucket === 'contract' || /(?:contract|schema|payload|api)/i.test(text)) return 'contract';
  if (bucket === 'layout' || /(?:layout|clipped|responsive|narrow)/i.test(text)) return 'layout';
  if (bucket === 'export_media' || /(?:video|seek|media|pdf|export)/i.test(text)) return /video|seek|media/i.test(text) ? 'media' : 'export';
  if (bucket === 'retry' || /(?:retry|duplicate)/i.test(text)) return 'retry';
  if (bucket === 'config_path' || /(?:config|path)/i.test(text)) return /path/i.test(text) ? 'path' : 'config';
  if (/(?:timeout|500|504|error|fail)/i.test(text)) return 'failure';
  return CATALOG_IDS.has('regression') ? 'regression' : 'failure';
}

function buildTestStub(caseId, catalogId, scopeKey) {
  const safeId = caseId.replace(/[^a-zA-Z0-9_-]/g, '-');
  return [
    `import test from 'node:test';`,
    `import assert from 'node:assert/strict';`,
    ``,
    `// Draft regression case (${safeId} -> catalog: ${catalogId}, scope: ${scopeKey})`,
    `test('regression: ${safeId} fails before fix and passes after', () => {`,
    `  // TODO: replace with minimal reproduction using sanitized mock data`,
    `  assert.fail('Reproduction case not yet implemented for ${safeId}');`,
    `});`,
    ``,
    `test('control: ${safeId} keeps neighbor behavior intact', () => {`,
    `  // TODO: verify nearby control case remains PASS`,
    `  assert.ok(true);`,
    `});`,
  ].join('\n');
}

function parseHunkHotspotsFromDiff(raw, { minHunkRepeat = 3, coveredFiles = new Set(), allowedCommitHashes = null } = {}) {
  const bandMap = new Map(); // file::band -> { file, band, commits: Map<hash, {hash,date,subject}> }
  const blocks = raw.split('===COMMIT===\n').map((b) => b.trim()).filter(Boolean);
  for (const block of blocks) {
    const lines = block.split(/\r?\n/);
    if (lines.length < 3) continue;
    const hash = lines[0].slice(0, 8);
    if (allowedCommitHashes && !allowedCommitHashes.has(hash)) continue;
    const date = lines[1];
    const subject = redactSecrets(lines[2]);
    let curFile = null;
    for (let i = 3; i < lines.length; i++) {
      const line = lines[i];
      if (line.startsWith('+++ b/')) {
        curFile = line.slice(6).trim();
        continue;
      }
      if (curFile && line.startsWith('@@ ')) {
        const m = /\+(\d+)/.exec(line);
        if (!m) continue;
        const startLine = Number(m[1]);
        const band = Math.floor(startLine / 15);
        const key = `${curFile}::${band}`;
        if (!bandMap.has(key)) bandMap.set(key, { file: curFile, band, commits: new Map() });
        bandMap.get(key).commits.set(hash, { hash, date, subject });
      }
    }
  }

  const hotspots = [];
  const seenFiles = new Set();
  for (const entry of bandMap.values()) {
    if (coveredFiles.has(entry.file) || seenFiles.has(entry.file)) continue;
    if (entry.commits.size >= minHunkRepeat) {
      seenFiles.add(entry.file);
      const commits = [...entry.commits.values()];
      const scopeKey = entry.file.includes('/') ? entry.file.split('/')[0] : entry.file;
      const lineStart = entry.band * 15;
      hotspots.push({
        source: 'git',
        matchType: 'hunk_overlap',
        scopeKey,
        failureBucket: 'hunk_churn',
        lineBand: `${lineStart}-${lineStart + 14}`,
        count: commits.length,
        files: [entry.file],
        commits,
        sampleText: commits.map((c) => c.subject).join(' | '),
      });
    }
  }
  hotspots.sort((a, b) => b.count - a.count);
  return { available: true, hotspots };
}

function computeHunkArgs({ days, maxCommits, candidateFiles, oldestFullHash, truncatedWindow }) {
  const canScope = Array.isArray(candidateFiles)
    && candidateFiles.length > 0
    && candidateFiles.length <= 200
    && candidateFiles.every((f) => !f.startsWith(':') && !f.startsWith('"'));

  const args = ['log'];
  if (truncatedWindow && oldestFullHash && canScope) {
    args.push(`--since=${days} days ago`, '-U0', '--format====COMMIT===%n%H%n%aI%n%s', `${oldestFullHash}~1..HEAD`);
  } else {
    args.push('-n', String(maxCommits), `--since=${days} days ago`, '-U0', '--format====COMMIT===%n%H%n%aI%n%s');
  }
  if (canScope) {
    args.push('--', ...candidateFiles);
  }
  return { args, canScope };
}

function computeHunkCandidates(commits, hunkWindow, minHunkRepeat, coveredFiles) {
  const windowCommits = commits.slice(0, hunkWindow);
  const fileCommitCounts = new Map();
  for (const c of windowCommits) {
    const seen = new Set(c.files);
    for (const f of seen) {
      if (coveredFiles.has(f)) continue;
      fileCommitCounts.set(f, (fileCommitCounts.get(f) || 0) + 1);
    }
  }
  const candidateFiles = [];
  for (const [file, cnt] of fileCommitCounts) {
    if (cnt >= minHunkRepeat) candidateFiles.push(file);
  }
  const truncatedWindow = commits.length >= hunkWindow;
  const oldestFullHash = truncatedWindow ? windowCommits[windowCommits.length - 1]?.fullHash || null : null;
  const allowedCommitHashes = truncatedWindow ? new Set(windowCommits.map((c) => c.hash)) : null;
  return { candidateFiles, truncatedWindow, oldestFullHash, allowedCommitHashes };
}

function clusterCommitsForFailures(commits, { minRepeat = 2 } = {}) {
  const repairCommits = commits.filter((c) => REPAIR_COMMIT_RE.test(c.subject));
  const byScopeBucket = new Map();
  const byFile = new Map();

  for (const c of repairCommits) {
    const bucket = inferFailureBucket(c.subject, c.files);
    const firstFileDir = c.files[0]?.includes('/') ? c.files[0].split('/')[0] : (c.files[0] || 'root');
    const scopeKey = extractCommitScope(c.subject) || firstFileDir;
    const sbKey = `${scopeKey}::${bucket}`;
    if (!byScopeBucket.has(sbKey)) {
      byScopeBucket.set(sbKey, { scopeKey, failureBucket: bucket, commits: [], files: new Set() });
    }
    const grp = byScopeBucket.get(sbKey);
    grp.commits.push({ hash: c.hash, date: c.date, subject: c.subject });
    for (const f of c.files) grp.files.add(f);

    for (const f of c.files) {
      if (!byFile.has(f)) byFile.set(f, { file: f, commits: [], buckets: new Set() });
      const fg = byFile.get(f);
      fg.commits.push({ hash: c.hash, date: c.date, subject: c.subject });
      fg.buckets.add(bucket);
    }
  }

  const clusters = [];
  const coveredCommitHashes = new Set();
  const coveredFiles = new Set();

  for (const grp of byScopeBucket.values()) {
    if (grp.commits.length >= minRepeat) {
      for (const c of grp.commits) coveredCommitHashes.add(c.hash);
      for (const f of grp.files) coveredFiles.add(f);
      clusters.push({
        source: 'git',
        matchType: 'scope_and_bucket',
        scopeKey: grp.scopeKey,
        failureBucket: grp.failureBucket,
        count: grp.commits.length,
        files: [...grp.files],
        commits: grp.commits,
        sampleText: grp.commits.map((c) => c.subject).join(' | '),
      });
    }
  }

  for (const fg of byFile.values()) {
    if (fg.commits.length < minRepeat) continue;
    const hasUncovered = fg.commits.some((c) => !coveredCommitHashes.has(c.hash));
    if (!hasUncovered) continue;
    coveredFiles.add(fg.file);
    const scopeKey = fg.file.includes('/') ? fg.file.split('/')[0] : fg.file;
    const failureBucket = [...fg.buckets][0] || 'logic';
    clusters.push({
      source: 'git',
      matchType: 'repeated_file',
      scopeKey,
      failureBucket,
      count: fg.commits.length,
      files: [fg.file],
      commits: fg.commits,
      sampleText: fg.commits.map((c) => c.subject).join(' | '),
    });
  }

  return { repairCommits, clusters, coveredFiles };
}

function parseNameOnlyLog(raw) {
  const blocks = raw.split('===COMMIT===\n').map((b) => b.trim()).filter(Boolean);
  const commits = [];
  for (const block of blocks) {
    const lines = block.split(/\r?\n/);
    if (lines.length < 3) continue;
    const [fullHash, date, subject, ...rest] = lines;
    const files = rest.map((f) => f.trim()).filter(Boolean);
    commits.push({
      fullHash,
      hash: fullHash.slice(0, 8),
      date,
      subject: redactSecrets(subject),
      files,
    });
  }
  return commits;
}

export function scanGitHunkHotspots(
  repoPath,
  {
    days = 30,
    maxCommits = 80,
    minHunkRepeat = 3,
    coveredFiles = new Set(),
    candidateFiles = null,
    allowedCommitHashes = null,
    oldestFullHash = null,
    truncatedWindow = false,
  } = {}
) {
  const abs = path.resolve(repoPath);
  if (!fs.existsSync(abs)) return { available: false, hotspots: [] };
  if (Array.isArray(candidateFiles) && candidateFiles.length === 0) {
    return { available: true, hotspots: [] };
  }

  // When called standalone without precomputed candidates, run cheap name-only pass first
  let effCandidates = candidateFiles;
  let effAllowed = allowedCommitHashes;
  let effOldest = oldestFullHash;
  let effTruncated = truncatedWindow;
  if (effCandidates === null) {
    try {
      const nameRaw = execFileSync(
        'git',
        ['-C', abs, 'log', '-n', String(maxCommits), `--since=${days} days ago`, '--name-only', '--format====COMMIT===%n%H%n%aI%n%s'],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 16 * 1024 * 1024 }
      );
      const pre = computeHunkCandidates(parseNameOnlyLog(nameRaw), maxCommits, minHunkRepeat, coveredFiles);
      if (pre.candidateFiles.length === 0) return { available: true, hotspots: [] };
      effCandidates = pre.candidateFiles;
      effAllowed = pre.allowedCommitHashes;
      effOldest = pre.oldestFullHash;
      effTruncated = pre.truncatedWindow;
    } catch {
      return { available: false, hotspots: [] };
    }
  }

  const { args } = computeHunkArgs({
    days,
    maxCommits,
    candidateFiles: effCandidates,
    oldestFullHash: effOldest,
    truncatedWindow: effTruncated,
  });

  let raw = '';
  try {
    raw = execFileSync('git', ['-C', abs, ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 16 * 1024 * 1024,
    });
  } catch {
    // Fallback if oldestFullHash~1 is invalid (root commit)
    try {
      const fallbackArgs = ['log', '-n', String(maxCommits), `--since=${days} days ago`, '-U0', '--format====COMMIT===%n%H%n%aI%n%s'];
      if (Array.isArray(effCandidates) && effCandidates.length > 0 && effCandidates.length <= 200) {
        fallbackArgs.push('--', ...effCandidates);
      }
      raw = execFileSync('git', ['-C', abs, ...fallbackArgs], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
        maxBuffer: 16 * 1024 * 1024,
      });
    } catch {
      return { available: false, hotspots: [] };
    }
  }
  return parseHunkHotspotsFromDiff(raw, { minHunkRepeat, coveredFiles, allowedCommitHashes: effAllowed });
}

async function scanGitHunkHotspotsAsync(
  repoPath,
  {
    days = 30,
    maxCommits = 80,
    minHunkRepeat = 3,
    coveredFiles = new Set(),
    candidateFiles = null,
    allowedCommitHashes = null,
    oldestFullHash = null,
    truncatedWindow = false,
  } = {}
) {
  const abs = path.resolve(repoPath);
  if (Array.isArray(candidateFiles) && candidateFiles.length === 0) {
    return { available: true, hotspots: [] };
  }
  const { args } = computeHunkArgs({
    days,
    maxCommits,
    candidateFiles,
    oldestFullHash,
    truncatedWindow,
  });
  let raw = '';
  try {
    const r = await execFileAsync('git', ['-C', abs, ...args], {
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
    });
    raw = r.stdout;
  } catch {
    try {
      const fallbackArgs = ['log', '-n', String(maxCommits), `--since=${days} days ago`, '-U0', '--format====COMMIT===%n%H%n%aI%n%s'];
      if (Array.isArray(candidateFiles) && candidateFiles.length > 0 && candidateFiles.length <= 200) {
        fallbackArgs.push('--', ...candidateFiles);
      }
      const r = await execFileAsync('git', ['-C', abs, ...fallbackArgs], {
        encoding: 'utf8',
        maxBuffer: 16 * 1024 * 1024,
      });
      raw = r.stdout;
    } catch {
      return { available: false, hotspots: [] };
    }
  }
  return parseHunkHotspotsFromDiff(raw, { minHunkRepeat, coveredFiles, allowedCommitHashes });
}

export function scanGitRepeatedFailures(repoPath, { days = 30, maxCommits = 120, minRepeat = 2, minHunkRepeat = 3 } = {}) {
  const abs = path.resolve(repoPath);
  if (!fs.existsSync(abs)) {
    return { available: false, reason: 'REPO_NOT_FOUND', commitsScanned: 0, repairCommits: 0, clusters: [] };
  }

  let raw = '';
  try {
    raw = execFileSync(
      'git',
      ['-C', abs, 'log', '-n', String(maxCommits), `--since=${days} days ago`, '--name-only', '--format====COMMIT===%n%H%n%aI%n%s'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 16 * 1024 * 1024 }
    );
  } catch (err) {
    const stderr = String(err?.stderr || '');
    const reason = /not a git repository/i.test(stderr) ? 'NOT_A_GIT_REPO' : 'GIT_LOG_FAILED';
    return { available: false, reason, commitsScanned: 0, repairCommits: 0, clusters: [] };
  }

  const commits = parseNameOnlyLog(raw);
  const { repairCommits, clusters, coveredFiles } = clusterCommitsForFailures(commits, { minRepeat });
  const hunkWindow = Math.min(80, maxCommits);
  const pre = computeHunkCandidates(commits, hunkWindow, minHunkRepeat, coveredFiles);
  const hunkRes = scanGitHunkHotspots(abs, {
    days,
    maxCommits: hunkWindow,
    minHunkRepeat,
    coveredFiles,
    candidateFiles: pre.candidateFiles,
    allowedCommitHashes: pre.allowedCommitHashes,
    oldestFullHash: pre.oldestFullHash,
    truncatedWindow: pre.truncatedWindow,
  });
  for (const hs of hunkRes.hotspots) {
    clusters.push(hs);
  }

  clusters.sort((a, b) => b.count - a.count);
  return {
    available: true,
    commitsScanned: commits.length,
    repairCommits: repairCommits.length,
    hunkHotspots: hunkRes.hotspots.length,
    clusters,
  };
}

export async function scanGitRepeatedFailuresAsync(repoPath, { days = 30, maxCommits = 120, minRepeat = 2, minHunkRepeat = 3 } = {}) {
  const abs = path.resolve(repoPath);
  if (!fs.existsSync(abs)) {
    return { available: false, reason: 'REPO_NOT_FOUND', commitsScanned: 0, repairCommits: 0, clusters: [] };
  }

  const disableFastGit = process.env.AGENT_DISABLE_FAST_GIT === '1';
  const fast = disableFastGit ? null : await fastGitLogNameOnly(abs, { sinceDays: days, maxCommits });
  let commits;
  if (fast) {
    commits = fast.commits.map((c) => ({
      fullHash: c.fullHash,
      hash: c.hash,
      date: c.date,
      subject: redactSecrets(c.subject),
      files: c.files,
    }));
  } else {
    try {
      const r = await execFileAsync(
        'git',
        ['-C', abs, 'log', '-n', String(maxCommits), `--since=${days} days ago`, '--name-only', '--format====COMMIT===%n%H%n%aI%n%s'],
        { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }
      );
      commits = parseNameOnlyLog(r.stdout);
    } catch (err) {
      const stderr = String(err?.stderr || '');
      const reason = /not a git repository/i.test(stderr) ? 'NOT_A_GIT_REPO' : 'GIT_LOG_FAILED';
      return { available: false, reason, commitsScanned: 0, repairCommits: 0, clusters: [] };
    }
  }

  const { repairCommits, clusters, coveredFiles } = clusterCommitsForFailures(commits, { minRepeat });
  const hunkWindow = Math.min(80, maxCommits);
  const pre = computeHunkCandidates(commits, hunkWindow, minHunkRepeat, coveredFiles);
  const hunkRes = await scanGitHunkHotspotsAsync(abs, {
    days,
    maxCommits: hunkWindow,
    minHunkRepeat,
    coveredFiles,
    candidateFiles: pre.candidateFiles,
    allowedCommitHashes: pre.allowedCommitHashes,
    oldestFullHash: pre.oldestFullHash,
    truncatedWindow: pre.truncatedWindow,
  });
  for (const hs of hunkRes.hotspots) {
    clusters.push(hs);
  }

  clusters.sort((a, b) => b.count - a.count);
  return {
    available: true,
    commitsScanned: commits.length,
    repairCommits: repairCommits.length,
    hunkHotspots: hunkRes.hotspots.length,
    clusters,
  };
}

export function scanChatRevisionLoops(messages = [], { minRevisionsExclusive = 2 } = {}) {
  if (!Array.isArray(messages) || messages.length === 0) {
    return { messagesScanned: 0, revisionMessages: 0, clusters: [] };
  }

  const userMsgs = messages
    .filter((m) => m && m.role === 'user' && typeof m.text === 'string' && m.text.trim())
    .map((m) => ({
      threadId: m.threadId || 'default-thread',
      timestamp: m.timestamp || '',
      text: redactSecrets(m.text.trim()),
    }))
    .sort((a, b) => (Date.parse(a.timestamp) || 0) - (Date.parse(b.timestamp) || 0));

  const byThreadTopic = new Map();
  let revisionMessages = 0;

  for (const msg of userMsgs) {
    const isDissatisfied = DISSATISFACTION_RE.test(msg.text);
    const isNeutralEdit = NEUTRAL_EDIT_RE.test(msg.text);
    if (!isDissatisfied && !isNeutralEdit) continue;
    revisionMessages++;
    const topicBucket = inferTopicBucket(msg.text);
    const key = `${msg.threadId}::${topicBucket}`;
    if (!byThreadTopic.has(key)) {
      byThreadTopic.set(key, {
        source: 'chat',
        threadId: msg.threadId,
        scopeKey: topicBucket,
        failureBucket: topicBucket,
        messages: [],
        dissatisfiedCount: 0,
      });
    }
    const grp = byThreadTopic.get(key);
    if (isDissatisfied) grp.dissatisfiedCount++;
    grp.messages.push({
      timestamp: msg.timestamp,
      text: msg.text.slice(0, 300),
      isDissatisfied,
    });
  }

  const clusters = [];
  for (const grp of byThreadTopic.values()) {
    if (grp.messages.length <= minRevisionsExclusive) continue;
    // Anti-FP gate: require >= 2 dissatisfaction cues OR repeated same target (Jaccard >= 0.25)
    const jaccard = avgPairwiseJaccard(grp.messages.map((m) => m.text));
    if (grp.dissatisfiedCount < 2 && jaccard < 0.25) continue;

    clusters.push({
      source: 'chat',
      matchType: 'repeated_user_revisions',
      threadId: grp.threadId,
      scopeKey: grp.scopeKey,
      failureBucket: grp.failureBucket,
      count: grp.messages.length,
      revisionCount: grp.messages.length,
      dissatisfiedCount: grp.dissatisfiedCount,
      targetOverlap: Number(jaccard.toFixed(3)),
      files: [],
      commits: [],
      messages: grp.messages.map(({ timestamp, text }) => ({ timestamp, text })),
      sampleText: grp.messages.map((m) => m.text).join(' | '),
    });
  }

  clusters.sort((a, b) => b.count - a.count);
  return {
    messagesScanned: userMsgs.length,
    revisionMessages,
    clusters,
  };
}

export function classifyRecurringSignal(signal) {
  const sampleText = redactSecrets(signal.sampleText || '');
  const humanGaps = [];
  for (const rule of HUMAN_GAP_RULES) {
    if (signal.source === 'git' && rule.gapType === 'missing_external_access_or_credential') {
      if (!/(?:captcha|mfa|2fa|subscription|payment)/i.test(sampleText)) continue;
    }
    if (rule.re.test(sampleText)) {
      humanGaps.push({ gapType: rule.gapType, askUser: rule.askUser });
    }
  }

  const hasPureAestheticComplaint = humanGaps.some((g) => g.gapType === 'subjective_aesthetic_design');
  const hasTechnicalDefect = signal.source === 'git' || TECHNICAL_DEFECT_RE.test(sampleText);

  let classification;
  if (hasTechnicalDefect && humanGaps.length > 0) {
    classification = 'mixed';
  } else if (humanGaps.length > 0 && (!hasTechnicalDefect || hasPureAestheticComplaint)) {
    classification = 'human_collaboration_needed';
  } else {
    classification = 'agent_regression';
  }

  const confidence = (signal.source === 'git' || (signal.dissatisfiedCount ?? 0) >= 2) ? 'high' : 'medium';
  const catalogId = mapToCatalogId(signal.failureBucket, sampleText);
  const suggestedCaseId = `${signal.source}-${signal.scopeKey}-${signal.failureBucket}`.toLowerCase().replace(/[^a-z0-9-]+/g, '-').slice(0, 48);

  const judgePayload = {
    source: signal.source,
    scopeKey: signal.scopeKey,
    failureBucket: signal.failureBucket,
    count: signal.count,
    currentClassification: classification,
    samples: (signal.source === 'git'
      ? (signal.commits || []).slice(0, 4).map((c) => redactSecrets(c.subject))
      : (signal.messages || []).slice(0, 4).map((m) => redactSecrets(m.text.slice(0, 140)))),
  };

  const proposal = {
    source: signal.source,
    matchType: signal.matchType || null,
    scopeKey: signal.scopeKey,
    failureBucket: signal.failureBucket,
    lineBand: signal.lineBand || null,
    count: signal.count,
    classification,
    confidence,
    stopBlindRetry: classification === 'human_collaboration_needed' || classification === 'mixed',
    evidenceRefs: signal.source === 'git'
      ? (signal.commits || []).map((c) => `${c.hash}: ${redactSecrets(c.subject)}`)
      : (signal.messages || []).map((m) => `${m.timestamp || 'msg'}: ${redactSecrets(m.text.slice(0, 120))}`),
    files: signal.files || [],
    judgePayload,
  };

  if (classification === 'agent_regression' || classification === 'mixed') {
    proposal.regressionDraft = {
      suggestedCaseId,
      catalogId,
      catalogLabel: CATALOG_LABELS.get(catalogId) || catalogId,
      reproductionHint: `Reproduce the repeated failure (${signal.count} occurrences) in scope '${signal.scopeKey}' (${signal.failureBucket}) using sanitized mock data.`,
      controlCaseHint: `Add a nearby control case in '${signal.scopeKey}' that must remain PASS after the fix.`,
      checkMjsPayload: {
        cases: [
          {
            id: catalogId,
            target: 2,
            facts: {},
            evidence: {
              change: `<diff fixing ${signal.scopeKey}>`,
              test: { pass: false, ref: `<test command for ${suggestedCaseId}>` },
            },
          },
        ],
      },
      nodeTestStub: buildTestStub(suggestedCaseId, catalogId, signal.scopeKey),
    };
  }

  if (classification === 'human_collaboration_needed' || classification === 'mixed') {
    proposal.humanCollaboration = {
      primaryGapType: humanGaps[0].gapType,
      allGapTypes: humanGaps.map((g) => g.gapType),
      questionsForUser: [...new Set(humanGaps.flatMap((g) => g.askUser))],
      rationale: classification === 'human_collaboration_needed'
        ? 'Recurring issue lies outside deterministic agent verification or lacks user inputs; stop blind retries and avoid writing fake unit tests.'
        : 'Both a deterministic technical defect (needs regression test) and missing user inputs/decisions exist.',
    };
  }

  return proposal;
}

function applyMicroJudge(proposals, judgeCmd, { timeoutMs = 15000 } = {}) {
  if (!judgeCmd || !Array.isArray(proposals) || proposals.length === 0) return proposals;
  const validClasses = new Set(['agent_regression', 'human_collaboration_needed', 'mixed']);
  for (const p of proposals) {
    const res = spawnSync(judgeCmd, {
      shell: true,
      input: JSON.stringify(p.judgePayload),
      encoding: 'utf8',
      timeout: timeoutMs,
    });
    if (res.status !== 0 || !res.stdout) continue;
    try {
      const judged = JSON.parse(res.stdout.trim());
      if (judged && validClasses.has(judged.classification)) {
        p.classification = judged.classification;
        p.judgedBy = 'external_micro_judge';
        p.stopBlindRetry = p.classification === 'human_collaboration_needed' || p.classification === 'mixed';
        if (judged.reason) p.judgeReason = redactSecrets(String(judged.reason).slice(0, 240));
      }
    } catch {}
  }
  return proposals;
}

function loadMessagesFromFile(filePath) {
  const abs = path.resolve(filePath);
  const raw = JSON.parse(fs.readFileSync(abs, 'utf8'));
  if (Array.isArray(raw)) return raw;
  if (raw && Array.isArray(raw.messages)) return raw.messages;
  return [];
}

function finalizeRegressionReport(repoPath, days, gitRepeat, minHunkRepeat, userRevisions, gitResult, chatResult, readErrors, judgeCmd) {
  const allSignals = [...gitResult.clusters, ...chatResult.clusters];
  const proposals = applyMicroJudge(allSignals.map(classifyRecurringSignal), judgeCmd || null);
  return {
    generatedAt: new Date().toISOString(),
    repoPath,
    thresholds: { days, gitRepeat, minHunkRepeat, userRevisionsExclusive: userRevisions },
    git: {
      available: gitResult.available,
      reason: gitResult.reason || null,
      commitsScanned: gitResult.commitsScanned,
      repairCommits: gitResult.repairCommits,
      hunkHotspots: gitResult.hunkHotspots || 0,
      clusterCount: gitResult.clusters.length,
    },
    chat: {
      messagesScanned: chatResult.messagesScanned,
      revisionMessages: chatResult.revisionMessages,
      clusterCount: chatResult.clusters.length,
      readErrors,
    },
    summary: {
      totalProposals: proposals.length,
      agentRegressions: proposals.filter((p) => p.classification === 'agent_regression').length,
      humanCollaborationNeeded: proposals.filter((p) => p.classification === 'human_collaboration_needed').length,
      mixed: proposals.filter((p) => p.classification === 'mixed').length,
    },
    proposals,
  };
}

export async function analyzeRegressionLoopAsync(options = {}) {
  const repoPath = path.resolve(options.repoPath || '.');
  const days = Number.isFinite(options.days) ? options.days : 30;
  const gitRepeat = Number.isFinite(options.gitRepeat) ? options.gitRepeat : 2;
  const minHunkRepeat = Number.isFinite(options.minHunkRepeat) ? options.minHunkRepeat : 3;
  const userRevisions = Number.isFinite(options.userRevisions) ? options.userRevisions : 2;

  const gitResult = await scanGitRepeatedFailuresAsync(repoPath, { days, minRepeat: gitRepeat, minHunkRepeat });
  let messages = Array.isArray(options.messages) ? options.messages : [];
  let readErrors = [];

  if (options.chatFile) {
    messages = messages.concat(loadMessagesFromFile(options.chatFile));
  }
  if (options.includeSessionHistory) {
    const sh = loadCodexSessionsForRepo({
      repoPath,
      days,
      codexHome: options.codexHome || null,
      exclude: options.exclude || null,
      maxThreads: 15,
    });
    messages = messages.concat(sh.messages);
    readErrors = readErrors.concat(sh.readErrors);
  }

  const chatResult = scanChatRevisionLoops(messages, { minRevisionsExclusive: userRevisions });
  return finalizeRegressionReport(repoPath, days, gitRepeat, minHunkRepeat, userRevisions, gitResult, chatResult, readErrors, options.judgeCmd);
}

export function analyzeRegressionLoop(options = {}) {
  const repoPath = path.resolve(options.repoPath || '.');
  const days = Number.isFinite(options.days) ? options.days : 30;
  const gitRepeat = Number.isFinite(options.gitRepeat) ? options.gitRepeat : 2;
  const minHunkRepeat = Number.isFinite(options.minHunkRepeat) ? options.minHunkRepeat : 3;
  const userRevisions = Number.isFinite(options.userRevisions) ? options.userRevisions : 2;

  const gitResult = scanGitRepeatedFailures(repoPath, { days, minRepeat: gitRepeat, minHunkRepeat });
  let messages = Array.isArray(options.messages) ? options.messages : [];
  let readErrors = [];

  if (options.chatFile) {
    messages = messages.concat(loadMessagesFromFile(options.chatFile));
  }
  if (options.includeSessionHistory) {
    const sh = loadCodexSessionsForRepo({
      repoPath,
      days,
      codexHome: options.codexHome || null,
      exclude: options.exclude || null,
      maxThreads: 15,
    });
    messages = messages.concat(sh.messages);
    readErrors = readErrors.concat(sh.readErrors);
  }

  const chatResult = scanChatRevisionLoops(messages, { minRevisionsExclusive: userRevisions });
  return finalizeRegressionReport(repoPath, days, gitRepeat, minHunkRepeat, userRevisions, gitResult, chatResult, readErrors, options.judgeCmd);
}

export function formatProposalMarkdown(report) {
  const lines = [
    '# Regression Loop Closure & Human Collaboration Proposals',
    '',
    `- **Repo:** \`${report.repoPath}\``,
    `- **Generated at:** \`${report.generatedAt}\``,
    `- **Thresholds:** repeated git >= ${report.thresholds.gitRepeat} commits (${report.thresholds.days} days), hunk >= ${report.thresholds.minHunkRepeat} · chat revisions > ${report.thresholds.userRevisionsExclusive}`,
    `- **Summary:** ${report.summary.totalProposals} proposals (${report.summary.agentRegressions} \`agent_regression\`, ${report.summary.humanCollaborationNeeded} \`human_collaboration_needed\`, ${report.summary.mixed} \`mixed\`)`,
    '',
  ];

  if (report.proposals.length === 0) {
    lines.push('No repeated failures or revision loops crossed thresholds.');
    return lines.join('\n') + '\n';
  }

  for (let i = 0; i < report.proposals.length; i++) {
    const p = report.proposals[i];
    lines.push(`## ${i + 1}. [${p.classification}] \`${p.scopeKey}\` / \`${p.failureBucket}\` (${p.count}x — ${p.source}${p.matchType ? `:${p.matchType}` : ''})`);
    lines.push('');
    lines.push('**Evidence (redacted):**');
    for (const ref of p.evidenceRefs.slice(0, 6)) {
      lines.push(`- ${ref}`);
    }
    if (p.humanCollaboration) {
      lines.push('');
      lines.push(`**Human collaboration needed (\`${p.humanCollaboration.primaryGapType}\`):**`);
      lines.push(`- Rationale: ${p.humanCollaboration.rationale}`);
      for (const q of p.humanCollaboration.questionsForUser) {
        lines.push(`- [ ] ${q}`);
      }
    }
    if (p.regressionDraft) {
      lines.push('');
      lines.push(`**Regression test draft (\`${p.regressionDraft.suggestedCaseId}\` -> catalog \`${p.regressionDraft.catalogId}\`):**`);
      lines.push(`- ${p.regressionDraft.reproductionHint}`);
      lines.push(`- ${p.regressionDraft.controlCaseHint}`);
      lines.push('');
      lines.push('```js');
      lines.push(p.regressionDraft.nodeTestStub);
      lines.push('```');
    }
    lines.push('');
  }
  return lines.join('\n');
}

function parseCliArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') { opts.json = true; continue; }
    if (a === '--summary') { opts.summary = true; continue; }
    if (a === '--session-history') { opts.includeSessionHistory = true; continue; }
    if (!a.startsWith('--')) continue;
    const key = a.slice(2);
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

export async function runAutoRegressionCli(argv = []) {
  const opts = parseCliArgs(argv);
  const report = await analyzeRegressionLoopAsync({
    repoPath: opts.repo || '.',
    days: opts.days !== undefined ? Number(opts.days) : 30,
    gitRepeat: opts['git-repeat'] !== undefined ? Number(opts['git-repeat']) : 2,
    minHunkRepeat: opts['hunk-repeat'] !== undefined ? Number(opts['hunk-repeat']) : 3,
    userRevisions: opts['user-revisions'] !== undefined ? Number(opts['user-revisions']) : 2,
    chatFile: opts['chat-file'] || null,
    includeSessionHistory: Boolean(opts.includeSessionHistory),
    codexHome: opts['codex-home'] || null,
    exclude: opts.exclude || null,
    judgeCmd: opts['judge-cmd'] || null,
  });

  if (opts['write-draft']) {
    const outPath = path.resolve(opts['write-draft']);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, formatProposalMarkdown(report));
  }

  if (opts.json) {
    console.log(JSON.stringify(report, null, 2));
  } else if (opts.summary) {
    const s = report.summary;
    console.log(
      `auto-regression: proposals=${s.totalProposals} (regression=${s.agentRegressions}, human_collab=${s.humanCollaborationNeeded}, mixed=${s.mixed}) git=${report.git.available ? `${report.git.repairCommits}/${report.git.commitsScanned} hunks=${report.git.hunkHotspots}` : report.git.reason}`
    );
  } else {
    process.stdout.write(formatProposalMarkdown(report));
  }
  return 0;
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isCli) {
  await runAutoRegressionCli(process.argv.slice(2));
}
