import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decideHybridRoute, inspectRepoForRouting } from '/mnt/c/Users/LEGION/.agent-tooling/tools/route-hybrid-workflow.mjs';
import { validateHandoffText } from '/mnt/c/Users/LEGION/.agents/skills/handoff-checkpoint/scripts/validate-handoff.mjs';
import { countTokensBpeLike, runExp1 } from './exp1-codebase-metrics.mjs';
import { runExp2 } from './exp2-fault-injection.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BENCH_ROOT = path.resolve(__dirname, '..');
const RESULTS_DIR = path.join(BENCH_ROOT, 'results');
const REPORT_COPY_PATH = '/mnt/c/Users/LEGION/.agent-tooling/reports/hybrid-3client-adoption-2026-12-24.md';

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
  const tmpRoot = path.join(BENCH_ROOT, '.tmp-e2e-git');
  const mainRepo = path.join(tmpRoot, 'repo');
  const wtB = path.join(tmpRoot, 'wt-cursor');
  const wtC = path.join(tmpRoot, 'wt-anti');
  fs.rmSync(tmpRoot, { recursive: true, force: true });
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
      warnings: inspectSeq.warnings
    });
    assert.equal(routeSeq.mode, 'hybrid-seq');

    const codexHandoff = `# Agent Handoff Checkpoint

- **Client & thời gian:** Codex — 2026-12-24 08:05 UTC+7
- **Git state:** branch \`main\` · commit \`${sha}\` · dirty: \`0\`
- **Mode & Contract:** hybrid-seq · contract: locked (contracts/contracts.mjs) · module: 1/3 · integrator: n/a
- **Service / port đang chạy:** none

## Thay đổi chính vừa làm
- \`contracts/contracts.mjs\`: khóa cứng contract trước khi code

## Kết quả verifier / test gần nhất
- \`route-hybrid-workflow.mjs\` → \`hybrid-seq\`

## Bước tiếp theo & điểm chặn
1. Cursor kiểm tra module 02-commerce-core
- Điểm chặn / chưa xác minh: không có
`;
    const handoffPath = path.join(mainRepo, '.agent-handoff.md');
    fs.writeFileSync(handoffPath, codexHandoff, 'utf8');
    const vCodex = validateHandoffText(fs.readFileSync(handoffPath, 'utf8'));
    assert.equal(vCodex.ok, true);

    const cursorHandoff = codexHandoff
      .replace('Codex —', 'Cursor —')
      .replace('module: 1/3', 'module: 2/3')
      .replace('Cursor kiểm tra module 02-commerce-core', 'Antigravity chạy integration test toàn app');
    fs.writeFileSync(handoffPath, cursorHandoff, 'utf8');
    const vCursor = validateHandoffText(fs.readFileSync(handoffPath, 'utf8'));
    assert.equal(vCursor.ok, true);

    // Antigravity verifies app tests pass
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
      integrator: 'antigravity'
    });
    assert.equal(blockedParallelRoute.blockedReason, 'MISSING_3CLIENT_PARALLEL_LOCKS');

    const badParallelHandoff = codexHandoff.replace(
      'hybrid-seq · contract: locked (contracts/contracts.mjs) · module: 1/3 · integrator: n/a',
      '3-client-parallel-worktree · contract: locked (main) · module: 1/22 · integrator: n/a'
    );
    const vBadParallel = validateHandoffText(badParallelHandoff);
    assert.equal(vBadParallel.ok, false);

    // Create 2 extra git worktrees (total = 3 isolated worktrees)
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
      integrator: 'antigravity'
    });
    assert.equal(allowedParallelRoute.mode, '3-client-parallel-worktree');
    assert.equal(allowedParallelRoute.blockedReason, null);

    const goodParallelHandoff = codexHandoff.replace(
      '- **Mode & Contract:** hybrid-seq · contract: locked (contracts/contracts.mjs) · module: 1/3 · integrator: n/a',
      `- **Mode & Contract:** 3-client-parallel-worktree · contract: locked (main@${sha}) · module: 1/22 · integrator: antigravity\n- **Worktrees:** codex=repo(main), cursor=wt-cursor(slice-cursor), antigravity=wt-anti(slice-anti)`
    );
    const vGoodParallel = validateHandoffText(goodParallelHandoff);
    assert.equal(vGoodParallel.ok, true);

    return {
      flow1HybridSeqHandoff: {
        codexHandoffPass: vCodex.ok,
        cursorHandoffPass: vCursor.ok,
        antigravityAppTestPass: appOut === 'E2E_APP_OK',
        repoCodeFiles: inspectSeq.codeFiles,
        repoWarnings: inspectSeq.warnings
      },
      flow2ParallelWorktreeGate: {
        blockedWithout3Worktrees: blockedParallelRoute.blockedReason === 'MISSING_3CLIENT_PARALLEL_LOCKS',
        validatorBlockedIncompleteParallel: !vBadParallel.ok,
        detectedWorktreesAfterAdd: inspectWith3Wt.worktreeCount,
        allowedWith3WorktreesAndIntegrator: allowedParallelRoute.mode === '3-client-parallel-worktree',
        validatorPassedCompleteParallel: vGoodParallel.ok
      }
    };
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

