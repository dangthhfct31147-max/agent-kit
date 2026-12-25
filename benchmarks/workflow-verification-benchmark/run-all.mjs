if (!process.env.UV_THREADPOOL_SIZE) {
  process.env.UV_THREADPOOL_SIZE = '16';
}

import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runExp1Async } from './experiments/exp1-codebase-metrics.mjs';
import { runExp2 } from './experiments/exp2-fault-injection.mjs';
import { runExp3 } from './experiments/exp3-scale-and-granularity.mjs';
import { runExp4Async } from './experiments/exp4-hybrid-3agent-test.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RESULTS_DIR = path.join(__dirname, 'results');

function assertNoNaN(obj, trail = 'root') {
  if (typeof obj === 'number') {
    assert.ok(Number.isFinite(obj), `Non-finite number at ${trail}: ${obj}`);
    return;
  }
  if (Array.isArray(obj)) {
    obj.forEach((v, i) => assertNoNaN(v, `${trail}[${i}]`));
    return;
  }
  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      assertNoNaN(v, `${trail}.${k}`);
    }
  }
}

function formatSummaryMd(report) {
  const { exp1, exp2, exp3 } = report;
  const c = exp1.constants;
  const m = exp1.dependencyGraphs.micro;
  const co = exp1.dependencyGraphs.cohesive;
  const r = exp1.ragRetrieval;

  const lines = [];
  lines.push('# Verification Report: Micro-folder Sequential Context Reset vs. Subagent');
  lines.push('');
  lines.push(`- Run timestamp: \`${report.generatedAt}\``);
  lines.push(`- Node.js: \`${report.nodeVersion}\``);
  lines.push(`- Integration tests (\`tests/webapp.test.mjs\`): **${report.testsPassed ? 'PASS' : 'FAIL'}**`);
  lines.push('');
  lines.push('## 1. Exp1 — Direct Source Metrics, Dependency Graph, and BM25 Scoped RAG');
  lines.push('');
  lines.push('### Measured Token Constants (BPE-like regex tokenizer)');
  lines.push('| Component | Tokens |');
  lines.push('|---|---:|');
  lines.push(`| \`GLOBAL_RULES.md\` | ${c.globalRulesTokens} |`);
  lines.push(`| \`contracts/contracts.mjs\` | ${c.contractsTokens} |`);
  lines.push(`| Average 1 code file (\`webapp-micro\`) | ${c.avgCodeFileTokens} |`);
  lines.push(`| Average 1 \`rag-skill.md\` file | ${c.avgRagSkillTokens} |`);
  lines.push(`| \`CHANGELOG_COMPACT.md\` (total / per module) | ${c.changelogCompactTotalTokens} / ${c.changelogCompactPerModuleTokens} |`);
  lines.push(`| \`MEMORY_NOTES.md\` | ${c.memoryNotesTokens} |`);
  lines.push(`| \`CHANGELOG_DETAILED.md\` (total / per module) | ${c.changelogDetailedTotalTokens} / ${c.changelogDetailedPerModuleTokens} |`);
  lines.push(`| Total code tokens (\`webapp-micro\` / \`webapp-cohesive\`) | ${c.microTotalCodeTokens} / ${c.cohesiveTotalCodeTokens} |`);
  lines.push('');
  lines.push('### Static Dependency Graph (static `import`)');
  lines.push('| Metric | `webapp-micro` (8 folders x 2 files) | `webapp-cohesive` (3 folders) |');
  lines.push('|---|---:|---:|');
  lines.push(`| Module folders | ${m.moduleFolders} | ${co.moduleFolders} |`);
  lines.push(`| Code files | ${m.codeFiles} | ${co.codeFiles} |`);
  lines.push(`| Total module edges (intra + cross) | ${m.intraAndCrossModuleEdges} | ${co.intraAndCrossModuleEdges} |`);
  lines.push(`| Cross-folder edges | ${m.crossFolderModuleEdges} | ${co.crossFolderModuleEdges} |`);
  lines.push(`| Cross-folder ratio | ${(m.crossFolderModuleRatio * 100).toFixed(1)}% | ${(co.crossFolderModuleRatio * 100).toFixed(1)}% |`);
  lines.push(`| DAG critical path depth | ${m.dag.maxDepth} | ${co.dag.maxDepth} |`);
  lines.push(`| Max parallel width | ${m.dag.maxParallelWidth} | ${co.dag.maxParallelWidth} |`);
  lines.push('');
  lines.push('### Scoped RAG Retrieval (real BM25, 12 queries: 6 intra + 6 cross)');
  lines.push('| Retrieval mode | Overall Recall@3 | Overall Precision@3 | Intra Recall@3 | Cross Recall@3 | Cross Precision@3 |');
  lines.push('|---|---:|---:|---:|---:|---:|');
  lines.push(`| Micro-folder local RAG | ${(r.microFolderLocal.overallRecallAt3 * 100).toFixed(1)}% | ${(r.microFolderLocal.overallPrecisionAt3 * 100).toFixed(1)}% | ${(r.microFolderLocal.intraRecallAt3 * 100).toFixed(1)}% | ${(r.microFolderLocal.crossRecallAt3 * 100).toFixed(1)}% | ${(r.microFolderLocal.crossPrecisionAt3 * 100).toFixed(1)}% |`);
  lines.push(`| Cohesive-module local RAG | ${(r.cohesiveModuleLocal.overallRecallAt3 * 100).toFixed(1)}% | ${(r.cohesiveModuleLocal.overallPrecisionAt3 * 100).toFixed(1)}% | ${(r.cohesiveModuleLocal.intraRecallAt3 * 100).toFixed(1)}% | ${(r.cohesiveModuleLocal.crossRecallAt3 * 100).toFixed(1)}% | ${(r.cohesiveModuleLocal.crossPrecisionAt3 * 100).toFixed(1)}% |`);
  lines.push(`| Contract + deps augmented RAG | ${(r.contractAugmented.overallRecallAt3 * 100).toFixed(1)}% | ${(r.contractAugmented.overallPrecisionAt3 * 100).toFixed(1)}% | ${(r.contractAugmented.intraRecallAt3 * 100).toFixed(1)}% | ${(r.contractAugmented.crossRecallAt3 * 100).toFixed(1)}% | ${(r.contractAugmented.crossPrecisionAt3 * 100).toFixed(1)}% |`);
  lines.push('');
  lines.push('## 2. Exp2 — Fault Injection (6 Real Cross-Module Integration Faults)');
  lines.push('');
  lines.push(`- Local unit tests PASS: **${exp2.localUnitPassCount}/${exp2.totalFaults}**`);
  lines.push(`- Full-app integration tests FAIL: **${exp2.integrationFailCount}/${exp2.totalFaults}**`);
  lines.push(`- Silent failures (no runtime crash): **${exp2.silentFailureCount}/${exp2.totalFaults}**`);
  lines.push(`- Detectable from \`GLOBAL_RULES + CHANGELOG_COMPACT + MEMORY\`: **${exp2.detectableFromCompactCount}/${exp2.totalFaults}** (blind rate: ${(exp2.compactBlindRate * 100).toFixed(1)}%)`);
  lines.push(`- Detectable from \`GLOBAL_RULES + CHANGELOG_DETAILED\`: **${exp2.detectableFromDetailedCount}/${exp2.totalFaults}** (blind rate: ${(exp2.detailedBlindRate * 100).toFixed(1)}%)`);
  lines.push(`- Caught immediately by \`contracts/contracts.mjs\`: **${exp2.caughtByContractCount}/${exp2.totalFaults}**`);
  lines.push('');
  lines.push('| Fault | Unit Pass | Integration Pass | Silent | Compact Log Enough? | Detailed Log Enough? | Contract Catches? |');
  lines.push('|---|---|---|---|---|---|---|');
  for (const fc of exp2.cases) {
    lines.push(`| \`${fc.id}\` | ${fc.localUnitTestPass ? 'YES' : 'NO'} | ${fc.integrationTestPass ? 'PASS' : 'FAIL'} | ${fc.silentFailure ? 'YES' : 'NO'} | ${fc.detectableFromCompactChangelog ? 'YES' : 'NO'} | ${fc.detectableFromDetailedChangelog ? 'YES' : 'NO'} | ${fc.caughtByContractCheck ? 'YES' : 'NO'} |`);
  }
  lines.push('');
  lines.push('## 3. Exp3 — Calibrated Model: Scale Sweep, Granularity Sweep & Sensitivity');
  lines.push('');
  lines.push('### Scale Sweep (Total Effective Tokens = Effective Cost + Rework, Base cache 80%)');
  lines.push('| N modules | Single-Context | Seq-Reset (Compact) | Seq-Reset (Detailed) | Subagent (Loose) | Subagent (Contract+DAG) | Rounds Seq vs DAG |');
  lines.push('|---:|---:|---:|---:|---:|---:|---|');
  for (const row of exp3.scaleSweep) {
    const s = row.strategies;
    lines.push(`| ${row.modules} | ${s.singleContext.totalEffectiveTokens} | ${s.seqResetCompact.totalEffectiveTokens} | ${s.seqResetDetailed.totalEffectiveTokens} | ${s.subagentLoose.totalEffectiveTokens} | ${s.subagentContractDag.totalEffectiveTokens} | ${s.seqResetCompact.wallClockRounds} vs ${s.subagentContractDag.wallClockRounds} |`);
  }
  lines.push('');
  lines.push('### Expected Integration Defects by Scale N');
  lines.push('| N modules | Cross edges | Single-Context | Seq-Reset (Compact) | Seq-Reset (Detailed) | Subagent (Loose) | Subagent (Contract+DAG) |');
  lines.push('|---:|---:|---:|---:|---:|---:|---:|');
  for (const row of exp3.scaleSweep) {
    const s = row.strategies;
    lines.push(`| ${row.modules} | ${row.crossEdges} | ${s.singleContext.expectedIntegrationDefects} | ${s.seqResetCompact.expectedIntegrationDefects} | ${s.seqResetDetailed.expectedIntegrationDefects} | ${s.subagentLoose.expectedIntegrationDefects} | ${s.subagentContractDag.expectedIntegrationDefects} |`);
  }
  lines.push('');
  lines.push('### Granularity Sweep (fixed 64 code files)');
  lines.push('| Files/folder | Folders | Cross-edge ratio | Peak context (tok) | Gross input (tok) | Overhead ratio | Effective cost (tok) | Seq rounds |');
  lines.push('|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const g of exp3.granularitySweep) {
    lines.push(`| ${g.filesPerFolder} | ${g.folderCount} | ${(g.crossEdgeRatio * 100).toFixed(1)}% | ${g.peakContextTokens} | ${g.grossInputTokens} | ${g.overheadRatio}x | ${g.effectiveCostTokens} | ${g.seqRounds} |`);
  }
  lines.push('');
  lines.push('### Sensitivity Check (crossover where Subagent Contract+DAG beats Seq-Reset Compact)');
  lines.push('| Scenario | Crossover N* | N=64 Seq Compact | N=64 Seq Detailed | N=64 Subagent Loose | N=64 Subagent Contract+DAG |');
  lines.push('|---|---:|---:|---:|---:|---:|');
  for (const sc of exp3.sensitivity) {
    lines.push(`| ${sc.scenario} | ${sc.crossoverModulesVsCompact ?? 'none'} | ${sc.at64Modules.seqCompactTotal} | ${sc.at64Modules.seqDetailedTotal} | ${sc.at64Modules.subagentLooseTotal} | ${sc.at64Modules.subagentContractTotal} |`);
  }
  lines.push('');
  lines.push('---');
  lines.push('*Method note: Exp1 and Exp2 measure source files and execute real tests directly. Exp3 uses constants from Exp1/Exp2 to model scale N and folder granularity (no live multi-LLM subagent calls).*');
  return lines.join('\n') + '\n';
}

