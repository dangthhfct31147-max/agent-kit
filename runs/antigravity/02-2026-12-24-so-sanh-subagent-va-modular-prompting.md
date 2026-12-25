# Subagent vs. Modular Prompting & Hybrid-Seq / Thin Rules Adoption

| Field | Value |
|---|---|
| Client | Antigravity |
| Conversation ID | `69db52e3-b708-4297-a373-cc1c35393590` |
| Date | 2026-12-24 |
| Time Window | 2026-12-24 00:42:35 UTC → 2026-12-24 01:38:01 UTC |
| User Turns | 9 |
| Primary Responses | 10 |
| Total Tool Calls | 263 |
| Models | `gemini-4-neon-high`, `gemini-helium-medium`, `gemini-4-neon-xhigh` |
| Tokens (input / cache read / output) | 2,655,368 / 14,858,955 / 199,682 |
| Source | `/home/legion/.gemini/antigravity/brain/69db52e3-b708-4297-a373-cc1c35393590/.system_generated/logs/transcript_full.jsonl` |

---

## Turn 1 — User (2026-12-24 00:42:35 UTC)

If a process is split into tiny folders (maybe just 2 small files per folder) so the AI filters skills per module — module A -> RAG A -> save changelog and notes -> clear context -> module B -> at the end read global rules + changelog and fix bugs — is that more effective than subagents? Does it apply only to coding agents or chatbots too? Build an empirical verification to prove your argument.

### Antigravity Response

*(Tool calls only; no final text response in this turn.)*

---

## Turn 2 — User (2026-12-24 00:42:55 UTC)

If a process is split into tiny folders (maybe just 2 small files per folder) so the AI filters skills per module — module A -> RAG A -> save changelog and notes -> clear context -> module B -> at the end read global rules + changelog and fix bugs — is that more effective than subagents? Build an empirical verification to prove your argument.

### Antigravity Response

*(Tool calls only; no final text response in this turn.)*

---

## Turn 3 — User (2026-12-24 00:45:50 UTC)

Continue.

### Antigravity Response

**Short conclusion:** Both extremes break down. **Sequential context reset outperforms loose subagents without contracts**, and is cheaper at small-to-medium scale (`N <= 32` modules). However, **2-file micro-folders** plus **compact changelogs** cause three measurable failures: cross-folder edges jump (`80.0%` vs. `28.6%`), local RAG goes blind to cross-module queries (`36.1%` Recall@3), and `5/6` integration bugs fail silently while `CHANGELOG_COMPACT` catches only `1/6`.

**Best approach (hybrid):** group **cohesive 4–8 file modules** and **lock hard `contracts/` before coding**; run `Seq-Reset` sequentially for small/medium repos, and switch to `Subagent (Contract-First + DAG)` for large parallelizable repos (at `N=64`: `19` rounds vs. `65` rounds).

