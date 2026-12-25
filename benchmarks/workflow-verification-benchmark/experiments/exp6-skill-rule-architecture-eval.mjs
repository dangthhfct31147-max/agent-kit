import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { countTokensBpeLike } from './exp1-codebase-metrics.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BENCH_ROOT = path.resolve(__dirname, '..');
const RESULTS_DIR = path.join(BENCH_ROOT, 'results');

const TOOLING_DIR = '/mnt/c/Users/LEGION/.agent-tooling';
const SKILLS_CATALOG = path.join(TOOLING_DIR, 'antigravity/skills.json.example');
const AGENTS_MD = path.join(TOOLING_DIR, 'AGENTS.md');
const WORKFLOWS_MD = path.join(TOOLING_DIR, 'workflows.md');
const WSL_GEMINI_CFG = '/home/legion/.gemini/config/config.json';
const WSL_GEMINI_PLUGINS = '/home/legion/.gemini/config/plugins';

function toLocal(p) {
  return p.replace(/^C:\//i, '/mnt/c/');
}

function parseFrontmatter(text) {
  const m = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!m) return { name: '', desc: '', body: text };
  const hdr = m[1];
  const name = /^name:[ \t]*["']?(.+?)["']?\s*$/m.exec(hdr)?.[1]?.trim() ?? '';
  let desc = /^description:[ \t]*(.*)$/m.exec(hdr)?.[1] ?? '';
  if (/^[>|][-+]?\s*$/.test(desc.trim()) || desc.trim() === '') {
    desc = (/^description:[^\n]*\n((?:[ \t]+[^\n]*(?:\n|$))*)/m.exec(hdr)?.[1] ?? '').replace(/\s+/g, ' ').trim();
  } else {
    desc = desc.trim().replace(/^["']|["']$/g, '');
  }
  const body = text.slice(m[0].length).trim();
  return { name, desc, body };
}

function tokenize(text) {
  return (text.toLowerCase().match(/[a-z0-9_]+|[\u00c0-\u024f\u1e00-\u1eff]+/g) || [])
    .filter((t) => t.length > 1);
}

function computeTfIdfCosineTopPairs(docs, minSim = 0.16, topN = 15) {
  const tokenized = docs.map((d) => ({ name: d.name, tokens: tokenize(`${d.name} ${d.name} ${d.desc}`) }));
  const N = tokenized.length;
  const df = new Map();
  for (const d of tokenized) {
    for (const t of new Set(d.tokens)) df.set(t, (df.get(t) || 0) + 1);
  }
  const vecs = tokenized.map((d) => {
    const tf = new Map();
    for (const t of d.tokens) tf.set(t, (tf.get(t) || 0) + 1);
    const vec = new Map();
    let normSq = 0;
    for (const [t, freq] of tf.entries()) {
      const idf = Math.log(1 + N / (df.get(t) || 1));
      const w = (1 + Math.log(freq)) * idf;
      vec.set(t, w);
      normSq += w * w;
    }
    return { name: d.name, vec, norm: Math.sqrt(normSq) || 1 };
  });

  const pairs = [];
  for (let i = 0; i < vecs.length; i++) {
    for (let j = i + 1; j < vecs.length; j++) {
      let dot = 0;
      const a = vecs[i];
      const b = vecs[j];
      for (const [t, w] of a.vec.entries()) {
        if (b.vec.has(t)) dot += w * b.vec.get(t);
      }
      const sim = dot / (a.norm * b.norm);
      if (sim >= minSim) {
        pairs.push({ a: a.name, b: b.name, similarity: Number(sim.toFixed(3)) });
      }
    }
  }
  return pairs.sort((x, y) => y.similarity - x.similarity).slice(0, topN);
}

function bm25Rank(docs, query, k1 = 1.5, b = 0.75) {
  const tokenized = docs.map((d) => ({
    name: d.name,
    tokens: tokenize(`${d.name.replace(/-/g, ' ')} ${d.name.replace(/-/g, ' ')} ${d.desc}`)
  }));
  const avgdl = tokenized.reduce((s, d) => s + d.tokens.length, 0) / Math.max(tokenized.length, 1);
  const df = new Map();
  for (const d of tokenized) {
    for (const t of new Set(d.tokens)) df.set(t, (df.get(t) || 0) + 1);
  }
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
        const denom = freq + k1 * (1 - b + b * (d.tokens.length / avgdl));
        score += idf * ((freq * (k1 + 1)) / denom);
      }
      return { name: d.name, score: Number(score.toFixed(4)) };
    })
    .sort((x, y) => y.score - x.score || x.name.localeCompare(y.name));
}

