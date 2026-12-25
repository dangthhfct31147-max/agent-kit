# Live Inbox: Mid-Turn Context Steering, Side Pane MCP App, and Multi-Client Sync

| Field | Value |
|---|---|
| Client | Antigravity |
| Conversation ID | `a4c38a3f-7ced-4d01-8bbf-3637c6261e10` |
| Date | 2026-12-25 |
| Time Window | 2026-12-25 08:59:32 UTC → 2026-12-25 14:03:14 UTC |
| User Turns | 8 |
| Primary Responses | 24 |
| Total Tool Calls | 280 |
| Models | `gemini-4-neon-high`, `gemini-helium-high`, `gemini-helium-medium`, `gemini-4-neon-xhigh` |
| Tokens (input / cache read / output) | 3,626,302 / 23,195,699 / 207,724 |
| Origin | Antigravity session transcript (sanitized and translated from Vietnamese to English) |

---

## Turn 1 — User (2026-12-25 08:59:32 UTC)

I have a pretty neat new idea. For example, when I send a new message to Antigravity, instead of queuing it, it writes my question directly into a file/context so the agent can handle multiple pieces of information at once instead of waiting for or canceling a running turn just to add extra info.

### Antigravity Response

**Conclusion:** This idea is very worthwhile — in agent architecture it corresponds to **Mid-Turn Steering (Live Context Inbox)**. It directly solves the current bottleneck: when an agent is running a long chain of tool calls, the user no longer has to wait for the turn to finish or hit cancel and restart just to add a constraint or side question.

The best part is **you can build and run it for real on Antigravity right now** without modifying the core app, thanks to the built-in Lifecycle Hooks system (`hooks.md`).

---

### 1. Why Is This Immediately Buildable on Antigravity?

Antigravity provides two hooks that match this problem directly:
1. **`PreInvocation` hook**: it runs not just once at the start of a turn, but **before every model call** within the same turn (`invocationNum = 0, 1, 2, ...` after each round of tool calls), and allows returning `injectSteps` (`systemMessage` or `userMessage`) to append directly to context before the model reasons on the next step.
2. **`Stop` hook**: if you send extra information right as the agent is about to finish its turn, the hook detects unread inbox items and returns `{"decision": "continue", "reason": "..."}` so the agent handles them instead of stopping.

**Actual execution flow:**
1. You type extra info into a lightweight channel (an inbox file, a short CLI command, or a small side-panel plugin) → appends to a queue file (e.g., JSONL with `id`, `timestamp`, `mode`).
2. Right after the current tool call completes, `PreInvocation` fires → reads unconsumed items → marks them as read (updating cursor/offset) → merges all new items into **a single `systemMessage`** appended to the end of the trajectory.
3. The agent continues to the next reasoning step with all the new info without losing prior progress.

---

### 2. Limitations & 4 Technical Details to Plan Ahead

1. **Default chat box vs. external channel:**
   - Queuing behavior when typing into **Antigravity's native chat box** lives inside the app UI/runtime; hooks cannot intercept it.
   - For immediate user adoption, you need a **secondary input channel** (an open `.md` file, a short terminal command like `steer "..."`, or a small UI plugin panel).
2. **Latency & Prompt Cache (an unexpected bonus):**
   - The agent cannot "read" a message while the model is mid-stream generating a response; new messages only enter at the **boundary between two invocations** (usually a few seconds apart after each tool call).
   - On the upside, because `injectSteps` appends to the **end of the trajectory (append-only)** instead of rewriting old prompts, the **Prompt Cache for prior history remains intact**, avoiding extra cost.
3. **Idempotency is mandatory (prevent duplicate injection):**
   - Because `PreInvocation` runs after *every* tool call, without persisting consumed state (byte offset or `consumed_ids` under `artifactDirectoryPath/scratch/`), the hook would re-inject the same message on every subsequent step.
4. **Preventing agent confusion & cross-chat message hijacking:**
   - **Intent classification**: distinguish at least 2 modes when injecting into context:
     - `append` (additional facts / side question / minor constraint) → merge and handle within the current turn.
     - `pivot` (direction reversal contradicting the old request) → instruct the agent to stop editing further, inspect in-progress diffs, and re-plan.
   - **Routing by `conversationId`**: if two Antigravity chats are open concurrently and share a single inbox file, whichever chat calls `PreInvocation` first will swallow the other chat's message. Hooks receive `conversationId` and `artifactDirectoryPath` on `stdin`, so it is best to isolate inboxes per session (or support targeting a running conversation).

---

### 3. Three Possible Implementation Tiers

- **Tier 1 — Fast MVP (usable immediately):** A `PreInvocation` + `Stop` hook script in `~/.gemini/config/hooks.json` reading from an inbox file (optionally paired with a short CLI `agy-steer`). Good for testing the real-world UX first.
- **Tier 2 — Clean Plugin:** Package as an Antigravity plugin (hooks + skill + optionally a side-pane input UI that automatically targets the open `conversationId`).
- **Tier 3 — Research Link (if intended):** The current workspace is `Memory_optimizing` (`README.md`) (research on context optimization and handling corrections/retractions). *Mid-turn context injection* is closely related to dynamic mid-reasoning context updates and corrections.

---

Would you like to **build Tier 1 right away (global MVP hook in `~/.gemini/config/`)** for daily use, or **explore the design / connect it to `Memory_optimizing`** first?

---

## Turn 2 — User (2026-12-25 09:02:05 UTC)

Run an experiment right now and give me a conclusion on whether we should adopt it. Every claim must be backed by numbers.

### Antigravity Response (1/9)

I have built the hook engine and completed the deterministic test suite plus subprocess benchmark (6/6 tests PASS; subprocess latency p50 ≈ 30.5–32.3 ms). Running a Smoke Probe on the live Antigravity runtime (`391f411d-d15b-4630-8241-aa297b88ceea`) to verify `.agents/hooks.json` actually fires before running the 4 paired A/B cases.

### Antigravity Response (2/9)

