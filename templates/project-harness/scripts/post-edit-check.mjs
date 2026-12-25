#!/usr/bin/env node
// Deterministic post-edit sensor (OpenAI Codex Harness pattern, zero external dependencies).
// Usage:
//   node post-edit-check.mjs --cmd "<lint/typecheck/test>" [--timeout-ms 15000] [--max-chars 1500] [-- <files...>]

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const TOOLING_TELEMETRY = process.env.AGENT_TELEMETRY_MODULE || path.resolve(THIS_DIR, '..', '..', '..', 'tools', 'telemetry-store.mjs');

async function recordTelemetrySafe({ client, taskType, passed, durationMs }) {
  if (!client || !fs.existsSync(TOOLING_TELEMETRY)) return;
  try {
    const mod = await import(TOOLING_TELEMETRY);
    mod.appendTelemetryEvent({
      client,
      taskType: taskType || 'backend-logic',
      repo: process.cwd(),
      passed,
      revisions: passed ? 0 : 1,
      durationMs,
      source: 'post-edit-check',
    });
  } catch {}
}

function truncate(text, maxChars) {
  const s = String(text ?? '').trim();
  if (s.length <= maxChars) return s;
  return `${s.slice(0, maxChars)}\n... [truncated ${s.length - maxChars} chars]`;
}

export function runPostEditCheck({ cmd, files = [], timeoutMs = 15000, maxChars = 1500 }) {
  if (!cmd || typeof cmd !== 'string' || !cmd.trim()) {
    return {
      ok: false,
      exitCode: 2,
      timedOut: false,
      files,
      summary: 'MISSING_CMD: pass --cmd "<command>"',
      output: '',
      fixHint: 'Specify a deterministic lint, typecheck, or unit-test command via --cmd.',
    };
  }

  const res = spawnSync(cmd, {
    shell: true,
    encoding: 'utf8',
    timeout: timeoutMs,
    maxBuffer: 1024 * 1024,
    env: {
      ...process.env,
      HARNESS_EDITED_FILES: files.join(' '),
    },
  });

  const timedOut = res.error?.code === 'ETIMEDOUT';
  const exitCode = timedOut ? 124 : (res.status ?? 1);
  const ok = !timedOut && exitCode === 0;
  const rawOut = [res.stdout, res.stderr].filter(Boolean).join('\n');
  const output = truncate(rawOut, maxChars);

  return {
    ok,
    exitCode,
    timedOut,
    files,
    summary: ok
      ? `PASS: "${cmd}" exited 0`
      : timedOut
        ? `TIMEOUT: "${cmd}" exceeded ${timeoutMs}ms`
        : `FAIL: "${cmd}" exited ${exitCode}`,
    output,
    fixHint: ok
      ? null
      : timedOut
        ? 'Narrow the check command to the edited module or raise --timeout-ms.'
        : 'Fix the reported error above before marking the feature complete; re-run post-edit-check.',
  };
}

function readStdinIfPiped() {
  if (process.stdin.isTTY) return [];
  try {
    const raw = fs.readFileSync(0, 'utf8').trim();
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed.files)) return parsed.files.map(String);
    if (typeof parsed.tool_input?.file_path === 'string') return [parsed.tool_input.file_path];
    if (typeof parsed.file_path === 'string') return [parsed.file_path];
  } catch {
    return [];
  }
  return [];
}

async function main() {
  const args = process.argv.slice(2);
  let cmd = '';
  let timeoutMs = 15000;
  let maxChars = 1500;
  let telemetryClient = null;
  let telemetryTask = null;
  const files = [];
  let afterSep = false;

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (afterSep) { files.push(a); continue; }
    if (a === '--') { afterSep = true; continue; }
    if (a === '--cmd') { cmd = args[++i] ?? ''; continue; }
    if (a === '--timeout-ms') { timeoutMs = Number(args[++i] ?? 15000); continue; }
    if (a === '--max-chars') { maxChars = Number(args[++i] ?? 1500); continue; }
    if (a === '--telemetry-client') { telemetryClient = args[++i] ?? null; continue; }
    if (a === '--telemetry-task') { telemetryTask = args[++i] ?? null; continue; }
    if (!a.startsWith('--')) files.push(a);
  }

  const effectiveFiles = files.length > 0 ? files : readStdinIfPiped();
  const t0 = Date.now();
  const report = runPostEditCheck({ cmd, files: effectiveFiles, timeoutMs, maxChars });
  await recordTelemetrySafe({ client: telemetryClient, taskType: telemetryTask, passed: report.ok, durationMs: Date.now() - t0 });
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.ok ? 0 : 1);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
