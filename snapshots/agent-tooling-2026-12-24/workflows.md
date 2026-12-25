# Task Workflows (On-Demand Index)

Detailed workflow rules are split by task domain under `rules/` so agents load only the relevant file:

- **3-client hybrid routing, subagent delegation, chat handoff, and run limits:** [rules/hybrid-3client-and-handoff.md](rules/hybrid-3client-and-handoff.md)
- **Skill selection and diff review for coding, Python venvs, CodeGraph, and project docs:** [rules/coding-and-python.md](rules/coding-and-python.md)
- **Evidence-based verification, analytical reports, ProjectOS, Humanizer, Diagram Design, and Canva slides:** [rules/evidence-and-reports.md](rules/evidence-and-reports.md)
- **Windows background automation (Cua Driver / DevTools MCP) and desktop app performance:** [rules/windows-and-desktop.md](rules/windows-and-desktop.md)
- **Agent environment audits, skill verification (Context7), and 3-client core sync:** [rules/agent-environment.md](rules/agent-environment.md)

See core invariants in [AGENTS.md](AGENTS.md) and the skill catalog in [shared-skills.md](shared-skills.md).