Completing the 2nd Smoke Probe (`44fe87d0-1392-4c59-8453-8a6c8f4a8244`) to compare `CreateConversation` (confirmed hook fires live with `delivery_latency_ms = 53.82 ms`) against `invoke_subagent`.

### Antigravity Response (3/9)

Launched 4 paired A/B control/treatment cases in parallel (8 `exp_worker` subagents, `Model: flash`) on the live runtime:
- C1 `append_constraint` (Control: `1fd90340…`, Live: `5faaeee4…`)
- C2 `append_burst` (Control: `c897dbd2…`, Live: `8bc9c181…`)
- C3 `pivot_contradict` (Control: `5186c37f…`, Live: `fbf2cc97…`)
- C4 `late_arrival_stop` (Control: `86f46d8a…`, Live: `c5af035c…`)

Waiting for the turns to complete; for the 4 Control cases, as soon as Turn 1 finishes I will send Turn 2 as a fair follow-up comparison.

### Antigravity Response (4/9)

C2 Live (`8bc9c181…`) finished all 3 burst additions cleanly in a single turn. Waiting for C1, C3, C4, and C2 Control Turn 2 to finish.

### Antigravity Response (5/9)

C1 Live (`5faaeee4…`) also finished completely in a single turn. Sent Turn 2 to C1 Control (`1fd90340…`) and C3 Control (`5186c37f…`). Waiting for the remaining runs to complete.

### Antigravity Response (6/9)

All 4/4 Live cases (including C3 `[PIVOT]` leaving zero `output.json` junk and C4 `Stop` hook blocking exit right on time to append `VERIFIED_BY_STOP_HOOK`) plus C2 Control Turn 2 are done. Waiting for Turn 2 of C1 Control, C3 Control, and C4 Control.

### Antigravity Response (7/9)

Waiting for Turn 2 of C1 Control (`1fd90340…`) and C3 Control (`5186c37f…`) to finish.

### Antigravity Response (8/9)

Waiting for the final Turn 2 of C1 Control (`1fd90340…`) before cleaning up the temporary hook and analyzing the numbers.

### Antigravity Response (9/9)

**Conclusion: ADOPT (as opt-in via a secondary channel — CLI / file inbox / side pane); it cannot replace the default chat box yet.**

Empirical numbers (**M2–M4** on the live Antigravity runtime, `flash` model, 4 paired A/B cases + concurrency suite) show that **Mid-Turn Live Context Inbox** (`PreInvocation` + `Stop` hooks) keeps the **4/4** pass rate intact, **cuts active runtime by 28.3%** (35.59% including wait gap between turns), **cuts model calls by 30.77%**, **cuts uncached input tokens by 19.0%**, **cuts rework operations by 60%**, and **does not break Prompt Cache** (86.07%–87.98% hit right after injection).

---

### 1. Direct A/B Comparison (4 Paired Cases, Same `exp_worker` & `model: flash`)

| Aggregate Metric (4 cases) | Control (2 default turns) | Live Inbox (Treatment) | Delta |
|---|---:|---:|---:|
| Automated verification pass rate | 4/4 | 4/4 | 0 |
| Total wall-clock (`wall_clock_sec`) | 118.0 s | 76.0 s | **-42.0 s (-35.59%)** |
| Active processing time (`active_sec`, excluding 12 s T1→T2 wait gap) | 106.0 s | 76.0 s | **-30.0 s (-28.30%)** |
| Model calls (`PLANNER_RESPONSE`) | 39 | 27 | **-12 (-30.77%)** |
| Tool calls | 34 | 23 | **-11 (-32.35%)** |
| Rework ops (overwriting old file / deleting discarded file) | 5 | 2 | **-3 (-60.00%)** |
| Uncached input tokens (cost driver) | 153,871 | 124,634 | **-29,237 (-19.00%)** |
| Total prompt tokens (`uncached + cache_read`) | 727,331 | 493,733 | **-233,598 (-32.12%)** |
| Output tokens | 9,830 | 7,422 | **-2,408 (-24.50%)** |
| Average whole-run cache hit rate | 78.84% | 74.76% | -4.08 pts* |

*\*Note on Prompt Cache:* Every turn has exactly 1 cold miss on its first call (`hit = 0%`, ~17k–23k tokens). Control runs more invocations (39 vs. 27), diluting that initial miss further. Looking specifically at invocations **immediately after `systemMessage` injection**, cache hit remains steady at **86.07%–87.98%**:
- **C1 (`append_constraint`)**: step right before inject hit **84.25%** → right after inject **86.76%** (then 87.42% → 88.71% → 86.38%).
- **C4 (`late_arrival_stop`)**: step right before `Stop` continue hit **87.18%** → right after inject **87.77%** (then 87.63% → 87.89% → 88.27% → 88.31%).

#### Per-Case Breakdown (Live vs. Control)

| Case | Arm | Pass | Wall / Active | Inv / Tool / Rework | Uncached In | Cache Hit Post-Inject | Delivery Latency (`ms`) | Behavior Notes |
|---|---|---:|---:|---:|---:|---:|---:|---|
| C1 `append_constraint` | Control | True | 36 s / 32 s | 10 / 11 / 2 | 39,439 | — | — | Wrote `report.json` + `summary.md` twice |
| C1 `append_constraint` | **Live** | True | **17 s / 17 s** | **6 / 6 / 0** | **29,460** | 87.32% | 52.66 | Done in 1 turn, 1 inject, 0 rework |
| C2 `append_burst` (3 msgs) | Control | True | 23 s / 20 s | 8 / 6 / 1 | 34,415 | — | — | Waited for T1 to finish before sending bundled T2 |
| C2 `append_burst` (3 msgs) | **Live** | True | **14 s / 14 s** | **5 / 4 / 1** | **27,533** | 86.07% | 53.63 | Batched 3 msgs → exactly **1** `injectSteps` |
| C3 `pivot_contradict` | Control | True | 33 s / 30 s | 12 / 10 / 1 | 43,465 | — | — | Created `output.json` then deleted it to switch to CSV |
| C3 `pivot_contradict` | **Live** | True | **22 s / 22 s** | **7 / 6 / 0** | **31,962** | 87.26% | 52.58 | Switched straight to `output.csv`, **0** `output.json` junk |
| C4 `late_arrival_stop` | Control | True | 26 s / 24 s | 9 / 7 / 1 | 36,552 | — | — | Had to wait for T2 to edit `out.txt` |
| C4 `late_arrival_stop` | **Live** | True | **23 s / 23 s** | **9 / 7 / 1** | **35,679** | 87.98% | 5.06 | `stop_events=2, stop_continue=1` (0 infinite loops) |

