# Rules: Windows Background Automation, DevTools & Desktop Performance

Open this file when automating Windows desktop apps, recording browser performance traces, or designing Windows apps with notable CPU/GPU/battery impact.

## Background Automation on Windows

- Prefer **MCP Cua Driver** before platform Computer Use for apps inside the configured scope (`C:/Users/LEGION/.agent-tooling/reports/agent-tools-2026-12-11.md`).
- Run in background mode and verify results inside the app. Coordinate with the user before taking foreground focus via Computer Use.
- Use **Chrome DevTools MCP** with an isolated headless Chrome instance for performance traces and deep console/network diagnostics.

## Windows Desktop Apps

- When creating an app or adding flows with significant CPU, GPU, memory, or battery impact, read the Windows app performance plan (`C:/Users/LEGION/.agent-tooling/windows-app-performance.md`) before locking the design.
- Define targets and verification steps for both integrated-GPU-only and discrete/hybrid-GPU machines.
- Use stack-specific skills where applicable (for example `winui-app` for WinUI 3 / Windows App SDK).
