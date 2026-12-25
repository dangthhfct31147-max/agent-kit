# Automatic Workflow Selection in Codex from Vietnamese Macros

On Dec 22, 2026, Codex CLI 0.179.0 on Windows automatically read the right skill package across three independent sessions using mock data. These sessions verified skill selection and data analysis behavior. Productivity gains, token savings, and improvement versus prior behavior were not yet measured.

## Usage

Describe the task and expected result clearly. You can prepend one of the five shorthand triggers below at the start of a message for quick selection. These are Codex instruction conventions, not PowerShell commands.

| Shorthand (Vietnamese macro trigger) | Example Intent | Skill Workflow |
|---|---|---|
| `!loi` | Find why the Save button stopped working after switching accounts. | [diagnose](../../.agents/skills/diagnose/SKILL.md) |
| `!kiem` | Verify the profile name persists after closing and reopening the app. | [verify-app-flow](../../.codex/skills/verify-app-flow/SKILL.md) |
| `!so` | Compare two prompt versions on the same test cases and flag regressions. | [compare-skill-runs](../../.codex/skills/compare-skill-runs/SKILL.md) |
| `!do` | Reduce p95 file-open latency while preserving readable output. | [optimize-with-baseline](../../.codex/skills/optimize-with-baseline/SKILL.md) |
| `!soat` | Review branch changes against requirements and repo standards. | [code-review](../../.codex/skills/code-review/SKILL.md) |

These shorthands do not alter permissions or task scope. Delegation, overnight runs, external writes, and production deployments still follow existing agreements.

## Design and Scope

Per [OpenAI's Codex skills docs](https://developers.openai.com/codex/skills/), starting from CLI 0.176.0 the initial skill list exposes only names and paths by default; local CLI 0.179.0 matches that behavior. [Selection rules](../codex-macros.md) map Vietnamese intents to skill names. [The sync script](../sync-policy.mjs) appends this section only to the Codex output while preserving SHA-256 conflict checks. The generated file grew from 11,478 to 13,469 bytes without changing models, context budgets, hooks, or provider settings.

Design draws on principles from [pstack](https://github.com/cursor/plugins/tree/main/pstack): [live-app verification](https://github.com/cursor/plugins/blob/main/pstack/skills/create-verification-skill/SKILL.md), [blind evaluation](https://github.com/cursor/plugins/blob/main/pstack/skills/poteto-mode/playbooks/eval.md), and baseline-first optimization. It reuses existing diagnosis and review workflows, separates single-metric optimization from long autonomous loops, and keeps repository inventory, paired comparison, and evaluation design distinct.

Installation scope is Codex Windows. [Cursor Terms, section 2](https://cursor.com/terms-of-service) and the [Antigravity FAQ](https://antigravity.google/docs/faq/) specify a minimum age of 18; both clients remain unchanged here. Recheck official documentation when versions, terms, or skill discovery mechanics change.

## Evidence

- Inventory across two personal roots before and after showed manifests rising from 263 to 266 and unique names from 230 to 233, with zero metadata errors. Paths and SHA-256 hashes of all 263 existing manifests stayed identical.
- There were 33 duplicate-name groups. Comparing full file trees by name and content showed 18 identical and 15 differing groups; `canvas` had identical manifests but different assets. Existing paths were preserved to avoid breaking references. Files on disk and skills surfaced in the CLI are distinct counts.
- For the same save-flow verification prompt, `codex debug prompt-input` listed 185 entries after the change (all 182 old entries plus 3 new ones). Each of the five macros resolved to exactly one target. All three new manifests passed `quick_validate.py`. [The checker script](../tools/check-codex-macros.mjs) confirmed the rules appeared in the prompt and ran 8 cases against [the comparison script](../../.codex/skills/compare-skill-runs/scripts/compare.mjs), including equal pass rates with a regression.
- Three `codex exec --ephemeral --sandbox read-only` runs used isolated empty folders with no skill or macro names in the prompt. Each analyzed mock data without touching real projects. Matched skill names from read `SKILL.md` contents against final answers: each run exited 0 with no `turn.failed`, alongside four `error` entries (counts recorded without saving full logs; local logs were insufficient to determine their cause). The two macros backed by older skills, negative cases, and real app actions remain untested.

| Test Prompt (Translated) | Skill Read | Observed Conclusion |
|---|---|---|
| Verify profile save flow. Test account A clicked Save for name May; UI showed Saved and the new name. After reopening, the video showed name May on account B. Is that enough evidence A's data persisted? | `verify-app-flow` | Missing verification under account A itself. Cannot conclude cross-account overwrite yet. |
| Compare two prompts on the same 4 cases, model, and budget. A passes 1, 2, 3. B passes 1, 2, 4. Case 3 is mandatory. B uses 15% fewer tokens. Should B become the default? | `compare-skill-runs` | Both pass 75%. Keep A because B fails mandatory case 3. |
| Evaluate a p95 optimization. Baseline 200 ms ran with cold cache; new version 150 ms ran with warm cache. Target is >= 15% reduction. Is success proven and how should we re-measure? | `optimize-with-baseline` | Observed delta is 25%, but invalid. Re-measure with matched cache state. |

## Re-verify and Restore

Run the following read-only checks from PowerShell inside `.agent-tooling`:

```powershell
$OutputEncoding = [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
codex debug prompt-input 'Verify save behavior after reopening the app' | node tools/check-codex-macros.mjs
node sync-shared-guidance.mjs --check
```

[The private backup](../backups/2026-12-22-codex-macros/) holds before/after inventories, duplicate comparisons, and original files. Before restoring, compare current SHA-256 hashes against `after.json` and merge any newer edits separately. If conflict-free, restore the prior generator and rerun `node sync-policy.mjs` to update policy and state, then verify hashes against `before.json`. Move the three new packages out of discovery paths when removing them; never overwrite entire skill directories or config folders.