- All 4 Live cases had **`corrupt_lines = 0`** and **0 duplicate injections**.
- In C4 (`late_arrival_stop`), when a message arrives right at the end of a turn, cost is nearly break-even (9 inv vs. 9 inv; 35,679 vs. 36,552 uncached tokens; saving 1 s active / 3 s wall-clock), yet it still spares the user from manually sending a new turn.

---

### 2. Reliability, Overhead & Smoke Probe (M2 / M3)

- **Unit & stress tests (`test_hook_unit.py`)**: **6/6 PASS** (idempotency, burst batching, late-arrival `Stop`, multi-conv isolation, fail-open on malformed JSON lines). Stress test with **10 concurrent writers + 5 concurrent readers**: received all **50/50** messages, **0 duplicates**, **0 errors**.
- **Python 3 subprocess overhead (N = 100/mode, `unit_benchmark.json`)**:
  - `unmatched_fast_exit`: p50 = **30.46 ms**, p95 = **34.59 ms**, max = **43.01 ms**.
  - `noop_enabled`: p50 = **30.98 ms**, p95 = **34.56 ms**, max = **49.60 ms**.
  - `active_1_msg`: p50 = **31.23 ms**, p95 = **34.49 ms**, max = **39.21 ms**.
  - `burst_5_msgs`: p50 = **32.26 ms**, p95 = **35.48 ms**, max = **40.96 ms**.
  - Internal script overhead (measured via `time.perf_counter()` on the live runtime) is only **0.7–3.2 ms**; the remaining ~30 ms is Python interpreter startup.
- **Smoke Probe on live runtime (`CreateConversation` `a70b2657…`)**: hook fired successfully with `delivery_latency_ms = 53.82 ms`, `out_conv.txt` received `SMOKE_TOKEN_7749`, and next-step Prompt Cache hit **88.0%** (`20,747 / 23,579`). Found 1 important technical detail: **`lastUserInput` on `invoke_subagent` is an empty string `""`** (the prompt lives in step 0 `SYSTEM_MESSAGE`), so the hook must route by `conversationId` or fall back to reading the start of `transcriptPath`.

---

### 3. Known Limitations & Adoption Guardrails

1. **Small sample size (`n = 1`/arm/case, `flash` model)**: sufficient to prove the mechanism works live and shows clear quantitative gains for append/burst/early pivot, but not yet representative of >30-tool-call tasks or heavier models.
2. **UX limitation**: hooks cannot intercept Antigravity's default chat box, so you still need a secondary input channel (a CLI like `agy-steer`, an inbox file, or a side-pane plugin).
3. **Enable with 3 safety guards** (verified with 0 errors in the experiment):
   - Isolate inbox & locks per `conversationId` (never share one file across chats).
   - Persist `consumed_ids` to prevent duplicate injection + enforce `stop_continued_count < 3` to prevent `Stop` loops.
   - Label `[APPEND]` vs. `[PIVOT]` so when direction changes, the agent actively cleans up conflicting artifacts instead of patching around them.

---

### 4. Evidence Files & Cleanup

- Hook engine: `live_inbox_hook.py`
- Analysis script: `analyze_results.py`
- Raw aggregated metrics: `summary.json` | `unit_benchmark.json` | `hook_events.jsonl`
- **Cleaned up completely**: removed temporary `.agents/hooks.json` and `.agents/` folder from `<WORKSPACE>/Memory_optimizing` (note: that folder is not a git repo); confirmed `~/.gemini/config/hooks.json` does not exist.

If you want to use this daily, the most sensible next step is packaging `live_inbox_hook.py` as a minimal global setup (paired with a short `agy-steer` command that automatically picks the latest `RUN_STATE_RUNNING` `conversationId`).

---

## Turn 3 — User (2026-12-25 12:40:31 UTC)

Apply it now at Tier 2 — Antigravity plugin. At the same time, apply the highest-effectiveness tier for the other agents that do not share the same plugin standard as Antigravity.

### Antigravity Response (1/3)

Completed installing `live-inbox` (Antigravity plugin on WSL + Windows, Cursor, Codex, Claude Code, `steer` CLI, and `agent-ops.mjs steer`). Results: **7/7** `core.test.mjs`, **14/14** `agent-ops.test.mjs`, `verify-ecosystem.mjs --fast` **OVERALL: PASS**, and `GetAllPlugins` recognizes `live-inbox` (`hooks: true`, `disabled: false`). Waiting for the live M3 acceptance test (`task-205`) to finish before running the fresh-context evaluator.

### Antigravity Response (2/3)

The live M3 acceptance test for the native `live-inbox` plugin (`task-205`) PASSED (`out.txt` contains `sum=42` and `PLUGIN_M3_VERIFIED`; `events.jsonl` recorded `injectedCount: 1`, `deliveryLatenciesMs: [296]`, with no raw text; temporary conversation cleaned up). Waiting for the fresh-context read-only evaluator subagent (`95d73348…`) to grade the 4 Hard Gate items before handoff.

### Antigravity Response (3/3)

**Deployed `live-inbox` (Tier 2 Antigravity Plugin on WSL + Windows) and configured the highest-effectiveness hook tier for Cursor, Codex, and Claude Code on top of a single shared Node.js ESM core.** Fresh-Context Read-Only Evaluator (`95d73348…`) graded **`OVERALL: PASS` (4/4 items)**.

---

