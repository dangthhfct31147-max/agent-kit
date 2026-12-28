---
name: live-inbox
description: Send mid-turn user updates ([APPEND] or [PIVOT]) into active Antigravity, Codex, Claude Code, or Cursor sessions via the bundled steer CLI or Side Pane UI.
license: MIT
---

# Live Inbox (Mid-Turn Steering)

Use the **Live Inbox** Side Pane UI in Antigravity (`open_live_inbox` MCP App) or the bundled zero-dependency CLI to steer active agent runs without restarting the conversation.

## Common Commands

```bash
# List active and recent sessions
node <plugin-root>/extensions/live-inbox/steer.mjs --list

# Append a constraint or follow-up requirement ([APPEND])
node <plugin-root>/extensions/live-inbox/steer.mjs "Add currency field to report.json"

# Redirect an active task mid-turn ([PIVOT])
node <plugin-root>/extensions/live-inbox/steer.mjs --pivot "Stop JSON output; export CSV instead"

# Target a specific client or repository
node <plugin-root>/extensions/live-inbox/steer.mjs --client antigravity --repo . "Follow-up note"

# Watch a live notes file and send each appended save
node <plugin-root>/extensions/live-inbox/steer.mjs --watch-file ./notes-live.md

# Clear pending inbox items
node <plugin-root>/extensions/live-inbox/steer.mjs --clear --repo .
```

## Handling Updates

- **`[APPEND]`**: merge the new constraint without redoing already-correct steps.
- **`[PIVOT]`**: stop the previous direction immediately, clean up conflicting artifacts, then follow the new direction.