### Evidence from the Reproducible Benchmark
Built **Mini Storefront & Cart Checkout** in pure Node.js v24 (0 deps) across two identical-behavior layouts (`12/12` tests pass) at `/home/legion/.gemini/antigravity/scratch/workflow-verification-benchmark`:
- [summary.md](file:///home/legion/.gemini/antigravity/scratch/workflow-verification-benchmark/results/summary.md), [report.json](file:///home/legion/.gemini/antigravity/scratch/workflow-verification-benchmark/results/report.json), [run-all.mjs](file:///home/legion/.gemini/antigravity/scratch/workflow-verification-benchmark/run-all.mjs).

#### 1. Codebase Metrics & BM25 Scoped RAG (`exp1-codebase-metrics.mjs`)
- **Cross-folder edges:** `webapp-micro` (8 folders × 2 files) = `8/10` (**80.0%**); `webapp-cohesive` (3 folders) = `2/7` (**28.6%**).
- **BM25 Scoped RAG (12 queries: 6 intra + 6 cross):**

| Retrieval Mode | Overall Recall@3 | Overall Precision@3 | Cross Recall@3 | Cross Precision@3 |
|---|---:|---:|---:|---:|
| Micro-folder local RAG | 68.1% | 44.4% | **36.1%** | 33.3% |
| Cohesive-module local RAG | 83.3% | 44.4% | **66.7%** | 50.0% |
| Contract + deps augmented RAG | **83.3%** | **58.3%** | **66.7%** | **61.1%** |

#### 2. Fault Injection — 6 Cross-Module Integration Faults (`exp2-fault-injection.mjs`)
- Local unit tests PASS: **6/6**; full integration tests FAIL: **6/6**; silent failures: **5/6**.
- Detectable from `GLOBAL_RULES + CHANGELOG_COMPACT + MEMORY_NOTES`: **1/6** (**83.3%** blind rate).
- Detectable from `GLOBAL_RULES + CHANGELOG_DETAILED`: **6/6**.
- Caught immediately by `contracts/contracts.mjs`: **6/6**.

#### 3. Scale & Granularity Sweep (`exp3-scale-and-granularity.mjs`)
Using measured Exp1 constants (`GLOBAL_RULES` 698t, `contracts` 1316t, avg code file ~249t, `rag-skill` ~128t, compact ~71t/mod, detailed ~187t/mod):

| N modules | Single-Context | Seq-Reset (Compact) | Seq-Reset (Detailed) | Subagent (Loose) | Subagent (Contract+DAG) | Rounds Seq vs DAG |
|---:|---:|---:|---:|---:|---:|---|
| 8 | 11,926 | **10,892** | 12,176 | 12,618 | 14,694 | 9 vs 5 |
| 16 | 35,051 | **22,142** | 27,004 | 25,041 | 26,791 | 17 vs 7 |
| 32 | 114,974 | **48,460** | 66,716 | 49,888 | 51,003 | 33 vs 11 |
| 64 | 409,434 | 116,364 | 186,350 | 99,580 | **99,429** | 65 vs **19** |

- **Expected defects at `N=64`:** `Subagent (Loose)` highest (**15.84**), `Seq-Reset (Compact)` **7.92**, `Seq-Reset (Detailed)` **2.88**, `Subagent (Contract+DAG)` lowest (**1.08**).
- **Granularity at fixed 64 files:** `2 files/folder` = `6.65x` overhead (`50,210` effective tok, `32` rounds) vs. `8 files/folder` = **`1.28x`** overhead (`23,316` effective tok, `8` rounds).

---

## Turn 4 — User (2026-12-24 00:52:29 UTC)

Test the hybrid approach (4–8 file cohesive modules + locked contracts before coding; `Seq-Reset` for small/medium sequential work, `Subagent Contract-First + DAG` for large parallel work) and conclude briefly whether to apply it to my 3-agent setup.

### Antigravity Response

**Short conclusion: YES — strongly recommended**, gated by contract stability and module count. At `F = 128` files it cuts tokens nearly **2x**, rounds `65 → 10`, and expected defects `7.92 → 0.44` vs. 2-file micro-folders. Do **not** run 3 agents in parallel when `<= 32` files / `<= 6` cohesive modules or when `churn >= 15%`.

- **`webapp-hybrid` vs. `webapp-micro` (Exp4A/4B):** Overall Recall@3 `68.1% → 95.8%`, Cross Recall@3 `36.1% → 91.7%`, Cross Precision@3 `33.3% → 66.7%`; structural cohesion eliminated `3/6` faults (`F4`, `F5`, `F6`) and `contracts.mjs` caught `6/6`.
- **Fair sweep at equal file count (Exp4C, 6 files/cohesive module):** at `F=128`, `Hybrid Seq` = `59,995 / 23 / 0.40`, `3A 3W` = **`58,528 / 10 / 0.44`** (vs. Micro Seq Compact `116,364 / 65 / 7.92`).
- **Stress tests at `F=128` (Exp4D):** at `churn = 15%`, `3A 3W` becomes more expensive (`72,622` vs. `64,197` tok); at `churn = 50%`, `42.8%` more expensive (`107,638` vs. `75,402` tok). With narrow DAG width `1`, parallel is slower (`24` vs. `23` rounds, `0.96x`); width `2` hits `1.64x`, width `3` hits **`2.30x`**.

---

## Turn 5 — User (2026-12-24 00:58:08 UTC)

My 3 agents are ChatGPT, Antigravity, and Cursor. Should I use a shared cluster (ask 1 agent to delegate in parallel to the other 2) or run 1 primary agent and pass work via `handoff`?

### Antigravity Response

**Short conclusion: Default to 1 primary agent + [handoff-checkpoint](file:///mnt/c/Users/LEGION/.agents/skills/handoff-checkpoint/SKILL.md) (`.agent-handoff.md`).** Codex, Antigravity, and Cursor are separate apps without a bidirectional orchestrator — forcing parallel delegation without isolated worktrees risks overwrites and turns the human into a copy-paste courier.

- **Default (80–90% of work):** run **`hybrid-seq`** (1 writer at a time, cohesive 4–8 file modules, locked `contracts/` + tests first, reset context per module, switch clients via `.agent-handoff.md`).
- **Exception (10–20%, `> 6` stable modules, `churn ~ 0%`):** enable `3-client-parallel-worktree` only when all **4 hard locks** pass (frozen contracts + tests, 3 separate `git worktree` branches, disjoint file slices, 1 Integrator).

---

## Turn 6 — User (2026-12-24 01:00:49 UTC)

Apply this cleanest hybrid workflow for ChatGPT + Antigravity + Cursor into the system and test its effectiveness.

### Antigravity Response (1/2)

Waiting for `verify-ecosystem.mjs` to finish in the background. Implementation, sync, `21/21` unit tests, and `exp5-system-adoption-eval.mjs` (`12/12` scenarios PASS, E2E Git worktree PASS, `kali-ai/.agent-handoff.md` PASS) are already done.

### Antigravity Response (2/2)

Applied and verified across all 3 clients:
- **`verify-ecosystem.mjs`:** **11/11 PASS** (`AGENTS.md=10,342 B`, `policyHash=true`, `sharedSkills=47`).
- **Unit & guardrail tests:** **21/21 PASS** (`route-hybrid-workflow`, `validate-handoff`, `managed-rule-block`).
- **A/B 12-scenario portfolio (`exp5`):**
  - Baseline A (Micro Seq-Reset): `1,106,433` tok / `624` rounds / `71.94` defects / `0` races.
  - Baseline B (Naive 3-client parallel): `689,682` tok / `140` rounds / `17.50` defects / `5` races.
  - **Adopted (`route-hybrid-workflow.mjs`):** **`553,689` tok / `152` rounds / `5.03` defects / `0` races** (`-50.0%` tokens, `-75.6%` wait rounds, `-93.0%` defects vs. Micro; `12/12` routing accuracy, `3/3` unsafe parallel runs blocked).
- **Backup:** `backups/2026-12-24-hybrid-3client-workflow/restore.mjs --check` (`9/9` files OK).

---

## Turn 7 — User (2026-12-24 01:10:39 UTC)

Should the system reorganize skills so each task sub-process has exactly 1 skill and each task has 1 rule, or stay as-is? Run an experiment and argue from concrete evidence.

### Antigravity Response

**Short conclusion: Do NOT split sub-processes into 1 skill each or create 10 standalone rule files.** Both extremes hurt performance badly in live measurements ([exp6-skill-rule-eval.md](file:///home/legion/.gemini/antigravity/scratch/workflow-verification-benchmark/results/exp6-skill-rule-eval.md)):

| Skill Architecture (24 prompts) | Skills | Always-on Meta (tok) | Top-1 Acc | Top-3 Recall | Collision | Body tok/task |
|---|---:|---:|---:|---:|---:|---:|
| Current (47 shared) | 47 | 4,783 | **100.0%** | **100.0%** | 4.2% | 4,983 |
| Extreme: 1 sub-step = 1 skill | 65 | 3,847 | 58.3% | 66.7% | **33.3%** | 9,254 |
| Extreme: 1 task = 1 mega-skill | 8 | **256** | 66.7% | 83.3% | 4.2% | 4,561 |
| **Proposed: 1 canonical owner/process + trimmed desc** | **42** | **2,972** (-37.9%) | **100.0%** | **100.0%** | **0.0%** | **2,153** (-56.8%) |

| Rule Architecture (10-turn session) | Always-on (tok/turn) | On-demand (tok/task) | Total 10 turns (tok) | Edit Fan-out | 3-Client Sync |
|---|---:|---:|---:|---:|---:|
| Current: `AGENTS.md` (10.3 KB) + `workflows.md` (22.8 KB) | 4,478 | 4,433 | 49,213 | 1 file | **100%** |
| Split: 10 standalone rule files | 7,827 | 2,609 | 78,270 | **10 files** | **33%** |
| **Proposed: 1 thin `AGENTS.md` + on-demand `rules/<task>.md`** | **3,234** (-27.8%) | **580** (-86.9%) | **32,920** (-33.1%) | **1 file** | **100%** |

Also surfaced 3 real leaks: `use-railway` duplicated across shared pool + WSL plugin; `7` descriptions `>400 B` and `9` `SKILL.md` files `>15 KB`; `3,381 B (32.7%)` of narrow domain rules loaded every turn in `AGENTS.md`.

---

## Turn 8 — User (2026-12-24 01:22:00 UTC)

Apply **1 canonical skill owner per main process + 1 thin `AGENTS.md` + on-demand `rules/<task>.md`**, and check agent skill-selection accuracy afterward.

### Antigravity Response (1/3)

Completed merging 4 overlapping skills, trimming 5 descriptions, creating thin `AGENTS.md` (`3,507 B`, `-66.1%`) + 5 `rules/<task>.md`, syncing all 3 clients, and running `exp7` (**40/40 Top-1, 0/40 collision, 10/10 rule pointer** after fixing one `A3` regression in `design-taste-frontend`). Waiting on `verify-ecosystem.mjs`.

### Antigravity Response (2/3)

Checking why `rollback-check` failed on the old `2026-12-24-ecosystem-overhaul/restore.mjs` backup (`10/11` checks PASS, `ag-wsl-budget` down to `7,135/20,000` tokens).

### Antigravity Response (3/3)

Applied and verified ([canonical-skills-thin-rules-2026-12-24.md](file:///mnt/c/Users/LEGION/.agent-tooling/reports/canonical-skills-thin-rules-2026-12-24.md)):
- **`AGENTS.md`:** `10,342 B (~4,478 tok)` → **`3,507 B (~1,562 tok, -66.1%)`**.
- **`workflows.md`:** `22,799 B` → **`1,209 B (-94.7%)`**; split into 5 `rules/*.md` files (avg `4,035 B`).
- **Shared pool:** `47` → **`43` skills** (WSL: `42`, excluding plugin duplicate `use-railway`).
- **Total `description` metadata:** `13,685 B` → **`10,171 B (-25.7%)`**.
- **`exp7` selection check:** `40/40` Top-1 (**100%**), `40/40` Top-3 (**100%**), `0/40` collision, `10/10` rule pointers (fixed `A3` by restoring keywords `app UI`, `typography`, `layout`, `premium` in `design-taste-frontend`).
- **New backup:** `backups/2026-12-24-canonical-skills-thin-rules/restore.mjs --check` (`18/18` files + `4/4` skill dirs OK).

---

## Turn 9 — User (2026-12-24 01:34:13 UTC)

Codex just updated 3 new items for itself without applying them to Cursor and Antigravity. Please review and apply them now.

### Antigravity Response

Reviewed and synced all **3 new Codex items** (Dec 24, 08:08–08:15) to **Cursor** and **Antigravity (Windows + WSL)** through `.agent-tooling` while keeping **11/11 immutable Codex files** SHA-256 identical (`mismatches: []`):

1. **Auto bug-to-regression + control tests & `M1–M4` evidence ladder** in `AGENTS.md` (`3,946 B`), `rules/evidence-and-reports.md`, and `rules/coding-and-python.md`.
2. **24-case catalog & `check.mjs` scorer** with both Windows (`C:/...`) and WSL (`/mnt/c/...`) commands.
3. **`build-partner` `.jsonl.zst`, thread-ID merging, `readErrors`, and replay filtering** pointed cleanly via `rules/agent-environment.md` to `.codex/skills/build-partner` (no duplication).

- **Tests:** `node --test` **118/118 PASS** (`97` Codex + `21` shared core), BM25 rule-pointer check **12/12 PASS**, `check.mjs` passed `reuse`/`docs`/`routing` at M2 (`24` cases listed), `restore.mjs --check` `8/8` files OK.
- **Report:** [sync-codex-3items-3clients-2026-12-24.md](file:///mnt/c/Users/LEGION/.agent-tooling/reports/sync-codex-3items-3clients-2026-12-24.md).

---