### 1. Deployment Matrix & True Evidence Level

| Agent | Configuration Path | Active Hooks (Max Available per Client) | Evidence Level |
|---|---|---|---|
| **Antigravity (WSL + Windows)** | `live-inbox` (`customization://live-inbox`) (`~/.gemini/config/plugins/live-inbox/plugin.json`, `hooks.json` WSL, `hooks.json` Win) | Native plugin: `PreInvocation` (`injectSteps.systemMessage`) + `Stop` (`decision: "continue"`), plus `rules/AGENTS.md` and `skills/live-inbox/SKILL.md` | **M3** (verified live E2E via `CreateConversation` + `steer` CLI) |
| **Codex (Windows + WSL)** | `~/.codex/hooks.json` (Win & WSL) | `SessionStart`, `UserPromptSubmit`, `PreToolUse` (`additionalContext`; `[PIVOT]` → `decision: "block"`), `PostToolUse`, `Stop` (`decision: "block"`) | **M2** (M3 live not yet run because WSL lacks `~/.codex/auth.json`; Codex Windows requires Review/Trust hook approval on first launch) |
| **Claude Code (Windows)** | `~/.claude/settings.json` (preserved 13/13 keys outside `hooks` and 12/12 existing events) | `SessionStart`, `UserPromptSubmit`, `PreToolUse` (`[PIVOT]` → `decision: "block"`), `PostToolUse`, `Stop` (`decision: "block"`) | **M2** (contract test PASS; live Claude Code Windows session not opened yet) |
| **Cursor (Windows + WSL)** | `~/.cursor/hooks.json` (Win, preserved `cursor-policy-hook.mjs`), `~/.cursor/hooks.json` (WSL) | `sessionStart`, `beforeSubmitPrompt` (`continue: true` + `additional_context`), `preToolUse` (`allow` + `additional_context`; `[PIVOT]` → `deny` + `agent_message`), `stop` (`followup_message`). *Does not rely on `postToolUse` because Cursor non-MCP tools are fire-and-forget.* | **M2** (contract test + Windows `node.exe` smoke PASS returning `{"permission":"allow"}`) |

- **Shared core:** `~/.agent-tooling/live-inbox/core.mjs`, `hook.mjs`, `steer.mjs`, `steer.cmd`, `~/.local/bin/steer`, and the `steer` subcommand in `~/.agent-tooling/tools/agent-ops.mjs`.
- **Doc sync & policy preservation:** recorded summary in `~/.agent-tooling/rules/agent-environment.md` (did not touch `AGENTS.md` to preserve `policy-sync` hash).

---

### 2. Actual Verification Metrics

- **Unit, contract & privacy tests (`~/.agent-tooling/live-inbox/core.test.mjs`):** **7/7 PASS** (WSL↔Windows path normalization, 4 adapters, stop cap = 3 & reset, 40-message concurrency with 0 loss / 0 dupes, fail-open malformed JSON, `events.jsonl` stores no raw text).
- **Subprocess benchmark (`node hook.mjs antigravity PreInvocation`, N = 50/mode over `/mnt/c`):**
  - `noop`: p50 = **97.46 ms**, p95 = **164.19 ms**, max = **179.40 ms**.
  - `active` (1 msg): p50 = **119.87 ms**, p95 = **159.90 ms**, max = **182.20 ms**.
- **Integration & ecosystem tests:**
  - `agent-ops.test.mjs`: **14/14 PASS** (exactly 1 `steer` test).
  - `verify-ecosystem.mjs --fast`: **`OVERALL: PASS`** (`ag-wsl-budget`: `estTokens≈8552/20000`, `cursor-config`: `PASS`, `policyHash=true`, `ref-integrity`: `PASS`).
- **Live Antigravity Plugin Acceptance (True M3):**
  - `GetAllPlugins` recognizes `live-inbox` (`dir: "live-inbox"`, `disabled: false`, `hooks: true`, `skills: ["live-inbox"]`, `rules/AGENTS.md`).
  - Ran `CreateConversation` (`2b6835b5…`, `model: flash`) + fired `~/.local/bin/steer --client antigravity --session 2b6835b5…` → `out.txt` received `sum=42` and `PLUGIN_M3_VERIFIED` in 1 turn; `~/.agent-tooling/state/live-inbox/logs/events.jsonl` recorded `injectedCount: 1`, `durationMs: 158.28`, `deliveryLatenciesMs: [296]`, `corruptLines: 0`, with no raw prompt text. Cleaned up temporary conversation and `sessions.json`.
- **Backup & rollback:** `~/.agent-tooling/backups/2026-12-25-live-inbox/restore.mjs` (`--check` PASS: 5/5 original files match SHA-256, 4/4 new paths recorded). Restore everything with `node ~/.agent-tooling/backups/2026-12-25-live-inbox/restore.mjs --apply`.

---

### 3. Daily Usage (3 Commands)

```bash
steer --list                                    # View running / recent sessions (all clients)
steer "Add edge-case test for empty arrays"     # [APPEND] auto-targets active session in same repo
steer --pivot "Switch to CSV and delete output.json"  # [PIVOT] blocks old tool on Codex/Claude/Cursor & pivots now
```

*(On Windows, use `~\.agent-tooling\live-inbox\steer.cmd` or `node ~/.agent-tooling/tools/agent-ops.mjs steer`. Open a new chat/app so Codex, Cursor, and Claude Code load the updated `hooks.json` — on Codex Windows, click **Trust/Allow** if prompted to approve the local hook. Manage the Antigravity plugin at `customization://live-inbox`.)*

---

## Turn 4 — User (2026-12-25 13:26:30 UTC)

Every time I want to interrupt, do I have to type `steer` in cmd manually? Can't I message directly in the chat box? Also why is your task stuck?

### Antigravity Response

