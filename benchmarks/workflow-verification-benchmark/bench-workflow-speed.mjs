#!/usr/bin/env node
// Reproducible M4 benchmark runner comparing optimized workflow CLIs and
// benchmark runners against an optional unmodified baseline directory.
// Usage:
//   node bench-workflow-speed.mjs [--runs 5] [--repo .] [--baseline-dir <dir>]

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..');

function parseArgs(argv) {
  const opts = { runs: 5, repo: REPO_ROOT, baselineDir: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--runs' && argv[i + 1]) opts.runs = Math.max(1, Number(argv[++i]));
    else if (a === '--repo' && argv[i + 1]) opts.repo = path.resolve(argv[++i]);
    else if (a === '--baseline-dir' && argv[i + 1]) opts.baselineDir = path.resolve(argv[++i]);
  }
  return opts;
}

function median(arr) {
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[mid - 1] + s[mid]) / 2 : s[mid];
}

function measureCmd(args, cwd = REPO_ROOT) {
  const t0 = performance.now();
  execFileSync(process.execPath, args, { cwd, stdio: 'ignore' });
  return performance.now() - t0;
}

function fmt(n) {
  return n.toFixed(1);
}

const opts = parseArgs(process.argv.slice(2));
const curTools = path.join(REPO_ROOT, 'tools');
const baseTools = opts.baselineDir ? path.join(opts.baselineDir, 'tools') : null;

const cleanFixture = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-kit-bench-clean-'));
try {
  execFileSync('git', ['init', '-b', 'main'], { cwd: cleanFixture, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.email', 'bench@example.com'], { cwd: cleanFixture, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.name', 'Bench User'], { cwd: cleanFixture, stdio: 'ignore' });
  fs.mkdirSync(path.join(cleanFixture, 'src'), { recursive: true });
  fs.writeFileSync(path.join(cleanFixture, 'src', 'a.mjs'), 'export const a = 1;\n');
  execFileSync('git', ['add', '.'], { cwd: cleanFixture, stdio: 'ignore' });
  execFileSync('git', ['commit', '-m', 'chore: init'], { cwd: cleanFixture, stdio: 'ignore' });
  fs.writeFileSync(path.join(cleanFixture, 'src', 'b.mjs'), 'import { a } from "./a.mjs"; export const b = a + 1;\n');
  execFileSync('git', ['add', '.'], { cwd: cleanFixture, stdio: 'ignore' });
  execFileSync('git', ['commit', '-m', 'feat: add b'], { cwd: cleanFixture, stdio: 'ignore' });
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1100);

  const tasks = [
    {
      name: 'agent-ops status (dirty repo)',
      curArgs: [path.join(curTools, 'agent-ops.mjs'), 'status', '--repo', opts.repo, '--json'],
      baseArgs: baseTools ? [path.join(baseTools, 'agent-ops.mjs'), 'status', '--repo', opts.repo, '--json'] : null,
    },
    {
      name: 'agent-ops status (clean fixture)',
      curArgs: [path.join(curTools, 'agent-ops.mjs'), 'status', '--repo', cleanFixture, '--json'],
      baseArgs: baseTools ? [path.join(baseTools, 'agent-ops.mjs'), 'status', '--repo', cleanFixture, '--json'] : null,
    },
    {
      name: 'agent-ops route --json',
      curArgs: [path.join(curTools, 'agent-ops.mjs'), 'route', '--repo', opts.repo, '--json'],
      baseArgs: baseTools ? [path.join(baseTools, 'agent-ops.mjs'), 'route', '--repo', opts.repo, '--json'] : null,
    },
    {
      name: 'route-hybrid direct --json',
      curArgs: [path.join(curTools, 'route-hybrid-workflow.mjs'), '--repo', opts.repo, '--json'],
      baseArgs: baseTools ? [path.join(baseTools, 'route-hybrid-workflow.mjs'), '--repo', opts.repo, '--json'] : null,
    },
    {
      name: 'agent-ops loop --summary (repo)',
      curArgs: [path.join(curTools, 'agent-ops.mjs'), 'loop', '--repo', opts.repo, '--summary'],
      baseArgs: baseTools ? [path.join(baseTools, 'agent-ops.mjs'), 'loop', '--repo', opts.repo, '--summary'] : null,
    },
    {
      name: 'agent-ops loop (0-hotspot skip)',
      curArgs: [path.join(curTools, 'agent-ops.mjs'), 'loop', '--repo', cleanFixture, '--summary'],
      baseArgs: baseTools ? [path.join(baseTools, 'agent-ops.mjs'), 'loop', '--repo', cleanFixture, '--summary'] : null,
    },
    {
      name: 'auto-regression direct --summary',
      curArgs: [path.join(curTools, 'auto-regression-loop.mjs'), '--repo', opts.repo, '--summary'],
      baseArgs: baseTools ? [path.join(baseTools, 'auto-regression-loop.mjs'), '--repo', opts.repo, '--summary'] : null,
    },
    {
      name: 'harness tests (3 suites)',
      curArgs: [
        '--test',
        path.join(REPO_ROOT, 'templates/project-harness/scripts/post-edit-check.test.mjs'),
        path.join(REPO_ROOT, 'templates/project-harness/scripts/validate-feature-list.test.mjs'),
        path.join(REPO_ROOT, 'templates/project-harness/scripts/ralph-runner.test.mjs'),
      ],
      baseArgs: opts.baselineDir && fs.existsSync(path.join(opts.baselineDir, 'harness-scripts', 'ralph-runner.test.mjs'))
        ? [
            '--test',
            path.join(opts.baselineDir, 'harness-scripts/post-edit-check.test.mjs'),
            path.join(opts.baselineDir, 'harness-scripts/validate-feature-list.test.mjs'),
            path.join(opts.baselineDir, 'harness-scripts/ralph-runner.test.mjs'),
          ]
        : null,
    },
  ];

  console.log(`=== Workflow Speed Benchmark (Node ${process.version}, runs=${opts.runs}, repo=${opts.repo}) ===`);
  for (const task of tasks) {
    const baseSamples = [];
    const curSamples = [];
    for (let i = 0; i < opts.runs; i++) {
      // Interleave baseline and optimized trials to cancel background load drift
      if (task.baseArgs && i % 2 === 0) {
        baseSamples.push(measureCmd(task.baseArgs));
        curSamples.push(measureCmd(task.curArgs));
      } else if (task.baseArgs) {
        curSamples.push(measureCmd(task.curArgs));
        baseSamples.push(measureCmd(task.baseArgs));
      } else {
        curSamples.push(measureCmd(task.curArgs));
      }
    }
    const curMed = median(curSamples);
    const curMin = Math.min(...curSamples);
    const curMax = Math.max(...curSamples);
    if (baseSamples.length > 0) {
      const baseMed = median(baseSamples);
      const pct = ((baseMed - curMed) / baseMed) * 100;
      const speedup = baseMed / curMed;
      console.log(
        `${task.name.padEnd(34)} base=${fmt(baseMed).padStart(7)}ms  new=${fmt(curMed).padStart(7)}ms (${fmt(curMin)}-${fmt(curMax)})  delta=${pct >= 0 ? '-' : '+'}${fmt(Math.abs(pct))}%  ${speedup.toFixed(2)}x`
      );
    } else {
      console.log(
        `${task.name.padEnd(34)} new=${fmt(curMed).padStart(7)}ms (${fmt(curMin)}-${fmt(curMax)})`
      );
    }
  }
} finally {
  fs.rmSync(cleanFixture, { recursive: true, force: true });
}
