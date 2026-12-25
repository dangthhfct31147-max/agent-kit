import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  fastGitLogNameOnly,
  fastGitStatusSummary,
  fastWorktreeCount,
} from './fast-git.mjs';
import { collectRepoStatus, collectRepoStatusAsync } from './agent-ops.mjs';
import { inspectRepoForRouting, inspectRepoForRoutingAsync } from './route-hybrid-workflow.mjs';
import { scanGitRepeatedFailures, scanGitRepeatedFailuresAsync } from './auto-regression-loop.mjs';
import { appendTelemetryEvent, readTelemetryStore } from './telemetry-store.mjs';
import { validateHandoffText } from './validate-handoff.mjs';
import {
  countTokensBpeLike,
  runExp1,
  runExp1Async,
} from '../benchmarks/workflow-verification-benchmark/experiments/exp1-codebase-metrics.mjs';
import { runExp2 } from '../benchmarks/workflow-verification-benchmark/experiments/exp2-fault-injection.mjs';
import {
  runExp4,
  runExp4Async,
} from '../benchmarks/workflow-verification-benchmark/experiments/exp4-hybrid-3agent-test.mjs';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(THIS_DIR, '..');

function makeTempRepo({ objectFormat = null, branch = 'main' } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-kit-perf-'));
  const initArgs = ['init', '-b', branch];
  if (objectFormat) initArgs.push(`--object-format=${objectFormat}`);
  execFileSync('git', initArgs, { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: dir, stdio: 'ignore' });
  execFileSync('git', ['config', 'user.name', 'Test User'], { cwd: dir, stdio: 'ignore' });
  return dir;
}