**Short conclusion:**
1. **The stuck task has been canceled:** it was `task-138` (a read-only `node.exe --version` check from the previous turn that hung at the WSL interop layer), **not** caused by the `live-inbox` hook (verified `locks/` is empty with no stuck lock).
2. **Plugins/hooks cannot intercept or change Antigravity's native chat box behavior:** while an agent is running, Antigravity's own UI/runtime decides to queue messages typed in the default chat box and exposes no API for plugins to convert them into mid-turn injection.
3. **You still do NOT need to open a terminal and type `steer`:** we can add a **Side Pane UI (MCP App)** right inside the `live-inbox` plugin so you have a companion chat input right beside the Antigravity window.

---

### Point-by-Point Details

#### 1. Native Chat Box Support per Agent
- **Antigravity:** no user/plugin way to change the default chat box yet (unless Google adds a *Steer / Inject now* button to the app itself).
- **Codex Desktop (Windows):** **already built into** the native chat box (`migratedFollowUpQueueToSteer = true` is already enabled in `config.toml`); the `live-inbox` hook only supplements when using Codex CLI or steering externally.
- **Cursor / Claude Code:** if your app build has a native steer button in the UI, use it directly; `live-inbox` serves as a unified channel and handles `[PIVOT]` tool-blocking / `stop` hooks.

#### 2. Two Ways to Use It in Antigravity Without Typing `steer` in CMD
- **Option A — Side Pane UI in Antigravity (MCP App bundled into the `live-inbox` plugin):**
  - Opens a **"Live Inbox"** panel right next to the Antigravity chat (via the `+` button on the side pane or the left sidebar).
  - While the agent runs in the main chat, type into the right panel, select **Append** or **Pivot**, and press **Enter** → automatically delivers to the running session with no terminal needed.
  - *Trade-off:* runs one lightweight local MCP server alongside the `live-inbox` plugin (and it lives in the side panel rather than the bottom chat box).
- **Option B — No MCP, just type in a file tab:** run `steer --watch-file live-notes.md` once and keep the file open in a split editor; whenever you want to interrupt, add a new line and hit `Ctrl+S`.

---

Would you like me to **upgrade the `live-inbox` plugin with the Side Pane UI (Option A)** so you can type directly inside the Antigravity window, or **disable/remove** anything that doesn't fit your workflow?

---
## Turn 5 — User (2026-12-25 13:28:53 UTC)

Implement Option A.

### Antigravity Response (1/2)

Built the single-file UI (`pane.html`, 348.4 KB, 0 external references), completed `mcp-server.mjs`, `mcp-server.test.mjs` (**1/1 PASS**), `core.test.mjs` (**7/7 PASS**), and the Antigravity Language Server loaded `live-inbox` v1.1.0 with MCP server `live-inbox_ui`. Waiting for `verify-ecosystem.mjs --fast` to finish.

### Antigravity Response (2/2)

**Implemented Option A: Side Pane UI (MCP App) in the `live-inbox` (`customization://live-inbox`) v1.1.0 plugin (WSL + Windows).** From now on you can type mid-turn updates right beside the Antigravity chat without opening a terminal to type `steer`.

### How to Open and Use
1. Click the **`+`** button on the right **Side Pane** → select **`Live Inbox`**, **or** click **`Live Inbox`** on the left sidebar.
2. Pick the target session (defaults to **`Auto (latest running session)`**).
3. Type in the bottom box and press **`Enter`** to send immediately (**`Shift+Enter`** for newline, **`Alt+P`** to toggle **`Append`** ↔ **`Pivot`**).
4. The UI auto-refreshes every 2.5 seconds: displays **Pending injection** messages (with a **Clear pending** button) and **Recently delivered** events (client, event, latency in `ms`; raw message text is never written to logs).

### Files Added / Updated
- **Single-file UI (0 runtime deps, CSP `default-src 'none'` compliant):** `~/.agent-tooling/live-inbox/ui/dist/pane.html` (**348.4 KB**, `0` external scripts/stylesheets), source under `~/.agent-tooling/live-inbox/ui/src/app.js`, `template.html`, `build.mjs`.
- **Stdio MCP Server (0 external deps):** `~/.agent-tooling/live-inbox/mcp-server.mjs` serving resource `ui://live-inbox/pane.html`, 1 UI-opening tool `open_live_inbox` (`aux_pane` with `hideFloatingComposer: true` + `global`), and 3 app-only tools (`app_get_state`, `app_send_update`, `app_clear_inbox`). Added `listPendingMessages` and `readRecentEvents` to `~/.agent-tooling/live-inbox/core.mjs`.
- **Plugin config (WSL + Windows):** `~/.gemini/config/plugins/live-inbox/mcp_config.json` (WSL & Win), bumped `plugin.json` to `1.1.0`, updated `README.md` and `SKILL.md` (did not touch `config.json`).

### Verification Results
- **`mcp-server.test.mjs`:** **1/1 PASS** (350.9 ms) — verifies `initialize`, `resources/read` (`text/html;profile=mcp-app`), `visibility: ["app"]`, and the full `app_send_update` → `hook.mjs` drain → `app_get_state` → `app_clear_inbox` lifecycle.
- **`core.test.mjs`:** **7/7 PASS** (`noop_p50_ms: 95.17 ms`, `active_p50_ms: 91.91 ms`).
- **Antigravity Language Server:** `RefreshMcpServers` (`live-inbox_ui`) returned `{}` (0 errors); `GetAllPlugins` recognizes `live-inbox` v1.1.0 (`disabled: false`, `hooks: true`, `skills: ["live-inbox"]`, `mcp: ["live-inbox_ui"]`).
- **`verify-ecosystem.mjs --fast`:** **`OVERALL: PASS`** (`ag-wsl-budget`: `estTokens≈8552/20000`, `cursor-config`: `PASS`, `policyHash=true`, `ref-integrity`: `PASS`).

*(If the Side Pane `+` menu does not show `Live Inbox` yet due to desktop UI caching, reload/reopen the Antigravity window once. Live click-through testing inside the side pane awaits your first open — let me know if you see any display or connection issue and I will fix it right away.)*

---

## Turn 6 — User (2026-12-25 13:32:25 UTC)

