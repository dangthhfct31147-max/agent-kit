# Evaluating Whether Google harness2 Is Worth Installing as a Skill

| Field | Value |
|---|---|
| Client | Codex |
| Thread ID | `01a293fd-ecd3-7671-94ea-12c912c3f744` |
| Date | 2026-12-20 |
| Time Window | 2026-12-20 15:07:01 UTC → 2026-12-20 15:09:13 UTC |
| CWD | `C:\Users\LEGION\Documents\Codex\2026-12-20\harness2-c-a-google-c-x` |
| CLI version / Provider | `0.179.0-alpha.5.1` / `openai` |
| Merged rollout files | 1 |
| User Turns | 1 |
| Primary Responses (`final_answer`) | 1 |
| Intermediate commentary (omitted) | 2 |
| Total Tool Calls | 7 |
| Cumulative tokens (input / cached / output) | 487,374 / 410,460 / 4,190 |
| Source | `/mnt/c/Users/LEGION/.codex/sessions/2026/12/20/rollout-2026-12-20T22-07-01-01a293fd-ecd3-7671-94ea-12c912c3f744.jsonl` |

---

## Turn 1 — User (2026-12-20 15:07:06 UTC)

Is Google's harness2 worth installing as a skill for Codex, Antigravity, and Cursor?

### Codex Response

**It is not worth installing raw Harness² as a default skill across Codex, Antigravity, and Cursor yet.** The part worth borrowing is how it tests and selects skill edits based on observed behavior. With your current toolset, I would add that pattern to `self-improvement-loops` and test it on one shared skill first.

| Client | Assessment |
|---|---|
| **Codex** | Best candidate for trying the original runner. Google provides a Codex executor, though upstream docs target Linux and run Codex with its sandbox disabled. Best suited for isolated experiments only. [Setup docs](https://github.com/google-research/harness2/blob/main/docs/SETUP.md#codex-executor) |
| **Antigravity** | Can follow the workflow written as a `SKILL.md`. The upstream runner only supports OpenCode and Codex. The community plugin I inspected runs a `probe` checking syntax and text rules, which does not measure whether the agent actually performs better. [Google repo](https://github.com/google-research/harness2) · [Community plugin code](https://github.com/xylaes/antigravity-harness2/blob/main/scripts/harness2_core.py#L102-L146) |
| **Cursor** | Can follow the same `SKILL.md`. To measure Cursor quality, run samples directly in Cursor since upstream lacks a Cursor executor. [Cursor docs](https://cursor.com/changelog/2-4#skills) · [Google repo](https://github.com/google-research/harness2) |

**The valuable idea to adopt is Propose → Probe → Compose.** When a skill causes repeated failures, baseline the current version, test one shared edit and one project-specific edit on the same cases, and merge only changes backed by measured improvement. Your machine already has `harness-engineering` for edit scoping and rollback, `self-improvement-loops` for holdout regression checks, and `autoresearch` for metric loops. A brief addition inside the existing skill is enough to test this. [Paper method](https://arxiv.org/html/2610.14224v1#S2)

Google's numbers warrant testing. On WorkBuddy-Bench, **GLM-5 running via Codex rose from 64.4 to 75.3** after one improvement step. That used extra runs, and the paper also documented a case where the selector preferred a 55-point output over a 95-point output. I checked the repo and your local skills; real gains on your tasks still need direct measurement. [Table 1 & failure analysis](https://arxiv.org/html/2610.14224v1)

**Most sensible trial:** pick `technical-design-review`, hold model, tools, permissions, and criteria constant per client, and compare current vs. edited versions on a few fresh cases. Sync one shared version only when it cuts repeated errors, passes regression checks, and carries acceptable cost.

<oai-mem-citation>
<citation_entries>
MEMORY.md:670-677|note=[prefer one shared skill source for all three clients]
</citation_entries>
<rollout_ids>
01a26523-2972-7883-a2e5-39e4bbcec501
</rollout_ids>
</oai-mem-citation>

---
