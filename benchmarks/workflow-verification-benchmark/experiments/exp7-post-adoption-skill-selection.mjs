import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { countTokensBpeLike } from './exp1-codebase-metrics.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BENCH_ROOT = path.resolve(__dirname, '..');
const RESULTS_DIR = path.join(BENCH_ROOT, 'results');

const TOOLING = '/mnt/c/Users/LEGION/.agent-tooling';
const BACKUP = path.join(TOOLING, 'backups/2026-12-24-canonical-skills-thin-rules');
const SKILLS_CATALOG = path.join(TOOLING, 'antigravity/skills.json.example');
const REPORT_COPY = path.join(TOOLING, 'reports/canonical-skills-thin-rules-2026-12-24.md');

function toLocal(p) {
  return p.replace(/^C:\//i, '/mnt/c/');
}

function parseFrontmatter(text) {
  const m = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!m) return { name: '', desc: '' };
  const hdr = m[1];
  const name = /^name:[ \t]*["']?(.+?)["']?\s*$/m.exec(hdr)?.[1]?.trim() ?? '';
  let desc = /^description:[ \t]*(.*)$/m.exec(hdr)?.[1] ?? '';
  if (/^[>|][-+]?\s*$/.test(desc.trim()) || desc.trim() === '') {
    desc = (/^description:[^\n]*\n((?:[ \t]+[^\n]*(?:\n|$))*)/m.exec(hdr)?.[1] ?? '').replace(/\s+/g, ' ').trim();
  } else {
    desc = desc.trim().replace(/^["']|["']$/g, '');
  }
  return { name, desc };
}

function tokenize(text) {
  return (text.toLowerCase().match(/[a-z0-9_]+|[\u00c0-\u024f\u1e00-\u1eff]+/g) || [])
    .filter((t) => t.length > 1);
}

function bm25Rank(docs, query, k1 = 1.5, b = 0.75) {
  const tokenized = docs.map((d) => ({
    name: d.name,
    tokens: tokenize(`${d.name.replace(/-/g, ' ')} ${d.name.replace(/-/g, ' ')} ${d.desc}`)
  }));
  const avgdl = tokenized.reduce((s, d) => s + d.tokens.length, 0) / Math.max(tokenized.length, 1);
  const df = new Map();
  for (const d of tokenized) for (const t of new Set(d.tokens)) df.set(t, (df.get(t) || 0) + 1);
  const qTokens = tokenize(query);
  const N = tokenized.length;
  return tokenized
    .map((d) => {
      const tf = new Map();
      for (const t of d.tokens) tf.set(t, (tf.get(t) || 0) + 1);
      let score = 0;
      for (const qt of qTokens) {
        const freq = tf.get(qt) || 0;
        if (freq === 0) continue;
        const nq = df.get(qt) || 0;
        const idf = Math.log(1 + (N - nq + 0.5) / (nq + 0.5));
        score += idf * ((freq * (k1 + 1)) / (freq + k1 * (1 - b + b * (d.tokens.length / avgdl))));
      }
      return { name: d.name, score: Number(score.toFixed(4)) };
    })
    .sort((x, y) => y.score - x.score || x.name.localeCompare(y.name));
}

function loadLiveSkills() {
  const manifest = JSON.parse(fs.readFileSync(SKILLS_CATALOG, 'utf8'));
  const skills = [];
  for (const ent of manifest.entries) {
    const dir = toLocal(ent.path);
    const names = ent.include_only
      ? [...ent.include_only]
      : fs.readdirSync(dir, { withFileTypes: true })
          .filter((d) => d.isDirectory() && !d.name.startsWith('.') && fs.existsSync(path.join(dir, d.name, 'SKILL.md')))
          .map((d) => d.name)
          .sort();
    for (const name of names) {
      const raw = fs.readFileSync(path.join(dir, name, 'SKILL.md'), 'utf8');
      const fm = parseFrontmatter(raw);
      skills.push({
        name,
        desc: fm.desc,
        descBytes: Buffer.byteLength(fm.desc),
        descTokens: countTokensBpeLike(`${name}: ${fm.desc}`),
        bodyBytes: Buffer.byteLength(raw)
      });
    }
  }
  return skills.sort((a, b) => a.name.localeCompare(b.name));
}

function loadBeforeSkillsFromBackup(liveSkills) {
  const byName = new Map(liveSkills.map((s) => [s.name, { ...s }]));
  // Replace modified skills with their pre-change backup SKILL.md
  const backupSkillFiles = [
    'design-taste-frontend',
    'playwright',
    'improve-codebase-architecture',
    'diagram-design',
    'agent-browser',
    'planning-with-files',
    'use-railway',
    'winui-app'
  ];
  for (const name of backupSkillFiles) {
    const raw = fs.readFileSync(path.join(BACKUP, `skills/${name}-SKILL.md`), 'utf8');
    const fm = parseFrontmatter(raw);
    byName.set(name, {
      name,
      desc: fm.desc,
      descBytes: Buffer.byteLength(fm.desc),
      descTokens: countTokensBpeLike(`${name}: ${fm.desc}`),
      bodyBytes: Buffer.byteLength(raw)
    });
  }
  // Restore archived skills into BEFORE snapshot
  for (const name of ['high-end-visual-design', 'redesign-existing-projects', 'playwright-interactive', 'zoom-out']) {
    const raw = fs.readFileSync(path.join(BACKUP, `archived-skills/${name}/SKILL.md`), 'utf8');
    const fm = parseFrontmatter(raw);
    byName.set(name, {
      name,
      desc: fm.desc,
      descBytes: Buffer.byteLength(fm.desc),
      descTokens: countTokensBpeLike(`${name}: ${fm.desc}`),
      bodyBytes: Buffer.byteLength(raw)
    });
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function buildSuite() {
  return [
    // Group A: 6 Merged-Skill Absorption tests
    { id: 'A1', group: 'A_merged', query: 'design high-end agency website visual typography double-bezel fluid motion', beforeGt: 'high-end-visual-design', afterGt: 'design-taste-frontend' },
    { id: 'A2', group: 'A_merged', query: 'audit and redesign existing website remove generic AI patterns without breaking functionality', beforeGt: 'redesign-existing-projects', afterGt: 'design-taste-frontend' },
    { id: 'A3', group: 'A_merged', query: 'upgrade existing app UI to premium quality audit typography layout colors', beforeGt: 'redesign-existing-projects', afterGt: 'design-taste-frontend' },
    { id: 'A4', group: 'A_merged', query: 'persistent browser and Electron session via js_repl for fast iterative UI debugging', beforeGt: 'playwright-interactive', afterGt: 'playwright' },
    { id: 'A5', group: 'A_merged', query: 'zoom out to higher-level perspective map modules and callers in unfamiliar code', beforeGt: 'zoom-out', afterGt: 'improve-codebase-architecture' },
    { id: 'A6', group: 'A_merged', query: 'bigger picture overview of how a section of code fits with callers and domain glossary', beforeGt: 'zoom-out', afterGt: 'improve-codebase-architecture' },

    // Group B: 10 Shortened-Description Recall tests
    { id: 'B1', group: 'B_shortened', query: 'create branded architecture flowchart sequence diagram HTML SVG PNG', beforeGt: 'diagram-design', afterGt: 'diagram-design' },
    { id: 'B2', group: 'B_shortened', query: 'import Mermaid drawio excalidraw PlantUML into interactive SVG diagram', beforeGt: 'diagram-design', afterGt: 'diagram-design' },
    { id: 'B3', group: 'B_shortened', query: 'agent-browser CLI exploratory QA bug hunt Vercel Sandbox microVMs', beforeGt: 'agent-browser', afterGt: 'agent-browser' },
    { id: 'B4', group: 'B_shortened', query: 'scrape web data click buttons fill forms AWS Bedrock AgentCore cloud browser', beforeGt: 'agent-browser', afterGt: 'agent-browser' },
    { id: 'B5', group: 'B_shortened', query: 'persistent file-based planning task_plan.md findings.md progress.md 5+ tool calls', beforeGt: 'planning-with-files', afterGt: 'planning-with-files' },
    { id: 'B6', group: 'B_shortened', query: 'multi-step work local session recovery --metadata --replay verify-plan.py', beforeGt: 'planning-with-files', afterGt: 'planning-with-files' },
    { id: 'B7', group: 'B_shortened', query: 'deploy Postgres database and object storage bucket on Railway with railway up', beforeGt: 'use-railway', afterGt: 'use-railway' },
    { id: 'B8', group: 'B_shortened', query: 'Railway feature flags OTLP tracing troubleshoot build failures env vars', beforeGt: 'use-railway', afterGt: 'use-railway' },
    { id: 'B9', group: 'B_shortened', query: 'bootstrap WinUI 3 desktop app C# Windows App SDK CommunityToolkit', beforeGt: 'winui-app', afterGt: 'winui-app' },
    { id: 'B10', group: 'B_shortened', query: 'WinUI 3 XAML controls navigation windowing theming deployment', beforeGt: 'winui-app', afterGt: 'winui-app' },

    // Group C: 8 Negative / False-Positive Trap tests (ensure use-railway / agent-browser do NOT hijack)
    { id: 'C1', group: 'C_trap', query: 'deploy Workers and Pages app to Cloudflare with custom domain', beforeGt: 'cloudflare-deploy', afterGt: 'cloudflare-deploy', forbidden: ['use-railway'] },
    { id: 'C2', group: 'C_trap', query: 'design REST API schema error contract and idempotency validation', beforeGt: 'api-and-interface-design', afterGt: 'api-and-interface-design', forbidden: ['use-railway'] },
    { id: 'C3', group: 'C_trap', query: 'build app signup and login flow unit tests using TDD red green refactor', beforeGt: 'tdd', afterGt: 'tdd', forbidden: ['use-railway'] },
    { id: 'C4', group: 'C_trap', query: 'diagnose backend service bug and check database error logs', beforeGt: 'diagnose', afterGt: 'diagnose', forbidden: ['use-railway', 'agent-browser'] },
    { id: 'C5', group: 'C_trap', query: 'automate real browser from terminal using playwright-cli wrapper script', beforeGt: 'playwright', afterGt: 'playwright', forbidden: ['agent-browser'] },
    { id: 'C6', group: 'C_trap', query: 'refactor Python script with type hints context managers and clean exceptions', beforeGt: 'python-patterns', afterGt: 'python-patterns', forbidden: ['use-railway'] },
    { id: 'C7', group: 'C_trap', query: 'review git diff PR against coding standards and feature spec', beforeGt: 'code-review', afterGt: 'code-review', forbidden: ['use-railway'] },
    { id: 'C8', group: 'C_trap', query: 'take a desktop OS window screenshot of the running Windows app', beforeGt: 'screenshot', afterGt: 'screenshot', forbidden: ['agent-browser'] },

    // Group D: 16 Core Regression tests
    { id: 'D1', group: 'D_core', query: 'reproduce minimise hypothesise instrument hard bug performance regression', beforeGt: 'diagnose', afterGt: 'diagnose' },
    { id: 'D2', group: 'D_core', query: 'red-green-refactor test-first development integration tests', beforeGt: 'tdd', afterGt: 'tdd' },
    { id: 'D3', group: 'D_core', query: 'review changes since commit branch merge-base Standards and Spec axes', beforeGt: 'code-review', afterGt: 'code-review' },
    { id: 'D4', group: 'D_core', query: 'làm gọn code cải thiện readability giảm nesting khi refactor', beforeGt: 'code-simplifier', afterGt: 'code-simplifier' },
    { id: 'D5', group: 'D_core', query: 'thẩm định kế hoạch kỹ thuật dự án mới lựa chọn kiến trúc rủi ro', beforeGt: 'technical-design-review', afterGt: 'technical-design-review' },
    { id: 'D6', group: 'D_core', query: 'cross-client handoff checkpoint .agent-handoff.md switching Codex Cursor Antigravity', beforeGt: 'handoff-checkpoint', afterGt: 'handoff-checkpoint' },
    { id: 'D7', group: 'D_core', query: 'REST GraphQL API contract schema compatibility validation idempotency', beforeGt: 'api-and-interface-design', afterGt: 'api-and-interface-design' },
    { id: 'D8', group: 'D_core', query: 'viết review Python type hints generator context manager exception', beforeGt: 'python-patterns', afterGt: 'python-patterns' },
    { id: 'D9', group: 'D_core', query: 'threat model trust boundaries assets attacker capabilities abuse paths AppSec', beforeGt: 'security-threat-model', afterGt: 'security-threat-model' },
    { id: 'D10', group: 'D_core', query: 'agent evaluation deterministic checks regression suites multi-dimensional rubrics', beforeGt: 'evaluation', afterGt: 'evaluation' },
    { id: 'D11', group: 'D_core', query: 'so sánh A/B hai skill hoặc hai prompt chấm mù phát hiện hồi quy', beforeGt: 'compare-skill-runs', afterGt: 'compare-skill-runs' },
    { id: 'D12', group: 'D_core', query: 'tối ưu hiệu năng hoặc chi phí mốc đo trước sau kiểm hồi quy', beforeGt: 'optimize-with-baseline', afterGt: 'optimize-with-baseline' },
    { id: 'D13', group: 'D_core', query: 'nghiệm thu luồng ứng dụng trên UI CLI service kiểm dữ liệu sau khi mở lại', beforeGt: 'verify-app-flow', afterGt: 'verify-app-flow' },
    { id: 'D14', group: 'D_core', query: 'rewrite AI-sounding prose remove dashes inflated claims bold labels filler', beforeGt: 'humanizer', afterGt: 'humanizer' },
    { id: 'D15', group: 'D_core', query: 'debug failing GitHub PR checks GitHub Actions logs gh CLI', beforeGt: 'gh-fix-ci', afterGt: 'gh-fix-ci' },
    { id: 'D16', group: 'D_core', query: 'nghiên cứu nhiều nguồn kiểm thông tin hiện hành so sánh lựa chọn mâu thuẫn', beforeGt: 'evidence-research', afterGt: 'evidence-research' }
  ];
}

function evalSnapshot(skills, suite, gtField) {
  let top1 = 0;
  let top3 = 0;
  let collisions = 0;
  let trapHits = 0;
  let trapTotal = 0;
  const failures = [];
  const lowMargins = [];

  for (const t of suite) {
    const gt = t[gtField];
    const ranked = bm25Rank(skills, t.query);
    const r1 = ranked[0];
    const r2 = ranked[1];
    const ok1 = r1?.name === gt;
    const ok3 = ranked.slice(0, 3).some((r) => r.name === gt);
    if (ok1) top1++;
    if (ok3) top3++;
    else failures.push({ id: t.id, group: t.group, expected: gt, gotTop3: ranked.slice(0, 3) });
    if (!ok1 && ok3) failures.push({ id: t.id, group: t.group, expected: gt, gotTop3: ranked.slice(0, 3), rank: ranked.findIndex((r) => r.name === gt) + 1 });
    if (r1 && r2 && r1.score > 0 && r2.score >= 0.75 * r1.score) {
      collisions++;
      lowMargins.push({ id: t.id, top1: r1, top2: r2, ratio: Number((r2.score / r1.score).toFixed(2)) });
    }
    if (t.forbidden) {
      trapTotal++;
      if (t.forbidden.includes(r1?.name) || t.forbidden.includes(r2?.name)) trapHits++;
    }
  }

  return {
    skillCount: skills.length,
    totalDescBytes: skills.reduce((s, x) => s + x.descBytes, 0),
    totalDescTokens: skills.reduce((s, x) => s + x.descTokens, 0),
    top1Count: top1,
    top1Pct: Number(((top1 / suite.length) * 100).toFixed(1)),
    top3Count: top3,
    top3Pct: Number(((top3 / suite.length) * 100).toFixed(1)),
    collisions,
    collisionPct: Number(((collisions / suite.length) * 100).toFixed(1)),
    trapHits,
    trapTotal,
    failures,
    lowMargins
  };
}

function evalRulePointers() {
  const agentsText = fs.readFileSync(path.join(TOOLING, 'AGENTS.md'), 'utf8');
  const lines = agentsText.split(/\r?\n/);
  const pointerDocs = [];
  for (const line of lines) {
    const m = /\(([^)]*rules\/([a-z0-9-]+\.md))\)/.exec(line);
    if (m) pointerDocs.push({ name: m[2], desc: line.replace(/\[.*?\]\(.*?\)/g, '') });
  }
  assert.equal(pointerDocs.length, 5, `Expected 5 rule pointers in AGENTS.md, got ${pointerDocs.length}`);

  const tests = [
    { q: 'chia module mới cân nhắc chạy song song 3 client bàn giao chat handoff', gt: 'hybrid-3client-and-handoff.md' },
    { q: 'tạo subagent phân công công việc giới hạn chạy 30 lệnh', gt: 'hybrid-3client-and-handoff.md' },
    { q: 'sửa code thiết kế API Python môi trường ảo venv', gt: 'coding-and-python.md' },
    { q: 'tra cứu quan hệ symbol CodeGraph refactor kiến trúc', gt: 'coding-and-python.md' },
    { q: 'nghiên cứu nhiều nguồn rà soát báo cáo phân tích ProjectOS', gt: 'evidence-and-reports.md' },
    { q: 'biên tập văn bản Humanizer vẽ sơ đồ HTML SVG làm slide Canva', gt: 'evidence-and-reports.md' },
    { q: 'thao tác nền ứng dụng Windows Cua Driver Chrome DevTools trace', gt: 'windows-and-desktop.md' },
    { q: 'thiết kế app desktop Windows ảnh hưởng CPU GPU pin', gt: 'windows-and-desktop.md' },
    { q: 'bảo trì sửa rule skill hook MCP cấu hình đồng bộ 3 client', gt: 'agent-environment.md' },
    { q: 'tra phiên bản API thư viện qua Context7 kiểm chứng môi trường agent', gt: 'agent-environment.md' }
  ];

  let hits = 0;
  const details = tests.map((t) => {
    const top = bm25Rank(pointerDocs, t.q)[0];
    const ok = top?.name === t.gt;
    if (ok) hits++;
    return { q: t.q, expected: t.gt, got: top?.name, ok };
  });

  const avgRuleBytes = Math.round(
    pointerDocs.reduce((s, d) => s + fs.statSync(path.join(TOOLING, 'rules', d.name)).size, 0) / pointerDocs.length
  );
  return { hits, total: tests.length, accuracyPct: Number(((hits / tests.length) * 100).toFixed(1)), avgRuleBytes, details };
}

function main() {
  const afterSkills = loadLiveSkills();
  const beforeSkills = loadBeforeSkillsFromBackup(afterSkills);
  assert.equal(beforeSkills.length, 47, `Expected 47 before skills, got ${beforeSkills.length}`);
  assert.equal(afterSkills.length, 43, `Expected 43 after skills, got ${afterSkills.length}`);

  const suite = buildSuite();
  assert.equal(suite.length, 40);

  const beforeEval = evalSnapshot(beforeSkills, suite, 'beforeGt');
  const afterEval = evalSnapshot(afterSkills, suite, 'afterGt');

  const oldAgentsText = fs.readFileSync(path.join(BACKUP, 'AGENTS.md'), 'utf8');
  const newAgentsText = fs.readFileSync(path.join(TOOLING, 'AGENTS.md'), 'utf8');
  const oldWorkflowsText = fs.readFileSync(path.join(BACKUP, 'workflows.md'), 'utf8');
  const newWorkflowsText = fs.readFileSync(path.join(TOOLING, 'workflows.md'), 'utf8');

  const ruleEval = evalRulePointers();

  const report = {
    generatedAt: new Date().toISOString(),
    agentsDelta: {
      beforeBytes: Buffer.byteLength(oldAgentsText),
      afterBytes: Buffer.byteLength(newAgentsText),
      savedPct: Number((((Buffer.byteLength(oldAgentsText) - Buffer.byteLength(newAgentsText)) / Buffer.byteLength(oldAgentsText)) * 100).toFixed(1)),
      beforeTokens: countTokensBpeLike(oldAgentsText),
      afterTokens: countTokensBpeLike(newAgentsText)
    },
    workflowsDelta: {
      beforeBytes: Buffer.byteLength(oldWorkflowsText),
      afterBytes: Buffer.byteLength(newWorkflowsText),
      savedPct: Number((((Buffer.byteLength(oldWorkflowsText) - Buffer.byteLength(newWorkflowsText)) / Buffer.byteLength(oldWorkflowsText)) * 100).toFixed(1))
    },
    skillSelection: { before: beforeEval, after: afterEval },
    rulePointerRouting: ruleEval
  };

  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  fs.writeFileSync(path.join(RESULTS_DIR, 'exp7-skill-selection-eval.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');

  const descSavedPct = (((beforeEval.totalDescBytes - afterEval.totalDescBytes) / beforeEval.totalDescBytes) * 100).toFixed(1);
  const md = [
    '# Nghiệm thu Canonical Skill Owners + `AGENTS.md` lõi mỏng + On-Demand `rules/<task>.md` (`exp7`)',
    '',
    `- Thời gian chạy: \`${report.generatedAt}\``,
    `- Phương pháp: so sánh trực tiếp snapshot **TRƯỚC** (đọc từ backup \`2026-12-24-canonical-skills-thin-rules\`) và **SAU** (đọc từ hệ thống thật đang chạy) trên **40 câu prompt thực chiến** + **10 kịch bản rule pointer**.`,
    '',
    '## 1. Mức giảm Context Load đo thực tế',
    '| Thành phần | Trước | Sau | Giảm |',
    '|---|---:|---:|---:|',
    `| \`AGENTS.md\` (luôn nạp mọi lượt) | ${report.agentsDelta.beforeBytes} B (~${report.agentsDelta.beforeTokens} tok) | **${report.agentsDelta.afterBytes} B (~${report.agentsDelta.afterTokens} tok)** | **-${report.agentsDelta.savedPct}%** |`,
    `| \`workflows.md\` | ${report.workflowsDelta.beforeBytes} B | **${report.workflowsDelta.afterBytes} B** | **-${report.workflowsDelta.savedPct}%** |`,
    `| Shared skill pool | 47 skills | **43 skills** (WSL: **42**, 0 trùng plugin) | **-4 skills** |`,
    `| Tổng \`description\` metadata | ${beforeEval.totalDescBytes} B (~${beforeEval.totalDescTokens} tok) | **${afterEval.totalDescBytes} B (~${afterEval.totalDescTokens} tok)** | **-${descSavedPct}%** |`,
    '',
    '## 2. Khả năng chọn skill của agent (40 prompt: A=merged, B=shortened, C=traps, D=core)',
    '| Chỉ số | Trước (47 skills) | Sau (43 canonical skills) | Thay đổi |',
    '|---|---:|---:|---|',
    `| Top-1 Accuracy | ${beforeEval.top1Count}/40 (${beforeEval.top1Pct}%) | **${afterEval.top1Count}/40 (${afterEval.top1Pct}%)** | ${afterEval.top1Count - beforeEval.top1Count >= 0 ? '+' : ''}${afterEval.top1Count - beforeEval.top1Count} |`,
    `| Top-3 Recall | ${beforeEval.top3Count}/40 (${beforeEval.top3Pct}%) | **${afterEval.top3Count}/40 (${afterEval.top3Pct}%)** | ${afterEval.top3Count - beforeEval.top3Count >= 0 ? '+' : ''}${afterEval.top3Count - beforeEval.top3Count} |`,
    `| Collision (top2 ≥ 0.75·top1) | ${beforeEval.collisions}/40 (${beforeEval.collisionPct}%) | **${afterEval.collisions}/40 (${afterEval.collisionPct}%)** | ${afterEval.collisions - beforeEval.collisions >= 0 ? '+' : ''}${afterEval.collisions - beforeEval.collisions} |`,
    `| False-positive traps (Top-1/Top-2) | ${beforeEval.trapHits}/${beforeEval.trapTotal} | **${afterEval.trapHits}/${afterEval.trapTotal}** | ${afterEval.trapHits - beforeEval.trapHits >= 0 ? '+' : ''}${afterEval.trapHits - beforeEval.trapHits} |`,
    '',
    `### Ca chưa đạt Top-1 ở bản SAU (${afterEval.failures.length})`,
    ...(afterEval.failures.length
      ? afterEval.failures.map((f) => `- \`${f.id}\` (${f.group}): kỳ vọng \`${f.expected}\`, nhận \`${f.gotTop3.map((g) => `${g.name}:${g.score}`).join(', ')}\``)
      : ['- Không có ca nào trượt Top-1.']),
    '',
    `### Cặp sát nút (collision margin ≥ 0.75) ở bản SAU (${afterEval.lowMargins.length})`,
    ...(afterEval.lowMargins.length
      ? afterEval.lowMargins.map((m) => `- \`${m.id}\`: \`${m.top1.name}\` (${m.top1.score}) vs \`${m.top2.name}\` (${m.top2.score}) — ratio=${m.ratio}`)
      : ['- Không có cặp sát nút.']),
    '',
    '## 3. Khả năng định tuyến `rules/<task>.md` từ `AGENTS.md` lõi mỏng',
    `- Độ chính xác trỏ đúng file rule: **${ruleEval.hits}/${ruleEval.total} (${ruleEval.accuracyPct}%)**`,
    `- Kích thước trung bình 1 file \`rules/<task>.md\`: **${ruleEval.avgRuleBytes} B** (thay vì đọc \`workflows.md\` ${report.workflowsDelta.beforeBytes} B).`,
    ...ruleEval.details.filter((d) => !d.ok).map((d) => `- MISS: "${d.q}" → kỳ vọng \`${d.expected}\`, nhận \`${d.got}\``),
    ''
  ].join('\n');

  fs.writeFileSync(path.join(RESULTS_DIR, 'exp7-skill-selection-eval.md'), md, 'utf8');
  fs.mkdirSync(path.dirname(REPORT_COPY), { recursive: true });
  fs.writeFileSync(REPORT_COPY, md, 'utf8');
  console.log(md);
}

main();
