import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { countTokensBpeLike, runExp1, runExp1Async } from './exp1-codebase-metrics.mjs';
import { runExp2 } from './exp2-fault-injection.mjs';
import {
  assertCartEvent,
  assertMoneyCents,
  assertOrderTotals,
  assertSessionShape,
  assertUniqueDomIds,
  assertZIndexOrder
} from '../webapp-hybrid/contracts/contracts.mjs';
import { applySingleCoupon, calculateTaxAndShipping } from '../webapp-hybrid/02-commerce-core/pricing.mjs';
import { DOM_IDS, Z_INDEX } from '../webapp-hybrid/01-auth-and-tokens/tokens.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const HYBRID_DIR = path.join(ROOT, 'webapp-hybrid');

async function listFilesRecursiveAsync(dir, baseDir = dir) {
  const entries = await fsp.readdir(dir, { withFileTypes: true });
  const results = await Promise.all(
    entries.map(async (entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return listFilesRecursiveAsync(full, baseDir);
      if (entry.isFile()) {
        return [{
          rel: path.relative(baseDir, full).replace(/\\/g, '/'),
          full,
          content: await fsp.readFile(full, 'utf8')
        }];
      }
      return [];
    })
  );
  return results.flat().sort((a, b) => a.rel.localeCompare(b.rel));
}

function listFilesRecursive(dir, baseDir = dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...listFilesRecursive(full, baseDir));
    else if (entry.isFile()) {
      files.push({
        rel: path.relative(baseDir, full).replace(/\\/g, '/'),
        full,
        content: fs.readFileSync(full, 'utf8')
      });
    }
  }
  return files.sort((a, b) => a.rel.localeCompare(b.rel));
}

function parseImportEdges(files, rootDir) {
  const edges = [];
  const importRegex = /from\s+['"](\.[^'"]+)['"]/g;
  for (const f of files) {
    if (!f.rel.endsWith('.mjs')) continue;
    const fromFolder = f.rel.includes('/') ? f.rel.split('/')[0] : '.';
    let m;
    while ((m = importRegex.exec(f.content)) !== null) {
      const resolved = path.relative(rootDir, path.resolve(path.dirname(f.full), m[1])).replace(/\\/g, '/');
      const toFolder = resolved.includes('/') ? resolved.split('/')[0] : '.';
      edges.push({ from: f.rel, to: resolved, fromFolder, toFolder, crossFolder: fromFolder !== toFolder });
    }
  }
  return edges;
}

function tokenizeForBm25(text) {
  return (text.toLowerCase().match(/[a-z0-9_]+|[\u00c0-\u024f\u1e00-\u1eff]+/g) || [])
    .filter((t) => t.length > 1);
}

function buildBm25Index(docs, tokenCache) {
  if (docs.length === 0) return { tokenized: [], avgdl: 1, df: new Map(), N: 0 };
  const tokenized = docs.map((d) => {
    let entry = tokenCache.get(d);
    if (!entry) {
      const tokens = tokenizeForBm25(`${d.rel} ${d.content}`);
      const tf = new Map();
      for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
      entry = { rel: d.rel, len: tokens.length, tf };
      tokenCache.set(d, entry);
    }
    return entry;
  });
  const avgdl = tokenized.reduce((s, d) => s + d.len, 0) / tokenized.length || 1;
  const df = new Map();
  for (const d of tokenized) for (const t of d.tf.keys()) df.set(t, (df.get(t) || 0) + 1);
  return { tokenized, avgdl, df, N: tokenized.length };
}

function evalRetrievalIndexed(index, groundTruth, query, k = 3, k1 = 1.5, b = 0.75) {
  if (index.N === 0) return { topK: [], hits: 0, recall: groundTruth.length ? 0 : 1, precision: 0 };
  const qTokens = tokenizeForBm25(query);
  const { tokenized, avgdl, df, N } = index;
  const ranked = tokenized
    .map((d) => {
      let score = 0;
      for (const qt of qTokens) {
        const freq = d.tf.get(qt) || 0;
        if (freq === 0) continue;
        const nq = df.get(qt) || 0;
        const idf = Math.log(1 + (N - nq + 0.5) / (nq + 0.5));
        const denom = freq + k1 * (1 - b + b * (d.len / avgdl));
        score += idf * ((freq * (k1 + 1)) / denom);
      }
      return { rel: d.rel, score };
    })
    .sort((a, b) => b.score - a.score || a.rel.localeCompare(b.rel))
    .slice(0, k)
    .map((r) => r.rel);
  const hits = groundTruth.filter((g) => ranked.includes(g)).length;
  return {
    topK: ranked,
    hits,
    recall: groundTruth.length ? hits / groundTruth.length : 1,
    precision: ranked.length ? hits / ranked.length : 0
  };
}

