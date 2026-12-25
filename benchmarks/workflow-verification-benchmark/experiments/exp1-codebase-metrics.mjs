import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

/**
 * Primary estimator: BPE-like regex tokenizer for code & Vietnamese/English prose.
 * Zero-allocation char-code scanner matching /[A-Za-z0-9_]+|[^\sA-Za-z0-9_]/g bit-for-bit.
 * Secondary cross-check estimator: Math.ceil(chars / 4).
 */
export function countTokensBpeLike(text) {
  if (!text) return 0;
  const len = text.length;
  let total = 0;
  let i = 0;
  while (i < len) {
    const c = text.charCodeAt(i);
    if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c === 95) {
      let j = i + 1;
      while (j < len) {
        const d = text.charCodeAt(j);
        if ((d >= 65 && d <= 90) || (d >= 97 && d <= 122) || (d >= 48 && d <= 57) || d === 95) j++;
        else break;
      }
      const wlen = j - i;
      total += wlen <= 4 ? 1 : Math.ceil(wlen / 4);
      i = j;
    } else if (c === 32 || c === 10 || c === 13 || c === 9 || c === 11 || c === 12) {
      i++;
    } else if (c >= 128 && /\s/.test(text[i])) {
      i++;
    } else {
      total++;
      i++;
    }
  }
  return total;
}

export function countTokensChar4(text) {
  return Math.ceil((text?.length || 0) / 4);
}

