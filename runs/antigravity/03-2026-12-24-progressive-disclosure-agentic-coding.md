# Evaluating Agentic Coding And Progressive Disclosure

| Field | Value |
|---|---|
| Client | Antigravity |
| Conversation ID | `e209f209-40fb-4b2a-a136-ae83ba1237d2` |
| Date | 2026-12-24 |
| Time Window | 2026-12-24 01:57:52 UTC → 2026-12-24 02:08:40 UTC |
| User Turns | 3 |
| Primary Responses | 4 |
| Total Tool Calls | 102 |
| Models | `gemini-4-neon-high`, `gemini-helium-medium` |
| Tokens (input / cache read / output) | 436,797 / 2,479,776 / 58,987 |
| Source | `/home/legion/.gemini/antigravity/brain/e209f209-40fb-4b2a-a136-ae83ba1237d2/.system_generated/logs/transcript_full.jsonl` |

---

## Turn 1 — User (2026-12-24 01:57:52 UTC)

Study research on effective agentic coding and real-world practices—especially Anthropic's Progressive Disclosure: tier 1 loads brief metadata (~100 tokens) for screening; tier 2 loads `SKILL.md` only when relevant; tier 3 reads reference docs/scripts under `references/` on demand; global rules (like `CLAUDE.md`) stay minimal. Then assess whether my system needs further upgrades.

### Antigravity Response

*(Tool calls only; no final text response in this turn.)*

---

## Turn 2 — User (2026-12-24 01:59:16 UTC)

Study research on effective agentic coding and real-world practices: Anthropic's Progressive Disclosure (tier 1 metadata, tier 2 `SKILL.md`, tier 3 `references/`, minimal global rules), Anthropic Harness (Nov 2025 – Mar 2026, solving context rot / Lost in the Middle via clean context windows reading `claude-progress.txt`, `feature_list.json`, and git log, finishing one feature per session), and the Ralph Wiggum Loop (2026, running each atomic task in a fresh process, updating progress, running tests/lint, committing, and discarding old context). Does my system need further upgrades?

### Antigravity Response

## Summary

**Your current system is already at ~85–90% of the strongest 2025–2026 practices — it does NOT need an architectural overhaul or more global rules.** Empirical 2026 studies warn that piling on extra rules/scaffolding backfires (more tokens, wasted exploration).

Four targeted, low-risk upgrades remain worth doing:
1. **Trim Tier 2 (`SKILL.md`) and soft-disable unused Tier-1 plugins** (highest ROI, lowest risk).
2. **Separate a Fresh-Context Evaluator role** for large/UI tasks.
3. **Add project-level Post-Edit Deterministic Hooks** (auto lint/typecheck/tests).
4. *(Optional, for overnight/batch runs)* **Wrap a Ralph-style runner + fail-closed JSON `feature_list.json` around `handoff-checkpoint`.**

---

## Part 1: Synthesis of 2024–2026 Agentic Coding Research

Research converges on **$\text{Agent} = \text{Model} + \text{Harness}$** — long-run quality depends on managing **attention budget** and **deterministic feedback loops**.

| Source / Practice | Core Problem | Proven Solution |
|---|---|---|
| **Liu et al. (TACL 2024)** & **Chroma *Context Rot* (Jul 2025)** | Performance degrades nonlinearly before hitting context limits (*context rot*). | Keep context lean and high-signal. |
| **Anthropic *Effective Context Engineering* & *Agent Skills* (2025)** | Loading all instructions/tools dilutes attention exponentially. | **3-tier Progressive Disclosure**: Tier 1 (~100-tok metadata) -> Tier 2 (`SKILL.md`) -> Tier 3 (`references/` or `scripts/`). |
| **Anthropic *Effective Harnesses* (Nov 2025) & *Harness Design* (Mar 2026)** | Long runs drop work, declare victory early (*context anxiety*), and self-grade leniently. | Split **Initializer Agent** (`init.sh`, JSON `feature_list.json` defaulting `"passes": false`) + **Coding Agent** (1 feature per clean session); separate **Generator vs. Fresh-Context Evaluator**; periodically prune scaffolding as models improve. |
| **ETH Zurich & LogicStar.ai *Evaluating AGENTS.md* (2026)** | LLM-generated `/init` context files **cut solve rate 2–3%** and **raise cost >20%**; verbose human files raise cost ~19%. | Keep `AGENTS.md` **ultra-thin** with exact machine-checkable commands and guardrails. |
| **OpenAI Codex *Harness Engineering* (2026)** | Probabilistic models should not replace deterministic tools; shared working trees cause overwrites. | Pointer-map `AGENTS.md`, in-repo specs, **deterministic post-tool hooks**, and **git worktree** isolation. |
| **Manus *Context Engineering* (Jul 2025)** | Long tool chains bloat tokens and break KV cache. | Compact tool outputs, offload heavy data to disk, keep append-only prefixes for prompt caching. |
| **Ralph Wiggum Loop (Geoffrey Huntley, 2025–2026)** | Compaction still drops important context. | Ultra-thin shell loop running each atomic task in a fresh process, storing memory in Git + state files, gated by sandbox, tests, and cost caps. |

---

## Part 2: Mapping Against Your Live System (Dec 24, 2026)