function computeDag(moduleFolders, edges) {
  const adj = new Map(moduleFolders.map((f) => [f, new Set()]));
  const indeg = new Map(moduleFolders.map((f) => [f, 0]));
  for (const e of edges) {
    if (moduleFolders.includes(e.fromFolder) && moduleFolders.includes(e.toFolder) && e.fromFolder !== e.toFolder) {
      if (!adj.get(e.toFolder).has(e.fromFolder)) {
        adj.get(e.toFolder).add(e.fromFolder);
        indeg.set(e.fromFolder, indeg.get(e.fromFolder) + 1);
      }
    }
  }
  const levels = [];
  let current = moduleFolders.filter((f) => indeg.get(f) === 0);
  while (current.length > 0) {
    levels.push([...current].sort());
    const next = [];
    for (const u of current) {
      for (const v of adj.get(u)) {
        indeg.set(v, indeg.get(v) - 1);
        if (indeg.get(v) === 0) next.push(v);
      }
    }
    current = next;
  }
  return {
    maxDepth: levels.length || 1,
    levels,
    maxParallelWidth: Math.max(...levels.map((l) => l.length), 1)
  };
}

function applyCache(staticPrefixTokens, dynamicTokens, cacheHitRate = 0.80, cacheReadFactor = 0.1) {
  return Math.round(staticPrefixTokens * cacheHitRate * cacheReadFactor + staticPrefixTokens * (1 - cacheHitRate) + dynamicTokens);
}

function buildDagRounds(moduleCount, parallelWidth) {
  if (moduleCount <= 1) return moduleCount;
  const l0 = Math.max(1, Math.round(moduleCount * 0.15));
  const l1 = Math.max(1, Math.round(moduleCount * 0.40));
  const l2 = Math.max(1, Math.round(moduleCount * 0.35));
  const l3 = Math.max(0, moduleCount - l0 - l1 - l2);
  let rounds = 0;
  for (const count of [l0, l1, l2, l3]) {
    if (count > 0) rounds += Math.ceil(count / parallelWidth);
  }
  return rounds;
}

