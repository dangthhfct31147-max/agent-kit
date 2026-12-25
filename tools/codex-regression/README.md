# Regression Verification in Codex

Applies when fixing product code. The goal is for the next test run to catch old bugs even without prior chat history. Each repository owns its own tests and commands; this catalog supplies reusable acceptance conditions.

## From Bug to Project Test

1. Confirm checkout, running build, action, expected outcome, and assigned scope. Read the nearest tests. Lock target level and mandatory conditions first; do not edit on review-only requests.
2. Use `tdd` for the smallest repro using mock or sanitized data. Run on the old code and confirm it fails for the right reason. Add a nearby control case that must keep passing. If not reproducible, state what is missing without fabricating results.
3. Fix the root cause inside scope. Rerun repro, control, and related suites. Place tests alongside existing tests so standard commands run them automatically. Sync docs and scripts when behavior changes.
4. Use `verify-app-flow` for apps, `optimize-with-baseline` for optimizations, and `compare-skill-runs` for skill comparisons.
5. Cross-check evidence using the CLI below. Report each target, achieved level, command, and limitations. Never auto-edit skill stores, save conversations, create schedules, or alter global settings.

## Selecting Cases

- Source, runtime, and integration: `workspace`, `runtime`, `scope`, `reuse`, `contract`, `config`.
- Bug fixes and handoff: `regression`, `docs`, `handoff`, `history`, `routing`, `benchmark`.
- Data and permissions: `privacy`, `restore`, `permissions`, `identity`, `retry`, `path`.
- User experience: `persist`, `media`, `offline`, `layout`, `export`, `failure`.

See [case conditions](catalog.mjs) and sample scenarios. Pick relevant cases before running. For cases outside this catalog, project tests remain authoritative. Never copy sample fixture data as real evidence.

## Four Evidence Levels

| Level | When Required | Cumulative Evidence |
|---|---|---|
| M1 implemented | Code/doc edits | `change` points to a diff or re-read output |
| M2 tested | Code fixes | `test.pass` is true, `test.ref` names command and result, case `facts` pass |
| M3 live verified | User flows, integrations, installed builds | `live.kind` is `real`, `live.pass` is true, `live.ref` names target and observed result |
| M4 proven gain | Improvement claims | Add `metric` with `name`, `before`, `after`, `direction` (`lower`/`higher`), `sameConditions: true`, `representative: true`, and `ref`. Check functional preservation separately. |

Set `target` from the request and never lower it after a failure. Mock runs use `kind: "mock"` and cap at M2. Record `pass: false` when run and failed; omit fields when not run. Any mandatory failure blocks the group.

## Receipt Verification, Staleness Expiry & `N/A` Rule

Payloads may optionally include `receipts` (top-level `payload.receipts` and/or per-case `case.evidence.receipts`) so reported numbers and claims point to verifiable, fresh evidence:

- `kind: "file"`: requires `path` and exact verbatim `quote`. Optional `sha256` and `mtimeMs` expire the receipt (`STALE_RECEIPT`) whenever the source file changes.
- `kind: "cmd"`: requires `command`, `logPath`, and exact verbatim `quote` inside `logPath` (plus optional `sha256` freshness check).
- `kind: "calc"`: requires a pure arithmetic `formula` (`+`, `-`, `*`, `/`, parentheses — no `eval`), non-empty `inputs` receipt IDs, and matching numeric `value`.
- `kind: "na"`: requires `reason` and enforces `value: "N/A"`. Reporting `0` for an unmeasured/not-run/crashed metric fails with `UNMEASURED_ZERO_FORBIDDEN`.

Generate a stamped file receipt directly:

```bash
node tools/codex-regression/check.mjs --stamp README.md --quote "0 Dependencies" --id r1 --value "0"
```

## Commands

Run from PowerShell or bash using the repo-relative path:

```bash
node tools/codex-regression/check.mjs --list
```

The mock example below must stop at M2 and exit `1` because it was not verified on a live app:

```bash
echo '{"cases":[{"id":"media","target":3,"facts":{"playedMs":3000,"seek":true},"evidence":{"change":"diff video","test":{"pass":true,"ref":"fixture media"},"live":{"kind":"mock","pass":true,"ref":"simulator"}}}]}' | node tools/codex-regression/check.mjs
```

The tool reads JSON from stdin without executing input or storing profiles. It checks consistency only; the caller remains responsible for verifying real outputs and references.
