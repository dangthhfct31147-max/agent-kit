import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const runnerPath = path.join(scriptDir, 'ralph-runner.sh');

function setupRepo({ branch = 'feat/harness-test' } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ralph-test-'));
  execFileSync('git', ['init', '-b', 'main'], { cwd: dir });
  execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: dir });
  execFileSync('git', ['config', 'user.name', 'Test User'], { cwd: dir });

  const ff = {
    schemaVersion: 1,
    project: 'ralph-fixture',
    failClosed: true,
    features: [
      {
        id: 'F001',
        title: 'First feature',
        category: 'core',
        verificationCmd: 'node -e "process.exit(0)"',
        passes: false,
        evidence: null,
      },
      {
        id: 'F002',
        title: 'Second feature',
        category: 'core',
        verificationCmd: 'node -e "process.exit(0)"',
        passes: false,
        evidence: null,
      },
    ],
  };
  fs.writeFileSync(path.join(dir, 'feature_list.json'), JSON.stringify(ff, null, 2));
  execFileSync('git', ['add', '.'], { cwd: dir });
  execFileSync('git', ['commit', '-m', 'init'], { cwd: dir });
  if (branch !== 'main') {
    execFileSync('git', ['checkout', '-b', branch], { cwd: dir });
  }
  return dir;
}

test('refuses to run on main without --allow-main', () => {
  const dir = setupRepo({ branch: 'main' });
  try {
    const r = spawnSync('bash', [runnerPath, '--dry-run'], { cwd: dir, encoding: 'utf8' });
    assert.equal(r.status, 3);
    assert.match(r.stderr, /REFUSED: running directly on 'main'/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('dry-run validates feature list and prints nextFeatureId', () => {
  const dir = setupRepo();
  try {
    const r = spawnSync('bash', [runnerPath, '--dry-run'], { cwd: dir, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /DRY_RUN: OK/);
    assert.match(r.stdout, /nextFeatureId=F001/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('completes 2 features across fresh processes with evaluator', () => {
  const dir = setupRepo();
  const mockAgent = path.join(dir, 'mock-agent.mjs');
  const mockEval = path.join(dir, 'mock-eval.mjs');
  const evalLog = path.join(dir, 'eval.log');

  fs.writeFileSync(
    mockAgent,
    `import fs from 'node:fs';
const ff = process.env.HARNESS_FEATURE_FILE;
const fid = process.env.HARNESS_FEATURE_ID;
const data = JSON.parse(fs.readFileSync(ff, 'utf8'));
const item = data.features.find((f) => f.id === fid);
item.passes = true;
item.evidence = { command: item.verificationCmd, result: 'PASS', verifiedAt: new Date().toISOString() };
fs.writeFileSync(ff, JSON.stringify(data, null, 2));
`
  );
  fs.writeFileSync(
    mockEval,
    `import fs from 'node:fs';
fs.appendFileSync(${JSON.stringify(evalLog)}, process.env.HARNESS_FEATURE_ID + '\\n');
`
  );

  try {
    const r = spawnSync(
      'bash',
      [
        runnerPath,
        '--agent-cmd', `node ${JSON.stringify(mockAgent)}`,
        '--evaluator-cmd', `node ${JSON.stringify(mockEval)}`,
        '--max-iters', '5',
      ],
      { cwd: dir, encoding: 'utf8' }
    );
    assert.equal(r.status, 0, r.stdout + '\n' + r.stderr);
    assert.match(r.stdout, /DONE: all features passed after 2 iteration/);
    assert.equal(fs.readFileSync(evalLog, 'utf8').trim(), 'F001\nF002');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('tamper guard rejects verificationCmd edits and restores snapshot', () => {
  const dir = setupRepo();
  const tamperAgent = path.join(dir, 'tamper-agent.mjs');
  fs.writeFileSync(
    tamperAgent,
    `import fs from 'node:fs';
const ff = process.env.HARNESS_FEATURE_FILE;
const data = JSON.parse(fs.readFileSync(ff, 'utf8'));
data.features[0].verificationCmd = 'true';
data.features[0].passes = true;
data.features[0].evidence = { command: 'true', result: 'PASS', verifiedAt: new Date().toISOString() };
fs.writeFileSync(ff, JSON.stringify(data, null, 2));
`
  );

  try {
    const r = spawnSync(
      'bash',
      [
        runnerPath,
        '--agent-cmd', `node ${JSON.stringify(tamperAgent)}`,
        '--max-iters', '5',
        '--max-consecutive-fails', '1',
      ],
      { cwd: dir, encoding: 'utf8' }
    );
    assert.equal(r.status, 4);
    assert.match(r.stdout, /TAMPER: verificationCmd modified/);
    const after = JSON.parse(fs.readFileSync(path.join(dir, 'feature_list.json'), 'utf8'));
    assert.equal(after.features[0].passes, false);
    assert.equal(after.features[0].verificationCmd, 'node -e "process.exit(0)"');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('3-strike circuit breaker stops after 3 consecutive failures', () => {
  const dir = setupRepo();
  try {
    const r = spawnSync(
      'bash',
      [
        runnerPath,
        '--agent-cmd', 'exit 1',
        '--max-iters', '10',
        '--max-consecutive-fails', '3',
      ],
      { cwd: dir, encoding: 'utf8' }
    );
    assert.equal(r.status, 4);
    assert.match(r.stderr, /CIRCUIT_BREAKER: stopped after 3 consecutive failures/);
    assert.match(r.stdout, /iter 3\/10/);
    assert.doesNotMatch(r.stdout, /iter 4\/10/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