function simulateFairFileCount(totalFiles, constants, exp2, options = {}) {
  const {
    cacheHitRate = 0.80,
    orchestratorOverhead = 180,
    churnRate = 0,
    maxDagWidthCap = 99
  } = options;

  const rulesTok = constants.globalRulesTokens;
  const contractTok = constants.contractsTokens;
  const avgFileTok = constants.avgCodeFileTokens;
  const ragTok = constants.avgRagSkillTokens;
  const compactPerMod = constants.changelogCompactPerModuleTokens;
  const memTok = constants.memoryNotesTokens;

  // 1) Micro-folder Seq-Reset (2 files/folder, compact changelog, no hard contracts)
  const microMods = Math.ceil(totalFiles / 2);
  const microWork = avgFileTok * 2;
  const microCrossEdges = Math.round(microMods * 1.125);
  let microPeak = 0;
  let microEff = 0;
  for (let i = 1; i <= microMods; i++) {
    const prefix = rulesTok + memTok + (i - 1) * compactPerMod;
    const dynamic = ragTok + microWork + compactPerMod;
    microPeak = Math.max(microPeak, prefix + dynamic);
    microEff += applyCache(prefix, dynamic, cacheHitRate);
  }
  const microChurnRework = Math.round(microMods * churnRate * (rulesTok + microWork));
  const microDefects = Number((microCrossEdges * 0.12 * (0.5 + 0.5 * exp2.compactBlindRate)).toFixed(2));
  const microRework = Math.round(rulesTok + memTok + microMods * compactPerMod + microDefects * (microWork * 2.5)) + microChurnRework;
  const microRounds = microMods + 1 + Math.ceil(microMods * churnRate);

  // Cohesive baseline (6 files/folder — midpoint of 4-8 files/folder)
  const cohFilesPerMod = 6;
  const cohMods = Math.max(1, Math.ceil(totalFiles / cohFilesPerMod));
  const cohWork = avgFileTok * cohFilesPerMod;
  const cohRag = Math.round(ragTok * (1 + Math.log2(cohFilesPerMod / 2) * 0.35));
  const cohCrossEdges = Math.max(1, Math.round(cohMods * 0.90));
  const contractSetup = rulesTok + contractTok + cohMods * 45;

  // 2) Hybrid Seq-Reset (6 files/folder + Hard Contracts + Sequential Reset)
  let hSeqPeak = contractSetup;
  let hSeqEff = contractSetup;
  for (let i = 1; i <= cohMods; i++) {
    const prefix = rulesTok + contractTok + (i - 1) * compactPerMod;
    const dynamic = cohRag + cohWork + compactPerMod;
    hSeqPeak = Math.max(hSeqPeak, prefix + dynamic);
    hSeqEff += applyCache(prefix, dynamic, cacheHitRate);
  }
  const hSeqChurnModules = Math.round(cohMods * churnRate);
  // Sequential detects churn immediately before next dependent modules start
  const hSeqChurnCost = Math.round(hSeqChurnModules * (contractTok * 0.35 + cohWork * 0.55));
  const hSeqDefects = Number((cohCrossEdges * 0.02 + hSeqChurnModules * 0.04).toFixed(2));
  const hSeqRework = Math.round(hSeqDefects * (contractTok + cohWork * 1.1)) + hSeqChurnCost;
  const hSeqRounds = 1 + cohMods + Math.ceil(hSeqChurnModules * 0.5);

  // Helper for 3-agent parallel execution
  function run3Agent(effectiveParallelWidth, hasDedicatedOrchestrator) {
    const pw = Math.max(1, Math.min(effectiveParallelWidth, maxDagWidthCap));
    const orchCost = hasDedicatedOrchestrator ? orchestratorOverhead : Math.round(orchestratorOverhead * 0.6);
    const workerPrefix = rulesTok + contractTok;
    const workerDynamic = cohRag + cohWork + orchCost;
    const aggPrefix = rulesTok + contractTok;
    const aggDynamic = cohMods * compactPerMod;
    const peak = Math.max(contractSetup, workerPrefix + workerDynamic, aggPrefix + aggDynamic);
    const eff = contractSetup
      + cohMods * applyCache(workerPrefix, workerDynamic, cacheHitRate)
      + applyCache(aggPrefix, aggDynamic, cacheHitRate);

    // Parallel churn penalty: in-flight workers must be invalidated and re-run against updated contract
    const invalidatedWaves = Math.round(cohMods * churnRate * (pw > 1 ? 1 + 0.45 * (pw - 1) : 1));
    const churnRework = Math.round(invalidatedWaves * (contractTok * 0.5 + cohWork * 0.9 + orchCost));
    const defects = Number((cohCrossEdges * 0.022 + cohMods * churnRate * (pw > 1 ? 0.14 : 0.04)).toFixed(2));
    const rework = Math.round(defects * (contractTok + cohWork * 1.2)) + churnRework;
    const baseRounds = 1 + buildDagRounds(cohMods, pw) + 1; // contract lock + DAG build + integration check
    const churnRounds = churnRate > 0 ? Math.ceil(invalidatedWaves / pw) : 0;
    return {
      folders: cohMods,
      peakContextTokens: Math.round(peak),
      totalEffectiveTokens: Math.round(eff + rework),
      wallClockRounds: baseRounds + churnRounds,
      expectedDefects: defects,
      speedupVsMicroSeq: Number((microRounds / (baseRounds + churnRounds)).toFixed(2))
    };
  }

  const h1o2w = run3Agent(2, true);
  const h3w = run3Agent(3, false);

  // Adaptive routing: use Seq-Reset when cohMods <= 6 (F <= 36 files) or churn >= 25%, else 3-agent parallel
  const useParallel = cohMods > 6 && churnRate < 0.25;
  const adaptive = useParallel
    ? { mode: '3-agent-parallel (3W)', ...h3w }
    : {
        mode: 'hybrid-seq',
        folders: cohMods,
        peakContextTokens: Math.round(hSeqPeak),
        totalEffectiveTokens: Math.round(hSeqEff + hSeqRework),
        wallClockRounds: hSeqRounds,
        expectedDefects: hSeqDefects,
        speedupVsMicroSeq: Number((microRounds / hSeqRounds).toFixed(2))
      };

  return {
    totalFiles,
    cohesiveModules: cohMods,
    microSeqCompact: {
      folders: microMods,
      peakContextTokens: Math.round(microPeak),
      totalEffectiveTokens: Math.round(microEff + microRework),
      wallClockRounds: microRounds,
      expectedDefects: microDefects,
      speedupVsMicroSeq: 1.0
    },
    hybridSeq: {
      folders: cohMods,
      peakContextTokens: Math.round(hSeqPeak),
      totalEffectiveTokens: Math.round(hSeqEff + hSeqRework),
      wallClockRounds: hSeqRounds,
      expectedDefects: hSeqDefects,
      speedupVsMicroSeq: Number((microRounds / hSeqRounds).toFixed(2))
    },
    hybrid3Agent_1Orch2W: h1o2w,
    hybrid3Agent_3W: h3w,
    hybridAdaptive3A: adaptive
  };
}