async function listFilesRecursiveAsync(dir, baseDir = dir) {
  const entries = await fsp.readdir(dir, { withFileTypes: true });
  const results = await Promise.all(
    entries.map(async (entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        return listFilesRecursiveAsync(full, baseDir);
      }
      if (entry.isFile()) {
        const rel = path.relative(baseDir, full).replace(/\\/g, '/');
        const content = await fsp.readFile(full, 'utf8');
        return [{ rel, full, content }];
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
    if (entry.isDirectory()) {
      files.push(...listFilesRecursive(full, baseDir));
    } else if (entry.isFile()) {
      const rel = path.relative(baseDir, full).replace(/\\/g, '/');
      const content = fs.readFileSync(full, 'utf8');
      files.push({ rel, full, content });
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
      edges.push({
        from: f.rel,
        to: resolved,
        fromFolder,
        toFolder,
        crossFolder: fromFolder !== toFolder
      });
    }
  }
  return edges;
}

function computeDagDepth(moduleFolders, edges) {
  const adj = new Map();
  const indeg = new Map();
  for (const folder of moduleFolders) {
    adj.set(folder, new Set());
    indeg.set(folder, 0);
  }
  for (const e of edges) {
    if (
      moduleFolders.includes(e.fromFolder) &&
      moduleFolders.includes(e.toFolder) &&
      e.fromFolder !== e.toFolder
    ) {
      // dependency direction: toFolder must finish before fromFolder
      if (!adj.get(e.toFolder).has(e.fromFolder)) {
        adj.get(e.toFolder).add(e.fromFolder);
        indeg.set(e.fromFolder, indeg.get(e.fromFolder) + 1);
      }
    }
  }

  const dist = new Map();
  const queue = [];
  for (const folder of moduleFolders) {
    dist.set(folder, 1);
    if (indeg.get(folder) === 0) queue.push(folder);
  }

  const levels = [];
  let current = queue;
  while (current.length > 0) {
    levels.push([...current].sort());
    const next = [];
    for (const u of current) {
      for (const v of adj.get(u)) {
        dist.set(v, Math.max(dist.get(v), dist.get(u) + 1));
        indeg.set(v, indeg.get(v) - 1);
        if (indeg.get(v) === 0) next.push(v);
      }
    }
    current = next;
  }

  const maxDepth = Math.max(...dist.values(), 1);
  return { maxDepth, levels, maxParallelWidth: Math.max(...levels.map((l) => l.length), 1) };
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
  for (const d of tokenized) {
    for (const t of d.tf.keys()) df.set(t, (df.get(t) || 0) + 1);
  }
  return { tokenized, avgdl, df, N: tokenized.length };
}

function bm25RankIndexed(index, query, k1 = 1.5, b = 0.75) {
  if (index.N === 0) return [];
  const qTokens = tokenizeForBm25(query);
  const { tokenized, avgdl, df, N } = index;
  return tokenized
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
    .sort((a, b) => b.score - a.score || a.rel.localeCompare(b.rel));
}

function evalRetrievalIndexed(index, groundTruth, query, k = 3) {
  const ranked = bm25RankIndexed(index, query).slice(0, k).map((r) => r.rel);
  const hits = groundTruth.filter((g) => ranked.includes(g)).length;
  return {
    topK: ranked,
    hits,
    recall: groundTruth.length ? hits / groundTruth.length : 1,
    precision: ranked.length ? hits / ranked.length : 0
  };
}

function computeExp1FromFiles(microFiles, cohesiveFiles) {
  const microDir = path.join(ROOT, 'webapp-micro');
  const cohesiveDir = path.join(ROOT, 'webapp-cohesive');

  const summarizeFiles = (files) => files.map((f) => ({
    rel: f.rel,
    folder: f.rel.includes('/') ? f.rel.split('/')[0] : '.',
    chars: f.content.length,
    tokensBpe: countTokensBpeLike(f.content),
    tokensChar4: countTokensChar4(f.content)
  }));

  const microStats = summarizeFiles(microFiles);
  const cohesiveStats = summarizeFiles(cohesiveFiles);

  const microEdges = parseImportEdges(microFiles, microDir);
  const cohesiveEdges = parseImportEdges(cohesiveFiles, cohesiveDir);

  const microModuleFolders = [
    '01-tokens', '02-auth', '03-catalog', '04-pricing',
    '05-cart', '06-checkout', '07-header-ui', '08-checkout-ui'
  ];
  const cohesiveModuleFolders = [
    '01-commerce-core', '02-auth-session', '03-storefront-ui'
  ];

  const microDag = computeDagDepth(microModuleFolders, microEdges);
  const cohesiveDag = computeDagDepth(cohesiveModuleFolders, cohesiveEdges);

  const microModuleEdges = microEdges.filter(
    (e) => microModuleFolders.includes(e.fromFolder) && microModuleFolders.includes(e.toFolder)
  );
  const microCrossEdges = microModuleEdges.filter((e) => e.crossFolder);
  const microWithContractCross = microEdges.filter(
    (e) => microModuleFolders.includes(e.fromFolder) && e.crossFolder
  );

  const cohesiveModuleEdges = cohesiveEdges.filter(
    (e) => cohesiveModuleFolders.includes(e.fromFolder) && cohesiveModuleFolders.includes(e.toFolder)
  );
  const cohesiveCrossEdges = cohesiveModuleEdges.filter((e) => e.crossFolder);

  // Measure real token constants for Exp3 calibration
  const findTok = (stats, rel) => stats.find((s) => s.rel === rel)?.tokensBpe || 0;
  const microCodeFiles = microStats.filter((s) => microModuleFolders.includes(s.folder) && !s.rel.endsWith('rag-skill.md'));
  const microRagFiles = microStats.filter((s) => s.rel.endsWith('rag-skill.md'));

  const constants = {
    globalRulesTokens: findTok(microStats, 'GLOBAL_RULES.md'),
    contractsTokens: findTok(microStats, 'contracts/contracts.mjs'),
    avgCodeFileTokens: Math.round(microCodeFiles.reduce((a, b) => a + b.tokensBpe, 0) / microCodeFiles.length),
    avgRagSkillTokens: Math.round(microRagFiles.reduce((a, b) => a + b.tokensBpe, 0) / microRagFiles.length),
    changelogCompactTotalTokens: findTok(microStats, 'CHANGELOG_COMPACT.md'),
    changelogCompactPerModuleTokens: Math.round(findTok(microStats, 'CHANGELOG_COMPACT.md') / 8),
    memoryNotesTokens: findTok(microStats, 'MEMORY_NOTES.md'),
    changelogDetailedTotalTokens: findTok(microStats, 'CHANGELOG_DETAILED.md'),
    changelogDetailedPerModuleTokens: Math.round(findTok(microStats, 'CHANGELOG_DETAILED.md') / 8),
    microTotalCodeTokens: microCodeFiles.reduce((a, b) => a + b.tokensBpe, 0),
    cohesiveTotalCodeTokens: cohesiveStats
      .filter((s) => cohesiveModuleFolders.includes(s.folder) && !s.rel.endsWith('rag-skill.md'))
      .reduce((a, b) => a + b.tokensBpe, 0),
    microCrossFolderRatio: microModuleEdges.length ? microCrossEdges.length / microModuleEdges.length : 0,
    cohesiveCrossFolderRatio: cohesiveModuleEdges.length ? cohesiveCrossEdges.length / cohesiveModuleEdges.length : 0
  };

  // BM25 evaluation across 12 queries (6 intra-module + 6 cross-module)
  const queries = [
    // 6 intra-module queries
    {
      id: 'Q01', type: 'intra', microFolder: '01-tokens', cohesiveFolder: '03-storefront-ui',
      query: 'formatCentsToUsd z-index checkoutModal navbar token',
      microGt: ['01-tokens/tokens.mjs'],
      cohesiveGt: ['03-storefront-ui/tokens.mjs']
    },
    {
      id: 'Q02', type: 'intra', microFolder: '02-auth', cohesiveFolder: '02-auth-session',
      query: 'createSession requireAuth userId role AUTH_FORBIDDEN',
      microGt: ['02-auth/session.mjs', '02-auth/guard.mjs'],
      cohesiveGt: ['02-auth-session/session.mjs', '02-auth-session/guard.mjs']
    },
    {
      id: 'Q03', type: 'intra', microFolder: '03-catalog', cohesiveFolder: '01-commerce-core',
      query: 'filterProducts maxPriceCents category getProductById',
      microGt: ['03-catalog/products.mjs', '03-catalog/filter.mjs'],
      cohesiveGt: ['01-commerce-core/products.mjs']
    },
    {
      id: 'Q04', type: 'intra', microFolder: '04-pricing', cohesiveFolder: '01-commerce-core',
      query: 'applySingleCoupon SAVE10 SAVE20 FLAT1000 coupon',
      microGt: ['04-pricing/discount.mjs'],
      cohesiveGt: ['01-commerce-core/pricing.mjs']
    },
    {
      id: 'Q05', type: 'intra', microFolder: '05-cart', cohesiveFolder: '01-commerce-core',
      query: 'createCartStore addItem removeItem eventBus',
      microGt: ['05-cart/store.mjs', '05-cart/events.mjs'],
      cohesiveGt: ['01-commerce-core/cart.mjs']
    },
    {
      id: 'Q06', type: 'intra', microFolder: '07-header-ui', cohesiveFolder: '03-storefront-ui',
      query: 'createCartBadge createNavbar hdr-cart-badge render',
      microGt: ['07-header-ui/badge.mjs', '07-header-ui/navbar.mjs'],
      cohesiveGt: ['03-storefront-ui/header.mjs']
    },
    // 6 cross-module queries
    {
      id: 'Q07', type: 'cross', microFolder: '06-checkout', cohesiveFolder: '01-commerce-core',
      deps: ['04-pricing', '02-auth'],
      query: 'FREE_SHIPPING_THRESHOLD_CENTS applySingleCoupon taxCents submitOrder coupon',
      microGt: ['06-checkout/submit.mjs', '04-pricing/tax.mjs', '04-pricing/discount.mjs'],
      cohesiveGt: ['01-commerce-core/checkout.mjs', '01-commerce-core/pricing.mjs']
    },
    {
      id: 'Q08', type: 'cross', microFolder: '07-header-ui', cohesiveFolder: '03-storefront-ui',
      deps: ['05-cart', '01-tokens'],
      query: 'cart:updated itemCount subtotalCents badge store emit',
      microGt: ['07-header-ui/badge.mjs', '05-cart/store.mjs'],
      cohesiveGt: ['03-storefront-ui/header.mjs', '01-commerce-core/cart.mjs']
    },
    {
      id: 'Q09', type: 'cross', microFolder: '08-checkout-ui', cohesiveFolder: '03-storefront-ui',
      deps: ['01-tokens', '07-header-ui'],
      query: 'navbar checkoutModal z-index 40 60 chk-modal hdr-navbar',
      microGt: ['08-checkout-ui/form.mjs', '07-header-ui/navbar.mjs', '01-tokens/tokens.mjs'],
      cohesiveGt: ['03-storefront-ui/checkout-ui.mjs', '03-storefront-ui/header.mjs', '03-storefront-ui/tokens.mjs']
    },
    {
      id: 'Q10', type: 'cross', microFolder: '06-checkout', cohesiveFolder: '02-auth-session',
      deps: ['02-auth'],
      query: 'validateCheckoutRequest session userId assertSessionShape createSession',
      microGt: ['06-checkout/validator.mjs', '02-auth/session.mjs', 'contracts/contracts.mjs'],
      cohesiveGt: ['01-commerce-core/checkout.mjs', '02-auth-session/session.mjs']
    },
    {
      id: 'Q11', type: 'cross', microFolder: '08-checkout-ui', cohesiveFolder: '03-storefront-ui',
      deps: ['01-tokens', '06-checkout'],
      query: 'renderCheckoutSummary formatCentsToUsd totalCents submitOrder integer cents',
      microGt: ['08-checkout-ui/summary.mjs', '01-tokens/tokens.mjs', '06-checkout/submit.mjs'],
      cohesiveGt: ['03-storefront-ui/checkout-ui.mjs', '03-storefront-ui/tokens.mjs', '01-commerce-core/checkout.mjs']
    },
    {
      id: 'Q12', type: 'cross', microFolder: '06-checkout', cohesiveFolder: '01-commerce-core',
      deps: ['04-pricing'],
      query: 'assertOrderTotals appliedCoupons stacking forbidden taxCents',
      microGt: ['06-checkout/submit.mjs', '04-pricing/discount.mjs', 'contracts/contracts.mjs'],
      cohesiveGt: ['01-commerce-core/checkout.mjs', '01-commerce-core/pricing.mjs']
    }
  ];

  const tokenCache = new Map();
  const ragMicroLocal = [];
  const ragCohesiveLocal = [];
  const ragContractAugmented = [];

  for (const q of queries) {
    const microLocalPool = microFiles.filter(
      (f) => f.rel.startsWith(`${q.microFolder}/`) || f.rel === 'GLOBAL_RULES.md'
    );
    const cohesiveLocalPool = cohesiveFiles.filter(
      (f) => f.rel.startsWith(`${q.cohesiveFolder}/`)
    );
    const augmentedFolders = new Set([q.microFolder, ...(q.deps || []), 'contracts']);
    const augmentedPool = microFiles.filter(
      (f) => f.rel === 'GLOBAL_RULES.md' || augmentedFolders.has(f.rel.split('/')[0])
    );

    ragMicroLocal.push({ id: q.id, type: q.type, ...evalRetrievalIndexed(buildBm25Index(microLocalPool, tokenCache), q.microGt, q.query, 3) });
    ragCohesiveLocal.push({ id: q.id, type: q.type, ...evalRetrievalIndexed(buildBm25Index(cohesiveLocalPool, tokenCache), q.cohesiveGt, q.query, 3) });
    ragContractAugmented.push({ id: q.id, type: q.type, ...evalRetrievalIndexed(buildBm25Index(augmentedPool, tokenCache), q.microGt, q.query, 3) });
  }

  const avg = (arr, field) => Number((arr.reduce((s, x) => s + x[field], 0) / arr.length).toFixed(3));
  const summarizeRag = (rows) => ({
    overallRecallAt3: avg(rows, 'recall'),
    overallPrecisionAt3: avg(rows, 'precision'),
    intraRecallAt3: avg(rows.filter((r) => r.type === 'intra'), 'recall'),
    crossRecallAt3: avg(rows.filter((r) => r.type === 'cross'), 'recall'),
    crossPrecisionAt3: avg(rows.filter((r) => r.type === 'cross'), 'precision'),
    details: rows
  });

  return {
    tokenizerNote: 'Primary: BPE-like regex tokenizer (code & prose); cross-check: Math.ceil(chars/4).',
    constants,
    dependencyGraphs: {
      micro: {
        moduleFolders: microModuleFolders.length,
        codeFiles: microCodeFiles.length,
        intraAndCrossModuleEdges: microModuleEdges.length,
        crossFolderModuleEdges: microCrossEdges.length,
        crossFolderModuleRatio: Number(constants.microCrossFolderRatio.toFixed(3)),
        crossFolderIncludingContracts: microWithContractCross.length,
        dag: microDag
      },
      cohesive: {
        moduleFolders: cohesiveModuleFolders.length,
        codeFiles: cohesiveStats.filter((s) => cohesiveModuleFolders.includes(s.folder) && !s.rel.endsWith('rag-skill.md')).length,
        intraAndCrossModuleEdges: cohesiveModuleEdges.length,
        crossFolderModuleEdges: cohesiveCrossEdges.length,
        crossFolderModuleRatio: Number(constants.cohesiveCrossFolderRatio.toFixed(3)),
        dag: cohesiveDag
      }
    },
    ragRetrieval: {
      microFolderLocal: summarizeRag(ragMicroLocal),
      cohesiveModuleLocal: summarizeRag(ragCohesiveLocal),
      contractAugmented: summarizeRag(ragContractAugmented)
    }
  };
}

export function runExp1() {
  const microFiles = listFilesRecursive(path.join(ROOT, 'webapp-micro'));
  const cohesiveFiles = listFilesRecursive(path.join(ROOT, 'webapp-cohesive'));
  return computeExp1FromFiles(microFiles, cohesiveFiles);
}

export async function runExp1Async() {
  const [microFiles, cohesiveFiles] = await Promise.all([
    listFilesRecursiveAsync(path.join(ROOT, 'webapp-micro')),
    listFilesRecursiveAsync(path.join(ROOT, 'webapp-cohesive')),
  ]);
  return computeExp1FromFiles(microFiles, cohesiveFiles);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(JSON.stringify(await runExp1Async(), null, 2));
}