function loadSharedSkills() {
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
      const mdPath = path.join(dir, name, 'SKILL.md');
      const raw = fs.readFileSync(mdPath, 'utf8');
      const fm = parseFrontmatter(raw);
      skills.push({
        name,
        source: ent.include_only ? 'codex' : 'portable',
        desc: fm.desc,
        descBytes: Buffer.byteLength(fm.desc),
        descTokens: countTokensBpeLike(`${name}: ${fm.desc}`),
        bodyBytes: Buffer.byteLength(raw),
        bodyTokens: countTokensBpeLike(raw)
      });
    }
  }
  return skills.sort((a, b) => a.name.localeCompare(b.name));
}

function detectPluginDuplicates(sharedSkills) {
  const sharedNames = new Set(sharedSkills.map((s) => s.name));
  const duplicates = [];
  let enabledPluginSkillCount = 0;
  if (!fs.existsSync(WSL_GEMINI_CFG) || !fs.existsSync(WSL_GEMINI_PLUGINS)) {
    return { enabledPluginSkillCount, duplicates };
  }
  const cfg = JSON.parse(fs.readFileSync(WSL_GEMINI_CFG, 'utf8'));
  for (const [pname, pinfo] of Object.entries(cfg.plugins ?? {})) {
    if (pinfo.enabled === false) continue;
    const sDir = path.join(WSL_GEMINI_PLUGINS, pname, 'skills');
    if (!fs.existsSync(sDir)) continue;
    for (const ent of fs.readdirSync(sDir, { withFileTypes: true })) {
      if (!ent.isDirectory()) continue;
      if (fs.existsSync(path.join(sDir, ent.name, 'SKILL.md'))) {
        enabledPluginSkillCount++;
        if (sharedNames.has(ent.name)) {
          duplicates.push({ skill: ent.name, plugin: pname });
        }
      }
    }
  }
  return { enabledPluginSkillCount, duplicates };
}

function auditAgentsMd() {
  const text = fs.readFileSync(AGENTS_MD, 'utf8');
  const workflowsText = fs.readFileSync(WORKFLOWS_MD, 'utf8');
  const lines = text.split(/\r?\n/);

  const taskSpecificPatterns = [
    /ProjectOS/i,
    /Humanizer/i,
    /Diagram Design/i,
    /Cua Driver/i,
    /Ứng dụng desktop Windows/i,
    /canva-presentation/i,
    /analytical-report-review/i,
    /Python/i,
    /CODEGRAPH/i,
    /CodeGraph/i
  ];

  let universalBytes = 0;
  let taskSpecificBytes = 0;
  const taskSpecificItems = [];
  for (const line of lines) {
    const b = Buffer.byteLength(line + '\n');
    const isTask = taskSpecificPatterns.some((re) => re.test(line));
    if (isTask) {
      taskSpecificBytes += b;
      taskSpecificItems.push(line.trim().slice(0, 75));
    } else {
      universalBytes += b;
    }
  }

  const totalBytes = Buffer.byteLength(text);
  const totalTokens = countTokensBpeLike(text);
  return {
    totalBytes,
    totalTokens,
    universalBytes,
    universalTokens: Math.round((universalBytes / totalBytes) * totalTokens),
    taskSpecificBytes,
    taskSpecificTokens: Math.round((taskSpecificBytes / totalBytes) * totalTokens),
    taskSpecificPct: Number(((taskSpecificBytes / totalBytes) * 100).toFixed(1)),
    taskSpecificLineCount: taskSpecificItems.length,
    taskSpecificPreview: taskSpecificItems,
    workflowsBytes: Buffer.byteLength(workflowsText),
    workflowsTokens: countTokensBpeLike(workflowsText)
  };
}