function main() {
  const exp1 = runExp1();
  const exp2 = runExp2();

  // 1. Context load delta
  const oldAgents = fs.readFileSync('/mnt/c/Users/LEGION/.agent-tooling/backups/2026-12-24-hybrid-3client-workflow/AGENTS.md', 'utf8');
  const newAgents = fs.readFileSync('/mnt/c/Users/LEGION/.agent-tooling/AGENTS.md', 'utf8');
  const contextDelta = {
    beforeBytes: Buffer.byteLength(oldAgents),
    afterBytes: Buffer.byteLength(newAgents),
    deltaBytes: Buffer.byteLength(newAgents) - Buffer.byteLength(oldAgents),
    beforeTokens: countTokensBpeLike(oldAgents),
    afterTokens: countTokensBpeLike(newAgents),
    deltaTokens: countTokensBpeLike(newAgents) - countTokensBpeLike(oldAgents),
    pctOf24kCap: Number(((Buffer.byteLength(newAgents) / 24000) * 100).toFixed(1))
  };

  // 2. 12-scenario A/B Portfolio Evaluation
  const scenarios = [
    { id: 'S01', label: 'Landing page nhỏ (12 files)', files: 12, churn: 0, dagWidth: 2, contractLocked: true, worktreesReady: false, crossClientQuota: false, integrator: 'none', expected: 'hybrid-seq' },
    { id: 'S02', label: 'Feature vừa (24 files)', files: 24, churn: 5, dagWidth: 2, contractLocked: true, worktreesReady: false, crossClientQuota: false, integrator: 'none', expected: 'hybrid-seq' },
    { id: 'S03', label: 'CRUD app vừa (36 files, 6 mod)', files: 36, churn: 0, dagWidth: 3, contractLocked: true, worktreesReady: true, crossClientQuota: true, integrator: 'antigravity', expected: 'hybrid-seq' },
    { id: 'S04', label: 'Prototype 80 files, churn 30%', files: 80, churn: 30, dagWidth: 3, contractLocked: true, worktreesReady: true, crossClientQuota: true, integrator: 'antigravity', expected: 'hybrid-seq' },
    { id: 'S05', label: 'Refactor 96 files, churn 20%', files: 96, churn: 20, dagWidth: 3, contractLocked: true, worktreesReady: false, crossClientQuota: false, integrator: 'none', expected: 'hybrid-seq' },
    { id: 'S06', label: 'Pipeline 72 files, DAG nối tiếp (w=1)', files: 72, churn: 0, dagWidth: 1, contractLocked: true, worktreesReady: true, crossClientQuota: true, integrator: 'codex', expected: 'hybrid-seq' },
    { id: 'S07', label: 'App lớn 96 files, CHƯA khóa contract', files: 96, churn: 0, dagWidth: 3, contractLocked: false, worktreesReady: true, crossClientQuota: true, integrator: 'antigravity', expected: 'hybrid-seq', unsafeIfParallel: true },
    { id: 'S08', label: 'App lớn 120 files, đủ ĐK, ưu tiên 1 client', files: 120, churn: 5, dagWidth: 3, contractLocked: true, worktreesReady: false, crossClientQuota: false, integrator: 'none', expected: 'single-client-subagent' },
    { id: 'S09', label: 'App lớn 128 files, muốn 3 client nhưng thiếu worktree', files: 128, churn: 0, dagWidth: 3, contractLocked: true, worktreesReady: false, crossClientQuota: true, integrator: 'antigravity', expected: 'single-client-subagent', unsafeIfParallel: true },
    { id: 'S10', label: 'App lớn 128 files, muốn 3 client nhưng thiếu integrator', files: 128, churn: 0, dagWidth: 3, contractLocked: true, worktreesReady: true, crossClientQuota: true, integrator: 'none', expected: 'single-client-subagent', unsafeIfParallel: true },
    { id: 'S11', label: 'Monorepo 128 files, ổn định, đủ 4 khóa', files: 128, churn: 0, dagWidth: 3, contractLocked: true, worktreesReady: true, crossClientQuota: true, integrator: 'antigravity', expected: '3-client-parallel-worktree' },
    { id: 'S12', label: 'Platform 240 files, ổn định, đủ 4 khóa', files: 240, churn: 5, dagWidth: 3, contractLocked: true, worktreesReady: true, crossClientQuota: true, integrator: 'codex', expected: '3-client-parallel-worktree' }
  ];

  const totals = {
    microSeq: { tokens: 0, rounds: 0, defects: 0, races: 0 },
    naive3Client: { tokens: 0, rounds: 0, defects: 0, races: 0 },
    adopted: { tokens: 0, rounds: 0, defects: 0, races: 0, correctRoutes: 0, unsafeBlocked: 0, unsafeTotal: 0 }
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
      adoptedRounds: cAdopt.rounds
    };
  });

  totals.microSeq.defects = Number(totals.microSeq.defects.toFixed(2));
  totals.naive3Client.defects = Number(totals.naive3Client.defects.toFixed(2));
  totals.adopted.defects = Number(totals.adopted.defects.toFixed(2));

  // 3. E2E Git Handoff & Worktree Safety Gate
  const e2e = runE2eGitDryRun();

  // 4. Backward compatibility check on existing kali-ai/.agent-handoff.md
  const kaliHandoffPath = '/mnt/e/Work/Local/Projects/kali-ai/.agent-handoff.md';
  let kaliCompat = { exists: false, ok: true, lineCount: 0 };
  if (fs.existsSync(kaliHandoffPath)) {
    const res = validateHandoffText(fs.readFileSync(kaliHandoffPath, 'utf8'));
    kaliCompat = { exists: true, ok: res.ok, lineCount: res.lineCount, errors: res.errors };
    assert.equal(res.ok, true, 'Existing kali-ai/.agent-handoff.md must stay valid');
  }

  const report = {
    generatedAt: new Date().toISOString(),
    contextDelta,
    portfolioTotals: totals,
    scenarios: scenarioRows,
    e2e,
    kaliCompat
  };

  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  fs.writeFileSync(path.join(RESULTS_DIR, 'system-adoption-eval.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');

  const tokSavedVsMicro = (((totals.microSeq.tokens - totals.adopted.tokens) / totals.microSeq.tokens) * 100).toFixed(1);
  const tokSavedVsNaive = (((totals.naive3Client.tokens - totals.adopted.tokens) / totals.naive3Client.tokens) * 100).toFixed(1);
  const roundSavedVsMicro = (((totals.microSeq.rounds - totals.adopted.rounds) / totals.microSeq.rounds) * 100).toFixed(1);
  const defectSavedVsMicro = (((totals.microSeq.defects - totals.adopted.defects) / totals.microSeq.defects) * 100).toFixed(1);
  const defectSavedVsNaive = (((totals.naive3Client.defects - totals.adopted.defects) / totals.naive3Client.defects) * 100).toFixed(1);

  const md = [
    '# Đánh giá độ hiệu quả sau khi áp dụng Điều phối lai 3 client',
    '',
    `- Thời gian chạy: \`${report.generatedAt}\``,
    `- Nguồn kiểm trực tiếp: \`route-hybrid-workflow.mjs\` & \`validate-handoff.mjs\` thật trong hệ thống`,
    '',
    '## 1. Chi phí Context Load của `AGENTS.md`',
    `| Trước (backup) | Sau (áp dụng) | Chênh lệch | % trần 24,000B |`,
    `|---:|---:|---:|---:|`,
    `| ${contextDelta.beforeBytes} B (${contextDelta.beforeTokens} tok) | ${contextDelta.afterBytes} B (${contextDelta.afterTokens} tok) | +${contextDelta.deltaBytes} B (+${contextDelta.deltaTokens} tok) | ${contextDelta.pctOf24kCap}% |`,
    '',
    '## 2. Đánh giá A/B trên 12 kịch bản dự án (Portfolio Total)',
    '| Chính sách | Tổng tokens | Tổng vòng chờ | Lỗi tích hợp dự kiến | Nguy cơ đè file (race) |',
    '|---|---:|---:|---:|---:|',
    `| Baseline A: Micro Seq-Reset (2 file/folder cũ) | ${totals.microSeq.tokens} | ${totals.microSeq.rounds} | ${totals.microSeq.defects} | ${totals.microSeq.races} |`,
    `| Baseline B: 3 Client luôn song song chung repo | ${totals.naive3Client.tokens} | ${totals.naive3Client.rounds} | ${totals.naive3Client.defects} | ${totals.naive3Client.races} |`,
    `| **Hệ thống mới (\`route-hybrid-workflow.mjs\`)** | **${totals.adopted.tokens}** | **${totals.adopted.rounds}** | **${totals.adopted.defects}** | **${totals.adopted.races}** |`,
    '',
    `- Độ chính xác định tuyến: **${totals.adopted.correctRoutes}/${scenarios.length}** kịch bản.`,
    `- Chặn cấu hình song song nguy hiểm: **${totals.adopted.unsafeBlocked}/${totals.adopted.unsafeTotal}** ca.`,
    `- Tiết kiệm so với Micro Seq-Reset: **-${tokSavedVsMicro}% tokens**, **-${roundSavedVsMicro}% vòng chờ**, **-${defectSavedVsMicro}% lỗi dự kiến**.`,
    `- Tiết kiệm so với 3 Client song song ngây thơ: **-${tokSavedVsNaive}% tokens**, **-${defectSavedVsNaive}% lỗi dự kiến**, giảm race incidents **${totals.naive3Client.races} → ${totals.adopted.races}**.`,
    '',
    '### Chi tiết 12 kịch bản',
    '| ID | Kịch bản | Kỳ vọng | Thực tế | Khớp | Micro (tok) | Naive 3C (tok) | Adopted (tok) |',
    '|---|---|---|---|---|---:|---:|---:|',
    ...scenarioRows.map((r) => `| ${r.id} | ${r.label} | \`${r.expected}\` | \`${r.actual}\` | ${r.matched ? 'PASS' : 'FAIL'} | ${r.microTokens} | ${r.naiveTokens} | ${r.adoptedTokens} |`),
    '',
    '## 3. E2E Dry-Run trên Git Repo thật (3 client handoff + worktree gate)',
    `- Luồng 1 (\`hybrid-seq\` Codex → Cursor → Antigravity): Codex handoff **${e2e.flow1HybridSeqHandoff.codexHandoffPass ? 'PASS' : 'FAIL'}**, Cursor handoff **${e2e.flow1HybridSeqHandoff.cursorHandoffPass ? 'PASS' : 'FAIL'}**, Antigravity app test **${e2e.flow1HybridSeqHandoff.antigravityAppTestPass ? 'PASS' : 'FAIL'}**.`,
    `- Luồng 2 (\`3-client-parallel-worktree\` safety gate): Chặn khi thiếu 3 worktrees **${e2e.flow2ParallelWorktreeGate.blockedWithout3Worktrees ? 'PASS' : 'FAIL'}**, Validator chặn thiếu khóa **${e2e.flow2ParallelWorktreeGate.validatorBlockedIncompleteParallel ? 'PASS' : 'FAIL'}**, Phát hiện \`git worktree list\` = **${e2e.flow2ParallelWorktreeGate.detectedWorktreesAfterAdd}**, Cho phép khi đủ 4 khóa **${e2e.flow2ParallelWorktreeGate.allowedWith3WorktreesAndIntegrator ? 'PASS' : 'FAIL'}**, Validator PASS bản đủ khóa **${e2e.flow2ParallelWorktreeGate.validatorPassedCompleteParallel ? 'PASS' : 'FAIL'}**.`,
    '',
    '## 4. Tương thích ngược checkpoint dự án thật',
    `- \`kali-ai/.agent-handoff.md\`: exists=\`${kaliCompat.exists}\`, lines=\`${kaliCompat.lineCount}\`, status=**${kaliCompat.ok ? 'PASS' : 'FAIL'}**.`,
    ''
  ].join('\n');

  fs.writeFileSync(path.join(RESULTS_DIR, 'system-adoption-eval.md'), md, 'utf8');
  fs.mkdirSync(path.dirname(REPORT_COPY_PATH), { recursive: true });
  fs.writeFileSync(REPORT_COPY_PATH, md, 'utf8');
  console.log(md);
}

main();