function formatHybridSummaryMd(report) {
  const { exp4, exp1 } = report;
  const h = exp4.exp4A_webappHybridMetrics;
  const fb = exp4.exp4B_faultsOnHybrid;
  const lines = [];
  lines.push('# Verification of the Hybrid Approach for 3-Agent Systems');
  lines.push('');
  lines.push(`- Integration tests (\`webapp-micro\`, \`webapp-cohesive\`, \`webapp-hybrid\`): **${report.testsPassed ? 'PASS' : 'FAIL'}**`);
  lines.push('');
  lines.push('## Exp4A — Direct Metrics: `webapp-hybrid` vs. `webapp-micro`');
  lines.push('| Metric | `webapp-micro` (2 files/folder) | `webapp-hybrid` (4 files/folder + contracts) |');
  lines.push('|---|---:|---:|');
  lines.push(`| Module folders | ${exp1.dependencyGraphs.micro.moduleFolders} | ${h.moduleFolders} |`);
  lines.push(`| Cross-folder module edge ratio | ${(exp1.dependencyGraphs.micro.crossFolderModuleRatio * 100).toFixed(1)}% | ${(h.crossFolderModuleRatio * 100).toFixed(1)}% |`);
  lines.push(`| Overall Recall@3 (BM25) | ${(exp1.ragRetrieval.microFolderLocal.overallRecallAt3 * 100).toFixed(1)}% | ${(h.hybridRag.overallRecallAt3 * 100).toFixed(1)}% |`);
  lines.push(`| Overall Precision@3 (BM25) | ${(exp1.ragRetrieval.microFolderLocal.overallPrecisionAt3 * 100).toFixed(1)}% | ${(h.hybridRag.overallPrecisionAt3 * 100).toFixed(1)}% |`);
  lines.push(`| Cross Recall@3 (BM25) | ${(exp1.ragRetrieval.microFolderLocal.crossRecallAt3 * 100).toFixed(1)}% | ${(h.hybridRag.crossRecallAt3 * 100).toFixed(1)}% |`);
  lines.push(`| Cross Precision@3 (BM25) | ${(exp1.ragRetrieval.microFolderLocal.crossPrecisionAt3 * 100).toFixed(1)}% | ${(h.hybridRag.crossPrecisionAt3 * 100).toFixed(1)}% |`);
  lines.push('');
  lines.push('## Exp4B — Fault Injection on `webapp-hybrid`');
  lines.push(`- Structurally eliminated faults (same cohesive module): **${fb.sameModuleCohesionCount}/${fb.totalFaults}** (\`F4\`, \`F5\`, \`F6\`)`);
  lines.push(`- Faults blocked immediately by \`contracts/contracts.mjs\`: **${fb.caughtByContractCount}/${fb.totalFaults}**`);
  lines.push('');
  lines.push('## Exp4C — Fair Benchmark at Equal Code File Count (6 files/cohesive module)');
  lines.push('| Files | Modules (Coh) | Micro Seq Compact (tok / rounds / def) | Hybrid Seq (tok / rounds / def) | 3A 1O+2W (tok / rounds / def) | 3A 3W (tok / rounds / def) | Adaptive 3A |');
  lines.push('|---:|---:|---|---|---|---|---|');
  for (const r of exp4.exp4C_fairSweep3Agents) {
    lines.push(`| ${r.totalFiles} | ${r.cohesiveModules} | ${r.microSeqCompact.totalEffectiveTokens} / ${r.microSeqCompact.wallClockRounds} / ${r.microSeqCompact.expectedDefects} | ${r.hybridSeq.totalEffectiveTokens} / ${r.hybridSeq.wallClockRounds} / ${r.hybridSeq.expectedDefects} | ${r.hybrid3Agent_1Orch2W.totalEffectiveTokens} / ${r.hybrid3Agent_1Orch2W.wallClockRounds} / ${r.hybrid3Agent_1Orch2W.expectedDefects} | ${r.hybrid3Agent_3W.totalEffectiveTokens} / ${r.hybrid3Agent_3W.wallClockRounds} / ${r.hybrid3Agent_3W.expectedDefects} | ${r.hybridAdaptive3A.mode} (${r.hybridAdaptive3A.totalEffectiveTokens} / ${r.hybridAdaptive3A.wallClockRounds}) |`);
  }
  lines.push('');
  lines.push('## Exp4D — Stress Tests at F = 128 files');
  lines.push('### Contract Churn (share of modules changing spec mid-run)');
  lines.push('| Churn | Hybrid Seq (tok / rounds / def) | 3A 1O+2W (tok / rounds / def) | 3A 3W (tok / rounds / def) |');
  lines.push('|---:|---|---|---|');
  for (const c of exp4.exp4D_stressTests.churnStressAt128Files) {
    lines.push(`| ${c.churnPercent}% | ${c.hybridSeqTokens} / ${c.hybridSeqRounds} / ${c.hybridSeqDefects} | ${c.agent1o2wTokens} / ${c.agent1o2wRounds} / ${c.agent1o2wDefects} | ${c.agent3wTokens} / ${c.agent3wRounds} / ${c.agent3wDefects} |`);
  }
  lines.push('');
  lines.push('### Narrow DAG (effective parallel width cap)');
  lines.push('| Max Parallel Width | Hybrid Seq rounds | 3A 1O+2W rounds | 3A 3W rounds | Speedup 3W vs Hybrid Seq |');
  lines.push('|---:|---:|---:|---:|---:|');
  for (const n of exp4.exp4D_stressTests.narrowDagStressAt128Files) {
    lines.push(`| ${n.maxParallelWidth} | ${n.hybridSeqRounds} | ${n.agent1o2wRounds} | ${n.agent3wRounds} | ${n.speedup3wVsHybridSeq}x |`);
  }
  lines.push('');
  return lines.join('\n') + '\n';
}