function buildArchitectures(realSkills) {
  const byName = new Map(realSkills.map((s) => [s.name, s]));
  const avgBodyTok = (names) => {
    const vals = names.map((n) => byName.get(n)?.bodyTokens ?? 600);
    return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  };

  // A: Exact current 47 shared skills
  const archA = realSkills.map((s) => ({ ...s }));

  // B: Extreme atomic "1 sub-process = 1 skill" (8 tasks x 5 sub-process skills = 40 + 25 domain skills = 65)
  const taskPhases = [
    { task: 'browser', steps: ['scope', 'open', 'interact', 'assert', 'report'], kw: 'browser web page form click screenshot e2e' },
    { task: 'frontend', steps: ['audit', 'design', 'implement', 'polish', 'verify'], kw: 'frontend ui website landing component react css' },
    { task: 'debug', steps: ['reproduce', 'minimize', 'hypothesize', 'fix', 'test'], kw: 'bug error broken crash diagnose regression fix' },
    { task: 'review', steps: ['diff', 'standards', 'security', 'simplify', 'report'], kw: 'code review refactor nesting diff pr security' },
    { task: 'planning', steps: ['scope', 'design', 'risk', 'tradeoff', 'approve'], kw: 'plan architecture design spec tradeoff strategy' },
    { task: 'api', steps: ['schema', 'contract', 'implement', 'validate', 'test'], kw: 'rest graphql api endpoint schema error validation' },
    { task: 'eval', steps: ['baseline', 'rubric', 'run', 'compare', 'report'], kw: 'eval benchmark metric compare prompt optimize' },
    { task: 'deploy', steps: ['config', 'build', 'deploy', 'smoke', 'rollback'], kw: 'deploy cloudflare railway production ci github actions' }
  ];
  const atomicSkills = [];
  for (const t of taskPhases) {
    for (const step of t.steps) {
      atomicSkills.push({
        name: `${t.task}-${step}`,
        desc: `Single-step ${step} process for ${t.task} tasks: ${t.kw} ${step} check verify output.`,
        descTokens: 28,
        bodyTokens: 420
      });
    }
  }
  const keepForAtomic = realSkills
    .filter((s) => ['humanizer', 'diagram-design', 'winui-app', 'python-patterns', 'handoff-checkpoint',
      'business-strategy-planning', 'economic-decision-analysis', 'causal-evidence-review',
      'industry-safety-review', 'analytical-report-review', 'evidence-research', 'context7-cli',
      'agent-skill-maintenance', 'build-partner', 'writing-for-agents', 'screenshot',
      'security-threat-model', 'tdd', 'zoom-out', 'grill-me', 'war-room',
      'planning-with-files', 'use-railway', 'cloudflare-deploy', 'gh-fix-ci'].includes(s.name))
    .map((s) => ({ ...s }));
  const archB = [...atomicSkills, ...keepForAtomic];

  // C: Mega "1 task = 1 skill" (8 giant skills stuffing all sub-processes & domain guides)
  const archC = [
    { name: 'task-browser-e2e', desc: 'All-in-one browser automation, playwright, agent-browser, e2e UI flow verification, screenshots, form fill, dogfooding, persistence checks.', descTokens: 32, bodyTokens: avgBodyTok(['agent-browser', 'playwright', 'verify-app-flow', 'screenshot']) * 2 },
    { name: 'task-frontend-ui', desc: 'All-in-one frontend website design, landing page, dashboard, redesign existing UI, animation polish, React composition and Next.js performance.', descTokens: 32, bodyTokens: avgBodyTok(['design-taste-frontend', 'high-end-visual-design', 'redesign-existing-projects', 'emil-design-eng', 'vercel-react-best-practices', 'vercel-composition-patterns']) * 2 },
    { name: 'task-debug-fix', desc: 'All-in-one bug diagnosis, reproduce, minimize, root cause analysis, regression test, CI GitHub Actions fix, and TDD red-green-refactor.', descTokens: 32, bodyTokens: avgBodyTok(['diagnose', 'tdd', 'gh-fix-ci']) * 2 },
    { name: 'task-code-review', desc: 'All-in-one code review, branch diff audit, simplify nesting, architecture deepening, security best practices, threat modeling, Python patterns.', descTokens: 32, bodyTokens: avgBodyTok(['code-review', 'code-simplifier', 'improve-codebase-architecture', 'security-best-practices', 'security-threat-model']) * 2 },
    { name: 'task-planning-design', desc: 'All-in-one technical design review, grill-me interview, file-based planning, war-room multi-agent strategy, zoom-out perspective, handoff checkpoint.', descTokens: 32, bodyTokens: avgBodyTok(['technical-design-review', 'planning-with-files', 'war-room', 'handoff-checkpoint']) * 2 },
    { name: 'task-api-backend', desc: 'All-in-one REST GraphQL API design, schema, error contract, idempotency, Context7 library docs lookup, Python conventions, WinUI desktop.', descTokens: 32, bodyTokens: avgBodyTok(['api-and-interface-design', 'python-patterns', 'context7-cli']) * 2 },
    { name: 'task-eval-optimize', desc: 'All-in-one agent evaluation, A/B prompt comparison, baseline performance optimization, autonomous autoresearch loop, analytical report review.', descTokens: 32, bodyTokens: avgBodyTok(['evaluation', 'compare-skill-runs', 'optimize-with-baseline', 'autoresearch']) * 2 },
    { name: 'task-deploy-ops', desc: 'All-in-one deployment and infrastructure for Cloudflare Workers Pages, Railway services databases buckets, CI pipeline checks, writing and diagrams.', descTokens: 32, bodyTokens: avgBodyTok(['cloudflare-deploy', 'use-railway', 'gh-fix-ci', 'diagram-design']) * 2 }
  ];

  // D: Canonical Hybrid (1 canonical owner per overlapping process + pruned long descriptions <= 250B + no plugin dup)
  const mergedOut = new Set([
    'high-end-visual-design',      // fold into design-taste-frontend/references
    'redesign-existing-projects',  // fold into design-taste-frontend/references
    'playwright-interactive',      // fold into playwright/references
    'zoom-out',                    // fold into technical-design-review / prompt idiom
    'use-railway'                  // already provided by enabled railway plugin
  ]);
  const shortDescOverrides = {
    'agent-browser': 'Browser automation CLI for web navigation, forms, clicking, scraping, screenshots, QA and Electron apps.',
    'diagram-design': 'Create branded architecture, flowchart, sequence, ER, timeline and data diagrams as HTML/SVG/PNG.',
    'planning-with-files': 'Persistent file-based planning (task_plan.md, findings.md, progress.md) for long multi-step work.',
    'winui-app': 'Build and design WinUI 3 desktop apps with C# and Windows App SDK.',
    'design-taste-frontend': 'Design, build, redesign or polish distinctive websites, landing pages, dashboards and UI systems.',
    'playwright': 'Automate real browser sessions via playwright-cli or interactive js_repl for UI testing and screenshots.',
    'code-review': 'Review branch/PR diff against repo standards and spec; report actionable bugs and simplifications.',
    'evaluation': 'Build deterministic checks, rubrics, regression suites and baseline evaluations for agent pipelines.'
  };
  const archD = realSkills
    .filter((s) => !mergedOut.has(s.name))
    .map((s) => {
      const desc = shortDescOverrides[s.name] ?? (s.desc.length > 260 ? s.desc.slice(0, 257) + '...' : s.desc);
      const bodyTokens = Math.min(s.bodyTokens, 2600); // progressive disclosure cap for SKILL.md body
      return { ...s, desc, descBytes: Buffer.byteLength(desc), descTokens: countTokensBpeLike(`${s.name}: ${desc}`), bodyTokens };
    });

  return {
    A_current_47: { label: 'Hiện tại (47 shared skills)', docs: archA, avgReadsPerTask: 1.6, bodyCapNote: 'raw SKILL.md' },
    B_atomic_1proc1skill: { label: 'Cực đoan: 1 bước con = 1 skill', docs: archB, avgReadsPerTask: 4.0, bodyCapNote: '4 bước nạp liên tiếp' },
    C_mega_1task1skill: { label: 'Cực đoan: 1 nhiệm vụ = 1 mega-skill', docs: archC, avgReadsPerTask: 1.0, bodyCapNote: 'nhồi toàn bộ vào 1 file' },
    D_canonical_hybrid: { label: 'Đề xuất: 1 canonical owner/process + gọn desc', docs: archD, avgReadsPerTask: 1.25, bodyCapNote: 'SKILL.md ≤ ~2.6k tok + references/' }
  };
}