### What You Already Do Well
1. **Thin core & Progressive Disclosure:** [AGENTS.md](file:///mnt/c/Users/LEGION/.agent-tooling/AGENTS.md) is **25 lines / 3,946 B** (-66% from 10,342 B) with 5 on-demand `rules/<task>.md` pointers (~4 KB each). Shared pool consolidated to **43 canonical skills** (42 WSL), holding **40/40 Top-1 accuracy**.
2. **Anti-context-rot modular execution:** [hybrid-3client-and-handoff.md](file:///mnt/c/Users/LEGION/.agent-tooling/rules/hybrid-3client-and-handoff.md) already mandates 4–8 file modules, locked `contracts/`, context resets per module, and validated `.agent-handoff.md` (`<= 60` lines).
3. **Verification discipline:** M1–M4 evidence ladder, regression+control tests, 30-call/3-strike limits, SHA-256 backups + `restore.mjs`, and `build-partner`.

### 5 Measured Gaps
1. **Tier-2 bloat & Tier-1 plugin noise:** `diagram-design/SKILL.md` (38.4 KB), `humanizer/SKILL.md` (33.6 KB), `emil-design-eng/SKILL.md` (27.9 KB), `planning-with-files/SKILL.md` (16.4 KB), plus rarely used WSL plugins (`clerk` ~18 skills, `railway` ~120 lazy tool names).
2. **Missing default Fresh-Context Evaluator** for large multi-layer or UI changes.
3. **Missing project-level post-edit deterministic hooks.**
4. **Manual context reset / no fail-closed `feature_list.json` + optional Ralph runner.**
5. **Dec 24 rule upgrades were still at M2**, awaiting live M3 verification across fresh chats.

---

## Part 3: Recommended Roadmap
- **Do NOT** bloat global `AGENTS.md` or force a global Ralph Loop onto interactive workflows.
- **Step 0:** Baseline M3 & create SHA-256 backup.
- **Step 1:** Split the 3 heaviest `SKILL.md` files into `references/` and soft-disable `clerk`/`railway` in WSL.
- **Step 2:** Add the Fresh-Context Evaluator rule (default `FAIL`, read-only clean context).
- **Step 3:** Create a minimal zero-dependency `templates/project-harness/` starter kit for new repos.

---

## Turn 3 — User (2026-12-24 02:03:03 UTC)

Please execute all 4 steps you just outlined.

### Antigravity Response (1/3)

Waiting for `verify-ecosystem.mjs` and the older `rollback-check` (over WSL 9P, ~45–55 s) to complete.

### Antigravity Response (2/3)

Confirmed `[FAIL] rollback-check` was pre-existing in baseline (`2026-12-24-ecosystem-overhaul` hash drift on two symlinked `archived-skills/cursor/` entries — preserved untouched). Waiting on final `ag-wsl-budget` measurement.

### Antigravity Response (3/3)

Completed all 4 upgrade steps, preserving 100% of original skill content, backed up with SHA-256 + `restore.mjs` at [backups/2026-12-24-agentic-harness-upgrade](file:///mnt/c/Users/LEGION/.agent-tooling/backups/2026-12-24-agentic-harness-upgrade/manifest.json). Report: [agentic-harness-upgrade-2026-12-24.md](file:///mnt/c/Users/LEGION/.agent-tooling/reports/agentic-harness-upgrade-2026-12-24.md).

### Key Results (Before → After)

| Item | Before | After | Change |
|---|---:|---:|---:|
| [humanizer/SKILL.md](file:///mnt/c/Users/LEGION/.agents/skills/humanizer/SKILL.md) | 504 lines / 33,628 B | **87 lines / 8,651 B** | **-74.3%** (2 `references/patterns-*.md`) |
| [emil-design-eng/SKILL.md](file:///mnt/c/Users/LEGION/.agents/skills/emil-design-eng/SKILL.md) | 678 lines / 27,918 B | **83 lines / 5,893 B** | **-78.9%** (3 `references/*.md`) |
| [diagram-design/SKILL.md](file:///mnt/c/Users/LEGION/.agents/skills/diagram-design/SKILL.md) | 407 lines / 38,362 B | **127 lines / 9,365 B** | **-75.6%** (2 `references/*.md`) |
| `ag-wsl-budget` (Antigravity WSL) | `enabledPluginSkills=36` (~7,139/20,000 tok) | **`enabledPluginSkills=14` (~4,685/20,000 tok)** | **-22 plugin skills / -34.4% tokens** (`clerk`, `railway` disabled) |
| [AGENTS.md](file:///mnt/c/Users/LEGION/.agent-tooling/AGENTS.md) | 3,946 B | **4,208 B** | +262 B (1 Fresh-Context Evaluator line) |
| `~/.codex/AGENTS.md` (Windows generated) | 10,128 B | **10,390 B** | Synced (`sync-policy.mjs`) |

### Verification (M1–M4)
- **M2 — Unit & integration tests:** `node --test` **34/34 PASS** (13 new `project-harness` + 21 shared-core tests).
- **M2 — Skill split integrity:** `fm_exact=True`, `missing_headings=0`, `broken_links=0` across all 3 skills.
- **M2 — `verify-ecosystem.mjs`:** **10/11 PASS** (only pre-existing symlink `rollback-check` drift in old backup).
- **M2 — New backup:** `restore.mjs --check` **PASS** (`11/11` files).
- **M3 limits from WSL sandbox:** `cursor-policy-hook.mjs` JSON clean; `install-cursor-bootstrap.mjs --status` and `cmd.exe /c codex` require Windows host; noted `/home/legion/.codex/AGENTS.md` (WSL `0.169.0`) is still the older `1,086 B` file separate from Windows Codex.

### Rollback
```bash
node /mnt/c/Users/LEGION/.agent-tooling/backups/2026-12-24-agentic-harness-upgrade/restore.mjs --restore
```

---