function runTestsAsync() {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      ['--test', path.join(__dirname, 'tests', 'webapp.test.mjs')],
      { stdio: 'inherit' }
    );
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`webapp.test.mjs failed with exit code ${code}`));
    });
  });
}

async function main() {
  const testPromise = runTestsAsync();

  const exp1 = await runExp1Async();
  const exp2 = runExp2();
  const exp3 = runExp3(exp1, exp2);
  const exp4 = await runExp4Async(exp1, exp2);

  await testPromise;

  // Sanity checks
  assert.equal(exp2.totalFaults, 6, 'Expected exactly 6 fault injection cases');
  assert.equal(exp2.integrationFailCount, 6, 'All 6 injected faults should fail integration tests');
  assert.equal(exp4.exp4B_faultsOnHybrid.caughtByContractCount, 6, 'All 6 faults must be caught by hard contracts in hybrid');

  const report = {
    generatedAt: new Date().toISOString(),
    nodeVersion: process.version,
    testsPassed: true,
    exp1,
    exp2,
    exp3,
    exp4
  };
  assertNoNaN(report);

  await fsp.mkdir(RESULTS_DIR, { recursive: true });
  const jsonPath = path.join(RESULTS_DIR, 'report.json');
  const mdPath = path.join(RESULTS_DIR, 'summary.md');
  const hybridMdPath = path.join(RESULTS_DIR, 'hybrid-3agent-summary.md');
  await Promise.all([
    fsp.writeFile(jsonPath, JSON.stringify(report, null, 2) + '\n', 'utf8'),
    fsp.writeFile(mdPath, formatSummaryMd(report), 'utf8'),
    fsp.writeFile(hybridMdPath, formatHybridSummaryMd(report), 'utf8'),
  ]);

  console.log(`\nBenchmark complete.\n- JSON: ${jsonPath}\n- Summary: ${mdPath}\n- Hybrid 3-Agent Summary: ${hybridMdPath}`);
}

await main();