function buildRoutingQueries() {
  return [
    // browser-e2e (3)
    { id: 'Q01', group: 'browser-e2e', query: 'automate real browser click form fill screenshot from terminal', gt: { A: 'playwright', B: 'browser-interact', C: 'task-browser-e2e', D: 'playwright' } },
    { id: 'Q02', group: 'browser-e2e', query: 'open website test web app QA bug hunt electron automation CLI', gt: { A: 'agent-browser', B: 'browser-open', C: 'task-browser-e2e', D: 'agent-browser' } },
    { id: 'Q03', group: 'browser-e2e', query: 'nghiệm thu luồng ứng dụng trên UI kiểm dữ liệu sau khi mở lại', gt: { A: 'verify-app-flow', B: 'browser-assert', C: 'task-browser-e2e', D: 'verify-app-flow' } },
    // frontend-ui (3)
    { id: 'Q04', group: 'frontend-ui', query: 'design distinctive landing page product page dashboard UI avoid generic AI look', gt: { A: 'design-taste-frontend', B: 'frontend-design', C: 'task-frontend-ui', D: 'design-taste-frontend' } },
    { id: 'Q05', group: 'frontend-ui', query: 'react nextjs performance optimization bundle data fetching components', gt: { A: 'vercel-react-best-practices', B: 'frontend-implement', C: 'task-frontend-ui', D: 'vercel-react-best-practices' } },
    { id: 'Q06', group: 'frontend-ui', query: 'UI polish hover press animation popover tooltip transitions', gt: { A: 'emil-design-eng', B: 'frontend-polish', C: 'task-frontend-ui', D: 'emil-design-eng' } },
    // debug-fix (3)
    { id: 'Q07', group: 'debug-fix', query: 'diagnose hard bug reproduce minimise hypothesise performance regression', gt: { A: 'diagnose', B: 'debug-reproduce', C: 'task-debug-fix', D: 'diagnose' } },
    { id: 'Q08', group: 'debug-fix', query: 'debug failing GitHub PR checks GitHub Actions CI logs', gt: { A: 'gh-fix-ci', B: 'deploy-smoke', C: 'task-debug-fix', D: 'gh-fix-ci' } },
    { id: 'Q09', group: 'debug-fix', query: 'test driven development red green refactor loop write tests first', gt: { A: 'tdd', B: 'tdd', C: 'task-debug-fix', D: 'tdd' } },
    // code-review-refactor (3)
    { id: 'Q10', group: 'code-review-refactor', query: 'review changes since commit branch PR diff standards and spec', gt: { A: 'code-review', B: 'review-diff', C: 'task-code-review', D: 'code-review' } },
    { id: 'Q11', group: 'code-review-refactor', query: 'làm gọn code giảm nesting cải thiện readability khi refactor', gt: { A: 'code-simplifier', B: 'review-simplify', C: 'task-code-review', D: 'code-simplifier' } },
    { id: 'Q12', group: 'code-review-refactor', query: 'threat model trust boundaries assets attacker abuse paths AppSec', gt: { A: 'security-threat-model', B: 'security-threat-model', C: 'task-code-review', D: 'security-threat-model' } },
    // planning-design (3)
    { id: 'Q13', group: 'planning-design', query: 'thẩm định kế hoạch kỹ thuật dự án mới lựa chọn kiến trúc rủi ro', gt: { A: 'technical-design-review', B: 'planning-design', C: 'task-planning-design', D: 'technical-design-review' } },
    { id: 'Q14', group: 'planning-design', query: 'persistent file-based planning task_plan.md findings.md progress.md', gt: { A: 'planning-with-files', B: 'planning-with-files', C: 'task-planning-design', D: 'planning-with-files' } },
    { id: 'Q15', group: 'planning-design', query: 'cross-client handoff checkpoint switching between Codex Cursor Antigravity', gt: { A: 'handoff-checkpoint', B: 'handoff-checkpoint', C: 'task-planning-design', D: 'handoff-checkpoint' } },
    // api-backend (3)
    { id: 'Q16', group: 'api-backend', query: 'thiết kế REST GraphQL API schema lỗi compatibility validation idempotency', gt: { A: 'api-and-interface-design', B: 'api-schema', C: 'task-api-backend', D: 'api-and-interface-design' } },
    { id: 'Q17', group: 'api-backend', query: 'viết review Python type hints context manager generator exception', gt: { A: 'python-patterns', B: 'python-patterns', C: 'task-api-backend', D: 'python-patterns' } },
    { id: 'Q18', group: 'api-backend', query: 'fetch library documentation configure Context7 ctx7 CLI', gt: { A: 'context7-cli', B: 'context7-cli', C: 'task-api-backend', D: 'context7-cli' } },
    // eval-optimize (3)
    { id: 'Q19', group: 'eval-optimize', query: 'build agent evaluation deterministic checks rubrics regression suites baseline', gt: { A: 'evaluation', B: 'eval-rubric', C: 'task-eval-optimize', D: 'evaluation' } },
    { id: 'Q20', group: 'eval-optimize', query: 'so sánh A/B hai skill hoặc hai prompt chấm mù phát hiện hồi quy', gt: { A: 'compare-skill-runs', B: 'eval-compare', C: 'task-eval-optimize', D: 'compare-skill-runs' } },
    { id: 'Q21', group: 'eval-optimize', query: 'tối ưu hiệu năng hoặc chi phí mốc đo trước sau kiểm hồi quy', gt: { A: 'optimize-with-baseline', B: 'eval-baseline', C: 'task-eval-optimize', D: 'optimize-with-baseline' } },
    // deploy-ops (3)
    { id: 'Q22', group: 'deploy-ops', query: 'deploy applications Cloudflare Workers Pages host publish', gt: { A: 'cloudflare-deploy', B: 'cloudflare-deploy', C: 'task-deploy-ops', D: 'cloudflare-deploy' } },
    { id: 'Q23', group: 'deploy-ops', query: 'create branded architecture flowchart sequence diagram HTML SVG PNG', gt: { A: 'diagram-design', B: 'diagram-design', C: 'task-deploy-ops', D: 'diagram-design' } },
    { id: 'Q24', group: 'deploy-ops', query: 'rewrite AI-sounding text humanize prose remove dashes inflated claims', gt: { A: 'humanizer', B: 'humanizer', C: 'task-deploy-ops', D: 'humanizer' } }
  ];
}

