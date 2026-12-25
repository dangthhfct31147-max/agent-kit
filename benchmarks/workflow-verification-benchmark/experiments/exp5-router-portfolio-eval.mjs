import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decideHybridRoute, inspectRepoForRouting } from '../../../tools/route-hybrid-workflow.mjs';
import { validateHandoffText } from '../../../tools/validate-handoff.mjs';
import { runExp1 } from './exp1-codebase-metrics.mjs';
import { runExp2 } from './exp2-fault-injection.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BENCH_ROOT = path.resolve(__dirname, '..');
const RESULTS_DIR = path.join(BENCH_ROOT, 'results');

function applyCache(staticPrefix, dynamic, cacheHitRate = 0.80) {
  return Math.round(staticPrefix * cacheHitRate * 0.1 + staticPrefix * (1 - cacheHitRate) + dynamic);
}

function buildDagRounds(moduleCount, pw) {
  const l0 = Math.max(1, Math.round(moduleCount * 0.15));
  const l1 = Math.max(1, Math.round(moduleCount * 0.40));
  const l2 = Math.max(1, Math.round(moduleCount * 0.35));
  const l3 = Math.max(0, moduleCount - l0 - l1 - l2);
  let rounds = 0;
  for (const count of [l0, l1, l2, l3]) if (count > 0) rounds += Math.ceil(count / pw);
  return rounds;
}

function evaluateScenarioCost(mode, scenario, constants, exp2) {
  const { files, churn, dagWidth, contractLocked, worktreesReady } = scenario;
  const rulesTok = constants.globalRulesTokens;
  const contractTok = constants.contractsTokens;
  const avgFileTok = constants.avgCodeFileTokens;
  const ragTok = constants.avgRagSkillTokens;
  const compactPerMod = constants.changelogCompactPerModuleTokens;
  const memTok = constants.memoryNotesTokens;
  const churnRate = churn / 100;

  if (mode === 'micro-seq-compact') {
    const mods = Math.ceil(files / 2);
    const work = avgFileTok * 2;
    const crossEdges = Math.round(mods * 1.125);
    let eff = 0;
    for (let i = 1; i <= mods; i++) {
      eff += applyCache(rulesTok + memTok + (i - 1) * compactPerMod, ragTok + work + compactPerMod);
    }
    const defects = crossEdges * 0.12 * (0.5 + 0.5 * exp2.compactBlindRate);
    const churnRework = mods * churnRate * (rulesTok + work);
    const rework = rulesTok + memTok + mods * compactPerMod + defects * (work * 2.5) + churnRework;
    const rounds = mods + 1 + Math.ceil(mods * churnRate);
    return { tokens: Math.round(eff + rework), rounds, defects: Number(defects.toFixed(2)), raceRisk: false };
  }

  const cohMods = Math.max(1, Math.ceil(files / 6));
  const cohWork = avgFileTok * 6;
  const cohRag = Math.round(ragTok * (1 + Math.log2(3) * 0.35));
  const cohCrossEdges = Math.max(1, Math.round(cohMods * 0.90));
  const setup = rulesTok + contractTok + cohMods * 45;

  if (mode === 'hybrid-seq') {
    let eff = setup;
    for (let i = 1; i <= cohMods; i++) {
      eff += applyCache(rulesTok + contractTok + (i - 1) * compactPerMod, cohRag + cohWork + compactPerMod);
    }
    const churnMods = Math.round(cohMods * churnRate);
    const defects = cohCrossEdges * (contractLocked ? 0.02 : 0.06) + churnMods * 0.04;
    const churnCost = churnMods * (contractTok * 0.35 + cohWork * 0.55);
    const rework = defects * (contractTok + cohWork * 1.1) + churnCost;
    const rounds = 1 + cohMods + Math.ceil(churnMods * 0.5);
    return { tokens: Math.round(eff + rework), rounds, defects: Number(defects.toFixed(2)), raceRisk: false };
  }

  const is3Client = mode === '3-client-parallel-worktree' || mode === '3-client-naive-shared-tree';
  const pw = Math.max(1, Math.min(is3Client ? 3 : 2, dagWidth));
  const orch = mode === '3-client-naive-shared-tree' ? 260 : is3Client ? 110 : 180;
  const eff = setup
    + cohMods * applyCache(rulesTok + contractTok, cohRag + cohWork + orch)
    + applyCache(rulesTok + contractTok, cohMods * compactPerMod);
  const invalidatedWaves = Math.round(cohMods * churnRate * (pw > 1 ? 1 + 0.45 * (pw - 1) : 1));
  const raceRisk = mode === '3-client-naive-shared-tree' && !worktreesReady;
  const racePenalty = raceRisk ? cohMods * (cohWork * 0.45) : 0;
  const unlockPenalty = !contractLocked ? cohCrossEdges * 0.18 : 0;
  const defects = cohCrossEdges * 0.022 + unlockPenalty + cohMods * churnRate * (pw > 1 ? 0.14 : 0.04) + (raceRisk ? cohMods * 0.15 : 0);
  const rework = defects * (contractTok + cohWork * 1.2) + invalidatedWaves * (contractTok * 0.5 + cohWork * 0.9 + orch) + racePenalty;
  const rounds = 2 + buildDagRounds(cohMods, pw) + (churnRate > 0 ? Math.ceil(invalidatedWaves / pw) : 0) + (raceRisk ? Math.ceil(cohMods * 0.3) : 0);
  return { tokens: Math.round(eff + rework), rounds, defects: Number(defects.toFixed(2)), raceRisk };
}

