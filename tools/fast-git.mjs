#!/usr/bin/env node
// Pure Node.js zero-dependency fast-path accelerator for read-only Git queries
// on loose-object repositories (supports SHA-1 and SHA-256 object formats).
// Always fails safe to `null` on any unsupported/ambiguous/packed/racy state
// so callers transparently fall back to /usr/bin/git with 100% output parity.

if (!process.env.UV_THREADPOOL_SIZE) {
  process.env.UV_THREADPOOL_SIZE = '16';
}

import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import zlib from 'node:zlib';

const execFileAsync = promisify(execFile);

const RAW_HEX_OID_RE = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/i;

function formatGitTimestampIso(epochSec, tzStr) {
  // Format `%aI` exactly like git: YYYY-MM-DDTHH:MM:SS+HH:MM (or Z? git uses +00:00)
  const sign = tzStr.startsWith('-') ? -1 : 1;
  const tzHours = parseInt(tzStr.slice(1, 3), 10);
  const tzMins = parseInt(tzStr.slice(3, 5), 10);
  const offsetSec = sign * (tzHours * 3600 + tzMins * 60);
  const d = new Date((epochSec + offsetSec) * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  const y = d.getUTCFullYear();
  const m = pad(d.getUTCMonth() + 1);
  const day = pad(d.getUTCDate());
  const hh = pad(d.getUTCHours());
  const mm = pad(d.getUTCMinutes());
  const ss = pad(d.getUTCSeconds());
  return `${y}-${m}-${day}T${hh}:${mm}:${ss}${tzStr.slice(0, 3)}:${tzStr.slice(3, 5)}`;
}

async function existsAsync(p) {
  try {
    await fsp.lstat(p);
    return true;
  } catch {
    return false;
  }
}

export async function resolveGitContext(repoPath) {
  const abs = path.resolve(repoPath);
  const gitDir = path.join(abs, '.git');
  let gitStat;
  try {
    gitStat = await fsp.lstat(gitDir);
  } catch {
    return null;
  }
  if (!gitStat.isDirectory()) return null;

  let cfg;
  let headRaw;
  let hasShallow;
  try {
    [cfg, headRaw, hasShallow] = await Promise.all([
      fsp.readFile(path.join(gitDir, 'config'), 'utf8'),
      fsp.readFile(path.join(gitDir, 'HEAD'), 'utf8'),
      existsAsync(path.join(gitDir, 'shallow')),
    ]);
  } catch {
    return null;
  }

  if (hasShallow) return null;
  if (/^\s*bare\s*=\s*true\b/im.test(cfg)) return null;

  const oidBytes = /^\s*objectformat\s*=\s*sha256\b/im.test(cfg) ? 32 : 20;
  const hasCustomAbbrev = /^\s*abbrev\s*=/im.test(cfg);
  const filemode = !/^\s*filemode\s*=\s*false\b/im.test(cfg);
  const autocrlf = /^\s*autocrlf\s*=\s*(?:true|input)\b/im.test(cfg);
  const hasCustomFilter = /^\[filter\s+/im.test(cfg);
  const headTrim = headRaw.trim();

  if (headTrim.startsWith('ref: ')) {
    const refPath = headTrim.slice(5).trim();
    const branch = refPath.startsWith('refs/heads/') ? refPath.slice(11) : 'detached';
    try {
      const refVal = (await fsp.readFile(path.join(gitDir, refPath), 'utf8')).trim();
      if (RAW_HEX_OID_RE.test(refVal) && refVal.length === oidBytes * 2) {
        return { isGit: true, unborn: false, branch, headOid: refVal.toLowerCase(), gitDir, abs, oidBytes, hasCustomAbbrev, filemode, autocrlf, hasCustomFilter };
      }
      return null;
    } catch {
      // Fallback to packed-refs
      try {
        const packed = await fsp.readFile(path.join(gitDir, 'packed-refs'), 'utf8');
        for (const line of packed.split(/\r?\n/)) {
          if (!line || line.startsWith('#') || line.startsWith('^')) continue;
          const sp = line.indexOf(' ');
          if (sp === -1) continue;
          const oid = line.slice(0, sp).trim();
          const ref = line.slice(sp + 1).trim();
          if (ref === refPath && RAW_HEX_OID_RE.test(oid) && oid.length === oidBytes * 2) {
            return { isGit: true, unborn: false, branch, headOid: oid.toLowerCase(), gitDir, abs, oidBytes, hasCustomAbbrev, filemode, autocrlf, hasCustomFilter };
          }
        }
      } catch {}
      return { isGit: true, unborn: true, branch, headOid: null, gitDir, abs, oidBytes, hasCustomAbbrev, filemode, autocrlf, hasCustomFilter };
    }
  }

  if (RAW_HEX_OID_RE.test(headTrim) && headTrim.length === oidBytes * 2) {
    return { isGit: true, unborn: false, branch: 'detached', headOid: headTrim.toLowerCase(), gitDir, abs, oidBytes, hasCustomAbbrev, filemode, autocrlf, hasCustomFilter };
  }
  return null;
}

export function parseTree(buf, oidBytes) {
  const entries = new Map();
  let i = 0;
  while (i < buf.length) {
    const sp = buf.indexOf(0x20, i);
    if (sp === -1) return null;
    const modeStr = buf.subarray(i, sp).toString('utf8');
    const nul = buf.indexOf(0, sp + 1);
    if (nul === -1 || nul + 1 + oidBytes > buf.length) return null;
    const name = buf.subarray(sp + 1, nul).toString('utf8');
    const hash = buf.subarray(nul + 1, nul + 1 + oidBytes).toString('hex');
    const mode = parseInt(modeStr, 8);
    entries.set(name, {
      mode,
      hash,
      isTree: modeStr === '40000',
      isSubmodule: modeStr === '160000',
    });
    i = nul + 1 + oidBytes;
  }
  return entries;
}

export function createLooseObjectReader(gitDir, oidBytes) {
  const objPromises = new Map();

  function readObj(hash) {
    let p = objPromises.get(hash);
    if (!p) {
      const objPath = path.join(gitDir, 'objects', hash.slice(0, 2), hash.slice(2));
      p = fsp.readFile(objPath).then((raw) => {
        const buf = zlib.inflateSync(raw);
        const nul = buf.indexOf(0);
        if (nul === -1) throw new Error('INVALID_GIT_OBJECT');
        const sp = buf.indexOf(0x20);
        const type = buf.subarray(0, sp !== -1 && sp < nul ? sp : nul).toString('utf8');
        return { type, body: buf.subarray(nul + 1) };
      });
      objPromises.set(hash, p);
    }
    return p;
  }

  async function flattenTree(treeHash, prefix = '', out = new Map()) {
    const obj = await readObj(treeHash);
    if (obj.type !== 'tree') throw new Error('EXPECTED_TREE');
    const entries = parseTree(obj.body, oidBytes);
    if (!entries) throw new Error('INVALID_TREE');
    const subTasks = [];
    for (const [name, ent] of entries) {
      if (ent.isSubmodule) throw new Error('SUBMODULE_UNSUPPORTED');
      const full = prefix ? `${prefix}/${name}` : name;
      if (ent.isTree) {
        subTasks.push(flattenTree(ent.hash, full, out));
      } else {
        out.set(full, { mode: ent.mode, hash: ent.hash });
      }
    }
    if (subTasks.length > 0) await Promise.all(subTasks);
    return out;
  }

  async function getHeadTreeHash(headOid) {
    const cObj = await readObj(headOid);
    if (cObj.type !== 'commit') throw new Error('EXPECTED_COMMIT');
    const m = /^tree ([0-9a-f]+)/m.exec(cObj.body.toString('utf8'));
    if (!m) throw new Error('MISSING_TREE_LINE');
    return m[1];
  }

  return { readObj, flattenTree, getHeadTreeHash };
}

export function parseGitIndex(buf, oidBytes) {
  if (!buf || buf.length < 12) return null;
  if (buf.subarray(0, 4).toString('ascii') !== 'DIRC') return null;
  const version = buf.readUInt32BE(4);
  if (version !== 2 && version !== 3) return null;
  const count = buf.readUInt32BE(8);
  const entries = [];
  let off = 12;

  for (let i = 0; i < count; i++) {
    const start = off;
    if (off + 40 + oidBytes + 2 > buf.length) return null;
    const mtimeSec = buf.readUInt32BE(off + 8);
    const mtimeNsec = buf.readUInt32BE(off + 12);
    const mode = buf.readUInt32BE(off + 24);
    const fileSize = buf.readUInt32BE(off + 36);
    const oid = buf.subarray(off + 40, off + 40 + oidBytes).toString('hex');
    const flags = buf.readUInt16BE(off + 40 + oidBytes);
    const stage = (flags >> 12) & 3;
    if (stage !== 0) return null; // Merge conflict
    if (mode === 0o160000) return null; // Submodule
    off += 40 + oidBytes + 2;
    if (version >= 3 && (flags & 0x4000)) {
      if (off + 2 > buf.length) return null;
      const extFlags = buf.readUInt16BE(off);
      // 0x2000 = intent-to-add, 0x4000 = skip-worktree
      if (extFlags & 0x6000) return null;
      off += 2;
    }
    const nul = buf.indexOf(0, off);
    if (nul === -1) return null;
    const name = buf.subarray(off, nul).toString('utf8');
    const entryLen = nul - start + 1;
    off = start + Math.ceil(entryLen / 8) * 8;
    entries.push({ name, mode, oid, mtimeSec, mtimeNsec, fileSize });
  }
  return entries;
}

export async function computeShortShaSafe(ctx) {
  if (!ctx || ctx.unborn || !ctx.headOid || ctx.hasCustomAbbrev) return null;
  const packDir = path.join(ctx.gitDir, 'objects', 'pack');
  const prefix2 = ctx.headOid.slice(0, 2);
  const rest5 = ctx.headOid.slice(2, 7);
  const objPrefixDir = path.join(ctx.gitDir, 'objects', prefix2);
  try {
    const [packEntries, objEntries] = await Promise.all([
      fsp.readdir(packDir).catch((e) => (e.code === 'ENOENT' ? [] : Promise.reject(e))),
      fsp.readdir(objPrefixDir),
    ]);
    if (packEntries.some((n) => n.endsWith('.idx'))) return null;
    const fullRest = ctx.headOid.slice(2);
    if (objEntries.some((n) => n !== fullRest && n.startsWith(rest5))) return null;
    return ctx.headOid.slice(0, 7);
  } catch {
    return null;
  }
}

function isStatCleanAndNonRacy(st, entry, idxMtimeSec, idxMtimeNsec) {
  const isSymlink = entry.mode === 0o120000;
  if (isSymlink ? !st.isSymbolicLink() : !st.isFile()) return false;
  if (Number(st.size) !== entry.fileSize) return false;
  const mSec = Number(st.mtimeNs / 1000000000n);
  const mNsec = Number(st.mtimeNs % 1000000000n);
  if (mSec !== entry.mtimeSec || mNsec !== entry.mtimeNsec) return false;
  // Racy-git guard: fall back if file mtime is >= index mtime
  if (entry.mtimeSec > idxMtimeSec || (entry.mtimeSec === idxMtimeSec && entry.mtimeNsec >= idxMtimeNsec)) {
    return false;
  }
  return true;
}

export async function fastGitStatusSummary(repoPath) {
  const ctx = await resolveGitContext(repoPath);
  if (!ctx || ctx.unborn || ctx.hasCustomFilter) return null;
  const reader = createLooseObjectReader(ctx.gitDir, ctx.oidBytes);

  try {
    const [indexBuf, indexStat, shortSha, headTree, gitattributesRaw, untrackedRes] = await Promise.all([
      fsp.readFile(path.join(ctx.gitDir, 'index')),
      fsp.stat(path.join(ctx.gitDir, 'index'), { bigint: true }),
      computeShortShaSafe(ctx),
      reader.getHeadTreeHash(ctx.headOid).then((th) => reader.flattenTree(th)),
      fsp.readFile(path.join(ctx.abs, '.gitattributes'), 'utf8').catch(() => null),
      execFileAsync('git', ['-C', ctx.abs, 'ls-files', '-o', '--directory', '--no-empty-directory', '--exclude-standard', '-z'], {
        encoding: 'utf8',
        maxBuffer: 16 * 1024 * 1024,
      }),
    ]);

    if (!shortSha) return null;
    if (gitattributesRaw !== null && /\bfilter=/.test(gitattributesRaw)) return null;
    const hasEolNormalization = ctx.autocrlf || (gitattributesRaw !== null && /\b(?:text|eol)\b/.test(gitattributesRaw));

    const entries = parseGitIndex(indexBuf, ctx.oidBytes);
    if (!entries) return null;

    // 1. Staged changes (HEAD tree vs .git/index)
    const idxMap = new Map();
    const dirtyTracked = new Set();
    let stagedAdded = 0;
    let stagedDeleted = 0;
    for (const e of entries) {
      idxMap.set(e.name, e);
      if (!headTree.has(e.name)) {
        stagedAdded++;
        dirtyTracked.add(e.name);
      }
    }
    for (const [name, h] of headTree) {
      const idx = idxMap.get(name);
      if (!idx) {
        stagedDeleted++;
        dirtyTracked.add(name);
      } else if (idx.oid !== h.hash || idx.mode !== h.mode) {
        dirtyTracked.add(name);
      }
    }
    // Rename safety guard: fall back to git status when staged rename is possible
    if (stagedAdded > 0 && stagedDeleted > 0) return null;

    // 2. Unstaged changes (.git/index vs working tree)
    const idxMtimeSec = Number(indexStat.mtimeNs / 1000000000n);
    const idxMtimeNsec = Number(indexStat.mtimeNs % 1000000000n);
    const hashAlgo = ctx.oidBytes === 32 ? 'sha256' : 'sha1';
    let abortReason = null;

    await Promise.all(
      entries.map(async (e) => {
        if (abortReason || dirtyTracked.has(e.name)) return;
        const full = path.join(ctx.abs, e.name);
        let st;
        try {
          st = await fsp.lstat(full, { bigint: true });
        } catch (err) {
          if (err && err.code === 'ENOENT') {
            dirtyTracked.add(e.name);
            return;
          }
          abortReason = 'LSTAT_FAILED';
          return;
        }
        const isSymlink = e.mode === 0o120000;
        const typeOk = isSymlink ? st.isSymbolicLink() : st.isFile();
        if (!typeOk) {
          dirtyTracked.add(e.name);
          return;
        }
        const execBitDiff = ctx.filemode && !isSymlink && (Boolean(st.mode & 0o100n) !== Boolean(e.mode & 0o100));
        if (isStatCleanAndNonRacy(st, e, idxMtimeSec, idxMtimeNsec) && !execBitDiff) {
          return;
        }
        if (execBitDiff) {
          dirtyTracked.add(e.name);
          return;
        }
        // Racy or stat-mismatch: hash working-tree bytes directly to be 100% exact
        try {
          const buf = isSymlink
            ? Buffer.from(await fsp.readlink(full), 'utf8')
            : await fsp.readFile(full);
          if (!isSymlink && hasEolNormalization && buf.includes(0x0d)) {
            abortReason = 'CRLF_FALLBACK';
            return;
          }
          const blobHash = createHash(hashAlgo)
            .update(`blob ${buf.length}\0`)
            .update(buf)
            .digest('hex');
          if (blobHash !== e.oid) {
            dirtyTracked.add(e.name);
          }
        } catch {
          abortReason = 'READ_FAILED';
        }
      })
    );

    if (abortReason) return null;

    const untracked = untrackedRes.stdout.split('\0').filter(Boolean);
    return {
      isGit: true,
      branch: ctx.branch,
      shortSha,
      dirtyCount: dirtyTracked.size + untracked.length,
    };
  } catch {
    return null;
  }
}

export async function fastWorktreeCount(repoPath) {
  const abs = path.resolve(repoPath);
  const gitDir = path.join(abs, '.git');
  try {
    const st = await fsp.lstat(gitDir);
    if (!st.isDirectory()) return null;
  } catch {
    return null;
  }
  try {
    await fsp.lstat(path.join(gitDir, 'worktrees'));
    return null; // Worktrees exist -> use git worktree list --porcelain
  } catch (err) {
    if (err && err.code === 'ENOENT') return 1;
    return null;
  }
}

export async function fastGitLogNameOnly(repoPath, { sinceDays = null, maxCommits = Infinity } = {}) {
  const ctx = await resolveGitContext(repoPath);
  if (!ctx || ctx.unborn) return null;
  const reader = createLooseObjectReader(ctx.gitDir, ctx.oidBytes);
  const cutoffSec = Number.isFinite(sinceDays)
    ? Math.floor(Date.now() / 1000) - Math.round(sinceDays * 86400)
    : null;

  try {
    const commits = [];
    let cur = ctx.headOid;
    let reachedCutoff = false;
    while (cur && commits.length < maxCommits) {
      const obj = await reader.readObj(cur);
      if (obj.type !== 'commit') return null;
      const text = obj.body.toString('utf8');
      const sep = text.indexOf('\n\n');
      if (sep === -1) return null;
      const hdr = text.slice(0, sep);
      const msg = text.slice(sep + 2);

      let tree = null;
      const parents = [];
      let committerSec = null;
      let authorSec = null;
      let authorTz = '+0000';
      for (const line of hdr.split('\n')) {
        if (line.startsWith('tree ')) {
          tree = line.slice(5).trim();
        } else if (line.startsWith('parent ')) {
          parents.push(line.slice(7).trim());
        } else if (line.startsWith('committer ')) {
          const m = / (\d+) ([+-]\d{4})$/.exec(line);
          if (m) committerSec = Number(m[1]);
        } else if (line.startsWith('author ')) {
          const m = / (\d+) ([+-]\d{4})$/.exec(line);
          if (m) {
            authorSec = Number(m[1]);
            authorTz = m[2];
          }
        }
      }
      if (!tree || parents.length > 1) return null; // Bail on merge commits
      if (cutoffSec !== null) {
        if (committerSec === null) return null;
        if (Math.abs(committerSec - cutoffSec) <= 3600) return null; // Clock-skew boundary guard
        if (committerSec < cutoffSec) {
          reachedCutoff = true;
          break;
        }
      }

      const subject = msg.split(/\r?\n/)[0] || '';
      const date = authorSec !== null ? formatGitTimestampIso(authorSec, authorTz) : '';
      commits.push({
        fullHash: cur,
        hash: cur.slice(0, 8),
        tree,
        parent: parents[0] || null,
        date,
        subject,
      });
      cur = parents[0] || null;
    }

    // Load parent tree hash for the oldest commit if it still has a parent outside our window
    let oldestParentTree = null;
    if (commits.length > 0 && commits[commits.length - 1].parent) {
      const pObj = await reader.readObj(commits[commits.length - 1].parent);
      if (pObj.type !== 'commit') return null;
      const m = /^tree ([0-9a-f]+)/m.exec(pObj.body.toString('utf8'));
      if (!m) return null;
      oldestParentTree = m[1];
    }

    async function diffTrees(treeA, treeB, prefix, stats) {
      if (treeA === treeB) return [];
      const [oA, oB] = await Promise.all([
        treeA ? reader.readObj(treeA) : null,
        treeB ? reader.readObj(treeB) : null,
      ]);
      const mA = oA ? parseTree(oA.body, ctx.oidBytes) : new Map();
      const mB = oB ? parseTree(oB.body, ctx.oidBytes) : new Map();
      if (!mA || !mB) throw new Error('INVALID_TREE');

      const names = new Set([...mA.keys(), ...mB.keys()]);
      const changed = [];
      const subTasks = [];
      for (const name of names) {
        const a = mA.get(name);
        const b = mB.get(name);
        if (a && b && a.hash === b.hash && a.mode === b.mode) continue;
        if (a?.isSubmodule || b?.isSubmodule) throw new Error('SUBMODULE_UNSUPPORTED');
        const full = prefix ? `${prefix}/${name}` : name;
        if (a?.isTree || b?.isTree) {
          subTasks.push(diffTrees(a?.isTree ? a.hash : null, b?.isTree ? b.hash : null, full, stats));
        } else {
          if (!a && b) stats.added++;
          else if (a && !b) stats.deleted++;
          changed.push(full);
        }
      }
      if (subTasks.length > 0) {
        const nested = await Promise.all(subTasks);
        for (const arr of nested) changed.push(...arr);
      }
      return changed;
    }

    const parentTrees = commits.map((c, idx) =>
      idx + 1 < commits.length ? commits[idx + 1].tree : oldestParentTree
    );
    const diffResults = await Promise.all(
      commits.map(async (c, idx) => {
        const stats = { added: 0, deleted: 0 };
        const files = await diffTrees(parentTrees[idx], c.tree, '', stats);
        // Bail out if a commit both adds and deletes files (rename detection could differ)
        if (stats.added > 0 && stats.deleted > 0) throw new Error('POSSIBLE_RENAME');
        files.sort();
        return files;
      })
    );

    const out = commits.map((c, idx) => ({
      fullHash: c.fullHash,
      hash: c.hash,
      date: c.date,
      subject: c.subject,
      files: diffResults[idx],
    }));

    return { commits: out, ctx, reader, reachedCutoff };
  } catch {
    return null;
  }
}

export async function fastContractDirtyCheck(
  repoPath,
  ctx,
  reader,
  indexEntries,
  indexStat,
  untrackedFiles,
  contractRe
) {
  if (!ctx || !reader || !indexEntries || !indexStat) return null;
  if (Array.isArray(untrackedFiles)) {
    for (const rel of untrackedFiles) {
      if (contractRe.test(rel)) return true;
    }
  }
  try {
    const abs = path.resolve(repoPath);
    const matchingIndex = indexEntries.filter((e) => contractRe.test(e.name));
    const headTree = await reader.getHeadTreeHash(ctx.headOid).then((th) => reader.flattenTree(th));
    const idxByName = new Map(matchingIndex.map((e) => [e.name, e]));

    // Check staged additions, modifications, or deletions on contract files
    for (const [name, h] of headTree) {
      if (!contractRe.test(name)) continue;
      const e = idxByName.get(name);
      if (!e || e.oid !== h.hash || e.mode !== h.mode) return true;
    }
    for (const e of matchingIndex) {
      const h = headTree.get(e.name);
      if (!h || e.oid !== h.hash || e.mode !== h.mode) return true;
    }

    if (matchingIndex.length === 0) return false;

    const idxMtimeSec = Number(indexStat.mtimeNs / 1000000000n);
    const idxMtimeNsec = Number(indexStat.mtimeNs % 1000000000n);
    const statChecks = await Promise.all(
      matchingIndex.map(async (e) => {
        try {
          const st = await fsp.lstat(path.join(abs, e.name), { bigint: true });
          const isSymlink = e.mode === 0o120000;
          const execBitDiff = ctx.filemode && !isSymlink && (Boolean(st.mode & 0o100n) !== Boolean(e.mode & 0o100));
          return isStatCleanAndNonRacy(st, e, idxMtimeSec, idxMtimeNsec) && !execBitDiff;
        } catch {
          return false;
        }
      })
    );
    if (!statChecks.every(Boolean)) return null;
    return false;
  } catch {
    return null;
  }
}
