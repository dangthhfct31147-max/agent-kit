#!/usr/bin/env node
// M1–M4 evidence ladder scorer with optional receipt verification, staleness checks,
// safe arithmetic evaluation, and N/A-never-0 enforcement.
// Zero external dependencies (Node.js v24+ built-ins only).

import crypto from 'node:crypto';
import fs, { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { catalog } from './catalog.mjs';

const rules = new Map(catalog.map(([id, label, check]) => [id, check]));
const record = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const ref = (x) => typeof x === 'string' && x.trim().length > 0;
const passed = (x) => record(x) && x.pass === true && ref(x.ref);

const UNMEASURED_HINT_RE = /\b(unmeasured|not[\s_-]*run|not[\s_-]*measured|crashed|skipped|unavailable|missing[\s_-]*data|n\/a)\b/i;

function isZeroLikeValue(val) {
  if (val === 0) return true;
  if (typeof val !== 'string') return false;
  const trimmed = val.trim().replace(/%$/, '').replace(/,/g, '');
  if (!trimmed) return false;
  const n = Number(trimmed);
  return Number.isFinite(n) && n === 0 && /^[+-]?0+(?:\.0+)?$/.test(trimmed);
}

function parseNumericValue(val) {
  if (typeof val === 'number' && Number.isFinite(val)) return { num: val, isPercent: false };
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  const isPercent = trimmed.endsWith('%');
  const raw = (isPercent ? trimmed.slice(0, -1) : trimmed).replace(/,/g, '').trim();
  if (!raw || !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)) return null;
  const num = Number(raw);
  return Number.isFinite(num) ? { num, isPercent } : null;
}

