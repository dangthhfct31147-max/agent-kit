import { fileURLToPath } from 'node:url';
import { runExp1 } from './exp1-codebase-metrics.mjs';
import { runExp2 } from './exp2-fault-injection.mjs';

function buildDagRounds(moduleCount, maxParallelWidth) {
  // Foundation (15%) -> Core domain (40%) -> UI features (35%) -> Integration (10%)
  const layers = [
    Math.max(1, Math.round(moduleCount * 0.15)),
    Math.max(1, Math.round(moduleCount * 0.40)),
    Math.max(1, Math.round(moduleCount * 0.35)),
    Math.max(1, moduleCount - Math.round(moduleCount * 0.15) - Math.round(moduleCount * 0.40) - Math.round(moduleCount * 0.35))
  ];
  let rounds = 0;
  for (const count of layers) {
    if (count > 0) rounds += Math.ceil(count / maxParallelWidth);
  }
  return rounds;
}

function estimateCrossEdges(moduleCount, densityPerModule = 1.125) {
  // Calibrated from webapp-micro: 9 cross-folder module edges / 8 modules = 1.125
  return Math.max(1, Math.round(moduleCount * densityPerModule));
}

function applyCache(staticPrefixTokens, dynamicTokens, cacheHitRate, cacheReadFactor = 0.1) {
  const cachedPart = staticPrefixTokens * cacheHitRate;
  const uncachedStatic = staticPrefixTokens * (1 - cacheHitRate);
  return Math.round(cachedPart * cacheReadFactor + uncachedStatic + dynamicTokens);
}