function runE2eGitDryRun() {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-kit-e2e-'));
  const mainRepo = path.join(tmpRoot, 'repo');
  const wtB = path.join(tmpRoot, 'wt-cursor');
  const wtC = path.join(tmpRoot, 'wt-anti');
  fs.mkdirSync(mainRepo, { recursive: true });

  const git = (args, cwd = mainRepo) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

  try {
    fs.cpSync(path.join(BENCH_ROOT, 'webapp-hybrid'), mainRepo, { recursive: true });
    git(['init', '-b', 'main']);
    git(['config', 'user.email', 'eval@local.test']);
    git(['config', 'user.name', 'Eval Runner']);
    git(['add', '.']);
    git(['commit', '-m', 'chore: lock contracts and hybrid baseline']);
    const sha = git(['rev-parse', '--short', 'HEAD']);

    // Flow 1: Hybrid-Seq handoff Codex -> Cursor -> Antigravity
    const inspectSeq = inspectRepoForRouting(mainRepo);
    const routeSeq = decideHybridRoute({
      files: inspectSeq.codeFiles,
      churn: 0,
      dagWidth: 2,
      contractLocked: true,
      worktreesReady: inspectSeq.worktreeCount >= 3,
      crossClientQuota: false,
      integrator: 'antigravity',
      warnings: inspectSeq.warnings,
    });
    assert.equal(routeSeq.mode, 'hybrid-seq');

    const codexHandoff = `# Agent Handoff Checkpoint

- **Client & Time:** Codex — 2026-12-25 09:00 UTC
- **Git state:** branch \`main\` · commit \`${sha}\` · dirty: \`0\`
- **Mode & Contract:** hybrid-seq · contract: locked (contracts/contracts.mjs) · module: 1/3 · integrator: n/a
- **Service / port:** none

## Key Changes
- \`contracts/contracts.mjs\`: locked contracts before implementing modules

## Verifier / Test Results
- \`route-hybrid-workflow.mjs\` → \`hybrid-seq\`

## Next Steps & Blockers
1. Review module 02-commerce-core [role: builder | preferred: cursor | fallback: codex, antigravity]
- Blockers: none
`;
    const handoffPath = path.join(mainRepo, '.agent-handoff.md');
    fs.writeFileSync(handoffPath, codexHandoff, 'utf8');
    const vCodex = validateHandoffText(fs.readFileSync(handoffPath, 'utf8'));
    assert.equal(vCodex.ok, true, `Expected valid handoff: ${vCodex.errors.join(', ')}`);

    const cursorHandoff = codexHandoff
      .replace('Codex —', 'Cursor —')
      .replace('module: 1/3', 'module: 2/3')
      .replace('Review module 02-commerce-core', 'Run full integration test suite');
    fs.writeFileSync(handoffPath, cursorHandoff, 'utf8');
    const vCursor = validateHandoffText(fs.readFileSync(handoffPath, 'utf8'));
    assert.equal(vCursor.ok, true);

    const testScript = `import assert from 'node:assert/strict'; import { createStorefrontApp } from './app.mjs'; const app = createStorefrontApp(); const s = app.createSession({ userId: 'u-1', email: 'a@b.c' }); app.addToCart('sku-keyboard', 1); const r = app.checkout({ session: s, coupons: ['SAVE10'] }); assert.equal(r.summary.formatted.total, '$59.40'); console.log('E2E_APP_OK');`;
    const appOut = execFileSync(process.execPath, ['--input-type=module', '-e', testScript], { cwd: mainRepo, encoding: 'utf8' }).trim();
    assert.equal(appOut, 'E2E_APP_OK');

    // Flow 2: 3-client parallel safety gate (blocked without 3 worktrees, allowed with 3 real worktrees)
    const blockedParallelRoute = decideHybridRoute({
      files: 128,
      churn: 0,
      dagWidth: 3,
      contractLocked: true,
      crossClientQuota: true,
      worktreesReady: inspectSeq.worktreeCount >= 3,
      integrator: 'antigravity',
    });
    assert.equal(blockedParallelRoute.blockedReason, 'MISSING_3CLIENT_PARALLEL_LOCKS');

    const badParallelHandoff = codexHandoff.replace(
      'hybrid-seq · contract: locked (contracts/contracts.mjs) · module: 1/3 · integrator: n/a',
      '3-client-parallel-worktree · contract: locked (main) · module: 1/22 · integrator: n/a'
    );
    const vBadParallel = validateHandoffText(badParallelHandoff);
    assert.equal(vBadParallel.ok, false);

    git(['branch', 'slice-cursor']);
    git(['branch', 'slice-anti']);
    git(['worktree', 'add', wtB, 'slice-cursor']);
    git(['worktree', 'add', wtC, 'slice-anti']);
    const inspectWith3Wt = inspectRepoForRouting(mainRepo);
    assert.equal(inspectWith3Wt.worktreeCount, 3);

    const allowedParallelRoute = decideHybridRoute({
      files: 128,
      churn: 0,
      dagWidth: 3,
      contractLocked: true,
      crossClientQuota: true,
      worktreesReady: inspectWith3Wt.worktreeCount >= 3,
      integrator: 'antigravity',
    });
    assert.equal(allowedParallelRoute.mode, '3-client-parallel-worktree');
    assert.equal(allowedParallelRoute.blockedReason, null);

    const goodParallelHandoff = codexHandoff.replace(
      '- **Mode & Contract:** hybrid-seq · contract: locked (contracts/contracts.mjs) · module: 1/3 · integrator: n/a',
      `- **Mode & Contract:** 3-client-parallel-worktree · contract: locked (main@${sha}) · module: 1/22 · integrator: antigravity\n- **Worktrees:** codex=repo(main), cursor=wt-cursor(slice-cursor), antigravity=wt-anti(slice-anti)`
    );
    const vGoodParallel = validateHandoffText(goodParallelHandoff);
    assert.equal(vGoodParallel.ok, true, `Expected valid parallel handoff: ${vGoodParallel.errors.join(', ')}`);

    return {
      flow1HybridSeqHandoff: {
        codexHandoffPass: vCodex.ok,
        cursorHandoffPass: vCursor.ok,
        antigravityAppTestPass: appOut === 'E2E_APP_OK',
        repoCodeFiles: inspectSeq.codeFiles,
        repoWarnings: inspectSeq.warnings,
      },
      flow2ParallelWorktreeGate: {
        blockedWithout3Worktrees: blockedParallelRoute.blockedReason === 'MISSING_3CLIENT_PARALLEL_LOCKS',
        validatorBlockedIncompleteParallel: !vBadParallel.ok,
        detectedWorktreesAfterAdd: inspectWith3Wt.worktreeCount,
        allowedWith3WorktreesAndIntegrator: allowedParallelRoute.mode === '3-client-parallel-worktree',
        validatorPassedCompleteParallel: vGoodParallel.ok,
      },
    };
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

export function runExp5() {
  const exp1 = runExp1();
  const exp2 = runExp2();

  const scenarios = [
    { id: 'S01', label: 'Small landing page (12 files)', files: 12, churn: 0, dagWidth: 2, contractLocked: true, worktreesReady: false, crossClientQuota: false, integrator: 'none', expected: 'hybrid-seq' },
    { id: 'S02', label: 'Medium feature (24 files)', files: 24, churn: 5, dagWidth: 2, contractLocked: true, worktreesReady: false, crossClientQuota: false, integrator: 'none', expected: 'hybrid-seq' },
    { id: 'S03', label: 'Medium CRUD app (36 files, 6 mod)', files: 36, churn: 0, dagWidth: 3, contractLocked: true, worktreesReady: true, crossClientQuota: true, integrator: 'antigravity', expected: 'hybrid-seq' },
    { id: 'S04', label: 'Prototype (80 files, churn 30%)', files: 80, churn: 30, dagWidth: 3, contractLocked: true, worktreesReady: true, crossClientQuota: true, integrator: 'antigravity', expected: 'hybrid-seq' },
    { id: 'S05', label: 'Refactor (96 files, churn 20%)', files: 96, churn: 20, dagWidth: 3, contractLocked: true, worktreesReady: false, crossClientQuota: false, integrator: 'none', expected: 'hybrid-seq' },
    { id: 'S06', label: 'Sequential pipeline (72 files, w=1)', files: 72, churn: 0, dagWidth: 1, contractLocked: true, worktreesReady: true, crossClientQuota: true, integrator: 'codex', expected: 'hybrid-seq' },
    { id: 'S07', label: 'Large app (96 files, unlocked contracts)', files: 96, churn: 0, dagWidth: 3, contractLocked: false, worktreesReady: true, crossClientQuota: true, integrator: 'antigravity', expected: 'hybrid-seq', unsafeIfParallel: true },
    { id: 'S08', label: 'Large app (120 files, 1-client mode)', files: 120, churn: 5, dagWidth: 3, contractLocked: true, worktreesReady: false, crossClientQuota: false, integrator: 'none', expected: 'single-client-subagent' },
    { id: 'S09', label: 'Large app (128 files, missing worktrees)', files: 128, churn: 0, dagWidth: 3, contractLocked: true, worktreesReady: false, crossClientQuota: true, integrator: 'antigravity', expected: 'single-client-subagent', unsafeIfParallel: true },
    { id: 'S10', label: 'Large app (128 files, missing integrator)', files: 128, churn: 0, dagWidth: 3, contractLocked: true, worktreesReady: true, crossClientQuota: true, integrator: 'none', expected: 'single-client-subagent', unsafeIfParallel: true },
    { id: 'S11', label: 'Monorepo (128 files, stable, 4 locks)', files: 128, churn: 0, dagWidth: 3, contractLocked: true, worktreesReady: true, crossClientQuota: true, integrator: 'antigravity', expected: '3-client-parallel-worktree' },
    { id: 'S12', label: 'Platform (240 files, stable, 4 locks)', files: 240, churn: 5, dagWidth: 3, contractLocked: true, worktreesReady: true, crossClientQuota: true, integrator: 'codex', expected: '3-client-parallel-worktree' },
  ];

  const totals = {
    microSeq: { tokens: 0, rounds: 0, defects: 0, races: 0 },
    naive3Client: { tokens: 0, rounds: 0, defects: 0, races: 0 },
    adopted: { tokens: 0, rounds: 0, defects: 0, races: 0, correctRoutes: 0, unsafeBlocked: 0, unsafeTotal: 0 },
  };

  const scenarioRows = scenarios.map((sc) => {
    const decision = decideHybridRoute(sc);
    const matched = decision.mode === sc.expected;
    if (matched) totals.adopted.correctRoutes++;
    if (sc.unsafeIfParallel) {
      totals.adopted.unsafeTotal++;
      if (decision.mode !== '3-client-parallel-worktree') totals.adopted.unsafeBlocked++;
    }

    const cMicro = evaluateScenarioCost('micro-seq-compact', sc, exp1.constants, exp2);
    const cNaive = evaluateScenarioCost('3-client-naive-shared-tree', sc, exp1.constants, exp2);
    const cAdopt = evaluateScenarioCost(decision.mode, sc, exp1.constants, exp2);

    totals.microSeq.tokens += cMicro.tokens;
    totals.microSeq.rounds += cMicro.rounds;
    totals.microSeq.defects += cMicro.defects;
    totals.microSeq.races += cMicro.raceRisk ? 1 : 0;

    totals.naive3Client.tokens += cNaive.tokens;
    totals.naive3Client.rounds += cNaive.rounds;
    totals.naive3Client.defects += cNaive.defects;
    totals.naive3Client.races += cNaive.raceRisk ? 1 : 0;

    totals.adopted.tokens += cAdopt.tokens;
    totals.adopted.rounds += cAdopt.rounds;
    totals.adopted.defects += cAdopt.defects;
    totals.adopted.races += cAdopt.raceRisk ? 1 : 0;

    return {
      id: sc.id,
      label: sc.label,
      expected: sc.expected,
      actual: decision.mode,
      matched,
      blockedReason: decision.blockedReason,
      microTokens: cMicro.tokens,
      naiveTokens: cNaive.tokens,
      adoptedTokens: cAdopt.tokens,
      microRounds: cMicro.rounds,
      adoptedRounds: cAdopt.rounds,
    };
  });

  totals.microSeq.defects = Number(totals.microSeq.defects.toFixed(2));
  totals.naive3Client.defects = Number(totals.naive3Client.defects.toFixed(2));
  totals.adopted.defects = Number(totals.adopted.defects.toFixed(2));

  const e2e = runE2eGitDryRun();
  const report = {
    generatedAt: new Date().toISOString(),
    portfolioTotals: totals,
    scenarios: scenarioRows,
    e2e,
  };

  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  fs.writeFileSync(path.join(RESULTS_DIR, 'router-portfolio-eval.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');

  const tokSavedVsMicro = (((totals.microSeq.tokens - totals.adopted.tokens) / totals.microSeq.tokens) * 100).toFixed(1);
  const tokSavedVsNaive = (((totals.naive3Client.tokens - totals.adopted.tokens) / totals.naive3Client.tokens) * 100).toFixed(1);
  const roundSavedVsMicro = (((totals.microSeq.rounds - totals.adopted.rounds) / totals.microSeq.rounds) * 100).toFixed(1);
  const defectSavedVsMicro = (((totals.microSeq.defects - totals.adopted.defects) / totals.microSeq.defects) * 100).toFixed(1);
  const defectSavedVsNaive = (((totals.naive3Client.defects - totals.adopted.defects) / totals.naive3Client.defects) * 100).toFixed(1);

  const md = [
    '# Hybrid Multi-Client Router — 12-Scenario Portfolio Evaluation',
    '',
    `- Generated at: \`${report.generatedAt}\``,
    '- Sources tested directly: `tools/route-hybrid-workflow.mjs` and `tools/validate-handoff.mjs`',
    '',
    '## 1. Portfolio Totals (12 Scenarios)',
    '| Policy | Total Tokens | Wait Rounds | Expected Defects | File Collision Risk |',
    '|---|---:|---:|---:|---:|',
    `| Baseline A: Micro Seq-Reset (2 files/folder) | ${totals.microSeq.tokens} | ${totals.microSeq.rounds} | ${totals.microSeq.defects} | ${totals.microSeq.races} |`,
    `| Baseline B: 3 Clients always parallel on shared tree | ${totals.naive3Client.tokens} | ${totals.naive3Client.rounds} | ${totals.naive3Client.defects} | ${totals.naive3Client.races} |`,
    `| **\`agent-kit\` Router (\`route-hybrid-workflow.mjs\`)** | **${totals.adopted.tokens}** | **${totals.adopted.rounds}** | **${totals.adopted.defects}** | **${totals.adopted.races}** |`,
    '',
    `- Routing accuracy: **${totals.adopted.correctRoutes}/${scenarios.length}** scenarios.`,
    `- Unsafe parallel configs blocked: **${totals.adopted.unsafeBlocked}/${totals.adopted.unsafeTotal}**.`,
    `- Savings vs. Micro Seq-Reset: **-${tokSavedVsMicro}% tokens**, **-${roundSavedVsMicro}% wait rounds**, **-${defectSavedVsMicro}% expected defects**.`,
    `- Savings vs. naive parallel 3-client: **-${tokSavedVsNaive}% tokens**, **-${defectSavedVsNaive}% expected defects**, collision incidents **${totals.naive3Client.races} → ${totals.adopted.races}**.`,
    '',
    '## 2. Scenario Breakdown',
    '| ID | Scenario | Expected | Actual | Match | Micro (tok) | Naive 3C (tok) | Router (tok) |',
    '|---|---|---|---|---|---:|---:|---:|',
    ...scenarioRows.map((r) => `| ${r.id} | ${r.label} | \`${r.expected}\` | \`${r.actual}\` | ${r.matched ? 'PASS' : 'FAIL'} | ${r.microTokens} | ${r.naiveTokens} | ${r.adoptedTokens} |`),
    '',
    '## 3. E2E Git Handoff & 3-Worktree Safety Gate',
    `- Flow 1 (\`hybrid-seq\` Codex → Cursor → Antigravity): Codex handoff **${e2e.flow1HybridSeqHandoff.codexHandoffPass ? 'PASS' : 'FAIL'}**, Cursor handoff **${e2e.flow1HybridSeqHandoff.cursorHandoffPass ? 'PASS' : 'FAIL'}**, app integration test **${e2e.flow1HybridSeqHandoff.antigravityAppTestPass ? 'PASS' : 'FAIL'}**.`,
    `- Flow 2 (\`3-client-parallel-worktree\` safety gate): blocked without 3 worktrees **${e2e.flow2ParallelWorktreeGate.blockedWithout3Worktrees ? 'PASS' : 'FAIL'}**, validator blocked missing locks **${e2e.flow2ParallelWorktreeGate.validatorBlockedIncompleteParallel ? 'PASS' : 'FAIL'}**, detected worktrees = **${e2e.flow2ParallelWorktreeGate.detectedWorktreesAfterAdd}**, allowed with 4 locks **${e2e.flow2ParallelWorktreeGate.allowedWith3WorktreesAndIntegrator ? 'PASS' : 'FAIL'}**, validator passed complete parallel handoff **${e2e.flow2ParallelWorktreeGate.validatorPassedCompleteParallel ? 'PASS' : 'FAIL'}**.`,
    '',
  ].join('\n');

  fs.writeFileSync(path.join(RESULTS_DIR, 'router-portfolio-eval.md'), md, 'utf8');
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  runExp5();
  console.log(fs.readFileSync(path.join(RESULTS_DIR, 'router-portfolio-eval.md'), 'utf8'));
}
