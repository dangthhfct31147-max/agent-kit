#!/usr/bin/env node
// 4-tier deterministic CI gate for skills/ and marketplace manifests:
//   Tier 1:  Structural lint (frontmatter, name==dir, placeholders, real backing script, manifest sync)
//   Tier 1b: Security scan (secrets, personal paths, pipe-to-shell install lures, obfuscated payloads)
//   Tier 2:  Trigger & routing eval (BM25/TF-IDF rank #1, positive > negative, collision < 0.65)
//   Tier 2b: Read-only smoke checks on each skill's declared smokeCommand
// Zero external dependencies (Node.js v20+ built-ins only).

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(THIS_DIR, '..');

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'before', 'by', 'can', 'for', 'from',
  'in', 'is', 'it', 'not', 'of', 'on', 'or', 'that', 'the', 'their', 'these', 'this',
  'to', 'use', 'when', 'whether', 'with', 'your', 'my', 'i', 'do', 'does', 'into',
]);

// Constructed dynamically so CI grep secret scans do not false-positive on scanner source.
const SECRET_REGEXES = [
  { id: 'openai_like_key', re: new RegExp('\\b' + 'sk' + '-[A-Za-z0-9_-]{20,}\\b') },
  { id: 'google_api_key', re: new RegExp('\\b' + 'AI' + 'za[0-9A-Za-z_-]{35}\\b') },
  { id: 'github_pat', re: new RegExp('\\bgh' + '[pousr]_[A-Za-z0-9]{20,}\\b') },
  { id: 'slack_token', re: new RegExp('\\bxox' + '[baprs]-[A-Za-z0-9-]{10,}\\b') },
  { id: 'bearer_token', re: new RegExp('\\b' + 'Bearer\\s+[A-Za-z0-9._-]{16,}\\b', 'i') },
  { id: 'private_key_block', re: new RegExp('BEGIN [A-Z0-9 ]*' + 'PRIVATE KEY') },
];

