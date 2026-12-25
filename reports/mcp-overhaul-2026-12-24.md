# Khắc phục cửa sổ đen AgentMemory & tối ưu MCP 3 client — 24/12/2026

## 1. Nguyên nhân & cách sửa triệt để cửa sổ đen AgentMemory

- **Nguyên nhân gốc:** `start-daemon.mjs` chạy `iii.exe` ẩn (`detached: true, windowsHide: true`), nhưng `iii.exe` gọi module `iii-exec` trong `iii-config.yaml` để chạy `cmd.exe /c node .../dist/index.mjs` **không gắn cờ `CREATE_NO_WINDOW`**. Windows buộc phải mở cửa sổ console đen ra màn hình. Khi người dùng đóng hoặc nhấn `Ctrl+C` cửa sổ đó, chỉ `node.exe` worker chết còn `iii.exe` vẫn sống ẩn giữ cổng `3111` (trả `404` cho Codex/Cursor).
- **Đã sửa:**
  1. Gỡ khối `iii-exec` khỏi [iii-config.yaml](../agentmemory/iii-config.yaml).
  2. Cập nhật [start-daemon.mjs](../agentmemory/start-daemon.mjs) để tự chờ cổng `49134` rồi spawn trực tiếp **`node.exe .../dist/index.mjs`** với `detached: true, windowsHide: true` (lưu `worker.pid` + `workerPid` trong `engine-state.json`). Thêm xoay vòng log tự động (`MAX_LOG_BYTES = 2 MB`) cho `shared-daemon-stdout.log`, `shared-daemon-stderr.log`, `shared-startup.log`.
  3. Cập nhật [stop-daemon.ps1](../agentmemory/stop-daemon.ps1) hỗ trợ dừng cả worker trực tiếp (`worker.pid` / `workerPid`) lẫn worker legacy qua `cmd.exe`, chuẩn hóa đường dẫn bằng `[IO.Path]::GetFullPath(...)`.
- **Bằng chứng xác minh thực tế trên Windows:**
  - `start-daemon.mjs`: tự dọn `iii.exe` mồ côi (`PID 30788`), xoay log `18,6 MB` xuống `48 KB` (`shared-daemon-stdout.log.1` đã tạo), khởi động `iii.exe` (`PID 27524`) và `node.exe` worker (`PID 12264`).
  - `health.mjs`: **`httpStatus: 200`, `service: "agentmemory"`, `status: "healthy"`, `workerVersion: "0.9.21"`, `stateFileCount: 31`**.
  - Idempotency lần 2: **`{"status":"already-running","port":3111,"ownedRuntime":true}`**.
  - Kiểm tra Win32: `iiiMainWindowHandle = 0`, `workerMainWindowHandle = 0`, **`childCmdOrConhost = 0`** (0 cửa sổ bật ra màn hình).

## 2. Kết quả tối ưu & sửa lỗi MCP trên cả 3 client

| Client | Thay đổi đã áp dụng | Kiểm chứng |
| --- | --- | --- |
| **Antigravity (Windows)** (`C:\Users\LEGION\.gemini\config\mcp_config.json`) | Thay `npx -y @agentmemory/mcp` (secret rỗng) bằng adapter chuẩn `agentmemory/mcp.mjs`; bỏ `--path D:\work\Business_manager` chết khỏi `codegraph`. | Qua `verify-ecosystem.mjs` (`mcp-hygiene`). |
| **Antigravity (WSL)** (`/home/legion/.gemini/config/mcp_config.json`) | Nối `agentmemory` (qua cầu `/mnt/c/Program Files/nodejs/node.exe` → `mcp.mjs`) và `chrome-devtools` (headless isolated qua `node.exe`). | Test stdio JSON-RPC trực tiếp từ WSL: `agentmemory` **8/8 tool**, `chrome-devtools` **37/37 tool**. |
| **Cursor (Windows)** (`C:\Users\LEGION\.cursor\mcp.json`) | Thêm `context7` (remote Streamable HTTP `https://mcp.context7.com/mcp`, 0 tiến trình local) → **8 bật / 16 tắt**. | JSON hợp lệ, `mcp-hygiene` & `cursor-config` PASS. |
| **Codex (Windows)** (`C:\Users\LEGION\.codex\config.toml`) | Đặt `enabled = false` cho `stitch-google` (giữ nguyên URL & header để dễ bật lại) → **6 MCP thủ công bật** + plugin `agentmemory`. | Test stdio JSON-RPC bridge `0.9.40` với daemon `0.9.21`: **8/8 tool OK** (tương thích đầy đủ). |

## 3. Lưu ý & Backup

- **Backup gốc:** `backups/2026-12-24-mcp-overhaul/` (7 file cấu hình + `manifest.json` SHA-256).
- **Nạp cấu hình mới:** Mở phiên/chat mới (hoặc reload MCP) trong **Antigravity WSL, Cursor, và Codex** để các client nhận danh sách MCP mới.
