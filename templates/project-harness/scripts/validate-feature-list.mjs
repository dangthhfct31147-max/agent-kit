#!/usr/bin/env node
// Fail-closed validator for feature_list.json (zero external dependencies).
// Usage:
//   node validate-feature-list.mjs <feature_list.json> [--summary] [--json]
//   node validate-feature-list.mjs --check-diff <prev.json> <curr.json> [--allow-spec-edit] [--json]

import fs from 'node:fs';

function isIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(value)) {
    return false;
  }
  return !Number.isNaN(Date.parse(value));
}

function loadJson(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(raw);
}

export function validateFeatureList(data) {
  const errors = [];
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { ok: false, errors: ['root must be a JSON object'], summary: null };
  }
  if (data.schemaVersion !== 1) {
    errors.push(`schemaVersion must be 1 (got ${JSON.stringify(data.schemaVersion)})`);
  }
  if (!Array.isArray(data.features)) {
    return { ok: false, errors: [...errors, 'features must be an array'], summary: null };
  }

  const seenIds = new Set();
  let passed = 0;
  let nextFeatureId = null;

  for (let i = 0; i < data.features.length; i++) {
    const f = data.features[i];
    const tag = `features[${i}]`;
    if (!f || typeof f !== 'object' || Array.isArray(f)) {
      errors.push(`${tag} must be an object`);
      continue;
    }
    if (typeof f.id !== 'string' || !f.id.trim()) {
      errors.push(`${tag}.id must be a non-empty string`);
    } else if (seenIds.has(f.id)) {
      errors.push(`duplicate feature id: ${f.id}`);
    } else {
      seenIds.add(f.id);
    }
    const label = typeof f.id === 'string' && f.id.trim() ? f.id : tag;
    if (typeof f.title !== 'string' || !f.title.trim()) {
      errors.push(`${label}.title must be a non-empty string`);
    }
    if (typeof f.verificationCmd !== 'string' || !f.verificationCmd.trim()) {
      errors.push(`${label}.verificationCmd must be a non-empty string`);
    }
    if (typeof f.passes !== 'boolean') {
      errors.push(`${label}.passes must be a boolean`);
    } else if (f.passes === true) {
      const ev = f.evidence;
      if (!ev || typeof ev !== 'object' || Array.isArray(ev)) {
        errors.push(`${label}: FAIL-CLOSED — passes=true requires evidence object {command, result, verifiedAt}`);
      } else {
        if (typeof ev.command !== 'string' || !ev.command.trim()) {
          errors.push(`${label}: evidence.command must be a non-empty string`);
        }
        if (typeof ev.result !== 'string' || !ev.result.trim()) {
          errors.push(`${label}: evidence.result must be a non-empty string`);
        }
        if (!isIsoDate(ev.verifiedAt)) {
          errors.push(`${label}: evidence.verifiedAt must be a valid ISO-8601 timestamp`);
        }
      }
      passed++;
    } else if (nextFeatureId === null && typeof f.id === 'string' && f.id.trim()) {
      nextFeatureId = f.id;
    }
  }

  const total = data.features.length;
  const remaining = total - passed;
  return {
    ok: errors.length === 0,
    errors,
    summary: { total, passed, remaining, nextFeatureId },
  };
}

export function checkFeatureDiff(prev, curr, { allowSpecEdit = false } = {}) {
  const baseCheck = validateFeatureList(curr);
  const errors = [...baseCheck.errors];
  const newlyPassed = [];

  if (!Array.isArray(prev?.features) || !Array.isArray(curr?.features)) {
    return {
      ok: false,
      errors: [...errors, 'both prev and curr must contain a features array'],
      newlyPassed,
      summary: baseCheck.summary,
    };
  }

  const currById = new Map();
  for (const f of curr.features) {
    if (f && typeof f.id === 'string') currById.set(f.id, f);
  }

  for (const pf of prev.features) {
    if (!pf || typeof pf.id !== 'string') continue;
    const cf = currById.get(pf.id);
    if (!cf) {
      if (!allowSpecEdit) {
        errors.push(`TAMPER: feature removed (${pf.id})`);
      }
      continue;
    }
    if (!allowSpecEdit && pf.verificationCmd !== cf.verificationCmd) {
      errors.push(`TAMPER: verificationCmd modified for ${pf.id}`);
    }
    if (pf.passes === false && cf.passes === true) {
      newlyPassed.push(pf.id);
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    newlyPassed,
    summary: baseCheck.summary,
  };
}

function main() {
  const args = process.argv.slice(2);
  const asJson = args.includes('--json');
  const asSummary = args.includes('--summary');
  const asFields = args.includes('--fields');
  const allowSpecEdit = args.includes('--allow-spec-edit');
  const diffIdx = args.indexOf('--check-diff');

  if (diffIdx !== -1) {
    const prevPath = args[diffIdx + 1];
    const currPath = args[diffIdx + 2];
    if (!prevPath || !currPath) {
      console.error('Usage: validate-feature-list.mjs --check-diff <prev.json> <curr.json> [--allow-spec-edit] [--json]');
      process.exit(2);
    }
    let result;
    try {
      result = checkFeatureDiff(loadJson(prevPath), loadJson(currPath), { allowSpecEdit });
    } catch (err) {
      result = { ok: false, errors: [`parse error: ${err.message}`], newlyPassed: [], summary: null };
    }
    console.log(asJson ? JSON.stringify(result, null, 2) : result.ok
      ? `PASS newlyPassed=[${result.newlyPassed.join(',')}] remaining=${result.summary.remaining}/${result.summary.total}`
      : `FAIL\n- ${result.errors.join('\n- ')}`);
    process.exit(result.ok ? 0 : 1);
  }

  const filePath = args.find((a) => !a.startsWith('--'));
  if (!filePath) {
    console.error('Usage: validate-feature-list.mjs <feature_list.json> [--summary] [--json]');
    process.exit(2);
  }

  let result;
  try {
    result = validateFeatureList(loadJson(filePath));
  } catch (err) {
    result = { ok: false, errors: [`parse error: ${err.message}`], summary: null };
  }

  if (asJson) {
    console.log(JSON.stringify(result, null, 2));
  } else if (asFields && result.ok) {
    const s = result.summary;
    console.log(`${s.remaining}\t${s.nextFeatureId ?? ''}`);
  } else if (result.ok && asSummary) {
    const s = result.summary;
    console.log(`feature_list: total=${s.total} passed=${s.passed} remaining=${s.remaining} next=${s.nextFeatureId ?? 'none'}`);
  } else if (result.ok) {
    console.log(`PASS total=${result.summary.total} passed=${result.summary.passed} remaining=${result.summary.remaining}`);
  } else {
    console.log(`FAIL\n- ${result.errors.join('\n- ')}`);
  }
  process.exit(result.ok ? 0 : 1);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
