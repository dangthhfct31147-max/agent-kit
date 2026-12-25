#!/usr/bin/env node
/**
 * Exports clean Markdown transcripts for Antigravity & Codex runs, acceptance reports,
 * benchmark files, and a selective .agent-tooling snapshot based on manifest.json.
 * Pure Node.js (0 dependencies). Strictly read-only against sources with secret redaction.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const MANIFEST_PATH = path.join(ROOT, 'manifest.json');

const SECRET_PATTERNS = [
  { name: 'private-key', re: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g },
  { name: 'openai-sk', re: /\bsk-[A-Za-z0-9_-]{20,}\b/g },
  { name: 'google-aiza', re: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { name: 'github-token', re: /\bgh[po]_[A-Za-z0-9]{30,}\b/g },
  { name: 'slack-token', re: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g },
  { name: 'bearer-token', re: /Bearer\s+[A-Za-z0-9._-]{20,}/g },
  { name: 'agy-csrf', re: /ANTIGRAVITY_CSRF_TOKEN=[^\s"']+/g },
];

const TEXT_EXTENSIONS = new Set([
  '.md', '.txt', '.json', '.jsonl', '.mjs', '.js', '.ts', '.tsx', '.sh', '.py', '.yml', '.yaml', '.toml', '.css', '.html', '.template',
]);

function redactSecrets(text) {
  let out = String(text);
  let count = 0;
  for (const { re } of SECRET_PATTERNS) {
    re.lastIndex = 0;
    out = out.replace(re, (match) => {
      count += 1;
      if (match.startsWith('Bearer ')) return 'Bearer [REDACTED]';
      if (match.startsWith('ANTIGRAVITY_CSRF_TOKEN=')) return 'ANTIGRAVITY_CSRF_TOKEN=[REDACTED]';
      return '[REDACTED]';
    });
  }
  return { text: out, count };
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function writeRedactedFile(destPath, content) {
  ensureDir(path.dirname(destPath));
  const { text, count } = redactSecrets(content);
  fs.writeFileSync(destPath, text, 'utf8');
  return { bytes: Buffer.byteLength(text, 'utf8'), redactions: count };
}

function readJsonlLines(filePath) {
  const buf = fs.readFileSync(filePath);
  const raw = filePath.endsWith('.zst') ? zlib.zstdDecompressSync(buf) : buf;
  return raw.toString('utf8').split(/\r?\n/).filter((l) => l.trim().length > 0);
}

function fmtNum(n) {
  return Number(n || 0).toLocaleString('en-US');
}

function extractUserRequest(rawContent) {
  const s = String(rawContent || '');
  const m = s.match(/<USER_REQUEST>\s*([\s\S]*?)\s*<\/USER_REQUEST>/);
  if (m) return m[1].trim();
  return s
    .replace(/<ADDITIONAL_METADATA>[\s\S]*?<\/ADDITIONAL_METADATA>/g, '')
    .replace(/<USER_SETTINGS_CHANGE>[\s\S]*?<\/USER_SETTINGS_CHANGE>/g, '')
    .trim();
}

function normalizeForDedup(s) {
  return String(s || '').replace(/\s+/g, ' ').trim();
}

function formatDateTime(ts) {
  if (!ts) return 'N/A';
  return String(ts).replace('T', ' ').replace(/\.\d+Z$/, ' UTC').replace(/Z$/, ' UTC');
}

function exportAntigravityRun(run) {
  if (!fs.existsSync(run.source)) {
    throw new Error(`Missing Antigravity source: ${run.source}`);
  }
  const lines = readJsonlLines(run.source);
  const turns = [];
  let currentTurn = null;
  let totalToolCalls = 0;
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let totalCacheReadTokens = 0;
  let totalAssistantMsgs = 0;
  let firstTs = '';
  let lastTs = '';
  const models = new Set();

  for (const line of lines) {
    let o;
    try {
      o = JSON.parse(line);
    } catch {
      continue;
    }
    const ts = o.created_at || '';
    if (ts) {
      if (!firstTs) firstTs = ts;
      lastTs = ts;
    }

    if (o.type === 'USER_INPUT') {
      const text = extractUserRequest(o.content);
      if (!text) continue;
      if (currentTurn) turns.push(currentTurn);
      currentTurn = { timestamp: ts, user: text, responses: [] };
    } else if (o.type === 'PLANNER_RESPONSE') {
      if (o.model) models.add(o.model);
      if (Array.isArray(o.tool_calls)) totalToolCalls += o.tool_calls.length;
      totalInputTokens += Number(o.input_tokens || 0);
      totalOutputTokens += Number(o.output_tokens || 0);
      totalCacheReadTokens += Number(o.cache_read_tokens || 0);

      if (typeof o.content === 'string' && o.content.trim()) {
        const trimmed = o.content.trim();
        if (trimmed.startsWith('[plan review]')) continue;
        if (!currentTurn) {
          currentTurn = { timestamp: ts, user: '(no initial prompt recorded)', responses: [] };
        }
        currentTurn.responses.push({ timestamp: ts, text: trimmed });
        totalAssistantMsgs += 1;
      }
    }
  }
  if (currentTurn) turns.push(currentTurn);

  const md = [];
  md.push(`# ${run.title}`);
  md.push('');
  md.push('| Field | Value |');
  md.push('|---|---|');
  md.push(`| Client | Antigravity |`);
  md.push(`| Conversation ID | \`${run.id}\` |`);
  md.push(`| Date | ${run.date} |`);
  md.push(`| Time Window | ${formatDateTime(firstTs)} → ${formatDateTime(lastTs)} |`);
  md.push(`| User Turns | ${turns.length} |`);
  md.push(`| Primary Responses | ${totalAssistantMsgs} |`);
  md.push(`| Total Tool Calls | ${totalToolCalls} |`);
  md.push(`| Models | ${models.size ? [...models].map((m) => `\`${m}\``).join(', ') : 'N/A'} |`);
  md.push(`| Tokens (input / cache read / output) | ${fmtNum(totalInputTokens)} / ${fmtNum(totalCacheReadTokens)} / ${fmtNum(totalOutputTokens)} |`);
  md.push(`| Source | \`${run.source}\` |`);
  md.push('');
  md.push('---');
  md.push('');

  turns.forEach((t, idx) => {
    md.push(`## Turn ${idx + 1} — User (${formatDateTime(t.timestamp)})`);
    md.push('');
    md.push(t.user);
    md.push('');
    if (t.responses.length === 0) {
      md.push('### Antigravity Response');
      md.push('');
      md.push('*(Tool calls only; no final text response in this turn.)*');
      md.push('');
    } else {
      t.responses.forEach((r, rIdx) => {
        const suffix = t.responses.length > 1 ? ` (${rIdx + 1}/${t.responses.length})` : '';
        md.push(`### Antigravity Response${suffix}`);
        md.push('');
        md.push(r.text);
        md.push('');
      });
    }
    md.push('---');
    md.push('');
  });

  const dest = path.join(ROOT, run.output);
  const { bytes, redactions } = writeRedactedFile(dest, md.join('\n'));
  return {
    type: 'antigravity',
    id: run.id,
    output: run.output,
    userTurns: turns.length,
    assistantResponses: totalAssistantMsgs,
    toolCalls: totalToolCalls,
    bytes,
    redactions,
  };
}

function isCodexSystemUserMessage(text) {
  const prefixes = [
    '<environment_context>',
    '# AGENTS.md',
    '<INSTRUCTIONS>',
    '<permissions',
    '<turn_aborted>',
    '<external_codex_apps_open_page>',
  ];
  return prefixes.some((p) => text.startsWith(p));
}

function exportCodexRun(run) {
  const meta = { id: run.id, cwd: '', timestamp: '', cliVersion: '', modelProvider: '' };
  const turns = [];
  let currentTurn = null;
  let lastUserNorm = '';
  let totalCommentary = 0;
  let totalToolCalls = 0;
  let totalAssistantMsgs = 0;
  let lastTs = '';
  let tokenSummary = null;
  let fileInputTokens = 0;
  let fileCachedTokens = 0;
  let fileOutputTokens = 0;

  for (const src of run.sources) {
    if (!fs.existsSync(src)) {
      throw new Error(`Missing Codex source: ${src}`);
    }
    const lines = readJsonlLines(src);
    let maxFileTotal = null;

    for (const line of lines) {
      let o;
      try {
        o = JSON.parse(line);
      } catch {
        continue;
      }
      const ts = o.timestamp || '';
      if (ts) lastTs = ts;

      if (o.type === 'session_meta' && o.payload) {
        if (!meta.cwd && o.payload.cwd) meta.cwd = o.payload.cwd;
        if (!meta.timestamp && o.payload.timestamp) meta.timestamp = o.payload.timestamp;
        if (!meta.cliVersion && o.payload.cli_version) meta.cliVersion = o.payload.cli_version;
        if (!meta.modelProvider && o.payload.model_provider) meta.modelProvider = o.payload.model_provider;
      } else if (o.type === 'event_msg' && o.payload?.type === 'token_count' && o.payload?.info?.total_token_usage) {
        maxFileTotal = o.payload.info.total_token_usage;
      } else if (o.type === 'response_item' && o.payload) {
        const pl = o.payload;
        if (pl.type === 'custom_tool_call' || pl.type === 'function_call') {
          totalToolCalls += 1;
        } else if (pl.type === 'message') {
          const role = pl.role;
          const phase = pl.phase;
          const text = (Array.isArray(pl.content) ? pl.content : [])
            .filter((c) => typeof c?.text === 'string')
            .map((c) => c.text)
            .join('\n')
            .trim();
          if (!text) continue;

          if (role === 'user') {
            if (isCodexSystemUserMessage(text)) continue;
            const norm = normalizeForDedup(text);
            if (norm === lastUserNorm && currentTurn) {
              // Next rollout file replays the previous final user message — skip duplicate turn
              continue;
            }
            if (currentTurn) turns.push(currentTurn);
            currentTurn = { timestamp: ts, user: text, responses: [] };
            lastUserNorm = norm;
          } else if (role === 'assistant') {
            if (phase === 'commentary') {
              totalCommentary += 1;
            } else if (phase === 'final_answer' || phase == null) {
              if (!currentTurn) {
                currentTurn = { timestamp: ts, user: '(no initial prompt recorded)', responses: [] };
              }
              currentTurn.responses.push({ timestamp: ts, text });
              totalAssistantMsgs += 1;
            }
          }
        }
      }
    }

    if (maxFileTotal) {
      fileInputTokens += Number(maxFileTotal.input_tokens || 0);
      fileCachedTokens += Number(maxFileTotal.cached_input_tokens || 0);
      fileOutputTokens += Number(maxFileTotal.output_tokens || 0);
      tokenSummary = { input: fileInputTokens, cached: fileCachedTokens, output: fileOutputTokens };
    }
  }
  if (currentTurn) turns.push(currentTurn);

  const md = [];
  md.push(`# ${run.title}`);
  md.push('');
  md.push('| Field | Value |');
  md.push('|---|---|');
  md.push(`| Client | Codex |`);
  md.push(`| Thread ID | \`${meta.id}\` |`);
  md.push(`| Date | ${run.date} |`);
  md.push(`| Time Window | ${formatDateTime(meta.timestamp)} → ${formatDateTime(lastTs)} |`);
  md.push(`| CWD | \`${meta.cwd || 'N/A'}\` |`);
  md.push(`| CLI version / Provider | \`${meta.cliVersion || 'N/A'}\` / \`${meta.modelProvider || 'N/A'}\` |`);
  md.push(`| Merged rollout files | ${run.sources.length} |`);
  md.push(`| User Turns | ${turns.length} |`);
  md.push(`| Primary Responses (\`final_answer\`) | ${totalAssistantMsgs} |`);
  md.push(`| Intermediate commentary (omitted) | ${totalCommentary} |`);
  md.push(`| Total Tool Calls | ${totalToolCalls} |`);
  if (tokenSummary) {
    md.push(`| Cumulative tokens (input / cached / output) | ${fmtNum(tokenSummary.input)} / ${fmtNum(tokenSummary.cached)} / ${fmtNum(tokenSummary.output)} |`);
  }
  md.push(`| Source | ${run.sources.map((s) => `\`${s}\``).join('<br>')} |`);
  md.push('');
  md.push('---');
  md.push('');

  turns.forEach((t, idx) => {
    md.push(`## Turn ${idx + 1} — User (${formatDateTime(t.timestamp)})`);
    md.push('');
    md.push(t.user);
    md.push('');
    if (t.responses.length === 0) {
      md.push('### Codex Response');
      md.push('');
      md.push('*(No `final_answer` recorded in the rollout for this turn — interrupted or commentary-only.)*');
      md.push('');
    } else {
      t.responses.forEach((r, rIdx) => {
        const suffix = t.responses.length > 1 ? ` (${rIdx + 1}/${t.responses.length})` : '';
        md.push(`### Codex Response${suffix}`);
        md.push('');
        md.push(r.text);
        md.push('');
      });
    }
    md.push('---');
    md.push('');
  });

  const dest = path.join(ROOT, run.output);
  const { bytes, redactions } = writeRedactedFile(dest, md.join('\n'));
  return {
    type: 'codex',
    id: run.id,
    output: run.output,
    sourceFiles: run.sources.length,
    userTurns: turns.length,
    assistantResponses: totalAssistantMsgs,
    commentarySkipped: totalCommentary,
    toolCalls: totalToolCalls,
    bytes,
    redactions,
  };
}

function copyDirectoryClean(srcDir, destDir, stats) {
  ensureDir(destDir);
  for (const ent of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (ent.name === 'node_modules' || ent.name === '.git') continue;
    const srcPath = path.join(srcDir, ent.name);
    const destPath = path.join(destDir, ent.name);
    if (ent.isDirectory()) {
      copyDirectoryClean(srcPath, destPath, stats);
    } else if (ent.isFile()) {
      const ext = path.extname(ent.name).toLowerCase();
      if (TEXT_EXTENSIONS.has(ext) || ent.name.endsWith('.template')) {
        const content = fs.readFileSync(srcPath, 'utf8');
        const res = writeRedactedFile(destPath, content);
        stats.files += 1;
        stats.bytes += res.bytes;
        stats.redactions += res.redactions;
      } else {
        fs.copyFileSync(srcPath, destPath);
        stats.files += 1;
        stats.bytes += fs.statSync(destPath).size;
      }
    }
  }
}

function main() {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const summary = {
    antigravity: [],
    codex: [],
    reports: { files: 0, bytes: 0, redactions: 0 },
    benchmark: { files: 0, bytes: 0, redactions: 0 },
    snapshot: { files: 0, bytes: 0, redactions: 0 },
    errors: [],
  };

  for (const run of manifest.antigravityRuns) {
    try {
      summary.antigravity.push(exportAntigravityRun(run));
    } catch (err) {
      summary.errors.push(`AGY ${run.id}: ${err.message}`);
    }
  }

  for (const run of manifest.codexRuns) {
    try {
      summary.codex.push(exportCodexRun(run));
    } catch (err) {
      summary.errors.push(`Codex ${run.id}: ${err.message}`);
    }
  }

  // Copy 9 reports
  const reportsDestDir = path.join(ROOT, 'reports');
  ensureDir(reportsDestDir);
  for (const filename of manifest.reports) {
    const src = path.join(manifest.reportsSourceDir, filename);
    const dest = path.join(reportsDestDir, filename);
    try {
      const content = fs.readFileSync(src, 'utf8');
      const res = writeRedactedFile(dest, content);
      summary.reports.files += 1;
      summary.reports.bytes += res.bytes;
      summary.reports.redactions += res.redactions;
    } catch (err) {
      summary.errors.push(`Report ${filename}: ${err.message}`);
    }
  }

  // Copy benchmark
  try {
    const benchDest = path.join(ROOT, manifest.benchmark.output);
    copyDirectoryClean(manifest.benchmark.source, benchDest, summary.benchmark);
  } catch (err) {
    summary.errors.push(`Benchmark: ${err.message}`);
  }

  // Copy selective snapshot
  const snapDestRoot = path.join(ROOT, manifest.snapshot.output);
  ensureDir(snapDestRoot);
  for (const rel of manifest.snapshot.files) {
    const src = path.join(manifest.snapshot.sourceRoot, rel);
    const dest = path.join(snapDestRoot, rel);
    try {
      const content = fs.readFileSync(src, 'utf8');
      const res = writeRedactedFile(dest, content);
      summary.snapshot.files += 1;
      summary.snapshot.bytes += res.bytes;
      summary.snapshot.redactions += res.redactions;
    } catch (err) {
      summary.errors.push(`Snapshot file ${rel}: ${err.message}`);
    }
  }
  for (const relDir of manifest.snapshot.directories) {
    const srcDir = path.join(manifest.snapshot.sourceRoot, relDir);
    const destDir = path.join(snapDestRoot, relDir);
    try {
      copyDirectoryClean(srcDir, destDir, summary.snapshot);
    } catch (err) {
      summary.errors.push(`Snapshot dir ${relDir}: ${err.message}`);
    }
  }

  console.log(JSON.stringify(summary, null, 2));
  if (summary.errors.length > 0) {
    process.exitCode = 1;
  }
}

main();