function simulateScale(n, constants, exp2, params) {
  const {
    cacheHitRate = 0.80,
    orchestratorOverheadPerWorker = 180,
    parallelWidth = 4,
    defectFixReadsModules = 2.5,
    baseLooseDivergencePerEdge = 0.22,
    baseCompactDivergencePerEdge = 0.12,
    baseDetailedDivergencePerEdge = 0.04,
    baseContractDivergencePerEdge = 0.015
  } = params;

  const moduleWorkTokens = constants.avgCodeFileTokens * 2; // 2 code files/module (user's method)
  const rulesTok = constants.globalRulesTokens;
  const ragTok = constants.avgRagSkillTokens;
  const contractTok = constants.contractsTokens;
  const compactPerMod = constants.changelogCompactPerModuleTokens;
  const detailedPerMod = constants.changelogDetailedPerModuleTokens;
  const memTok = constants.memoryNotesTokens;

  const crossEdges = estimateCrossEdges(n);
  const compactBlindFactor = 0.5 + 0.5 * exp2.compactBlindRate;

  // 1) Single-Context (No Reset): accumulates all previous module code & reasoning
  const singlePeak = rulesTok + n * (ragTok + moduleWorkTokens);
  let singleGross = 0;
  let singleEffective = 0;
  for (let i = 1; i <= n; i++) {
    const prefix = rulesTok + (i - 1) * (ragTok + moduleWorkTokens);
    const dynamic = ragTok + moduleWorkTokens;
    singleGross += prefix + dynamic;
    singleEffective += applyCache(prefix, dynamic, cacheHitRate);
  }
  const singleDefects = Number((crossEdges * 0.025).toFixed(2));
  const singleRework = Math.round(singleDefects * (rulesTok + moduleWorkTokens * defectFixReadsModules));

  // 2) Seq-Reset (Compact Changelog + Memory)
  let seqCompactPeak = 0;
  let seqCompactGross = 0;
  let seqCompactEffective = 0;
  for (let i = 1; i <= n; i++) {
    const prefix = rulesTok + memTok + (i - 1) * compactPerMod;
    const dynamic = ragTok + moduleWorkTokens + compactPerMod;
    seqCompactPeak = Math.max(seqCompactPeak, prefix + dynamic);
    seqCompactGross += prefix + dynamic;
    seqCompactEffective += applyCache(prefix, dynamic, cacheHitRate);
  }
  const seqCompactDefects = Number((crossEdges * baseCompactDivergencePerEdge * compactBlindFactor).toFixed(2));
  const seqCompactFixPhase = rulesTok + memTok + n * compactPerMod;
  const seqCompactRework = Math.round(seqCompactFixPhase + seqCompactDefects * (moduleWorkTokens * defectFixReadsModules));

  // 3) Seq-Reset (Detailed Changelog)
  let seqDetPeak = 0;
  let seqDetGross = 0;
  let seqDetEffective = 0;
  for (let i = 1; i <= n; i++) {
    const prefix = rulesTok + (i - 1) * detailedPerMod;
    const dynamic = ragTok + moduleWorkTokens + detailedPerMod;
    seqDetPeak = Math.max(seqDetPeak, prefix + dynamic);
    seqDetGross += prefix + dynamic;
    seqDetEffective += applyCache(prefix, dynamic, cacheHitRate);
  }
  const seqDetDefects = Number((crossEdges * baseDetailedDivergencePerEdge).toFixed(2));
  const seqDetFixPhase = rulesTok + n * detailedPerMod;
  const seqDetRework = Math.round(seqDetFixPhase + seqDetDefects * (moduleWorkTokens * defectFixReadsModules));

  // 4) Subagent (Loose / No-Contract Parallel)
  const looseWorkerPrefix = rulesTok;
  const looseWorkerDynamic = ragTok + moduleWorkTokens + orchestratorOverheadPerWorker;
  const loosePeak = Math.max(looseWorkerPrefix + looseWorkerDynamic, rulesTok + n * compactPerMod);
  const looseGross = n * (looseWorkerPrefix + looseWorkerDynamic) + (rulesTok + n * compactPerMod);
  const looseEffective = n * applyCache(looseWorkerPrefix, looseWorkerDynamic, cacheHitRate) + applyCache(rulesTok, n * compactPerMod, cacheHitRate);
  const looseDefects = Number((crossEdges * baseLooseDivergencePerEdge).toFixed(2));
  const looseRework = Math.round(looseDefects * (rulesTok + moduleWorkTokens * defectFixReadsModules));

  // 5) Subagent (Contract-First + DAG Parallel)
  const contractWorkerPrefix = rulesTok + contractTok;
  const contractWorkerDynamic = ragTok + moduleWorkTokens + orchestratorOverheadPerWorker;
  const contractPeak = Math.max(contractWorkerPrefix + contractWorkerDynamic, rulesTok + contractTok + n * compactPerMod);
  const contractSetup = rulesTok + contractTok + n * 40; // upfront interface spec
  const contractGross = contractSetup + n * (contractWorkerPrefix + contractWorkerDynamic) + (rulesTok + contractTok + n * compactPerMod);
  const contractEffective = contractSetup
    + n * applyCache(contractWorkerPrefix, contractWorkerDynamic, cacheHitRate)
    + applyCache(rulesTok + contractTok, n * compactPerMod, cacheHitRate);
  const contractDefects = Number((crossEdges * baseContractDivergencePerEdge).toFixed(2));
  const contractRework = Math.round(contractDefects * (contractTok + moduleWorkTokens * 1.2));

  const dagRounds = buildDagRounds(n, parallelWidth);
  const looseRounds = Math.ceil(n / parallelWidth) + 1;

  return {
    modules: n,
    crossEdges,
    strategies: {
      singleContext: {
        peakContextTokens: Math.round(singlePeak),
        grossInputTokens: Math.round(singleGross),
        effectiveCostTokens: Math.round(singleEffective),
        reworkTokens: singleRework,
        totalEffectiveTokens: Math.round(singleEffective + singleRework),
        wallClockRounds: n,
        expectedIntegrationDefects: singleDefects
      },
      seqResetCompact: {
        peakContextTokens: Math.round(seqCompactPeak),
        grossInputTokens: Math.round(seqCompactGross),
        effectiveCostTokens: Math.round(seqCompactEffective),
        reworkTokens: seqCompactRework,
        totalEffectiveTokens: Math.round(seqCompactEffective + seqCompactRework),
        wallClockRounds: n + 1,
        expectedIntegrationDefects: seqCompactDefects
      },
      seqResetDetailed: {
        peakContextTokens: Math.round(seqDetPeak),
        grossInputTokens: Math.round(seqDetGross),
        effectiveCostTokens: Math.round(seqDetEffective),
        reworkTokens: seqDetRework,
        totalEffectiveTokens: Math.round(seqDetEffective + seqDetRework),
        wallClockRounds: n + 1,
        expectedIntegrationDefects: seqDetDefects
      },
      subagentLoose: {
        peakContextTokens: Math.round(loosePeak),
        grossInputTokens: Math.round(looseGross),
        effectiveCostTokens: Math.round(looseEffective),
        reworkTokens: looseRework,
        totalEffectiveTokens: Math.round(looseEffective + looseRework),
        wallClockRounds: looseRounds,
        expectedIntegrationDefects: looseDefects
      },
      subagentContractDag: {
        peakContextTokens: Math.round(contractPeak),
        grossInputTokens: Math.round(contractGross),
        effectiveCostTokens: Math.round(contractEffective),
        reworkTokens: contractRework,
        totalEffectiveTokens: Math.round(contractEffective + contractRework),
        wallClockRounds: dagRounds + 1,
        expectedIntegrationDefects: contractDefects
      }
    }
  };
}

