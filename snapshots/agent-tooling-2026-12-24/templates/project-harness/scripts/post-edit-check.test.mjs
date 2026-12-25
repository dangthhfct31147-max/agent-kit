import test from 'node:test';
import assert from 'node:assert/strict';
import { runPostEditCheck } from './post-edit-check.mjs';

test('returns PASS JSON for exit code 0', () => {
  const r = runPostEditCheck({ cmd: 'node -e "console.log(\'ok\')"', files: ['src/a.js'] });
  assert.equal(r.ok, true);
  assert.equal(r.exitCode, 0);
  assert.equal(r.timedOut, false);
  assert.equal(r.fixHint, null);
  assert.match(r.output, /ok/);
});

test('returns FAIL JSON with fixHint and truncated output on non-zero exit', () => {
  const r = runPostEditCheck({
    cmd: 'node -e "console.error(\'E\'.repeat(300)); process.exit(2)"',
    maxChars: 120,
  });
  assert.equal(r.ok, false);
  assert.equal(r.exitCode, 2);
  assert.equal(r.timedOut, false);
  assert.ok(r.fixHint);
  assert.match(r.output, /truncated/);
});

test('handles command timeout cleanly', () => {
  const r = runPostEditCheck({
    cmd: 'node -e "setTimeout(() => {}, 5000)"',
    timeoutMs: 250,
  });
  assert.equal(r.ok, false);
  assert.equal(r.timedOut, true);
  assert.equal(r.exitCode, 124);
  assert.match(r.summary, /TIMEOUT/);
});