Try integrating an automatic hung-command killer for `cmd`. It must accurately distinguish between a truly hung process and a slow long-running command.

### Antigravity Response (1/4)

Completed the `cmd-watchdog` core (`proc-sampler.mjs`, `classifier.mjs`, `watchdog.mjs`, `pretool-hook.mjs`) and running `accuracy.test.mjs` (`task-301`). Both Shell/Hook tests PASS and 1 case in the `4 HUNG cases` group failed — waiting for `task-301` to finish completely so I can inspect the details and fix it immediately.

### Antigravity Response (2/4)

Added `unix_stream_read_generic` (the actual `wchan` of Node.js `socketpair` stdin on Linux kernel 6.18) to `STDIN_WCHANS` and re-running the 8-case real-OS matrix (`task-306`). Previously all 4/4 silent long-running cases achieved 0% False Positive.

### Antigravity Response (3/4)

`verify-ecosystem.mjs --fast` returned **`OVERALL: PASS`**. Waiting for the live M3 acceptance test in a new conversation (`task-334`) to verify that the `cmd-watchdog` plugin's `PreToolUse` `overwrite` automatically kills hung commands and keeps a 7s CPU loop alive.

### Antigravity Response (4/4)

**Built and tested the `cmd-watchdog` (`customization://cmd-watchdog`) plugin (Antigravity `PreToolUse` on `run_command`) at M3.** The tool distinguishes **truly hung** vs. **silently long-running** processes at the Linux/WSL2 kernel layer (`/proc`): on a matrix of **8 real OS processes**, it achieved **TPR = 4/4 (100%)**, **FPR = 0/4 (0%)**, and **0 orphan processes**.

---

### 1. Empirical Confusion Matrix (8 Real OS Cases; Test Thresholds `stdin=2s, deadlock=4s, sleep=5s, net=10s`)

| Case | Ground Truth | Expected | Actual | Exit | Duration | Classification / Notes |
|---|---|---|---|---:|---:|---|
| `hung_stdin_cat` | `cat` waiting on open stdin pipe | KILL | **KILL** | `124` | 2.88 s | `STUCK_STDIN` (`unix_stream_read_generic`) |
| `hung_interactive_prompt` | Prints `Continue? [y/N]:` then waits for input | KILL | **KILL** | `124` | 2.86 s | `STUCK_STDIN` |
| `hung_deadlock_mutex` | Python deadlocked on `threading.Lock()` | KILL | **KILL** | `124` | 4.87 s | `STUCK_DEADLOCK` |
| `hung_subshell_orphan` | `bash -c 'sleep ... & wait'` | KILL | **KILL** | `124` | 5.90 s | **`orphans: 0`** (kills entire process group) |
| `long_silent_cpu` | Silent 6s CPU loop (> `deadlock=4s`) | ALIVE | **ALIVE** | `0` | 6.13 s | Detected `RUNNING_CPU` |
| `long_silent_disk_io` | Writes file every 0.4s, 0 stdout | ALIVE | **ALIVE** | `0` | 6.14 s | Detected `IO_PROGRESS` |
| `long_silent_child_churn` | Loops `python3 -c pass`, 0 stdout | ALIVE | **ALIVE** | `0` | 6.28 s | Detected `CHILD_CHURN` |
| `long_network_wait` | Local TCP socket waiting silently 6s | ALIVE | **ALIVE** | `0` | 6.16 s | Detected `WAITING_NETWORK` |

- **Shell & hook semantics preservation:** **5/5** test groups in `~/.agent-tooling/cmd-watchdog/accuracy.test.mjs` PASS (preserves quotes, `$ENV`, pipes, heredocs, `stdout`/`stderr` separation, exact exit code `exit 7`, skips `IsDaemon: true`, `nohup`, `CMD_WATCHDOG_DISABLE=1`).
- **Overhead on fast `echo ok` (N = 20, `cmd_watchdog_benchmark.json`):** `direct_p50 = 8.39 ms` vs. `wrapped_p50 = 101.39 ms` (`/proc` sampling runs lazily so fast commands pay zero polling CPU).
- **Real finding on WSL2 kernel 6.18:** Node.js `spawn(..., stdio: ['pipe',...])` creates a socketpair (`unix_stream_read_generic`) rather than `pipe_wait_readable`. Added it to `STDIN_WCHANS` (only applies when the process tree has no `ESTABLISHED`/`SYN_SENT` TCP sockets).

---

### 2. Live M3 Acceptance on Antigravity

- `GetAllPlugins` recognizes `cmd-watchdog` v1.0.0 (`disabled: false`, `hooks: true`, `skills: ["cmd-watchdog"]`).
- Ran a **new conversation** (`70b43768…`, `model: flash`) with 2 commands routed through the plugin's `PreToolUse` `overwrite` (recorded notice `Changed: CommandLine`):
  1. Input prompt (`Confirm [y/N]:`, `CMD_WATCHDOG_STDIN_SEC=3`): auto-killed after **4.27 s** (`silentSec: 3`, `classification: "STUCK_STDIN"`, `leafWchan: "unix_stream_read_generic"`, **`exit 124`**).
  2. Silent **7 s** CPU loop (> `CMD_WATCHDOG_DEADLOCK_SEC=6`): **not killed falsely**, printed `CPU_ALIVE_OK`, **`exit 0`** (7.03 s).
- `~/.agent-tooling/state/cmd-watchdog/events.jsonl` logs metadata only (`cmdBase`, `classification`, `silentSec`, `elapsedSec`, `sockets`, `leafWchan`, `exitCode`) — never raw commands or secrets.
- `verify-ecosystem.mjs --fast`: **`OVERALL: PASS`**. `restore.mjs --check`: **`ok: true`**.

---

### 3. Default Thresholds, Limits & Files

- **Conservative default thresholds** (overridable per command via `CMD_WATCHDOG_*_SEC=...` prefix):
  - `STDIN = 20s` · `DEADLOCK = 60s` · `SLEEP = 120s` · `NETWORK = 180s` · `HARD_CAP = 1800s` (30 minutes).
  - Bypass watchdog for a single intentionally interactive/long-waiting command: add **`CMD_WATCHDOG_DISABLE=1`**.