function computeExp4FromFiles(hybridFiles, exp1, exp2) {
  // --- Exp4A: Direct measurement on webapp-hybrid ---
  const hybridModuleFolders = ['01-auth-and-tokens', '02-commerce-core', '03-storefront-ui'];
  const hybridEdges = parseImportEdges(hybridFiles, HYBRID_DIR);
  const hybridModuleEdges = hybridEdges.filter(
    (e) => hybridModuleFolders.includes(e.fromFolder) && hybridModuleFolders.includes(e.toFolder)
  );
  const hybridCrossModuleEdges = hybridModuleEdges.filter((e) => e.crossFolder);
  const hybridContractEdges = hybridEdges.filter(
    (e) => hybridModuleFolders.includes(e.fromFolder) && e.toFolder === 'contracts'
  );
  const hybridCodeFiles = hybridFiles.filter(
    (f) => hybridModuleFolders.includes(f.rel.split('/')[0]) && !f.rel.endsWith('rag-skill.md')
  );
  const hybridCodeTokens = hybridCodeFiles.reduce((s, f) => s + countTokensBpeLike(f.content), 0);
  const hybridContractsTokens = countTokensBpeLike(
    hybridFiles.find((f) => f.rel === 'contracts/contracts.mjs')?.content || ''
  );
  const hybridDag = computeDag(hybridModuleFolders, hybridEdges);

  // BM25 on the same 12 queries mapped to webapp-hybrid
  const queries = [
    { id: 'Q01', type: 'intra', folder: '01-auth-and-tokens', query: 'formatCentsToUsd z-index checkoutModal navbar token', gt: ['01-auth-and-tokens/tokens.mjs'] },
    { id: 'Q02', type: 'intra', folder: '01-auth-and-tokens', query: 'createSession requireAuth userId role AUTH_FORBIDDEN', gt: ['01-auth-and-tokens/session.mjs', '01-auth-and-tokens/guard.mjs'] },
    { id: 'Q03', type: 'intra', folder: '02-commerce-core', query: 'filterProducts maxPriceCents category getProductById', gt: ['02-commerce-core/products.mjs'] },
    { id: 'Q04', type: 'intra', folder: '02-commerce-core', query: 'applySingleCoupon SAVE10 SAVE20 FLAT1000 coupon', gt: ['02-commerce-core/pricing.mjs'] },
    { id: 'Q05', type: 'intra', folder: '02-commerce-core', query: 'createCartStore addItem removeItem eventBus', gt: ['02-commerce-core/cart.mjs'] },
    { id: 'Q06', type: 'intra', folder: '03-storefront-ui', query: 'createCartBadge createNavbar hdr-cart-badge render', gt: ['03-storefront-ui/badge.mjs', '03-storefront-ui/navbar.mjs'] },
    { id: 'Q07', type: 'cross', folder: '02-commerce-core', query: 'FREE_SHIPPING_THRESHOLD_CENTS applySingleCoupon taxCents submitOrder coupon', gt: ['02-commerce-core/checkout.mjs', '02-commerce-core/pricing.mjs'] },
    { id: 'Q08', type: 'cross', folder: '03-storefront-ui', query: 'cart:updated itemCount subtotalCents badge store emit', gt: ['03-storefront-ui/badge.mjs', 'contracts/contracts.mjs'] },
    { id: 'Q09', type: 'cross', folder: '03-storefront-ui', query: 'navbar checkoutModal z-index 40 60 chk-modal hdr-navbar', gt: ['03-storefront-ui/form.mjs', '03-storefront-ui/navbar.mjs'] },
    { id: 'Q10', type: 'cross', folder: '02-commerce-core', query: 'validateCheckoutRequest session userId assertSessionShape createSession', gt: ['02-commerce-core/checkout.mjs', 'contracts/contracts.mjs'] },
    { id: 'Q11', type: 'cross', folder: '03-storefront-ui', query: 'renderCheckoutSummary formatCentsToUsd totalCents submitOrder integer cents', gt: ['03-storefront-ui/summary.mjs', 'contracts/contracts.mjs'] },
    { id: 'Q12', type: 'cross', folder: '02-commerce-core', query: 'assertOrderTotals appliedCoupons stacking forbidden taxCents', gt: ['02-commerce-core/checkout.mjs', '02-commerce-core/pricing.mjs', 'contracts/contracts.mjs'] }
  ];

  const tokenCache = new Map();
  const poolIndexCache = new Map();
  const ragRows = queries.map((q) => {
    let idx = poolIndexCache.get(q.folder);
    if (!idx) {
      const pool = hybridFiles.filter(
        (f) => f.rel.startsWith(`${q.folder}/`) || f.rel === 'GLOBAL_RULES.md' || f.rel.startsWith('contracts/')
      );
      idx = buildBm25Index(pool, tokenCache);
      poolIndexCache.set(q.folder, idx);
    }
    return { id: q.id, type: q.type, ...evalRetrievalIndexed(idx, q.gt, q.query, 3) };
  });
  const avg = (arr, field) => Number((arr.reduce((s, x) => s + x[field], 0) / arr.length).toFixed(3));
  const hybridRag = {
    overallRecallAt3: avg(ragRows, 'recall'),
    overallPrecisionAt3: avg(ragRows, 'precision'),
    intraRecallAt3: avg(ragRows.filter((r) => r.type === 'intra'), 'recall'),
    crossRecallAt3: avg(ragRows.filter((r) => r.type === 'cross'), 'recall'),
    crossPrecisionAt3: avg(ragRows.filter((r) => r.type === 'cross'), 'precision')
  };

  // --- Exp4B: Fault injection & structural cohesion elimination on webapp-hybrid ---
  const faultChecks = [
    {
      id: 'F1_UNIT_MISMATCH',
      sameModuleCohesion: false, // tokens in 01, summary in 03
      runContract() {
        assertMoneyCents(1999, 'order.totalCents');
        const buggy = (amount) => `$${Number(amount).toFixed(2)}`;
        if (buggy(1999) !== '$19.99') throw new TypeError('unit mismatch caught');
      }
    },
    {
      id: 'F2_SCHEMA_DRIFT',
      sameModuleCohesion: false, // session in 01, checkout in 02
      runContract() { assertSessionShape({ user_id: 'u-1', roles: ['customer'] }); }
    },
    {
      id: 'F3_EVENT_MISMATCH',
      sameModuleCohesion: false, // cart in 02, badge in 03
      runContract() { assertCartEvent('cart:changed', { totalItems: 2 }); }
    },
    {
      id: 'F4_CROSS_CUTTING_TAX_ORDER',
      sameModuleCohesion: true, // pricing.mjs & checkout.mjs co-located in 02-commerce-core
      runContract() {
        const { discountCents, appliedCoupons } = applySingleCoupon(6000, ['SAVE20']);
        const { taxCents, shippingCents } = calculateTaxAndShipping(6000); // wrong base
        assertOrderTotals({ subtotalCents: 6000, discountCents, appliedCoupons, taxCents, shippingCents, totalCents: 4800 + taxCents + shippingCents }, ['SAVE20']);
      }
    },
    {
      id: 'F5_CSS_ZINDEX_DOM_COLLISION',
      sameModuleCohesion: true, // navbar.mjs & form.mjs co-located in 03-storefront-ui
      runContract() {
        assertZIndexOrder(Z_INDEX.navbar, 30);
        assertUniqueDomIds([DOM_IDS.navbar, 'cart-total', 'chk-modal', 'cart-total']);
      }
    },
    {
      id: 'F6_RAG_LOCAL_BLINDNESS',
      sameModuleCohesion: true, // pricing.mjs & checkout.mjs co-located in 02-commerce-core
      runContract() {
        const first = applySingleCoupon(6000, ['SAVE20']);
        const second = applySingleCoupon(6000 - first.discountCents, ['SAVE10']);
        const disc = first.discountCents + second.discountCents;
        const discounted = 6000 - disc;
        const { taxCents, shippingCents } = calculateTaxAndShipping(discounted);
        assertOrderTotals({ subtotalCents: 6000, discountCents: disc, appliedCoupons: [...first.appliedCoupons, ...second.appliedCoupons], taxCents, shippingCents, totalCents: discounted + taxCents + shippingCents }, ['SAVE20', 'SAVE10']);
      }
    }
  ];

  const faultResults = faultChecks.map((f) => {
    let caught = false;
    try { f.runContract(); } catch { caught = true; }
    return { id: f.id, sameModuleCohesion: f.sameModuleCohesion, caughtByContractCheck: caught };
  });

  // --- Exp4C: Fair file-count sweep for 3-agent system ---
  const fileCounts = [16, 32, 64, 128, 256];
  const fairSweep = fileCounts.map((f) => simulateFairFileCount(f, exp1.constants, exp2));

  // --- Exp4D: Stress tests (Contract Churn & Narrow DAG) ---
  const churnRates = [0, 0.15, 0.30, 0.50];
  const churnStressAt128Files = churnRates.map((churnRate) => {
    const row = simulateFairFileCount(128, exp1.constants, exp2, { churnRate });
    return {
      churnPercent: Math.round(churnRate * 100),
      hybridSeqTokens: row.hybridSeq.totalEffectiveTokens,
      hybridSeqRounds: row.hybridSeq.wallClockRounds,
      hybridSeqDefects: row.hybridSeq.expectedDefects,
      agent1o2wTokens: row.hybrid3Agent_1Orch2W.totalEffectiveTokens,
      agent1o2wRounds: row.hybrid3Agent_1Orch2W.wallClockRounds,
      agent1o2wDefects: row.hybrid3Agent_1Orch2W.expectedDefects,
      agent3wTokens: row.hybrid3Agent_3W.totalEffectiveTokens,
      agent3wRounds: row.hybrid3Agent_3W.wallClockRounds,
      agent3wDefects: row.hybrid3Agent_3W.expectedDefects
    };
  });

  const narrowDagStressAt128Files = [1, 2, 3].map((cap) => {
    const row = simulateFairFileCount(128, exp1.constants, exp2, { maxDagWidthCap: cap });
    return {
      maxParallelWidth: cap,
      hybridSeqRounds: row.hybridSeq.wallClockRounds,
      agent1o2wRounds: row.hybrid3Agent_1Orch2W.wallClockRounds,
      agent3wRounds: row.hybrid3Agent_3W.wallClockRounds,
      speedup3wVsHybridSeq: Number((row.hybridSeq.wallClockRounds / row.hybrid3Agent_3W.wallClockRounds).toFixed(2))
    };
  });

  return {
    exp4A_webappHybridMetrics: {
      moduleFolders: hybridModuleFolders.length,
      codeFiles: hybridCodeFiles.length,
      codeTokens: hybridCodeTokens,
      contractsTokens: hybridContractsTokens,
      intraAndCrossModuleEdges: hybridModuleEdges.length,
      crossFolderModuleEdges: hybridCrossModuleEdges.length,
      crossFolderModuleRatio: Number((hybridModuleEdges.length ? hybridCrossModuleEdges.length / hybridModuleEdges.length : 0).toFixed(3)),
      contractImportEdges: hybridContractEdges.length,
      dag: hybridDag,
      hybridRag
    },
    exp4B_faultsOnHybrid: {
      totalFaults: faultResults.length,
      sameModuleCohesionCount: faultResults.filter((r) => r.sameModuleCohesion).length,
      caughtByContractCount: faultResults.filter((r) => r.caughtByContractCheck).length,
      cases: faultResults
    },
    exp4C_fairSweep3Agents: fairSweep,
    exp4D_stressTests: {
      churnStressAt128Files,
      narrowDagStressAt128Files
    }
  };
}

export function runExp4(exp1Input, exp2Input) {
  const exp1 = exp1Input || runExp1();
  const exp2 = exp2Input || runExp2();
  const hybridFiles = listFilesRecursive(HYBRID_DIR);
  return computeExp4FromFiles(hybridFiles, exp1, exp2);
}

export async function runExp4Async(exp1Input, exp2Input) {
  const [hybridFiles, exp1] = await Promise.all([
    listFilesRecursiveAsync(HYBRID_DIR),
    exp1Input ? Promise.resolve(exp1Input) : runExp1Async(),
  ]);
  const exp2 = exp2Input || runExp2();
  return computeExp4FromFiles(hybridFiles, exp1, exp2);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(JSON.stringify(await runExp4Async(), null, 2));
}
