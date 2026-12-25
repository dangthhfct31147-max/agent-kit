#!/usr/bin/env node
// Deterministic ecosystem verifier for Antigravity, Codex, and Cursor (zero external dependencies).
// Runs cleanly on both WSL and Windows.
// Usage: node verify-ecosystem.mjs [--json]

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const toolingDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const isWsl = process.platform === 'linux' && fs.existsSync('/mnt/c/Users');
const winHome = isWsl ? '/mnt/c/Users/LEGION' : os.homedir();
const wslGeminiCfg = isWsl ? path.join(os.homedir(), '.gemini', 'config') : null;
const winGeminiCfg = path.join(winHome, '.gemini', 'config');
const asJson = process.argv.includes('--json');
const isFast = process.argv.includes('--fast');

const results = [];
const add = (id, status, detail) => results.push({ id, status, detail });

function sha256File(p) {
  return createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

function toLocal(p) {
  const s = p.replaceAll('\\', '/');
  if (isWsl) {
    const m = /^([A-Za-z]):\/(.+)$/.exec(s);
    if (m) return `/mnt/${m[1].toLowerCase()}/${m[2]}`;
  } else {
    const m = /^\/mnt\/([a-zA-Z])\/(.+)$/.exec(s);
    if (m) return `${m[1].toUpperCase()}:/${m[2]}`;
  }
  return s;
}

function parseFrontmatter(file) {
  const body = fs.readFileSync(file, 'utf8');
  const m = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/.exec(body);
  if (!m) return { ok: false, reason: 'MISSING_FRONTMATTER', bodyBytes: Buffer.byteLength(body) };
  const hdr = m[1];
  const name = /^name:[ \t]*["']?(.+?)["']?\s*$/m.exec(hdr)?.[1]?.trim();
  let desc = /^description:[ \t]*(.*)$/m.exec(hdr)?.[1] ?? '';
  if (/^[>|][-+]?\s*$/.test(desc.trim()) || desc.trim() === '') {
    desc = (/^description:[^\n]*\n((?:[ \t]+[^\n]*(?:\n|$))*)/m.exec(hdr)?.[1] ?? '').replace(/\s+/g, ' ').trim();
  } else {
    desc = desc.trim().replace(/^["']|["']$/g, '');
  }
  if (!name || !desc) return { ok: false, reason: 'MISSING_NAME_OR_DESC', bodyBytes: Buffer.byteLength(body) };
  return { ok: true, name, desc, bodyBytes: Buffer.byteLength(body) };
}

function listSkills(rootDir, { skipSystem = true } = {}) {
  const out = [];
  if (!fs.existsSync(rootDir)) return out;
  for (const ent of fs.readdirSync(rootDir, { withFileTypes: true })) {
    if (!ent.isDirectory()) continue;
    if (skipSystem && ent.name === '.system') continue;
    const md = path.join(rootDir, ent.name, 'SKILL.md');
    if (fs.existsSync(md)) out.push({ folder: ent.name, md });
  }
  return out;
}

// 1. Skill Pool & Deduplication
function checkSkillPool() {
  const roots = [
    ['portable', path.join(winHome, '.agents', 'skills')],
    ['codex', path.join(winHome, '.codex', 'skills')],
    ['cursor', path.join(winHome, '.cursor', 'skills')],
    ['win_gemini', path.join(winHome, '.gemini', 'skills')],
    ['win_ag', path.join(winHome, '.gemini', 'antigravity', 'skills')],
  ];
  const counts = {};
  const byName = new Map();
  const bad = [];
  const over24k = [];
  for (const [label, rdir] of roots) {
    const skills = listSkills(rdir);
    counts[label] = skills.length;
    for (const s of skills) {
      const fm = parseFrontmatter(s.md);
      if (!fm.ok) {
        bad.push(`${label}/${s.folder}:${fm.reason}`);
        continue;
      }
      if (fm.name.length > 64) bad.push(`${label}/${s.folder}:NAME_GT_64`);
      if (fm.desc.length > 1024) over24k.push(`${label}/${s.folder}:DESC_${fm.desc.length}`);
      if (fm.bodyBytes > 46080) over24k.push(`${label}/${s.folder}:BODY_${fm.bodyBytes}B`);
      if (!byName.has(fm.name)) byName.set(fm.name, []);
      byName.get(fm.name).push(`${label}/${s.folder}`);
    }
  }
  const dups = [...byName.entries()].filter(([, v]) => v.length > 1);
  const ok = bad.length === 0 && dups.length === 0 && counts.portable <= 50;
  const detail = `counts=${JSON.stringify(counts)}, dups=${dups.length}${dups.length ? ` (${dups.slice(0, 5).map(([k, v]) => `${k}:${v.join('+')}`).join(', ')})` : ''}, bad=${bad.length}, warnings=${over24k.length}`;
  add('skill-pool', ok ? (over24k.length ? 'WARN' : 'PASS') : 'FAIL', detail);
}

// 2. Antigravity WSL customization token budget estimate (< 16k of 20k cap)
function checkAntigravityBudget() {
  if (!wslGeminiCfg) {
    add('ag-wsl-budget', 'WARN', 'Skipped on non-WSL host');
    return;
  }
  const skillsJsonPath = path.join(wslGeminiCfg, 'skills.json');
  const cfgPath = path.join(wslGeminiCfg, 'config.json');
  if (!fs.existsSync(skillsJsonPath) || !fs.existsSync(cfgPath)) {
    add('ag-wsl-budget', 'FAIL', 'Missing ~/.gemini/config/skills.json or config.json');
    return;
  }
  const sj = JSON.parse(fs.readFileSync(skillsJsonPath, 'utf8'));
  let chars = 0;
  let skillCount = 0;
  for (const ent of sj.entries ?? []) {
    const dir = toLocal(ent.path);
    const wanted = ent.include_only ? new Set(ent.include_only) : null;
    const excluded = ent.exclude ? new Set(ent.exclude) : null;
    for (const s of listSkills(dir)) {
      if (wanted && !wanted.has(s.folder)) continue;
      if (excluded && excluded.has(s.folder)) continue;
      const fm = parseFrontmatter(s.md);
      if (fm.ok) {
        chars += fm.name.length + s.md.length + fm.desc.length;
        skillCount++;
      }
    }
  }
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  const pluginsDir = path.join(wslGeminiCfg, 'plugins');
  let pluginSkills = 0;
  if (fs.existsSync(pluginsDir)) {
    for (const [pname, pinfo] of Object.entries(cfg.plugins ?? {})) {
      if (pinfo.enabled === false) continue;
      const pSkillsDir = path.join(pluginsDir, pname, 'skills');
      for (const s of listSkills(pSkillsDir)) {
        const fm = parseFrontmatter(s.md);
        if (fm.ok) {
          chars += fm.name.length + s.md.length + fm.desc.length;
          pluginSkills++;
        }
      }
    }
  }
  const estTokens = Math.round(chars / 4);
  add(
    'ag-wsl-budget',
    estTokens < 16000 ? 'PASS' : 'WARN',
    `sharedSkills=${skillCount}, enabledPluginSkills=${pluginSkills}, estTokens≈${estTokens}/20000`
  );
}

// 3. Policy & sync integrity
function checkPolicySync() {
  const srcAgents = path.join(toolingDir, 'AGENTS.md');
  const codexAgents = path.join(winHome, '.codex', 'AGENTS.md');
  const policyState = JSON.parse(fs.readFileSync(path.join(toolingDir, 'state', 'policy-sync.json'), 'utf8'));
  const srcBytes = fs.statSync(srcAgents).size;
  const srcMatch = sha256File(srcAgents) === policyState.sourceHash;
  const dstMatch = sha256File(codexAgents) === policyState.renderedHash;
  let sharedOk = false;
  let sharedDetail = '';
  try {
    const out = execFileSync(process.execPath, [path.join(toolingDir, 'sync-shared-guidance.mjs'), '--check'], { encoding: 'utf8' });
    sharedOk = true;
    sharedDetail = out.trim();
  } catch (err) {
    sharedDetail = (err.stdout || err.stderr || err.message).trim();
  }
  const ok = srcBytes < 24000 && srcMatch && dstMatch && sharedOk;
  const status = !ok ? 'FAIL' : srcBytes > 2500 ? 'WARN' : 'PASS';
  const budgetNote = srcBytes > 2500 ? ' (budget>2500B)' : ' (budget<=2500B)';
  add('policy-sync', status, `AGENTS.md=${srcBytes}B${budgetNote}, policyHash=${srcMatch && dstMatch}, shared=${sharedDetail}`);
}

// 4. Reference integrity across guidance files
function checkReferenceIntegrity() {
  const known = new Set();
  for (const r of [
    path.join(winHome, '.agents', 'skills'),
    path.join(winHome, '.codex', 'skills'),
    path.join(winHome, '.cursor', 'skills'),
    path.join(winHome, '.cursor', 'skills-cursor'),
  ]) {
    for (const s of listSkills(r)) known.add(s.folder);
  }
  const refFiles = [
    path.join(toolingDir, 'codex-macros.md'),
    path.join(toolingDir, 'codex-web-references.md'),
    path.join(toolingDir, 'shared-skills.md'),
    path.join(toolingDir, 'AGENTS.md'),
    path.join(toolingDir, 'workflows.md'),
  ];
  const missing = [];
  for (const rf of refFiles) {
    if (!fs.existsSync(rf)) { missing.push(`${path.basename(rf)}:MISSING_FILE`); continue; }
    const txt = fs.readFileSync(rf, 'utf8');
    // Match markdown links to SKILL.md
    for (const m of txt.matchAll(/\(([^)]+SKILL\.md)\)/g)) {
      const target = toLocal(path.resolve(path.dirname(rf), m[1]));
      if (!fs.existsSync(target)) missing.push(`${path.basename(rf)}->${m[1]}`);
    }
    // Match markdown links to rules/*.md
    for (const m of txt.matchAll(/\(([^)]*rules\/[a-z0-9-]+\.md)\)/g)) {
      const raw = m[1];
      const target = /^[A-Za-z]:\//.test(raw) || raw.startsWith('/mnt/')
        ? toLocal(raw)
        : toLocal(path.resolve(path.dirname(rf), raw));
      if (!fs.existsSync(target)) missing.push(`${path.basename(rf)}->${raw}`);
    }
    // Match backticked skill names in codex-macros.md lines with →
    if (path.basename(rf) === 'codex-macros.md') {
      for (const m of txt.matchAll(/→\s*`([a-z0-9-]+)`/g)) {
        if (!known.has(m[1])) missing.push(`codex-macros->${m[1]}`);
      }
    }
  }
  add('ref-integrity', missing.length === 0 ? 'PASS' : 'FAIL', missing.length === 0 ? 'all SKILL.md links and macro targets resolve' : `missing=${missing.join(', ')}`);
}

// 5. 3-client alignment (Antigravity WSL+Win, Codex, Cursor)
function checkThreeClients() {
  // Antigravity WSL & Win
  for (const [label, cfgDir] of [['ag-wsl', wslGeminiCfg], ['ag-win', winGeminiCfg]]) {
    if (!cfgDir) continue;
    const am = path.join(cfgDir, 'AGENTS.md');
    const sj = path.join(cfgDir, 'skills.json');
    const ok = fs.existsSync(am) && fs.existsSync(sj);
    let detail = ok ? 'AGENTS.md + skills.json present' : 'MISSING AGENTS.md or skills.json';
    if (ok) {
      const parsed = JSON.parse(fs.readFileSync(sj, 'utf8'));
      const badPaths = [];
      for (const ent of parsed.entries ?? []) {
        const d = toLocal(ent.path);
        if (!fs.existsSync(d)) badPaths.push(ent.path);
        for (const nm of ent.include_only ?? []) {
          if (!fs.existsSync(path.join(d, nm, 'SKILL.md'))) badPaths.push(`${ent.path}/${nm}`);
        }
      }
      if (badPaths.length) {
        add(label, 'FAIL', `broken paths: ${badPaths.join(', ')}`);
        continue;
      }
      detail += ` (${parsed.entries.length} entries valid)`;
    }
    add(label, ok ? 'PASS' : 'FAIL', detail);
  }

  // Codex config.toml
  const tomlPath = path.join(winHome, '.codex', 'config.toml');
  const toml = fs.readFileSync(tomlPath, 'utf8');
  const staleDisabled = [];
  for (const m of toml.matchAll(/\[\[skills\.config\]\]\s*\npath\s*=\s*"([^"]+)"\s*\nenabled\s*=\s*false/g)) {
    const p = toLocal(m[1]);
    if (!fs.existsSync(p)) staleDisabled.push(m[1]);
  }
  const sections = toml.split(/^(\[.+?\])\s*$/m);
  let mcpEnabled = 0, pluginsEnabled = 0, pluginsDisabled = 0;
  for (let i = 1; i < sections.length; i += 2) {
    const hdr = sections[i].trim();
    const body = sections[i + 1] ?? '';
    const isDisabled = /^\s*enabled\s*=\s*false/m.test(body);
    if (hdr.startsWith('[mcp_servers.') && hdr.split('.').length === 2 && !isDisabled) mcpEnabled++;
    if (hdr.startsWith('[plugins.')) { if (isDisabled) pluginsDisabled++; else pluginsEnabled++; }
  }
  add(
    'codex-config',
    staleDisabled.length === 0 && mcpEnabled <= 10 ? 'PASS' : 'FAIL',
    `mcpEnabled=${mcpEnabled}, pluginsEnabled=${pluginsEnabled}, pluginsDisabled=${pluginsDisabled}, staleDisabledSkills=${staleDisabled.length}`
  );

  // Cursor mcp.json, hooks.json, AppData rules
  const mcp = JSON.parse(fs.readFileSync(path.join(winHome, '.cursor', 'mcp.json'), 'utf8'));
  const mcpServers = mcp.mcpServers ?? {};
  const cursorMcpEnabled = Object.values(mcpServers).filter(v => !v.disabled).length;
  const hooksPath = path.join(winHome, '.cursor', 'hooks.json');
  const hooksValid = fs.existsSync(hooksPath) && Boolean(JSON.parse(fs.readFileSync(hooksPath, 'utf8')).hooks?.sessionStart?.length);
  let hookExitOk = false;
  try {
    const out = execFileSync(process.execPath, [path.join(toolingDir, 'cursor-policy-hook.mjs')], { input: '{}', encoding: 'utf8' });
    JSON.parse(out);
    hookExitOk = true;
  } catch {}
  const rulesDir = path.join(winHome, 'AppData', 'Roaming', 'Cursor', 'User', 'rules');
  let alwaysOnLegacy = 0;
  if (fs.existsSync(rulesDir)) {
    for (const fn of fs.readdirSync(rulesDir)) {
      const fp = path.join(rulesDir, fn);
      if (fs.statSync(fp).isFile() && /alwaysApply:\s*true/.test(fs.readFileSync(fp, 'utf8'))) alwaysOnLegacy++;
    }
  }
  add(
    'cursor-config',
    cursorMcpEnabled <= 10 && hooksValid && hookExitOk && alwaysOnLegacy === 0 ? 'PASS' : 'FAIL',
    `mcpEnabled=${cursorMcpEnabled}/${Object.keys(mcpServers).length}, hooksValid=${hooksValid}, hookSmoke=${hookExitOk}, legacyAlwaysApply=${alwaysOnLegacy}`
  );
}

// 6. Project AGENTS.md coverage
function checkProjectAgentsMd() {
  const base = isWsl ? '/mnt/e/Work/Local/Projects' : 'E:/Work/Local/Projects';
  const projects = ['EWC', 'Glucose_Care', 'ProjectOS', 'kali-ai', 'FolderFlow'];
  const missing = projects.filter(p => !fs.existsSync(path.join(base, p, 'AGENTS.md')));
  add('project-agents-md', missing.length === 0 ? 'PASS' : 'FAIL', `${projects.length - missing.length}/${projects.length} present${missing.length ? ` (missing: ${missing.join(', ')})` : ''}`);
}

// 7. MCP hygiene check (silent AgentMemory + Antigravity Win/WSL configs)
function checkMcpHygiene() {
  const issues = [];
  const iiiCfg = path.join(toolingDir, 'agentmemory', 'iii-config.yaml');
  if (!fs.existsSync(iiiCfg) || /iii-exec/.test(fs.readFileSync(iiiCfg, 'utf8'))) {
    issues.push('iii-config.yaml still contains iii-exec (console popup risk)');
  }
  const winMcpPath = path.join(winGeminiCfg, 'mcp_config.json');
  if (fs.existsSync(winMcpPath)) {
    try {
      const wm = JSON.parse(fs.readFileSync(winMcpPath, 'utf8')).mcpServers ?? {};
      if (wm.agentmemory?.env?.AGENTMEMORY_SECRET === '') issues.push('ag-win agentmemory has empty AGENTMEMORY_SECRET');
      if (JSON.stringify(wm.codegraph ?? {}).includes('Business_manager')) issues.push('ag-win codegraph has stale D:\\work\\Business_manager path');
    } catch { issues.push('ag-win mcp_config.json invalid JSON'); }
  } else {
    issues.push('ag-win mcp_config.json missing');
  }
  if (wslGeminiCfg) {
    const wslMcpPath = path.join(wslGeminiCfg, 'mcp_config.json');
    if (fs.existsSync(wslMcpPath)) {
      try {
        const lm = JSON.parse(fs.readFileSync(wslMcpPath, 'utf8')).mcpServers ?? {};
        for (const req of ['agentmemory', 'chrome-devtools']) {
          if (!lm[req]) issues.push(`ag-wsl mcp_config.json missing ${req}`);
          else if (!fs.existsSync(lm[req].command)) issues.push(`ag-wsl ${req} command missing: ${lm[req].command}`);
        }
      } catch { issues.push('ag-wsl mcp_config.json invalid JSON'); }
    } else {
      issues.push('ag-wsl mcp_config.json missing');
    }
  }
  add('mcp-hygiene', issues.length === 0 ? 'PASS' : 'FAIL', issues.length === 0 ? 'no iii-exec popup, ag-win & ag-wsl MCP valid' : issues.join('; '));
}

// 8. Rollback check
function checkBackup() {
  if (isFast) {
    add('rollback-check', 'SKIP', 'skipped with --fast');
    return;
  }
  const restore = path.join(toolingDir, 'backups', '2026-12-24-ecosystem-overhaul', 'restore.mjs');
  if (!fs.existsSync(restore)) {
    add('rollback-check', 'WARN', 'restore.mjs not found');
    return;
  }
  try {
    const out = execFileSync(process.execPath, [restore, '--check'], { encoding: 'utf8' });
    const j = JSON.parse(out);
    add('rollback-check', j.ok ? 'PASS' : 'FAIL', `configs=${j.checkedConfigs}, archivedSkills=${j.checkedArchives}`);
  } catch (err) {
    add('rollback-check', 'FAIL', err.message.slice(0, 120));
  }
}

checkSkillPool();
checkAntigravityBudget();
checkPolicySync();
checkReferenceIntegrity();
checkThreeClients();
checkProjectAgentsMd();
checkMcpHygiene();
checkBackup();

const hasFail = results.some(r => r.status === 'FAIL');
if (asJson) {
  console.log(JSON.stringify({ ok: !hasFail, checks: results }, null, 2));
} else {
  console.log('=== verify-ecosystem ===');
  for (const r of results) {
    console.log(`[${r.status.padEnd(4)}] ${r.id.padEnd(18)} ${r.detail}`);
  }
  console.log(`OVERALL: ${hasFail ? 'FAIL' : 'PASS'}`);
}
process.exit(hasFail ? 1 : 0);