- **Real limitations to know:**
  - An infinite loop **burning 100% CPU** (or endless I/O spam) counts as "making progress", so it only stops at `HARD_CAP` (30 minutes).
  - On native Windows (no `/proc`), fallback checks output activity & `HARD_CAP` only.
- **Core files:** `~/.agent-tooling/cmd-watchdog/proc-sampler.mjs`, `classifier.mjs`, `watchdog.mjs`, `pretool-hook.mjs`, plugin `cmd-watchdog` (`customization://cmd-watchdog`, WSL + Win), and one-command rollback via `~/.agent-tooling/backups/2026-12-25-cmd-watchdog/restore.mjs` (`--apply`). *(Open a new chat for `cmd-watchdog` to begin wrapping `run_command` automatically.)*

---

## Turn 7 — User (2026-12-25 13:38:12 UTC)

Check all recent Codex changes as well — see whether they have been applied to Antigravity and Cursor yet.

### Antigravity Response

**Conclusion:** **Most core Codex changes from Dec 21–24 HAVE been synced to Antigravity and Cursor** (via `~/.agent-tooling/AGENTS.md`, 5 `rules/*.md` files, and `~/.agent-tooling/shared-skills.md`), **but 4 gaps remain** (specifically: the 5 web skills + 5 `!…` macros only live on Codex Windows, 6 `.codex/skills` entries are not auto-discovered on Cursor, and **Codex WSL** is stale from Nov 16).

