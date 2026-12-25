import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runExp1 } from './experiments/exp1-codebase-metrics.mjs';
import { runExp2 } from './experiments/exp2-fault-injection.mjs';
import { runExp3 } from './experiments/exp3-scale-and-granularity.mjs';
import { runExp4 } from './experiments/exp4-hybrid-3agent-test.mjs';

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
  lines.push('# Báo cáo kiểm chứng: Micro-folder Sequential Context Reset vs Subagent');
  lines.push('');
  lines.push(`- Thời gian chạy: \`${report.generatedAt}\``);
  lines.push(`- Node.js: \`${report.nodeVersion}\``);
  lines.push(`- Integration tests (\`tests/webapp.test.mjs\`): **${report.testsPassed ? 'PASS' : 'FAIL'}**`);
  lines.push('');
  lines.push('## 1. Exp1 — Đo trực tiếp mã nguồn, đồ thị phụ thuộc và BM25 Scoped RAG');
  lines.push('');
  lines.push('### Hằng số token thực đo (BPE-like regex tokenizer)');
  lines.push('| Thành phần | Tokens |');
  lines.push('|---|---:|');
  lines.push(`| \`GLOBAL_RULES.md\` | ${c.globalRulesTokens} |`);
  lines.push(`| \`contracts/contracts.mjs\` | ${c.contractsTokens} |`);
  lines.push(`| Trung bình 1 file code (\`webapp-micro\`) | ${c.avgCodeFileTokens} |`);
  lines.push(`| Trung bình 1 file \`rag-skill.md\` | ${c.avgRagSkillTokens} |`);
  lines.push(`| \`CHANGELOG_COMPACT.md\` (tổng / mỗi module) | ${c.changelogCompactTotalTokens} / ${c.changelogCompactPerModuleTokens} |`);
  lines.push(`| \`MEMORY_NOTES.md\` | ${c.memoryNotesTokens} |`);
  lines.push(`| \`CHANGELOG_DETAILED.md\` (tổng / mỗi module) | ${c.changelogDetailedTotalTokens} / ${c.changelogDetailedPerModuleTokens} |`);
  lines.push(`| Tổng code tokens (\`webapp-micro\` / \`webapp-cohesive\`) | ${c.microTotalCodeTokens} / ${c.cohesiveTotalCodeTokens} |`);
  lines.push('');
  lines.push('### Đồ thị phụ thuộc tĩnh (static `import`)');
  lines.push('| Chỉ số | `webapp-micro` (8 folder × 2 file) | `webapp-cohesive` (3 folder) |');
  lines.push('|---|---:|---:|');
  lines.push(`| Số folder module | ${m.moduleFolders} | ${co.moduleFolders} |`);
  lines.push(`| Số file code | ${m.codeFiles} | ${co.codeFiles} |`);
  lines.push(`| Tổng cạnh module (nội + chéo) | ${m.intraAndCrossModuleEdges} | ${co.intraAndCrossModuleEdges} |`);
  lines.push(`| Cạnh cắt ngang folder | ${m.crossFolderModuleEdges} | ${co.crossFolderModuleEdges} |`);
  lines.push(`| Tỷ lệ cross-folder | ${(m.crossFolderModuleRatio * 100).toFixed(1)}% | ${(co.crossFolderModuleRatio * 100).toFixed(1)}% |`);
  lines.push(`| DAG critical path depth | ${m.dag.maxDepth} | ${co.dag.maxDepth} |`);
  lines.push(`| Độ rộng song song tối đa | ${m.dag.maxParallelWidth} | ${co.dag.maxParallelWidth} |`);
  lines.push('');
  lines.push('### Scoped RAG Retrieval (BM25 thật, 12 truy vấn: 6 intra + 6 cross)');
  lines.push('| Chế độ retrieval | Overall Recall@3 | Overall Precision@3 | Intra Recall@3 | Cross Recall@3 | Cross Precision@3 |');
  lines.push('|---|---:|---:|---:|---:|---:|');
  lines.push(`| Micro-folder local RAG | ${(r.microFolderLocal.overallRecallAt3 * 100).toFixed(1)}% | ${(r.microFolderLocal.overallPrecisionAt3 * 100).toFixed(1)}% | ${(r.microFolderLocal.intraRecallAt3 * 100).toFixed(1)}% | ${(r.microFolderLocal.crossRecallAt3 * 100).toFixed(1)}% | ${(r.microFolderLocal.crossPrecisionAt3 * 100).toFixed(1)}% |`);
  lines.push(`| Cohesive-module local RAG | ${(r.cohesiveModuleLocal.overallRecallAt3 * 100).toFixed(1)}% | ${(r.cohesiveModuleLocal.overallPrecisionAt3 * 100).toFixed(1)}% | ${(r.cohesiveModuleLocal.intraRecallAt3 * 100).toFixed(1)}% | ${(r.cohesiveModuleLocal.crossRecallAt3 * 100).toFixed(1)}% | ${(r.cohesiveModuleLocal.crossPrecisionAt3 * 100).toFixed(1)}% |`);
  lines.push(`| Contract + deps augmented RAG | ${(r.contractAugmented.overallRecallAt3 * 100).toFixed(1)}% | ${(r.contractAugmented.overallPrecisionAt3 * 100).toFixed(1)}% | ${(r.contractAugmented.intraRecallAt3 * 100).toFixed(1)}% | ${(r.contractAugmented.crossRecallAt3 * 100).toFixed(1)}% | ${(r.contractAugmented.crossPrecisionAt3 * 100).toFixed(1)}% |`);
  lines.push('');
  lines.push('## 2. Exp2 — Fault Injection (6 lỗi tích hợp chéo chạy thật)');
  lines.push('');
  lines.push(`- Unit test cục bộ PASS: **${exp2.localUnitPassCount}/${exp2.totalFaults}**`);
  lines.push(`- Integration test toàn app FAIL: **${exp2.integrationFailCount}/${exp2.totalFaults}**`);
  lines.push(`- Lỗi im lặng (không crash runtime): **${exp2.silentFailureCount}/${exp2.totalFaults}**`);
  lines.push(`- Đủ thông tin phát hiện từ \`GLOBAL_RULES + CHANGELOG_COMPACT + MEMORY\`: **${exp2.detectableFromCompactCount}/${exp2.totalFaults}** (tỷ lệ mù: ${(exp2.compactBlindRate * 100).toFixed(1)}%)`);
  lines.push(`- Đủ thông tin phát hiện từ \`GLOBAL_RULES + CHANGELOG_DETAILED\`: **${exp2.detectableFromDetailedCount}/${exp2.totalFaults}** (tỷ lệ mù: ${(exp2.detailedBlindRate * 100).toFixed(1)}%)`);
  lines.push(`- Bị chặn ngay bởi \`contracts/contracts.mjs\`: **${exp2.caughtByContractCount}/${exp2.totalFaults}**`);
  lines.push('');
  lines.push('| Lỗi | Unit Pass | Integration Pass | Silent | Compact Log Đủ? | Detailed Log Đủ? | Contract Bắt? |');
  lines.push('|---|---|---|---|---|---|---|');
  for (const fc of exp2.cases) {
    lines.push(`| \`${fc.id}\` | ${fc.localUnitTestPass ? 'YES' : 'NO'} | ${fc.integrationTestPass ? 'PASS' : 'FAIL'} | ${fc.silentFailure ? 'YES' : 'NO'} | ${fc.detectableFromCompactChangelog ? 'YES' : 'NO'} | ${fc.detectableFromDetailedChangelog ? 'YES' : 'NO'} | ${fc.caughtByContractCheck ? 'YES' : 'NO'} |`);
  }
  lines.push('');
  lines.push('## 3. Exp3 — Mô hình hiệu chuẩn: Scale Sweep, Granularity Sweep & Sensitivity');
  lines.push('');
  lines.push('### Scale Sweep (Total Effective Tokens = Effective Cost + Rework, Base cache 80%)');
  lines.push('| N modules | Single-Context | Seq-Reset (Compact) | Seq-Reset (Detailed) | Subagent (Loose) | Subagent (Contract+DAG) | Rounds Seq vs DAG |');
  lines.push('|---:|---:|---:|---:|---:|---:|---|');
  for (const row of exp3.scaleSweep) {
    const s = row.strategies;
    lines.push(`| ${row.modules} | ${s.singleContext.totalEffectiveTokens} | ${s.seqResetCompact.totalEffectiveTokens} | ${s.seqResetDetailed.totalEffectiveTokens} | ${s.subagentLoose.totalEffectiveTokens} | ${s.subagentContractDag.totalEffectiveTokens} | ${s.seqResetCompact.wallClockRounds} vs ${s.subagentContractDag.wallClockRounds} |`);
  }
  lines.push('');
  lines.push('### Expected Integration Defects theo quy mô N');
  lines.push('| N modules | Cross edges | Single-Context | Seq-Reset (Compact) | Seq-Reset (Detailed) | Subagent (Loose) | Subagent (Contract+DAG) |');
  lines.push('|---:|---:|---:|---:|---:|---:|---:|');
  for (const row of exp3.scaleSweep) {
    const s = row.strategies;
    lines.push(`| ${row.modules} | ${row.crossEdges} | ${s.singleContext.expectedIntegrationDefects} | ${s.seqResetCompact.expectedIntegrationDefects} | ${s.seqResetDetailed.expectedIntegrationDefects} | ${s.subagentLoose.expectedIntegrationDefects} | ${s.subagentContractDag.expectedIntegrationDefects} |`);
  }
  lines.push('');
  lines.push('### Granularity Sweep (cố định 64 files code)');
  lines.push('| Files/folder | Số folder | Cross-edge ratio | Peak context (tok) | Gross input (tok) | Overhead ratio | Effective cost (tok) | Seq rounds |');
  lines.push('|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const g of exp3.granularitySweep) {
    lines.push(`| ${g.filesPerFolder} | ${g.folderCount} | ${(g.crossEdgeRatio * 100).toFixed(1)}% | ${g.peakContextTokens} | ${g.grossInputTokens} | ${g.overheadRatio}x | ${g.effectiveCostTokens} | ${g.seqRounds} |`);
  }
  lines.push('');
  lines.push('### Sensitivity Check (điểm cắt Subagent Contract+DAG rẻ hơn Seq-Reset Compact)');
  lines.push('| Kịch bản | Crossover N* | N=64 Seq Compact | N=64 Seq Detailed | N=64 Subagent Loose | N=64 Subagent Contract+DAG |');
  lines.push('|---|---:|---:|---:|---:|---:|');
  for (const sc of exp3.sensitivity) {
    lines.push(`| ${sc.scenario} | ${sc.crossoverModulesVsCompact ?? 'none'} | ${sc.at64Modules.seqCompactTotal} | ${sc.at64Modules.seqDetailedTotal} | ${sc.at64Modules.subagentLooseTotal} | ${sc.at64Modules.subagentContractTotal} |`);
  }
  lines.push('');
  lines.push('---');
  lines.push('*Ghi chú phương pháp: Exp1 và Exp2 đo trực tiếp trên mã nguồn và thực thi test thật trong repo. Exp3 dùng hằng số đo từ Exp1/Exp2 để mô hình hóa quy mô N và độ mịn folder (chưa chạy live multi-LLM subagent calls).*');
  return lines.join('\n') + '\n';
}

