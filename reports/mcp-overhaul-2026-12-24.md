# Fixing AgentMemory Console Popups & 3-Client MCP Optimization — Dec 24, 2026

## 1. Root Cause & Permanent Fix for AgentMemory Console Popups

- **Root cause:** `start-daemon.mjs` launched `iii.exe` hidden (`detached: true, windowsHide: true`), but `iii.exe` invoked the `iii-exec` module in `iii-config.yaml` to run `cmd.exe /c node .../dist/index.mjs` **without `CREATE_NO_WINDOW`**. Windows therefore popped a visible console window. Closing or pressing `Ctrl+C` in that window killed only the `node.exe` worker while leaving `iii.exe` orphaned on port `3111` (returning `404` to Codex/Cursor).
- **Fixes applied:**
  1. Removed the `iii-exec` block from [iii-config.yaml](../agentmemory/iii-config.yaml).
  2. Updated [start-daemon.mjs](../agentmemory/start-daemon.mjs) to wait for port `49134` and spawn **`node.exe .../dist/index.mjs`** directly with `detached: true, windowsHide: true` (storing `worker.pid` and `workerPid` in `engine-state.json`). Added automatic log rotation (`MAX_LOG_BYTES = 2 MB`) for `shared-daemon-stdout.log`, `shared-daemon-stderr.log`, and `shared-startup.log`.
  3. Updated [stop-daemon.ps1](../agentmemory/stop-daemon.ps1) to stop both direct workers (`worker.pid` / `workerPid`) and legacy `cmd.exe` workers, normalizing paths with `[IO.Path]::GetFullPath(...)`.
- **Live verification on Windows:**
  - `start-daemon.mjs`: cleaned up orphaned `iii.exe` (`PID 30788`), rotated log from `18.6 MB` down to `48 KB` (`shared-daemon-stdout.log.1` created), started `iii.exe` (`PID 27524`) and `node.exe` worker (`PID 12264`).
  - `health.mjs`: **`httpStatus: 200`, `service: "agentmemory"`, `status: "healthy"`, `workerVersion: "0.9.21"`, `stateFileCount: 31`**.
  - Second-run idempotency: **`{"status":"already-running","port":3111,"ownedRuntime":true}`**.
  - Win32 window check: `iiiMainWindowHandle = 0`, `workerMainWindowHandle = 0`, **`childCmdOrConhost = 0`** (zero visible console popups).

## 2. MCP Optimization Results Across All 3 Clients

| Client | Change Applied | Verification |
| --- | --- | --- |
| **Antigravity (Windows)** (`C:\Users\LEGION\.gemini\config\mcp_config.json`) | Replaced `npx -y @agentmemory/mcp` (empty secret) with standard adapter `agentmemory/mcp.mjs`; removed dead `--path D:\work\Business_manager` from `codegraph`. | Passed `verify-ecosystem.mjs` (`mcp-hygiene`). |
| **Antigravity (WSL)** (`/home/legion/.gemini/config/mcp_config.json`) | Connected `agentmemory` (via `/mnt/c/Program Files/nodejs/node.exe` → `mcp.mjs`) and `chrome-devtools` (headless isolated via `node.exe`). | Live stdio JSON-RPC test from WSL: `agentmemory` **8/8 tools**, `chrome-devtools` **37/37 tools**. |
| **Cursor (Windows)** (`C:\Users\LEGION\.cursor\mcp.json`) | Added `context7` (remote Streamable HTTP `https://mcp.context7.com/mcp`, 0 local processes) → **8 enabled / 16 disabled**. | Valid JSON; `mcp-hygiene` & `cursor-config` PASS. |
| **Codex (Windows)** (`C:\Users\LEGION\.codex\config.toml`) | Set `enabled = false` for `stitch-google` (kept URL & headers for easy re-enable) → **6 manual MCPs enabled** + `agentmemory` plugin. | Live stdio JSON-RPC bridge `0.9.40` against daemon `0.9.21`: **8/8 tools OK** (fully compatible). |

## 3. Notes & Backup

- **Original backup:** `backups/2026-12-24-mcp-overhaul/` (7 config files + SHA-256 `manifest.json`).
- **Reloading configs:** Open a new chat/session (or reload MCP servers) in **Antigravity WSL, Cursor, and Codex** to pick up the updated MCP lists.