*(This morning's Codex session on Dec 25 at 10:18–10:28 only modified the `agent-kit` project repo, not global Codex config; only the system folder `.codex/skills/.system/` auto-updated at 09:14.)*

---

### 1. Audit of Recent Codex Changes (Dec 19 – Dec 25, 2026)

| Date | Codex Change | Antigravity (WSL + Win) | Cursor (Win + WSL) | Notes / Evidence |
|---|---|---|---|---|
| **Dec 19** | 5 web reference skills (`web-landing/form/dashboard/storefront/docs-reference`) + `~/.agent-tooling/codex-web-references.md` (`2,127 B`) | **Not applied** | **Not applied** | Only merged into `~/.codex/AGENTS.md` (`9,098 B`), missing from Antigravity `skills.json` and `shared-skills.md`. |
| **Dec 21** | Windows app performance plan (`~/.agent-tooling/windows-app-performance.md`) | **Applied** | **Applied** | Wired via `~/.agent-tooling/rules/windows-and-desktop.md`. |
| **Dec 22** | 5 shortcut macros (`!loi`, `!kiem`, `!so`, `!do`, `!soat`) in `~/.agent-tooling/codex-macros.md` + 3 skills (`verify-app-flow`, `compare-skill-runs`, `optimize-with-baseline`) | **Partial:** has all 3 skills in `skills.json`, **missing 5 `!…` macros** | **Incomplete:** missing 5 `!…` macros; the 3 skills are only linked in `shared-skills.md`, not inside `.cursor/skills/` | Macros are only generated into `.codex/AGENTS.md` (heading `## Workflow Selection in Codex`). |
| **Dec 24 (08:08–08:37)** | 3 regression items (`M1–M4`, 24-case `tools/codex-regression/check.mjs`, `build-partner` `.jsonl.zst` support) | **Applied (M2)** | **Applied rule/script parts (M2)** | Synced in `~/.agent-tooling/reports/sync-codex-3items-3clients-2026-12-24.md`. *(The note in Codex's `memory_summary.md` saying Anti/Cursor were unintegrated is a stale snapshot before 08:37 on Dec 24.)* |
| **Dec 24 (09:05–21:58)** | Harness + Logistics 5 levers + Closed-loop (`agent-ops.mjs`, `route-hybrid-workflow.mjs`, `auto-regression-loop.mjs`, `telemetry-store.mjs`, Fresh-Context Evaluator, `AGENTS.md` compressed to `2,916 B`) | **Applied (M2)** — `ag_wsl` & `ag_win` include `AGENTS.md` directly (`Dec 24 21:48`) | **Applied (M2)** — `cursor-policy-hook.mjs` points to same source, disabled `railway` (`7/24` MCPs enabled) | `verify-ecosystem.mjs --fast` PASS. *(Could not re-read Cursor SQLite User Rules from WSL due to `ERR_SQLITE_ERROR`.)* |
| **Dec 25 (10:18–10:28)** | `agent-kit` upgrades (evidence-driven optimization flow + `verifyBackup` blocking `SKILL_PARENT_CHANGED` junctions) | Not global config (belongs to `agent-kit` repo) | Not global config | Made no changes under `.agent-tooling` or `.codex/AGENTS.md`. |

---

### 2. Remaining Drift Across the 3 Clients (4 Items to Consider)

1. **5 web skills (`web-*-reference`) + 5 macros (`!loi`, `!kiem`, `!so`, `!do`, `!soat`):** currently run automatically only on **Codex Windows** (`9,098 B`), not yet propagated to Antigravity and Cursor.
2. **6 skills under `.codex/skills/` (`build-partner`, `verify-app-flow`, `compare-skill-runs`, `optimize-with-baseline`, `code-review`, `agent-skill-maintenance`):**
   - **Antigravity (WSL + Win):** auto-discovered directly via `skills.json` (`include_only`).
   - **Cursor:** missing from `.cursor/skills/` (11 separate entries); only visible indirectly when reading `~/.agent-tooling/shared-skills.md` or `rules/*.md`.
3. **Stale Codex WSL:** `~/.codex/AGENTS.md` (WSL) is still `1,086 B` from **Nov 16, 2026**, while the Windows copy `~/.codex/AGENTS.md` is `9,098 B` (**Dec 24, 2026 21:48**).
4. **Reverse drift (Antigravity has it, Codex/Cursor lack it or are still M2):**
   - `cmd-watchdog` (created today, Dec 25) is only attached as an **Antigravity** plugin (not yet wired as hooks for Codex/Cursor).
   - Active MCPs: Codex (`6`: `chrome-devtools`, `codegraph`, `context7`, `cua-driver`, `node_repl`, `playwright`), Cursor (`7`: plus `agentmemory`, `codex-apps`, `github`), AG Win (`agentmemory`, `codegraph`), while **AG WSL** only has `agentmemory` + `chrome-devtools` (`codegraph` not enabled yet).
   - Dec 24–25 syncs for Cursor & Codex Windows are currently verified at **M2** only (no live Windows desktop session opened yet for **M3**).

---

Which of those 4 drift items would you like me to sync next (e.g., propagate the **5 web skills + 5 `!…` macros** to Antigravity/Cursor, update **Codex WSL**, or leave them separate)?

---

## Turn 8 — User (2026-12-25 13:58:11 UTC)

Run all 4 items.

### Antigravity Response (1/3)

Completed all 4 drift items:
- `sync-shared-guidance.mjs --check`: **`sharedSkills: 48, current: true`**.
- `sync-policy.mjs`: synced both Codex Win (`9,306 B`) and Codex WSL (`10,341 B`); confirmed `codex debug prompt-input` loads adapter + core + 5 web refs + 5 macros.
- `verify-ecosystem.mjs --fast`: **`OVERALL: PASS`** (`dups=0`, `ag-wsl-budget≈8788/20000`, `policyHash=true`, `mcp-hygiene=PASS`).
- `RefreshMcpServers` (`codegraph`) on Antigravity WSL returned `{}` (0 errors).

Waiting for `accuracy.test.mjs` (`task-445`) and Fresh-Context Read-Only Evaluator (`413c823b…`) to finish.

### Antigravity Response (2/3)

Fresh-Context Evaluator (`413c823b…`) graded **`OVERALL: PASS` (4/4 items)**. Waiting for `accuracy.test.mjs` (`task-445`) to finish before handoff.

### Antigravity Response (3/3)

**Closed all 4 sync drift items across Codex, Antigravity (WSL + Win), and Cursor.** Fresh-Context Read-Only Evaluator (`413c823b…`) graded **`OVERALL: PASS` (4/4 items)**, `verify-ecosystem.mjs --fast` **`OVERALL: PASS`** (`dups=0`, `bad=0`, `ag-wsl-budget≈8788/20000`), and `accuracy.test.mjs` **6/6 PASS**.

---

### Per-Item Results (4/4)

| # | Synced Item | Primary Files Changed | Evidence Level |
|---|---|---|---|
| **1 & 2** | **5 web skills (`web-*-reference`) + 5 `!…` macros + 11 `.codex/skills/` entries** (no copy/junction into `.agents/skills` or `.cursor/skills` → keeps `dups=0`) | `~/.agent-tooling/antigravity/skills.json.example`, `~/.gemini/config/skills.json` (WSL kept `exclude: ["use-railway"]`, Win synced), `~/.agent-tooling/shared-skills.md` (`43 → 48` skills), `~/.agent-tooling/AGENTS.md` (`3,124 B`, added 1 pointer line), `~/.cursor/rules/shared-codex-skills.mdc` (`alwaysApply: false` for Cursor) | **M2** (`sync-shared-guidance.mjs --check`: `sharedSkills: 48, current: true`; `ref-integrity: PASS`; `ag-wsl-budget`: grew only `+236` tok to `~8,788/20,000`) |
| **3** | **Synced Codex WSL** (from stale `1,086 B` on Nov 16 to full WSL adapter + shared core + 5 web refs + 5 macros) | `~/.agent-tooling/sync-policy.mjs` (updates Win & WSL together, stores `wslRenderedHash` in `state/policy-sync.json`), `~/.codex/AGENTS.md` (WSL `10,341 B`, Win `9,306 B`) | **M3** (2nd `sync-policy.mjs` run returned `changed: false`; `codex debug prompt-input` on WSL confirmed loading `# Adapter WSL`, `# Global Agent Core`, web references, macros, and regression/acceptance sections) |
| **4a** | **Extended `cmd-watchdog` multi-client on WSL** (kept Antigravity plugin intact; *did not enable auto-rewrite on native Windows* because PowerShell syntax differs from bash and lacks `/proc`) | `~/.agent-tooling/cmd-watchdog/pretool-hook.mjs` (added `--client <antigravity\|codex\|claude\|cursor>`), `~/.codex/hooks.json` (WSL), `~/.cursor/hooks.json` (WSL, preserved `live-inbox`) | **M2** (`accuracy.test.mjs`: **6/6 PASS** — maintained TPR `4/4`, FPR `0/4`, `0` orphans, overhead `delta_p50 = +102.44 ms`) |
| **4b** | **Enabled `codegraph` MCP on Antigravity WSL** | `~/.gemini/config/mcp_config.json` (WSL, preserved `agentmemory` + `chrome-devtools`, added `codegraph` via `node.exe` → `npm-shim.js`) | **M3** (JSON-RPC smoke test `codegraph v1.6.2` returned `tools: ['codegraph_explore']`; `RefreshMcpServers` `codegraph` returned `{}` 0 errors) |

---

### Backup & Rollback

- Backed up **16/16 original files** with SHA-256 + recorded `shared-codex-skills.mdc` at `~/.agent-tooling/backups/2026-12-25-sync-4-gaps/manifest.json`.
- `restore.mjs --check`: **`ok: true`**, `missing: []`, `badHash: []`. Restore everything with `node ~/.agent-tooling/backups/2026-12-25-sync-4-gaps/restore.mjs --apply`.
- *Note:* `verify-ecosystem.mjs --fast` emits 1 `[WARN]` on `policy-sync` because `AGENTS.md` is `3,124 B` (> old `2,500 B` warning threshold after adding the `Macros/Web refs` pointer line), but `policyHash=true` and `OVERALL: PASS`. Open a new chat in Cursor/Antigravity/Codex to pick up all updated configs.

---