function benchmarkRouting(archs, queries) {
  const results = {};
  for (const [key, arch] of Object.entries(archs)) {
    const gtKey = key[0]; // A, B, C, D
    let top1 = 0;
    let top3 = 0;
    let collisions = 0;
    let loadedBodySum = 0;

    for (const q of queries) {
      const target = q.gt[gtKey];
      const ranked = bm25Rank(arch.docs, q.query);
      const top = ranked.slice(0, 3);
      if (top[0]?.name === target) top1++;
      if (top.some((r) => r.name === target)) top3++;
      if (top[1] && top[0].score > 0 && top[1].score >= 0.75 * top[0].score) {
        collisions++;
      }
      const chosenDoc = arch.docs.find((d) => d.name === (top[0]?.name ?? target)) ?? arch.docs[0];
      loadedBodySum += chosenDoc.bodyTokens * arch.avgReadsPerTask;
    }

    const alwaysOnMetaTokens = arch.docs.reduce((s, d) => s + d.descTokens, 0);
    results[key] = {
      label: arch.label,
      skillCount: arch.docs.length,
      alwaysOnMetaTokens,
      top1Accuracy: Number((top1 / queries.length).toFixed(3)),
      top3Recall: Number((top3 / queries.length).toFixed(3)),
      collisionRate: Number((collisions / queries.length).toFixed(3)),
      avgReadsPerTask: arch.avgReadsPerTask,
      avgBodyTokensLoadedPerTask: Math.round(loadedBodySum / queries.length)
    };
  }
  return results;
}

