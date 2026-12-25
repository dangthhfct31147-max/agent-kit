# Rules: Evidence, Reports, ProjectOS, Humanizer & Diagrams

Open this file for multi-source research, analytical report review, writing/editing docs, ProjectOS lookups, diagram generation, or Canva decks.

## Evidence-Based Acceptance

- Lock observable outcomes, scope, test environment, and passing evidence when planning or delegating.
- For multi-source research, use [evidence-research](C:/Users/LEGION/.agents/skills/evidence-research/SKILL.md) and tie every decision-changing claim to its source location, scope, and verification status.
- For bug fixes, reproduce on the affected flow (or state missing reproduction facts), then rerun the same case and related regressions after fixing.
- For exports, UI, or releases, inspect output content and fonts, device/live flows, and the provider users actually hit. Separate live-verified, simulated, and unverified stages.
- When comparing skills, models, or reasoning effort, hold prompts, tools, permissions, and criteria constant; vary one factor and record pass/fail, time, and intervention count.

## Analytical Reports & Review Disagreements — Dec 3, 2026

- For analytical reports stalling across multiple rounds, external scorecards, or agent disagreements, use [analytical-report-review](C:/Users/LEGION/.agents/skills/analytical-report-review/SKILL.md). Anchor remarks to exact versions and check claims against sources and math; model agreement never substitutes for evidence.
- Before a revision round, identify the decision-changing bottleneck and the artifact proving resolution. After two rounds without closing material issues, stop wordsmithing and re-check from original inputs/data. Project round caps span chats, versions, and clients.
- Separate export/hash/arithmetic checks from concurrent validity, controls, and recommendation quality.

## Project Docs (ProjectOS), Writing & Diagrams

- **ProjectOS:** when needing team-authored reports/docs, read [ProjectOS README](E:/Work/Local/Projects/ProjectOS/README.md) then look under `projects/<id>/documents/`. Use root `documents/` for shared docs.
- **Humanizer:** before writing new prose or editing assigned copy across PDFs, web, Word, slides, captions, and UI, read [Humanizer](C:/Users/LEGION/.agents/skills/humanizer/SKILL.md) in embedded mode while preserving tone, facts, citations, terminology, and untouched sections.
- **Published diagrams:** use [Diagram Design](C:/Users/LEGION/.agents/skills/diagram-design/SKILL.md) for branded HTML/SVG exports. Mermaid fits concise diagrams inside technical docs.
- **Canva slides in Codex:** use `canva-presentation` (`C:/Users/LEGION/.codex/skills/canva-presentation/SKILL.md`) when designing, editing, or reviewing Canva decks.

## 24 Regression Cases & M1–M4 Evidence Ladder (3 Clients) — Dec 24, 2026

Applies when fixing product bugs, changing multiple layers, or claiming improvements (do not auto-write tests on pure Q&A/review; never lower `target` after a failure):

1. **Repro + control (`tdd`):** confirm checkout/runtime, write the smallest repro using sanitized/mock data (FAIL on old code) plus a control case that stays PASS.
2. **Fix root cause & rerun:** place tests beside the project suite; update docs/scripts when behavior changes.
3. **Verify by task type:** apps use `verify-app-flow`; optimizations use `optimize-with-baseline`; skill comparisons use `compare-skill-runs`.
4. **Score against 24 catalog cases with `check.mjs`** (`../tools/codex-regression/README.md`):
   - Windows: `node C:/Users/LEGION/.agent-tooling/tools/codex-regression/check.mjs --list`
   - WSL / Antigravity: `node /mnt/c/Users/LEGION/.agent-tooling/tools/codex-regression/check.mjs --list`
   - Pipe JSON `{"cases":[...]}` on stdin; never copy fixture data as evidence.

| Level | Minimum Requirement |
|---|---|
| **M1 implemented** | `change` points to a diff or re-read result |
| **M2 tested** | `test.pass: true` + `test.ref` (command & output) + passing `facts`. Mocks cap at **M2**. |
| **M3 live verified** | `live.kind: "real"`, `live.pass: true`, `live.ref` naming target environment and observed behavior |
| **M4 proven gain** | `metric` with `name`, `before`, `after`, `direction`, `sameConditions: true`, `representative: true`, `ref` + preserved functionality |

## Closing Real Bug Loops & Human Collaboration (`auto-regression-loop.mjs`) — Dec 24, 2026

When git history shows `>= 2` repeated `fix`/`revert` commits on the same module/file within 30 days, or the user asks for revisions `> 2` times on the same task, stop blind trial-and-error and run:

- WSL: `node /mnt/c/Users/LEGION/.agent-tooling/tools/auto-regression-loop.mjs --repo <path> --days 30` (optional `--chat-file <json>` / `--session-history` / `--write-draft <file.md>`).
- Two-way classification (secrets redacted as `[REDACTED]`):
  1. **`agent_regression` (deterministic recurring defect):** maps to one of the 24 `codex-regression` cases and emits a `nodeTestStub` draft (repro + control) plus `check.mjs` payload.
  2. **`human_collaboration_needed` (outside agent determinism or missing inputs):** halts blind retries (`stopBlindRetry: true`) and requests direct human input (e.g., for repeated UI aesthetic feedback, request 1–2 reference screenshots/URLs or offer 2–3 mockups).
  3. **`mixed`:** emits both a regression test draft for the technical defect and concrete questions for missing inputs/decisions.
- **2-tier detection (Dec 24, 2026):** Layer 1 combines repeated `fix`/`revert` commits (`>= 2`), **Git hunk-overlap hotspots** (`>= 3` commits touching the same 15-line region), and repeated dissatisfaction/revision signals in chat. Layer 2 optionally forwards redacted `judgePayload` (<200 tok) through `--judge-cmd "<cmd>"`.

## Fresh-Context Read-Only Evaluator Hard Gate — Dec 24, 2026

When a task creates or modifies **`>= 10` files**, changes **UI**, or prepares a **release**, the plan must include a penultimate step invoking a read-only subagent (`research`) in a clean context, defaulting to **`FAIL`** across 4 checks before committing:
1. Matches scoped files without touching unrelated configs.
2. Actually executed test/verification commands and read their outputs.
3. Zero leaked secrets, private paths, or raw prompt text (especially in telemetry/handoffs).
4. Has a clear rollback path when touching configs or data.