function commitFile(dir, rel, content, message, dateIso = null) {
  const full = path.join(dir, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
  execFileSync('git', ['add', rel], { cwd: dir, stdio: 'ignore' });
  const env = { ...process.env };
  if (dateIso) {
    env.GIT_AUTHOR_DATE = dateIso;
    env.GIT_COMMITTER_DATE = dateIso;
  }
  execFileSync('git', ['commit', '-m', message], { cwd: dir, env, stdio: 'ignore' });
}

function sleepMs(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function stripTs(obj) {
  const clone = structuredClone(obj);
  if (clone && typeof clone === 'object') {
    delete clone.checkedAt;
    delete clone.generatedAt;
  }
  return clone;
}

async function withFastGitDisabled(fn) {
  const prev = process.env.AGENT_DISABLE_FAST_GIT;
  process.env.AGENT_DISABLE_FAST_GIT = '1';
  try {
    return await fn();
  } finally {
    if (prev === undefined) delete process.env.AGENT_DISABLE_FAST_GIT;
    else process.env.AGENT_DISABLE_FAST_GIT = prev;
  }
}

for (const fmt of ['sha1', 'sha256']) {
  test(`fast-git status and log parity (${fmt})`, async () => {
    const dir = makeTempRepo({ objectFormat: fmt });
    try {
      commitFile(dir, 'src/a.mjs', 'export const a = 1;\n', 'feat: add a');
      commitFile(dir, 'contracts/contracts.mjs', 'export const C = 1;\n', 'feat: add contracts');
      fs.writeFileSync(path.join(dir, '.gitignore'), 'ignored.log\n', 'utf8');
      execFileSync('git', ['add', '.gitignore'], { cwd: dir, stdio: 'ignore' });
      execFileSync('git', ['commit', '-m', 'chore: gitignore'], { cwd: dir, stdio: 'ignore' });
      fs.writeFileSync(path.join(dir, 'ignored.log'), 'skip me\n', 'utf8');
      sleepMs(1100); // Ensure index mtime < file mtime? Wait: index is newer than files after commit!

      const fastSt = await fastGitStatusSummary(dir);
      const syncSt = collectRepoStatus(dir).git;
      const asyncSt = (await collectRepoStatusAsync(dir)).git;
      assert.deepEqual(asyncSt, syncSt);
      if (fastSt) assert.deepEqual(fastSt, syncSt);

      const fastWt = await fastWorktreeCount(dir);
      assert.equal(fastWt, 1);

      const logRes = await fastGitLogNameOnly(dir, { sinceDays: 30 });
      assert.ok(logRes && logRes.commits.length === 3);
      assert.deepEqual(logRes.commits[0].files, ['.gitignore']);
      assert.deepEqual(logRes.commits[1].files, ['contracts/contracts.mjs']);
      assert.deepEqual(logRes.commits[2].files, ['src/a.mjs']);

      // Untracked file & directory
      fs.writeFileSync(path.join(dir, 'untracked.txt'), 'hi\n', 'utf8');
      fs.mkdirSync(path.join(dir, 'newdir'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'newdir', 'x.txt'), 'x\n', 'utf8');
      assert.deepEqual((await collectRepoStatusAsync(dir)).git, collectRepoStatus(dir).git);

      // Untracked contract file triggers contractDirtyUncommitted
      fs.writeFileSync(path.join(dir, 'contracts', 'new-contract.mjs'), 'export const X = 2;\n', 'utf8');
      const rFast = await inspectRepoForRoutingAsync(dir, { runContractTests: false });
      const rSync = inspectRepoForRouting(dir, { runContractTests: false });
      assert.equal(rFast.gitChurn.contractDirtyUncommitted, true);
      assert.deepEqual(rFast.gitChurn, rSync.gitChurn);
      fs.rmSync(path.join(dir, 'contracts', 'new-contract.mjs'));

      // Modified tracked file
      fs.writeFileSync(path.join(dir, 'src/a.mjs'), 'export const a = 2;\n', 'utf8');
      assert.deepEqual((await collectRepoStatusAsync(dir)).git, collectRepoStatus(dir).git);

      // Staged modification
      execFileSync('git', ['add', 'src/a.mjs'], { cwd: dir, stdio: 'ignore' });
      assert.deepEqual((await collectRepoStatusAsync(dir)).git, collectRepoStatus(dir).git);

      // Deleted tracked file
      fs.rmSync(path.join(dir, 'src/a.mjs'));
      assert.deepEqual((await collectRepoStatusAsync(dir)).git, collectRepoStatus(dir).git);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
}

test('fast-git falls back cleanly on packed repo, merge commit, rename commit, unborn, and non-git', async () => {
  const nonGit = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-kit-nongit-'));
  try {
    assert.equal(await fastGitStatusSummary(nonGit), null);
    assert.equal(await fastGitLogNameOnly(nonGit), null);
    assert.equal((await collectRepoStatusAsync(nonGit)).git.isGit, false);
  } finally {
    fs.rmSync(nonGit, { recursive: true, force: true });
  }

  const unborn = makeTempRepo();
  try {
    assert.equal(await fastGitStatusSummary(unborn), null);
    assert.equal(await fastGitLogNameOnly(unborn), null);
    const st = await collectRepoStatusAsync(unborn);
    assert.equal(st.git.isGit, true);
    assert.equal(st.git.shortSha, null);
  } finally {
    fs.rmSync(unborn, { recursive: true, force: true });
  }

  const dir = makeTempRepo();
  try {
    commitFile(dir, 'a.mjs', 'export const a = 1;\n', 'init');
    // Rename commit (added + deleted in same commit)
    execFileSync('git', ['mv', 'a.mjs', 'b.mjs'], { cwd: dir, stdio: 'ignore' });
    execFileSync('git', ['commit', '-m', 'refactor: rename a to b'], { cwd: dir, stdio: 'ignore' });
    assert.equal(await fastGitLogNameOnly(dir), null);

    // Merge commit
    execFileSync('git', ['checkout', '-b', 'feat'], { cwd: dir, stdio: 'ignore' });
    commitFile(dir, 'c.mjs', 'export const c = 1;\n', 'feat: c');
    execFileSync('git', ['checkout', 'main'], { cwd: dir, stdio: 'ignore' });
    commitFile(dir, 'd.mjs', 'export const d = 1;\n', 'feat: d');
    execFileSync('git', ['merge', '--no-ff', 'feat', '-m', 'merge feat'], { cwd: dir, stdio: 'ignore' });
    assert.equal(await fastGitLogNameOnly(dir), null);

    // Packed repo
    execFileSync('git', ['gc', '--aggressive', '--prune=now'], { cwd: dir, stdio: 'ignore' });
    assert.equal(await fastGitStatusSummary(dir), null);
    assert.equal(await fastGitLogNameOnly(dir), null);

    const asyncSt = await collectRepoStatusAsync(dir);
    const syncSt = collectRepoStatus(dir);
    assert.deepEqual(asyncSt.git, syncSt.git);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('fast-git detects linked worktree and falls back to git worktree list', async () => {
  const dir = makeTempRepo();
  const wtDir = path.join(os.tmpdir(), `agent-kit-wt-${Date.now()}`);
  try {
    commitFile(dir, 'index.mjs', 'export const x = 1;\n', 'init');
    execFileSync('git', ['worktree', 'add', '-b', 'wt-branch', wtDir], { cwd: dir, stdio: 'ignore' });
    assert.equal(await fastWorktreeCount(dir), null);
    const r = await inspectRepoForRoutingAsync(dir, { runContractTests: false });
    assert.equal(r.worktreeCount, 2);
  } finally {
    try { execFileSync('git', ['worktree', 'remove', '--force', wtDir], { cwd: dir, stdio: 'ignore' }); } catch {}
    fs.rmSync(wtDir, { recursive: true, force: true });
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('auto-regression hunk pre-filter finds hotspot and respects -n 80 window boundary', async () => {
  const hotspotDir = makeTempRepo();
  try {
    commitFile(hotspotDir, 'app.mjs', 'line1\nline2\nline3\n', 'chore: init');
    commitFile(hotspotDir, 'app.mjs', 'line1\nline2-v2\nline3\n', 'chore: tweak 1');
    commitFile(hotspotDir, 'app.mjs', 'line1\nline2-v3\nline3\n', 'chore: tweak 2');
    const rAsync = await scanGitRepeatedFailuresAsync(hotspotDir, { days: 30 });
    const rSync = scanGitRepeatedFailures(hotspotDir, { days: 30 });
    const rFallback = await withFastGitDisabled(() => scanGitRepeatedFailuresAsync(hotspotDir, { days: 30 }));
    assert.equal(rAsync.hunkHotspots, 1);
    assert.deepEqual(rAsync, rSync);
    assert.deepEqual(rAsync, rFallback);
  } finally {
    fs.rmSync(hotspotDir, { recursive: true, force: true });
  }

  // >85 commits: target.mjs touched at commit #1 (oldest in 85), #40, #80 -> only 2 touches in newest 80 commits
  const bigDir = makeTempRepo();
  try {
    for (let i = 1; i <= 85; i++) {
      if (i === 2 || i === 45 || i === 83) {
        commitFile(bigDir, 'target.mjs', `line1\nval=${i}\n`, `chore: touch target ${i}`);
      } else {
        commitFile(bigDir, 'noise.mjs', `noise=${i}\n`, `chore: noise ${i}`);
      }
    }
    const rAsync = await scanGitRepeatedFailuresAsync(bigDir, { days: 30 });
    const rSync = scanGitRepeatedFailures(bigDir, { days: 30 });
    const targetHotspot = rAsync.clusters.find((c) => c.matchType === 'hunk_overlap' && c.files.includes('target.mjs'));
    assert.equal(targetHotspot, undefined, 'target.mjs only touched 2 times inside newest 80 commits');
    assert.deepEqual(rAsync, rSync);
  } finally {
    fs.rmSync(bigDir, { recursive: true, force: true });
  }
});

test('agent-ops, route, and loop produce identical outputs on this repo with and without fast-git', async () => {
  const [stFast, stSlow, rtFast, rtSlow, lpFast, lpSlow] = await Promise.all([
    collectRepoStatusAsync(REPO_ROOT),
    withFastGitDisabled(() => collectRepoStatusAsync(REPO_ROOT)),
    inspectRepoForRoutingAsync(REPO_ROOT, { runContractTests: false }),
    withFastGitDisabled(() => inspectRepoForRoutingAsync(REPO_ROOT, { runContractTests: false })),
    scanGitRepeatedFailuresAsync(REPO_ROOT, { days: 30 }),
    withFastGitDisabled(() => scanGitRepeatedFailuresAsync(REPO_ROOT, { days: 30 })),
  ]);
  assert.deepEqual(stripTs(stFast), stripTs(stSlow));
  assert.deepEqual(rtFast, rtSlow);
  assert.deepEqual(lpFast, lpSlow);
});

test('telemetry-store appends and deduplicates records cleanly', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-kit-tel-'));
  const storePath = path.join(tmpDir, 'telemetry.jsonl');
  try {
    const r1 = appendTelemetryEvent({ id: 't1', client: 'codex', taskType: 'general', passed: true }, storePath);
    const r2 = appendTelemetryEvent({ id: 't1', client: 'codex', taskType: 'general', passed: true }, storePath);
    assert.equal(r1.appended, true);
    assert.equal(r2.appended, false);
    assert.equal(r2.reason, 'DUPLICATE_ID');
    assert.equal(readTelemetryStore({ storePath }).length, 1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('benchmark tokenizer and async runners match sync results bit-for-bit', async () => {
  const regexCount = (text) => {
    if (!text) return 0;
    const matches = text.match(/[A-Za-z0-9_]+|[^\sA-Za-z0-9_]/g);
    if (!matches) return 0;
    let total = 0;
    for (const tok of matches) total += tok.length <= 4 ? 1 : Math.ceil(tok.length / 4);
    return total;
  };
  const samples = [
    '',
    '   \t\n\r\u00a0  ',
    'export function fooBar_123(a, b) { return a + b; }',
    'Kiểm tra hiệu năng tiếng Việt với dấu và ký tự đặc biệt: $57.80 -> 100%!',
    'Emoji test: 🚀✨🔥 [REDACTED] 1234567890',
  ];
  for (const s of samples) {
    assert.equal(countTokensBpeLike(s), regexCount(s), `mismatch for: ${s}`);
  }

  const e1Sync = runExp1();
  const e1Async = await runExp1Async();
  assert.deepEqual(e1Async, e1Sync);

  const e2 = runExp2();
  const e4Sync = runExp4(e1Sync, e2);
  const e4Async = await runExp4Async(e1Async, e2);
  assert.deepEqual(e4Async, e4Sync);
});

test('fastGitStatusSummary handles touch-only, dirty mix, staged rename, and CRLF .gitattributes accurately', async () => {
  const dir = makeTempRepo();
  try {
    commitFile(dir, 'a.txt', 'hello\n', 'init a');
    commitFile(dir, 'b.txt', 'world\n', 'init b');
    commitFile(dir, 'c.txt', 'stay\n', 'init c');
    commitFile(dir, 'd.txt', 'delete-me\n', 'init d');
    sleepMs(1100);

    // 1. touch-only (mtime changes, identical content) -> dirtyCount === 0
    const aPath = path.join(dir, 'a.txt');
    const now = new Date();
    fs.utimesSync(aPath, now, now);
    const touchFast = await fastGitStatusSummary(dir);
    assert.ok(touchFast !== null, 'touch-only should stay on fast path');
    assert.equal(touchFast.dirtyCount, 0);
    assert.deepEqual(touchFast, collectRepoStatus(dir).git);

    // 2. Simultaneous modified + staged + deleted + untracked
    fs.writeFileSync(path.join(dir, 'b.txt'), 'world-modified\n', 'utf8');
    fs.writeFileSync(path.join(dir, 'c.txt'), 'stay-staged\n', 'utf8');
    execFileSync('git', ['add', 'c.txt'], { cwd: dir, stdio: 'ignore' });
    fs.rmSync(path.join(dir, 'd.txt'));
    fs.writeFileSync(path.join(dir, 'untracked.txt'), 'new\n', 'utf8');
    const mixFast = await fastGitStatusSummary(dir);
    assert.ok(mixFast !== null, 'dirty mix should stay on fast path');
    assert.deepEqual(mixFast, collectRepoStatus(dir).git);

    // 3. Staged rename (git mv) -> bails out cleanly to git status and matches dirtyCount
    execFileSync('git', ['reset', '--hard', 'HEAD'], { cwd: dir, stdio: 'ignore' });
    fs.rmSync(path.join(dir, 'untracked.txt'), { force: true });
    execFileSync('git', ['mv', 'a.txt', 'a-renamed.txt'], { cwd: dir, stdio: 'ignore' });
    assert.equal(await fastGitStatusSummary(dir), null, 'staged rename should bail to git status');
    const renAsync = (await collectRepoStatusAsync(dir)).git;
    const renSync = collectRepoStatus(dir).git;
    assert.equal(renAsync.dirtyCount, 1);
    assert.deepEqual(renAsync, renSync);

    // 4. CRLF file with .gitattributes text=auto -> bails out cleanly and matches git status
    execFileSync('git', ['reset', '--hard', 'HEAD'], { cwd: dir, stdio: 'ignore' });
    commitFile(dir, '.gitattributes', '* text=auto\n', 'chore: gitattributes');
    sleepMs(1100);
    fs.writeFileSync(path.join(dir, 'b.txt'), 'world\r\n', 'utf8');
    assert.equal(await fastGitStatusSummary(dir), null, 'CRLF with text=auto should bail to git status');
    assert.deepEqual((await collectRepoStatusAsync(dir)).git, collectRepoStatus(dir).git);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('validate-handoff enforces schema, secrets, parallel locks, and --resolve-for takeover', () => {
  const validEn = `# Agent Handoff Checkpoint

- **Client & Time:** Codex — 2026-12-25 09:00 UTC
- **Git state:** branch \`main\` · commit \`abc1234\` · dirty: \`0\`
- **Mode & Contract:** hybrid-seq · contract: locked (contracts/contracts.mjs) · module: 1/3 · integrator: n/a
- **Available Clients & Fallback:** available: codex, cursor, antigravity · fallback: cursor, antigravity
- **Service / port:** none

## Key Changes
- \`contracts/contracts.mjs\`: locked contracts

## Verifier / Test Results
- \`node --test\` PASS

## Next Steps & Blockers
1. Implement module 2 [role: builder | preferred: codex | fallback: cursor, antigravity]
- Blockers: none
`;
  const okRes = validateHandoffText(validEn, { excludeClients: ['codex'], resolveFor: 'cursor' });
  assert.equal(okRes.ok, true);
  assert.equal(okRes.resolvedSteps[0].assigned, 'cursor');

  const syntheticKey = 'sk-' + '1'.repeat(25);
  const secretRes = validateHandoffText(`${validEn}\n${syntheticKey}\n`);
  assert.equal(secretRes.ok, false);
  assert.ok(secretRes.errors.some((e) => e.startsWith('SECRET_DETECTED')));

  const badParallel = validEn.replace(
    'hybrid-seq · contract: locked (contracts/contracts.mjs) · module: 1/3 · integrator: n/a',
    '3-client-parallel-worktree · contract: locked (main) · module: 1/12 · integrator: n/a'
  );
  const parRes = validateHandoffText(badParallel);
  assert.equal(parRes.ok, false);
  assert.ok(parRes.errors.some((e) => e.startsWith('PARALLEL_LOCK_MISSING')));
});