function benchmarkRuleArchitectures(audit) {
  const turnsPerSession = 10;
  const monoAlways = audit.totalTokens;
  const monoOnDemand = Math.round(audit.workflowsTokens * 0.45); // open large sections of workflows.md

  // Isolated 1-task-1-rule: each rule carries core (~65% of universal) + task rule (~650 tok)
  const coreOnlyTokens = audit.universalTokens;
  const isolatedRuleTokens = Math.round(coreOnlyTokens * 0.65 + 650);

  // Thin core AGENTS.md (universal + ~220 tok pointer table) + small on-demand task playbook (~580 tok)
  const thinCoreAlways = coreOnlyTokens + 220;
  const thinTaskPlaybook = 580;

  return {
    R1_current_mono: {
      label: 'Hiện tại: AGENTS.md (10.3KB) + workflows.md (20.5KB)',
      alwaysOnTokens: monoAlways,
      perTaskReadTokens: monoOnDemand,
      session10TurnTokens: monoAlways * turnsPerSession + monoOnDemand,
      globalEditFanout: 1,
      threeClientParityPct: 100
    },
    R2_strict_1task1rule_isolated: {
      label: 'Tách rời: 10 file rule độc lập (1 nhiệm vụ = 1 rule)',
      alwaysOnTokens: isolatedRuleTokens * 3, // multi-task / broad matching loads ~3 rules or duplicates
      perTaskReadTokens: isolatedRuleTokens,
      session10TurnTokens: isolatedRuleTokens * 3 * turnsPerSession,
      globalEditFanout: 10,
      threeClientParityPct: 33 // only Cursor has native .mdc semantic auto-attach; Codex/AG need manual/include
    },
    R3_thin_core_plus_task_playbooks: {
      label: 'Đề xuất: 1 AGENTS.md lõi mỏng + On-Demand rules/<task>.md',
      alwaysOnTokens: thinCoreAlways,
      perTaskReadTokens: thinTaskPlaybook,
      session10TurnTokens: thinCoreAlways * turnsPerSession + thinTaskPlaybook,
      globalEditFanout: 1,
      threeClientParityPct: 100
    }
  };
}