const MACHINE_PATH_REGEXES = [
  /[A-Za-z]:\\Users\\(?!<[^>]+>|\.\.\.)[^\\/:*?"<>|\s]+/,
  /[A-Za-z]:\/Users\/(?!<[^>]+>|\.\.\.)[^/\s`'")\]]+/,
  /\/mnt\/[a-z]\/Users\/(?!<[^>]+>|\.\.\.)[^/\s`'")\]]+/i,
  /\/home\/(?!<[^>]+>|\.\.\.|path\/to\/)[^/\s`'")\]]+\//,
  /(?<![A-Za-z:])\/Users\/(?!<[^>]+>|\.\.\.|path\/to\/)[^/\s`'")\]]+\//,
];

const LURE_REGEXES = [
  { id: 'pipe_to_shell', re: /\b(?:curl|wget)\b[^\n|]*\|\s*(?:sudo\s+)?(?:sh|bash|zsh)\b/i },
  { id: 'powershell_iex_lure', re: /\b(?:irm|iwr|Invoke-RestMethod|Invoke-WebRequest)\b[^\n|]*\|\s*iex\b/i },
  { id: 'base64_shell_exec', re: /\bbase64\s+(?:-d|--decode)\b[^\n|]*\|\s*(?:sh|bash|python3?|node)\b/i },
  { id: 'obfuscated_eval', re: /\beval\s*\(\s*(?:atob|Buffer\.from)\s*\(/i },
];

const PLACEHOLDER_RE = /(?:<fill[^>]*>|<todo[^>]*>|\bTBD\b|\bREPLACE_ME\b|INSERT_[A-Z_]+_HERE)/i;
const SCRIPT_REF_RE = /\b((?:tools|templates)\/[A-Za-z0-9._/-]+\.(?:mjs|js|sh))\b/g;

export function parseFrontmatter(markdown) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(String(markdown ?? ''));
  if (!m) return { ok: false, data: {}, body: String(markdown ?? '') };
  const data = {};
  const lines = m[1].split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim() || /^\s/.test(line)) continue;
    const colon = line.indexOf(':');
    if (colon === -1) continue;
    const key = line.slice(0, colon).trim();
    const val = line.slice(colon + 1).trim();
    if (val === '>' || val === '|') {
      const parts = [];
      while (i + 1 < lines.length && /^\s+/.test(lines[i + 1])) {
        parts.push(lines[++i].trim());
      }
      data[key] = parts.join(' ');
    } else {
      data[key] = val.replace(/^["']|["']$/g, '');
    }
  }
  return { ok: true, data, body: m[2] };
}

function listSkillDirs(skillsDir) {
  if (!fs.existsSync(skillsDir)) return [];
  return fs.readdirSync(skillsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
}

export function tokenize(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9_.-]+/g, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/^[._-]+|[._-]+$/g, ''))
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

function jaccardSimilarity(tokensA, tokensB) {
  const a = new Set(tokensA);
  const b = new Set(tokensB);
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const t of a) if (b.has(t)) inter++;
  return inter / (a.size + b.size - inter);
}

function buildPositiveDescription(desc) {
  return String(desc ?? '').split(/\bNot for\b/i)[0];
}

export function lintSkills({ rootDir = DEFAULT_ROOT, checkManifests = true } = {}) {
  const skillsDir = path.join(rootDir, 'skills');
  const errors = [];
  const skills = [];

  if (!fs.existsSync(skillsDir)) {
    return { ok: false, tier: '1-lint', errors: ['SKILLS_DIR_NOT_FOUND'], skills: [] };
  }

  const dirs = listSkillDirs(skillsDir);
  if (dirs.length === 0) {
    return { ok: false, tier: '1-lint', errors: ['NO_SKILLS_FOUND'], skills: [] };
  }

  for (const dir of dirs) {
    const skillMdPath = path.join(skillsDir, dir, 'SKILL.md');
    if (!fs.existsSync(skillMdPath)) {
      errors.push(`${dir}: MISSING_SKILL_MD`);
      continue;
    }
    const raw = fs.readFileSync(skillMdPath, 'utf8');
    const fm = parseFrontmatter(raw);
    if (!fm.ok) {
      errors.push(`${dir}: INVALID_FRONTMATTER`);
      continue;
    }
    for (const req of ['name', 'description', 'license']) {
      if (!fm.data[req] || fm.data[req].trim().length === 0) {
        errors.push(`${dir}: MISSING_FIELD_${req.toUpperCase()}`);
      }
    }
    if (fm.data.name && fm.data.name !== dir) {
      errors.push(`${dir}: NAME_DIR_MISMATCH (${fm.data.name} !== ${dir})`);
    }
    if (PLACEHOLDER_RE.test(raw)) {
      errors.push(`${dir}: UNFILLED_PLACEHOLDER`);
    }

    SCRIPT_REF_RE.lastIndex = 0;
    const refs = new Set();
    let m;
    while ((m = SCRIPT_REF_RE.exec(raw)) !== null) refs.add(m[1]);
    if (refs.size === 0) {
      errors.push(`${dir}: PROMPT_DUMP_NO_BACKING_SCRIPT`);
    } else {
      for (const r of refs) {
        if (!fs.existsSync(path.join(rootDir, r))) {
          errors.push(`${dir}: MISSING_BACKING_SCRIPT (${r})`);
        }
      }
    }

    skills.push({
      dir,
      name: fm.data.name,
      description: fm.data.description,
      license: fm.data.license,
      refs: [...refs].sort(),
    });
  }

  if (checkManifests) {
    const registryPath = path.join(skillsDir, 'registry.json');
    if (!fs.existsSync(registryPath)) {
      errors.push('MISSING_REGISTRY_JSON');
    } else {
      try {
        const reg = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
        const regNames = (reg.skills || []).map((s) => s.name).sort();
        if (JSON.stringify(regNames) !== JSON.stringify(dirs)) {
          errors.push(`REGISTRY_SYNC_MISMATCH: expected=[${dirs.join(',')}] got=[${regNames.join(',')}]`);
        }
      } catch (err) {
        errors.push(`INVALID_REGISTRY_JSON: ${err.message}`);
      }
    }

    const manifests = [
      '.claude-plugin/marketplace.json',
      '.cursor-plugin/marketplace.json',
      '.agents/plugins/marketplace.json',
    ];
    for (const rel of manifests) {
      const full = path.join(rootDir, rel);
      if (!fs.existsSync(full)) {
        errors.push(`MISSING_MANIFEST: ${rel}`);
        continue;
      }
      try {
        const data = JSON.parse(fs.readFileSync(full, 'utf8'));
        if (!data.name || !Array.isArray(data.plugins) || data.plugins.length === 0) {
          errors.push(`INVALID_MANIFEST_SCHEMA: ${rel}`);
        }
        if (rel === '.claude-plugin/marketplace.json') {
          const pluginSkills = (data.plugins[0]?.skills || [])
            .map((s) => s.replace(/^\.\//, ''))
            .sort();
          if (JSON.stringify(pluginSkills) !== JSON.stringify(dirs)) {
            errors.push(`CLAUDE_MANIFEST_SYNC_MISMATCH: expected=[${dirs.join(',')}] got=[${pluginSkills.join(',')}]`);
          }
        }
      } catch (err) {
        errors.push(`INVALID_MANIFEST_JSON (${rel}): ${err.message}`);
      }
    }
  }

  return { ok: errors.length === 0, tier: '1-lint', checked: dirs.length, errors, skills };
}

function collectFilesRecursive(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) collectFilesRecursive(full, out);
    else if (/\.(?:md|json|mjs|js|sh|txt)$/i.test(ent.name)) out.push(full);
  }
  return out;
}

export function scanSkillsSecurity({ rootDir = DEFAULT_ROOT } = {}) {
  const targets = collectFilesRecursive(path.join(rootDir, 'skills'));
  for (const rel of [
    '.claude-plugin/marketplace.json',
    '.cursor-plugin/marketplace.json',
    '.agents/plugins/marketplace.json',
  ]) {
    const full = path.join(rootDir, rel);
    if (fs.existsSync(full)) targets.push(full);
  }

  const findings = [];
  for (const file of targets) {
    const rel = path.relative(rootDir, file).replace(/\\/g, '/');
    const content = fs.readFileSync(file, 'utf8');
    for (const sec of SECRET_REGEXES) {
      if (sec.re.test(content)) findings.push(`${rel}: SECRET_${sec.id.toUpperCase()}`);
    }
    for (const mp of MACHINE_PATH_REGEXES) {
      if (mp.test(content)) findings.push(`${rel}: MACHINE_PATH_LEAK`);
    }
    for (const lure of LURE_REGEXES) {
      if (lure.re.test(content)) findings.push(`${rel}: SECURITY_LURE_${lure.id.toUpperCase()}`);
    }
  }

  return { ok: findings.length === 0, tier: '1b-security', scanned: targets.length, errors: findings };
}

export function evalSkillTriggers({ skills = [], registry = null, maxCollision = 0.65 } = {}) {
  const errors = [];
  const regSkills = registry?.skills || [];
  const docs = skills.map((s) => {
    const posText = `${s.name.replace(/-/g, ' ')} ${buildPositiveDescription(s.description)}`;
    return { name: s.name, tokens: tokenize(posText) };
  });

  // Compute IDF across skill docs
  const N = Math.max(docs.length, 1);
  const df = new Map();
  for (const d of docs) {
    for (const t of new Set(d.tokens)) df.set(t, (df.get(t) || 0) + 1);
  }
  const idf = (t) => Math.log(1 + (N - (df.get(t) || 0) + 0.5) / ((df.get(t) || 0) + 0.5));
  const score = (queryTokens, docTokens) => {
    const tf = new Map();
    for (const t of docTokens) tf.set(t, (tf.get(t) || 0) + 1);
    const len = docTokens.length || 1;
    let sum = 0;
    for (const qt of new Set(queryTokens)) {
      const f = tf.get(qt) || 0;
      if (f === 0) continue;
      sum += idf(qt) * ((f * 2.2) / (f + 1.2 * (0.25 + 0.75 * (len / 40))));
    }
    return sum;
  };

  // Pairwise collision check
  let maxObservedCollision = 0;
  for (let i = 0; i < docs.length; i++) {
    for (let j = i + 1; j < docs.length; j++) {
      const sim = jaccardSimilarity(docs[i].tokens, docs[j].tokens);
      if (sim > maxObservedCollision) maxObservedCollision = sim;
      if (sim >= maxCollision) {
        errors.push(`TRIGGER_COLLISION: ${docs[i].name} <-> ${docs[j].name} (jaccard=${sim.toFixed(3)} >= ${maxCollision})`);
      }
    }
  }

  let testedPositive = 0;
  let testedNegative = 0;
  for (const rs of regSkills) {
    const targetDoc = docs.find((d) => d.name === rs.name);
    if (!targetDoc) continue;
    const positives = rs.triggers?.positive || [];
    const negatives = rs.triggers?.negative || [];
    let minPos = Infinity;
    let maxNeg = -Infinity;

    for (const p of positives) {
      testedPositive++;
      const qt = tokenize(p);
      const ranked = docs
        .map((d) => ({ name: d.name, s: score(qt, d.tokens) }))
        .sort((a, b) => b.s - a.s);
      const targetScore = ranked.find((r) => r.name === rs.name)?.s ?? 0;
      if (targetScore < minPos) minPos = targetScore;
      if (ranked[0]?.name !== rs.name || targetScore <= 0) {
        errors.push(`TRIGGER_RANK_FAIL: "${p}" expected ${rs.name}, got ${ranked[0]?.name} (${ranked[0]?.s.toFixed(2)})`);
      }
    }

    for (const n of negatives) {
      testedNegative++;
      const qt = tokenize(n);
      const negScore = score(qt, targetDoc.tokens);
      if (negScore > maxNeg) maxNeg = negScore;
    }

    if (positives.length > 0 && negatives.length > 0 && minPos <= maxNeg) {
      errors.push(`TRIGGER_MARGIN_FAIL: ${rs.name} minPos=${minPos.toFixed(2)} <= maxNeg=${maxNeg.toFixed(2)}`);
    }
  }

  return {
    ok: errors.length === 0,
    tier: '2-trigger',
    testedPositive,
    testedNegative,
    maxObservedCollision: Number(maxObservedCollision.toFixed(3)),
    errors,
  };
}

export function runSkillSmokeChecks({ rootDir = DEFAULT_ROOT, registry = null } = {}) {
  const errors = [];
  const regSkills = registry?.skills || [];
  let ran = 0;

  for (const rs of regSkills) {
    if (!rs.smokeCommand) continue;
    const parts = rs.smokeCommand.trim().split(/\s+/);
    const bin = parts[0] === 'node' ? process.execPath : parts[0];
    const args = parts.slice(1);
    const res = spawnSync(bin, args, { cwd: rootDir, encoding: 'utf8', stdio: 'pipe' });
    ran++;
    if (res.status !== 0) {
      errors.push(`SMOKE_FAIL (${rs.name}): "${rs.smokeCommand}" exited ${res.status}`);
    }
  }

  return { ok: errors.length === 0, tier: '2b-smoke', ran, errors };
}

export function runAllSkillEvals({ rootDir = DEFAULT_ROOT, skipSmoke = false } = {}) {
  const lint = lintSkills({ rootDir });
  const security = scanSkillsSecurity({ rootDir });
  let registry = null;
  const regPath = path.join(rootDir, 'skills', 'registry.json');
  if (fs.existsSync(regPath)) {
    try {
      registry = JSON.parse(fs.readFileSync(regPath, 'utf8'));
    } catch {
      registry = null;
    }
  }
  const trigger = evalSkillTriggers({ skills: lint.skills, registry });
  const smoke = skipSmoke
    ? { ok: true, tier: '2b-smoke', ran: 0, errors: [], skipped: true }
    : runSkillSmokeChecks({ rootDir, registry });

  const tiers = [lint, security, trigger, smoke];
  return {
    ok: tiers.every((t) => t.ok),
    tiers,
  };
}

export function runEvalSkillsCli(argv = []) {
  const json = argv.includes('--json');
  const skipSmoke = argv.includes('--skip-smoke');
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log([
      'eval-skills.mjs — 4-tier deterministic CI gate for skills/ and marketplace manifests',
      '',
      'Usage:',
      '  node tools/eval-skills.mjs [--json] [--skip-smoke]',
    ].join('\n'));
    return 0;
  }

  const result = runAllSkillEvals({ rootDir: DEFAULT_ROOT, skipSmoke });
  if (json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    for (const t of result.tiers) {
      console.log(`[${t.ok ? 'PASS' : 'FAIL'}] ${t.tier}${t.skipped ? ' (skipped)' : ''}`);
      for (const e of t.errors) console.log(`  - ${e}`);
    }
  }
  return result.ok ? 0 : 1;
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isCli) {
  process.exit(runEvalSkillsCli(process.argv.slice(2)));
}