function simulateGranularity(totalCodeFiles, constants, cacheHitRate = 0.80) {
  const configs = [2, 4, 8, 16];
  return configs.map((filesPerFolder) => {
    const folders = Math.ceil(totalCodeFiles / filesPerFolder);
    const codeTokensPerFolder = filesPerFolder * constants.avgCodeFileTokens;
    // Cross-folder edge density decreases roughly as folder cohesion grows
    const crossEdgeRatio = Number(Math.max(0.18, Math.min(0.85, 0.92 / Math.pow(filesPerFolder / 2, 0.52))).toFixed(3));
    const estimatedCrossEdges = Math.round(totalCodeFiles * 0.72 * crossEdgeRatio);
    const ragPerFolder = Math.round(constants.avgRagSkillTokens * (1 + Math.log2(filesPerFolder / 2) * 0.35));

    let peakContextTokens = 0;
    let grossTokens = 0;
    let effectiveTokens = 0;
    for (let i = 1; i <= folders; i++) {
      const prefix = constants.globalRulesTokens + constants.contractsTokens + (i - 1) * constants.changelogCompactPerModuleTokens;
      const dynamic = ragPerFolder + codeTokensPerFolder + constants.changelogCompactPerModuleTokens;
      peakContextTokens = Math.max(peakContextTokens, prefix + dynamic);
      grossTokens += prefix + dynamic;
      effectiveTokens += applyCache(prefix, dynamic, cacheHitRate);
    }

    const totalCodeTokens = totalCodeFiles * constants.avgCodeFileTokens;
    const overheadTokens = grossTokens - totalCodeTokens;

    return {
      filesPerFolder,
      folderCount: folders,
      crossEdgeRatio,
      estimatedCrossEdges,
      peakContextTokens: Math.round(peakContextTokens),
      grossInputTokens: Math.round(grossTokens),
      overheadTokens: Math.round(overheadTokens),
      overheadRatio: Number((overheadTokens / totalCodeTokens).toFixed(2)),
      effectiveCostTokens: Math.round(effectiveTokens),
      seqRounds: folders
    };
  });
}

function findCrossover(sweepRows) {
  for (const row of sweepRows) {
    if (row.strategies.subagentContractDag.totalEffectiveTokens < row.strategies.seqResetCompact.totalEffectiveTokens) {
      return row.modules;
    }
  }
  return null;
}

export function runExp3(exp1Input, exp2Input) {
  const exp1 = exp1Input || runExp1();
  const exp2 = exp2Input || runExp2();
  const { constants } = exp1;
  const moduleCounts = [4, 8, 16, 32, 64];

  const baseParams = {
    cacheHitRate: 0.80,
    orchestratorOverheadPerWorker: 180,
    parallelWidth: 4,
    defectFixReadsModules: 2.5
  };

  const scaleSweep = moduleCounts.map((n) => simulateScale(n, constants, exp2, baseParams));
  const granularitySweep = simulateGranularity(64, constants, 0.80);

  const scenarios = [
    { name: 'Base (cache 80%, orch 180t, fix 2.5m)', params: baseParams },
    {
      name: 'Favorable to Seq-Reset (cache 90%, orch 400t, fix 1.5m)',
      params: { ...baseParams, cacheHitRate: 0.90, orchestratorOverheadPerWorker: 400, defectFixReadsModules: 1.5 }
    },
    {
      name: 'Favorable to Subagent (cache 0%, orch 80t, fix 3.5m)',
      params: { ...baseParams, cacheHitRate: 0.0, orchestratorOverheadPerWorker: 80, defectFixReadsModules: 3.5 }
    }
  ];

  const sensitivity = scenarios.map((sc) => {
    const rows = moduleCounts.map((n) => simulateScale(n, constants, exp2, sc.params));
    const n64 = rows[rows.length - 1];
    return {
      scenario: sc.name,
      crossoverModulesVsCompact: findCrossover(rows),
      at64Modules: {
        seqCompactTotal: n64.strategies.seqResetCompact.totalEffectiveTokens,
        seqDetailedTotal: n64.strategies.seqResetDetailed.totalEffectiveTokens,
        subagentLooseTotal: n64.strategies.subagentLoose.totalEffectiveTokens,
        subagentContractTotal: n64.strategies.subagentContractDag.totalEffectiveTokens,
        seqRounds: n64.strategies.seqResetCompact.wallClockRounds,
        subagentDagRounds: n64.strategies.subagentContractDag.wallClockRounds
      }
    };
  });

  return {
    calibrationSource: {
      fromExp1: constants,
      fromExp2: {
        compactBlindRate: exp2.compactBlindRate,
        detailedBlindRate: exp2.detailedBlindRate,
        silentFailureCount: exp2.silentFailureCount,
        totalFaults: exp2.totalFaults
      }
    },
    formulas: {
      effectiveCost: 'staticPrefix * cacheHitRate * 0.1 + staticPrefix * (1 - cacheHitRate) + dynamicTokens',
      totalEffective: 'effectiveCostTokens + reworkTokens',
      crossEdges: 'round(N * 1.125) calibrated from webapp-micro (9 cross-folder module edges / 8 modules)'
    },
    scaleSweep,
    granularitySweep,
    sensitivity
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(JSON.stringify(runExp3(), null, 2));
}
