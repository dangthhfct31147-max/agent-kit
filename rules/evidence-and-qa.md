# Rules: M1–M4 Evidence Ladder, Regression Loops & Evaluator Gate

Open this file when verifying bug fixes, benchmarking optimizations, diagnosing repeated failures, or preparing a large/UI/release change.

## M1–M4 Evidence Ladder (`tools/codex-regression/check.mjs`)

Set `target` before running and never lower it after a failure. Mocks cap at **M2**.

| Level | Minimum Requirement |
|---|---|
| **M1 implemented** | `change` references a diff or re-read output |
| **M2 tested** | `test.pass: true`, `test.ref` names command & result, case `facts` pass |
| **M3 live verified** | `live.kind: "real"`, `live.pass: true`, `live.ref` names target environment and observed behavior |
| **M4 proven gain** | `metric` with `name`, `before`, `after`, `direction` (`lower`/`higher`), `sameConditions: true`, `representative: true`, `ref` |

Run:
```bash
node tools/codex-regression/check.mjs --list
echo '{"cases":[...]}' | node tools/codex-regression/check.mjs
node tools/codex-regression/check.mjs --stamp path/to/file --quote "exact text" --id r1 --value "val"
```

Optional `receipts` (`kind`: `file`, `cmd`, `calc`, `na`) verify verbatim quotes, expire stale `sha256`/`mtimeMs` proofs (`STALE_RECEIPT`), validate pure arithmetic formulas, and enforce `N/A` (never `0`) for unmeasured metrics (`UNMEASURED_ZERO_FORBIDDEN`).

## Closing Repeated Failure Loops (`tools/auto-regression-loop.mjs`)

When git history shows `>= 2` repeated `fix`/`revert` commits on the same scope/file within 30 days, `>= 3` commits hitting the same 15-line hunk region, or the user asks for revisions `> 2` times, stop blind retries and run:

```bash
node tools/agent-ops.mjs loop --repo . --days 30
```

Two-way classification (with secret redaction):
1. **`agent_regression`:** maps to one of the 24 catalog cases and emits a `nodeTestStub` draft (repro + control) plus a `check.mjs` payload.
2. **`human_collaboration_needed`:** halts blind retries (`stopBlindRetry: true`) and prompts for missing inputs (e.g., reference screenshots/URLs for subjective UI aesthetics, credentials, or ambiguous business rules).
3. **`mixed`:** emits both a technical regression test draft and targeted questions for missing inputs.

## Fresh-Context Read-Only Evaluator Gate

For changes modifying **`>= 10` files**, **UI**, or a **release**, run a read-only evaluator in a clean context before committing. Default verdict is **`FAIL`** until concrete evidence flips each check to `PASS`:

1. Changes stay strictly within scoped files without touching unrelated configs or fixtures.
2. Test and verification commands were actually executed and their outputs inspected.
3. Zero leaked secrets, credentials, or hardcoded private paths.
4. Clear rollback path exists when modifying configs, schemas, or persistent data.