function sha256Buffer(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

/**
 * Safe recursive-descent arithmetic evaluator supporting +, -, *, /, unary +/-,
 * parentheses, and numeric literals. Never uses eval or Function.
 */
export function evaluateSafeArithmetic(expr) {
  if (typeof expr !== 'string' || expr.trim().length === 0) {
    throw new Error('EMPTY_FORMULA');
  }
  const src = expr.trim();
  let pos = 0;

  const skipWs = () => {
    while (pos < src.length && /\s/.test(src[pos])) pos++;
  };

  const parseExpression = () => {
    let val = parseTerm();
    skipWs();
    while (pos < src.length && (src[pos] === '+' || src[pos] === '-')) {
      const op = src[pos++];
      const right = parseTerm();
      val = op === '+' ? val + right : val - right;
      skipWs();
    }
    return val;
  };

  const parseTerm = () => {
    let val = parseUnary();
    skipWs();
    while (pos < src.length && (src[pos] === '*' || src[pos] === '/')) {
      const op = src[pos++];
      const right = parseUnary();
      if (op === '/') {
        if (right === 0) throw new Error('DIVISION_BY_ZERO');
        val /= right;
      } else {
        val *= right;
      }
      skipWs();
    }
    return val;
  };

  const parseUnary = () => {
    skipWs();
    if (pos < src.length && src[pos] === '+') {
      pos++;
      return parseUnary();
    }
    if (pos < src.length && src[pos] === '-') {
      pos++;
      return -parseUnary();
    }
    return parsePrimary();
  };

  const parsePrimary = () => {
    skipWs();
    if (pos >= src.length) throw new Error('UNEXPECTED_END');
    if (src[pos] === '(') {
      pos++;
      const val = parseExpression();
      skipWs();
      if (src[pos] !== ')') throw new Error('MISSING_CLOSING_PAREN');
      pos++;
      return val;
    }
    const slice = src.slice(pos);
    const m = /^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i.exec(slice);
    if (!m) throw new Error(`INVALID_TOKEN_AT_${pos}`);
    pos += m[0].length;
    const n = Number(m[0]);
    if (!Number.isFinite(n)) throw new Error('NON_FINITE_NUMBER');
    return n;
  };

  const result = parseExpression();
  skipWs();
  if (pos !== src.length) throw new Error(`TRAILING_TOKEN_AT_${pos}`);
  if (!Number.isFinite(result)) throw new Error('NON_FINITE_RESULT');
  return result;
}

function checkFileAndQuote(filePath, quote, receipt, baseDir, errors) {
  const id = receipt.id || 'unknown';
  const resolved = path.isAbsolute(filePath) ? filePath : path.resolve(baseDir, filePath);
  if (!fs.existsSync(resolved)) {
    errors.push({ id, code: 'RECEIPT_FILE_NOT_FOUND', message: `File not found: ${filePath}` });
    return false;
  }
  const stat = fs.statSync(resolved);
  const buf = fs.readFileSync(resolved);
  const content = buf.toString('utf8');

  if (typeof receipt.sha256 === 'string' && receipt.sha256.trim().length > 0) {
    const actualSha = sha256Buffer(buf);
    if (actualSha.toLowerCase() !== receipt.sha256.trim().toLowerCase()) {
      errors.push({
        id,
        code: 'STALE_RECEIPT',
        message: `File SHA-256 changed for ${filePath} (receipt is stale)`,
      });
      return false;
    }
  }

  if (Number.isFinite(receipt.mtimeMs) && stat.mtimeMs - receipt.mtimeMs > 1) {
    errors.push({
      id,
      code: 'STALE_RECEIPT',
      message: `File mtime is newer than receipt timestamp for ${filePath}`,
    });
    return false;
  }

  if (!content.includes(quote)) {
    errors.push({
      id,
      code: 'RECEIPT_QUOTE_MISMATCH',
      message: `Exact quote not found in ${filePath}`,
    });
    return false;
  }

  return true;
}

export function verifyReceipts(receipts, { baseDir = process.cwd() } = {}) {
  if (!Array.isArray(receipts)) {
    return {
      ok: false,
      checked: 0,
      errors: [{ id: 'receipts', code: 'RECEIPT_INVALID_FORMAT', message: 'receipts must be an array' }],
    };
  }

  const byId = new Map();
  const errors = [];

  for (let i = 0; i < receipts.length; i++) {
    const r = receipts[i];
    if (!record(r)) {
      errors.push({ id: `index:${i}`, code: 'RECEIPT_INVALID_FORMAT', message: 'Receipt must be an object' });
      continue;
    }
    const id = ref(r.id) ? r.id.trim() : `index:${i}`;
    if (byId.has(id)) {
      errors.push({ id, code: 'RECEIPT_DUPLICATE_ID', message: `Duplicate receipt id: ${id}` });
    } else {
      byId.set(id, r);
    }
  }

  for (const r of receipts) {
    if (!record(r)) continue;
    const id = ref(r.id) ? r.id.trim() : 'unknown';
    const kind = typeof r.kind === 'string' ? r.kind.trim().toLowerCase() : '';
    const hintText = `${r.claim || ''} ${r.reason || ''}`;

    // Enforce N/A-never-0 globally when claim/reason describes an unmeasured/not-run value.
    if (kind !== 'na' && UNMEASURED_HINT_RE.test(hintText) && isZeroLikeValue(r.value)) {
      errors.push({
        id,
        code: 'UNMEASURED_ZERO_FORBIDDEN',
        message: `Unmeasured value must use kind:"na" and value:"N/A", never 0`,
      });
      continue;
    }

    if (kind === 'file') {
      if (!ref(r.path) || !ref(r.quote)) {
        errors.push({ id, code: 'RECEIPT_MISSING_FIELDS', message: 'file receipt requires non-empty path and quote' });
        continue;
      }
      checkFileAndQuote(r.path, r.quote, r, baseDir, errors);
    } else if (kind === 'cmd') {
      if (!ref(r.command) || !ref(r.logPath) || !ref(r.quote)) {
        errors.push({
          id,
          code: 'RECEIPT_MISSING_FIELDS',
          message: 'cmd receipt requires non-empty command, logPath, and quote',
        });
        continue;
      }
      checkFileAndQuote(r.logPath, r.quote, r, baseDir, errors);
    } else if (kind === 'calc') {
      if (!ref(r.formula) || !Array.isArray(r.inputs) || r.inputs.length === 0) {
        errors.push({
          id,
          code: 'RECEIPT_MISSING_FIELDS',
          message: 'calc receipt requires formula and non-empty inputs array',
        });
        continue;
      }
      const missingInput = r.inputs.find((inp) => !ref(inp) || !byId.has(inp.trim()));
      if (missingInput !== undefined) {
        errors.push({
          id,
          code: 'RECEIPT_MISSING_INPUT',
          message: `Referenced input receipt not found: ${String(missingInput)}`,
        });
        continue;
      }
      let computed;
      try {
        computed = evaluateSafeArithmetic(r.formula);
      } catch (err) {
        errors.push({
          id,
          code: 'RECEIPT_CALC_INVALID_FORMULA',
          message: `Invalid formula "${r.formula}": ${err.message}`,
        });
        continue;
      }
      const parsedVal = parseNumericValue(r.value);
      if (!parsedVal) {
        errors.push({
          id,
          code: 'RECEIPT_CALC_MISMATCH',
          message: `calc receipt value must be numeric (got ${JSON.stringify(r.value)})`,
        });
        continue;
      }
      const tolerance = Number.isFinite(r.tolerance) && r.tolerance >= 0 ? r.tolerance : 0.01;
      if (Math.abs(computed - parsedVal.num) > tolerance) {
        errors.push({
          id,
          code: 'RECEIPT_CALC_MISMATCH',
          message: `Formula evaluated to ${computed}, expected ${parsedVal.num} (tolerance ${tolerance})`,
        });
      }
    } else if (kind === 'na') {
      if (!ref(r.reason)) {
        errors.push({ id, code: 'RECEIPT_MISSING_FIELDS', message: 'na receipt requires non-empty reason' });
        continue;
      }
      if (typeof r.value !== 'string' || r.value.trim().toUpperCase() !== 'N/A') {
        errors.push({
          id,
          code: 'UNMEASURED_ZERO_FORBIDDEN',
          message: `na receipt must have value:"N/A" (got ${JSON.stringify(r.value)})`,
        });
      }
    } else {
      errors.push({
        id,
        code: 'RECEIPT_UNKNOWN_KIND',
        message: `Unsupported receipt kind: ${JSON.stringify(r.kind)} (expected file, cmd, calc, or na)`,
      });
    }
  }

  return { ok: errors.length === 0, checked: receipts.length, errors };
}

export function stampFileReceipt(filePath, { quote, id = 'r1', value = '', claim = '', baseDir = process.cwd() } = {}) {
  if (!ref(filePath)) return { ok: false, error: 'MISSING_FILE_PATH' };
  if (!ref(quote)) return { ok: false, error: 'MISSING_QUOTE' };
  const resolved = path.isAbsolute(filePath) ? filePath : path.resolve(baseDir, filePath);
  if (!fs.existsSync(resolved)) return { ok: false, error: 'RECEIPT_FILE_NOT_FOUND', path: filePath };
  const stat = fs.statSync(resolved);
  const buf = fs.readFileSync(resolved);
  const content = buf.toString('utf8');
  if (!content.includes(quote)) {
    return { ok: false, error: 'RECEIPT_QUOTE_MISMATCH', path: filePath };
  }
  const receipt = {
    id,
    kind: 'file',
    path: filePath,
    quote,
    sha256: sha256Buffer(buf),
    mtimeMs: stat.mtimeMs,
  };
  if (ref(value)) receipt.value = value;
  if (ref(claim)) receipt.claim = claim;
  return { ok: true, receipt };
}

function improved(m) {
  if (
    !record(m) || !ref(m.ref) || !ref(m.name) || m.sameConditions !== true ||
    m.representative !== true || !Number.isFinite(m.before) || !Number.isFinite(m.after)
  ) return false;
  return (m.direction === 'lower' && m.after < m.before) || (m.direction === 'higher' && m.after > m.before);
}

export function gradeCase({ id, target, facts, evidence: e }, { baseDir = process.cwd() } = {}) {
  const checks = [
    ['change', ref(e.change)],
    ['test', passed(e.test) && rules.get(id)(facts)],
    ['live', passed(e.live) && e.live.kind === 'real'],
    ['metric', improved(e.metric)],
  ];
  const missing = checks.filter(([, ok]) => !ok).map(([key]) => key);
  const level = missing.length ? checks.findIndex(([, ok]) => !ok) : checks.length;
  const failure = e.test?.pass === false || e.live?.pass === false || (passed(e.test) && !rules.get(id)(facts));

  const out = { id, target, level, missing, pass: level >= target && !failure };
  if (Object.prototype.hasOwnProperty.call(e, 'receipts')) {
    const rv = verifyReceipts(e.receipts, { baseDir });
    if (!rv.ok) {
      out.missing = [...out.missing, 'receipts'];
      out.receiptErrors = rv.errors;
      out.pass = false;
    }
  }
  return out;
}

export function evaluatePayload(payload, { baseDir = process.cwd() } = {}) {
  if (!record(payload)) throw new Error('INVALID_PAYLOAD');
  const { cases } = payload;
  if (
    !Array.isArray(cases) || !cases.length || cases.some((c) =>
      !record(c) || !rules.has(c.id) || ![1, 2, 3, 4].includes(c.target) ||
      !record(c.facts) || !record(c.evidence)) || new Set(cases.map((c) => c.id)).size !== cases.length
  ) throw new Error('INVALID_CASES');

  const results = cases.map((c) => gradeCase(c, { baseDir }));
  const output = { pass: results.every((r) => r.pass), results };

  if (Object.prototype.hasOwnProperty.call(payload, 'receipts')) {
    const rv = verifyReceipts(payload.receipts, { baseDir });
    output.receiptVerification = rv;
    if (!rv.ok) output.pass = false;
  }

  return output;
}

function parseStampArgs(args) {
  const opts = { file: null, quote: null, id: 'r1', value: '', claim: '' };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--stamp' && args[i + 1]) opts.file = args[++i];
    else if (a === '--quote' && args[i + 1]) opts.quote = args[++i];
    else if (a === '--id' && args[i + 1]) opts.id = args[++i];
    else if (a === '--value' && args[i + 1]) opts.value = args[++i];
    else if (a === '--claim' && args[i + 1]) opts.claim = args[++i];
    else return { invalid: true };
  }
  return opts;
}

function run() {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--list') {
    return { catalog: catalog.map(([id, label]) => ({ id, label })) };
  }
  if (args[0] === '--stamp') {
    const opts = parseStampArgs(args);
    if (opts.invalid || !opts.file || !opts.quote) throw new Error('INVALID_STAMP_ARGS');
    const res = stampFileReceipt(opts.file, {
      quote: opts.quote,
      id: opts.id,
      value: opts.value,
      claim: opts.claim,
    });
    if (!res.ok) {
      process.exitCode = 1;
      return res;
    }
    return res.receipt;
  }
  if (args.length) throw new Error('INVALID_ARGS');
  const payload = JSON.parse(readFileSync(0, 'utf8').replace(/^\uFEFF/, ''));
  const out = evaluatePayload(payload);
  if (!out.pass) process.exitCode = 1;
  return out;
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isCli) {
  try {
    console.log(JSON.stringify(run(), null, 2));
  } catch {
    console.log(JSON.stringify({ error: 'INVALID_INPUT' }));
    process.exitCode = 2;
  }
}
