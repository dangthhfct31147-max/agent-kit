import test from 'node:test';
import assert from 'node:assert/strict';
import { validateFeatureList, checkFeatureDiff } from './validate-feature-list.mjs';

const makeValid = (overrides = {}) => ({
  schemaVersion: 1,
  project: 'demo',
  failClosed: true,
  features: [
    {
      id: 'F001',
      title: 'Health endpoint',
      category: 'backend',
      verificationCmd: 'node --test health.test.mjs',
      passes: false,
      evidence: null,
    },
    {
      id: 'F002',
      title: 'UI smoke',
      category: 'ui',
      verificationCmd: 'node --test ui.test.mjs',
      passes: false,
      evidence: null,
    },
  ],
  ...overrides,
});

test('accepts valid fail-closed feature list', () => {
  const res = validateFeatureList(makeValid());
  assert.equal(res.ok, true);
  assert.deepEqual(res.summary, {
    total: 2,
    passed: 0,
    remaining: 2,
    nextFeatureId: 'F001',
  });
});

test('rejects passes=true without evidence (fail-closed)', () => {
  const data = makeValid();
  data.features[0].passes = true;
  data.features[0].evidence = null;
  const res = validateFeatureList(data);
  assert.equal(res.ok, false);
  assert.match(res.errors.join('\n'), /FAIL-CLOSED/);
});

test('accepts passes=true with complete ISO evidence', () => {
  const data = makeValid();
  data.features[0].passes = true;
  data.features[0].evidence = {
    command: 'node --test health.test.mjs',
    result: 'PASS 3/3',
    verifiedAt: '2026-12-24T02:10:00Z',
  };
  const res = validateFeatureList(data);
  assert.equal(res.ok, true);
  assert.equal(res.summary.passed, 1);
  assert.equal(res.summary.remaining, 1);
  assert.equal(res.summary.nextFeatureId, 'F002');
});

test('rejects duplicate feature ids', () => {
  const data = makeValid();
  data.features[1].id = 'F001';
  const res = validateFeatureList(data);
  assert.equal(res.ok, false);
  assert.match(res.errors.join('\n'), /duplicate feature id/);
});

test('checkFeatureDiff blocks removing features or changing verificationCmd', () => {
  const prev = makeValid();
  const removed = makeValid({ features: [prev.features[0]] });
  const r1 = checkFeatureDiff(prev, removed);
  assert.equal(r1.ok, false);
  assert.match(r1.errors.join('\n'), /feature removed/);

  const altered = makeValid();
  altered.features[0].verificationCmd = 'echo fake pass';
  const r2 = checkFeatureDiff(prev, altered);
  assert.equal(r2.ok, false);
  assert.match(r2.errors.join('\n'), /verificationCmd modified/);

  const r3 = checkFeatureDiff(prev, altered, { allowSpecEdit: true });
  assert.equal(r3.ok, true);
});
