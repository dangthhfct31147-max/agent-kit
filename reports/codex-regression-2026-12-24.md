# Regression Checks and Codex Acceptance — Dec 24, 2026

Verified on Windows, Node 26.15.1, and Codex CLI 0.180.0-alpha.5.1. Scope is Codex only. No other service configs changed, and no background jobs, memory writes, or transcript saves ran. These configuration directories are not Git checkouts. Private backups and before/after hashes live in [the backup folder](../backups/2026-12-24-codex-regression-0808/).

## Results

- **M3 for history reading.** Compared against local Codex Desktop history metadata for Dec 10–24, 2026 (bounded at 07:40:36 UTC+7, excluding the current chat): the old [helper](../../.codex/skills/build-partner/scripts/session-history.mjs) saw 16 IDs, whereas the updated helper found **31/31 IDs** across 34 files (28 chats containing user messages in range). Reading by ID collected 156 records after technical filtering with zero read errors. Three IDs spanned multiple files; counting only primary filenames previously saw 147 records. The 9 extra records may include timestamp-shifted replays and are not treated as 9 new requests or productivity/defect metrics.
- **M3 for rule loading.** [The Codex-specific source](../codex-macros.md) was generated into `AGENTS.md`. Re-sync returned `changed=false`. In both `ProjectOS` and `aegis_folderflow`, `codex debug prompt-input` piped through [the checker](../tools/check-codex-macros.mjs) confirmed verbatim loading of the new source, all 5 macros, and all 8 comparison checks. Neither project was modified. Model compliance rates on new tasks were not measured.
- **M2 for the 24-case regression suite.** [The checker suite](../tools/codex-regression/README.md) passed 73 catalog tests and 4 CLI contract tests. [Build Partner](../../.codex/skills/build-partner/SKILL.md) passed 20 tests and `quick_validate`, totaling **97 Node tests**. The `history` case accepted real run data and reported level 3; the remaining cases used mock fixtures. Cross-project M4 gains are not yet proven.

## Re-verify After Changing Node, Codex, or Rules

```powershell
$base = 'C:/Users/LEGION/.agent-tooling'
$qa = "$base/tools/codex-regression"
node --test "$qa/contracts/acceptance.test.mjs" "$qa/contracts/scenarios.test.mjs" "C:/Users/LEGION/.codex/skills/build-partner/scripts/session-history.test.mjs"
codex debug prompt-input "Re-check the fixed bug" | node "$base/tools/check-codex-macros.mjs"
```

For future history audits, follow [the scope and filter guide](../../.codex/skills/build-partner/references/history.md). When rolling back, compare against `after.json` and preserve newer edits. Restore source files from `before.json`, rerun `sync-policy.mjs`, and verify a second time. Remove new files only after confirming zero remaining references and matching hashes.
