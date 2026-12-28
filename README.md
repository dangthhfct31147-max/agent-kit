# Live Inbox (Mid-Turn Steering)

Send mid-turn updates (`[APPEND]` or `[PIVOT]`) into active Antigravity agent sessions using an interactive **Side Pane UI (MCP App)** or the bundled zero-dependency CLI.

## Requirements

- Node.js >= 20 (zero external dependencies, 100% local offline state under `~/.agent-kit/state/live-inbox/`).

## Quick Start

1. Click **`+`** on the right Side Pane and choose **Live Inbox** (or open it from the left sidebar).
2. Choose **Append** (merge a constraint without redoing finished work) or **Pivot** (stop the previous direction and clean up conflicting artifacts).
3. Press **`Enter`** to send (`Shift+Enter` for newline, `Alt+P` to toggle Append/Pivot).

## CLI Usage

```bash
node ./extensions/live-inbox/steer.mjs --list
node ./extensions/live-inbox/steer.mjs "Add currency field to report.json"
node ./extensions/live-inbox/steer.mjs --pivot "Stop JSON output; export CSV instead"
```

## Privacy & License

All messages and session states stay locally on your machine with zero network calls or telemetry. MIT License — https://github.com/dangthhfct31147-max/agent-kit/tree/antigravity-live-inbox