function formatHybridSummaryMd(report) {
  const { exp4, exp1 } = report;
  const h = exp4.exp4A_webappHybridMetrics;
  const fb = exp4.exp4B_faultsOnHybrid;
  const lines = [];
  lines.push('# Kiểm chứng phương pháp Lai ghép (Hybrid) cho hệ thống 3 Agent');
  lines.push('');
  lines.push(`- Integration tests (\`webapp-micro\`, \`webapp-cohesive\`, \`webapp-hybrid\`): **${report.testsPassed ? 'PASS' : 'FAIL'}**`);
  lines.push('');
  lines.push('## Exp4A — Đo trực tiếp `webapp-hybrid` so với `webapp-micro`');
  lines.push('| Chỉ số | `webapp-micro` (2 file/folder) | `webapp-hybrid` (4 file/folder + contracts) |');
  lines.push('|---|---:|---:|');
  lines.push(`| Số folder module | ${exp1.dependencyGraphs.micro.moduleFolders} | ${h.moduleFolders} |`);
  lines.push(`| Tỷ lệ cross-folder module edges | ${(exp1.dependencyGraphs.micro.crossFolderModuleRatio * 100).toFixed(1)}% | ${(h.crossFolderModuleRatio * 100).toFixed(1)}% |`);
  lines.push(`| Overall Recall@3 (BM25) | ${(exp1.ragRetrieval.microFolderLocal.overallRecallAt3 * 100).toFixed(1)}% | ${(h.hybridRag.overallRecallAt3 * 100).toFixed(1)}% |`);
  lines.push(`| Overall Precision@3 (BM25) | ${(exp1.ragRetrieval.microFolderLocal.overallPrecisionAt3 * 100).toFixed(1)}% | ${(h.hybridRag.overallPrecisionAt3 * 100).toFixed(1)}% |`);
  lines.push(`| Cross Recall@3 (BM25) | ${(exp1.ragRetrieval.microFolderLocal.crossRecallAt3 * 100).toFixed(1)}% | ${(h.hybridRag.crossRecallAt3 * 100).toFixed(1)}% |`);
  lines.push(`| Cross Precision@3 (BM25) | ${(exp1.ragRetrieval.microFolderLocal.crossPrecisionAt3 * 100).toFixed(1)}% | ${(h.hybridRag.crossPrecisionAt3 * 100).toFixed(1)}% |`);
  lines.push('');
  lines.push('## Exp4B — Fault Injection trên `webapp-hybrid`');
  lines.push(`- Lỗi triệt tiêu cấu trúc (nằm chung module gắn kết): **${fb.sameModuleCohesionCount}/${fb.totalFaults}** (\`F4\`, \`F5\`, \`F6\`)`);
  lines.push(`- Lỗi bị chặn tức thì bởi \`contracts/contracts.mjs\`: **${fb.caughtByContractCount}/${fb.totalFaults}**`);
  lines.push('');
  lines.push('## Exp4C — Benchmark công bằng theo cùng số file code (6 file/module gắn kết)');
  lines.push('| Files | Modules (Coh) | Micro Seq Compact (tok / rounds / def) | Hybrid Seq (tok / rounds / def) | 3A 1O+2W (tok / rounds / def) | 3A 3W (tok / rounds / def) | Adaptive 3A |');
  lines.push('|---:|---:|---|---|---|---|---|');
  for (const r of exp4.exp4C_fairSweep3Agents) {
    lines.push(`| ${r.totalFiles} | ${r.cohesiveModules} | ${r.microSeqCompact.totalEffectiveTokens} / ${r.microSeqCompact.wallClockRounds} / ${r.microSeqCompact.expectedDefects} | ${r.hybridSeq.totalEffectiveTokens} / ${r.hybridSeq.wallClockRounds} / ${r.hybridSeq.expectedDefects} | ${r.hybrid3Agent_1Orch2W.totalEffectiveTokens} / ${r.hybrid3Agent_1Orch2W.wallClockRounds} / ${r.hybrid3Agent_1Orch2W.expectedDefects} | ${r.hybrid3Agent_3W.totalEffectiveTokens} / ${r.hybrid3Agent_3W.wallClockRounds} / ${r.hybrid3Agent_3W.expectedDefects} | ${r.hybridAdaptive3A.mode} (${r.hybridAdaptive3A.totalEffectiveTokens} / ${r.hybridAdaptive3A.wallClockRounds}) |`);
  }
  lines.push('');
  lines.push('## Exp4D — Stress Test ở F = 128 files');
  lines.push('### Contract Churn (tỷ lệ module đổi spec giữa chừng)');
  lines.push('| Churn | Hybrid Seq (tok / rounds / def) | 3A 1O+2W (tok / rounds / def) | 3A 3W (tok / rounds / def) |');
  lines.push('|---:|---|---|---|');
  for (const c of exp4.exp4D_stressTests.churnStressAt128Files) {
    lines.push(`| ${c.churnPercent}% | ${c.hybridSeqTokens} / ${c.hybridSeqRounds} / ${c.hybridSeqDefects} | ${c.agent1o2wTokens} / ${c.agent1o2wRounds} / ${c.agent1o2wDefects} | ${c.agent3wTokens} / ${c.agent3wRounds} / ${c.agent3wDefects} |`);
  }
  lines.push('');
  lines.push('### Narrow DAG (giới hạn độ rộng song song thực tế)');
  lines.push('| Max Parallel Width | Hybrid Seq rounds | 3A 1O+2W rounds | 3A 3W rounds | Speedup 3W vs Hybrid Seq |');
  lines.push('|---:|---:|---:|---:|---:|');
  for (const n of exp4.exp4D_stressTests.narrowDagStressAt128Files) {
    lines.push(`| ${n.maxParallelWidth} | ${n.hybridSeqRounds} | ${n.agent1o2wRounds} | ${n.agent3wRounds} | ${n.speedup3wVsHybridSeq}x |`);
  }
  lines.push('');
  return lines.join('\n') + '\n';
}

function main() {
  execFileSync(process.execPath, ['--test', path.join(__dirname, 'tests', 'webapp.test.mjs')], {
    stdio: 'inherit'
  });

  const exp1 = runExp1();
  const exp2 = runExp2();
  const exp3 = runExp3(exp1, exp2);
  const exp4 = runExp4(exp1, exp2);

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

  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  const jsonPath = path.join(RESULTS_DIR, 'report.json');
  const mdPath = path.join(RESULTS_DIR, 'summary.md');
  const hybridMdPath = path.join(RESULTS_DIR, 'hybrid-3agent-summary.md');
  fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2) + '\n', 'utf8');
  fs.writeFileSync(mdPath, formatSummaryMd(report), 'utf8');
  fs.writeFileSync(hybridMdPath, formatHybridSummaryMd(report), 'utf8');

  console.log(`\nBenchmark complete.\n- JSON: ${jsonPath}\n- Summary: ${mdPath}\n- Hybrid 3-Agent Summary: ${hybridMdPath}`);
}

main();