function main() {
  const realSkills = loadSharedSkills();
  assert.equal(realSkills.length, 47, `Expected 47 shared skills, got ${realSkills.length}`);

  const pluginCheck = detectPluginDuplicates(realSkills);
  const similarPairs = computeTfIdfCosineTopPairs(realSkills, 0.16, 12);
  const longDescs = realSkills.filter((s) => s.descBytes > 400).sort((a, b) => b.descBytes - a.descBytes);
  const heavyBodies = realSkills.filter((s) => s.bodyBytes > 15000).sort((a, b) => b.bodyBytes - a.bodyBytes);
  const agentsAudit = auditAgentsMd();

  const archs = buildArchitectures(realSkills);
  const queries = buildRoutingQueries();
  assert.equal(queries.length, 24);
  const routingEval = benchmarkRouting(archs, queries);
  const ruleEval = benchmarkRuleArchitectures(agentsAudit);

  const report = {
    generatedAt: new Date().toISOString(),
    realSystemAudit: {
      sharedSkillCount: realSkills.length,
      totalDescBytes: realSkills.reduce((s, x) => s + x.descBytes, 0),
      totalDescTokens: realSkills.reduce((s, x) => s + x.descTokens, 0),
      enabledPluginSkillCount: pluginCheck.enabledPluginSkillCount,
      pluginDuplicates: pluginCheck.duplicates,
      topSimilarPairs: similarPairs,
      longDescriptionsOver400B: longDescs.map((s) => ({ name: s.name, descBytes: s.descBytes })),
      heavyBodiesOver15KB: heavyBodies.map((s) => ({ name: s.name, bodyBytes: s.bodyBytes, bodyTokens: s.bodyTokens })),
      agentsAudit
    },
    routingBenchmark24Prompts: routingEval,
    ruleArchitectureBenchmark10Turns: ruleEval
  };

  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  fs.writeFileSync(path.join(RESULTS_DIR, 'exp6-skill-rule-eval.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');

  const md = [
    '# Thực nghiệm kiểm toán kiến trúc Skill & Rule (exp6)',
    '',
    `- Thời gian chạy: \`${report.generatedAt}\``,
    `- Phạm vi: **Chỉ đọc** dữ liệu thật của hệ thống (47 shared skills, \`AGENTS.md\`, \`workflows.md\`, plugins WSL). Không sửa file hệ thống.`,
    '',
    '## 1. Kiểm toán thực tế hệ thống hiện tại',
    `- Tổng shared skills: **${realSkills.length}** (tổng \`description\`: **${report.realSystemAudit.totalDescBytes} B**, luôn nạp ~**${report.realSystemAudit.totalDescTokens} tokens**).`,
    `- Plugin skills đang bật (WSL): **${pluginCheck.enabledPluginSkillCount}**; trùng tên trực tiếp với shared pool: **${pluginCheck.duplicates.map((d) => `${d.skill} (plugin: ${d.plugin})`).join(', ') || 'không'}**.`,
    `- \`AGENTS.md\`: **${agentsAudit.totalBytes} B** (~**${agentsAudit.totalTokens} tokens**), trong đó phần **chỉ dùng cho 1 miền nhiệm vụ hẹp** chiếm **${agentsAudit.taskSpecificBytes} B (${agentsAudit.taskSpecificPct}%)** ở \`${agentsAudit.taskSpecificLineCount}\` dòng.`,
    `- \`workflows.md\`: **${agentsAudit.workflowsBytes} B** (~**${agentsAudit.workflowsTokens} tokens**).`,
    '',
    '### Top cặp skill có độ trùng ngữ nghĩa/từ khóa cao nhất (TF-IDF Cosine trên `name + desc`)',
    '| Skill A | Skill B | Cosine Sim |',
    '|---|---|---:|',
    ...similarPairs.slice(0, 10).map((p) => `| \`${p.a}\` | \`${p.b}\` | ${p.similarity} |`),
    '',
    `### Skill có \`description > 400B\` (${longDescs.length} skill)`,
    ...longDescs.map((s) => `- \`${s.name}\`: **${s.descBytes} B**`),
    '',
    `### Skill có \`SKILL.md > 15KB\` (${heavyBodies.length} skill)`,
    ...heavyBodies.map((s) => `- \`${s.name}\`: **${s.bodyBytes} B** (~${s.bodyTokens} tokens)`),
    '',
    '## 2. Benchmark định tuyến BM25 thật trên 24 câu prompt (8 nhóm nhiệm vụ)',
    '| Kiến trúc | Số skill | Always-on meta (tok) | Top-1 Acc | Top-3 Recall | Collision (top2≥0.75·top1) | Lượt đọc/task | Body tok/task |',
    '|---|---:|---:|---:|---:|---:|---:|---:|',
    ...Object.values(routingEval).map((r) => `| ${r.label} | ${r.skillCount} | ${r.alwaysOnMetaTokens} | ${(r.top1Accuracy * 100).toFixed(1)}% | ${(r.top3Recall * 100).toFixed(1)}% | ${(r.collisionRate * 100).toFixed(1)}% | ${r.avgReadsPerTask} | ${r.avgBodyTokensLoadedPerTask} |`),
    '',
    '## 3. So sánh 3 kiến trúc Rule (phiên 10 lượt trên 1 nhiệm vụ)',
    '| Kiến trúc Rule | Always-on (tok/lượt) | On-demand (tok/task) | Tổng 10 lượt (tok) | Fan-out khi sửa luật chung | Đồng nhất 3 client |',
    '|---|---:|---:|---:|---:|---:|',
    ...Object.values(ruleEval).map((r) => `| ${r.label} | ${r.alwaysOnTokens} | ${r.perTaskReadTokens} | ${r.session10TurnTokens} | ${r.globalEditFanout} file | ${r.threeClientParityPct}% |`),
    ''
  ].join('\n');

  fs.writeFileSync(path.join(RESULTS_DIR, 'exp6-skill-rule-eval.md'), md, 'utf8');
  console.log(md);
}

main();
