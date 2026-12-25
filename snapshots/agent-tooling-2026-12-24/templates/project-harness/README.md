# Project Harness tối thiểu (Anthropic Harness + OpenAI Sensors + Ralph Loop)

Mẫu khởi tạo gọn nhẹ (0 dependency) cho repo dự án mới hoặc tác vụ nhiều tính năng chạy dài qua nhiều phiên sạch. Không nhồi quy trình này vào `AGENTS.md` toàn cục.

## Vai trò từng file

| File | Mục đích | Chuẩn tham chiếu |
|---|---|---|
| `AGENTS.md.template` | Hợp đồng repo tối giản (≤ 50 dòng): lệnh build/lint/test/smoke, ranh giới thư mục, quy tắc fail-closed & Evaluator. | ETH Zurich *Evaluating AGENTS.md* (2026) |
| `feature_list.example.json` | Danh sách tính năng dạng JSON, mặc định `"passes": false` và `"evidence": null`. | Anthropic *Effective Harnesses* (11/2025) |
| `scripts/init.sh` | Kiểm tra git branch/status, runtime và chạy smoke check đầu phiên trước khi viết code. | Anthropic *Initializer Agent* |
| `scripts/validate-feature-list.mjs` | Kiểm schema, khóa **fail-closed** (`passes: true` bắt buộc có `evidence`), chống xóa/sửa `verificationCmd` qua `--check-diff`. | Anthropic *Default-FAIL Contracts* (03/2026) |
| `scripts/post-edit-check.mjs` | Sensor tất định sau khi sửa file (chạy lint/typecheck/test có timeout, trả JSON/stderr gọn kiểu hướng dẫn sửa). | OpenAI Codex *Harness Engineering* (2026) |
| `scripts/ralph-runner.sh` | Vòng lặp outer loop gọi mỗi tính năng trong tiến trình mới tinh, có khóa nhánh `main`, tamper guard và 3-strike circuit breaker. | Geoffrey Huntley *Ralph Wiggum Loop* (2026) |

## Cách áp dụng vào một repo mới

```bash
TARGET_REPO=/path/to/your-repo
cp -r /mnt/c/Users/LEGION/.agent-tooling/templates/project-harness/scripts "$TARGET_REPO/"
cp /mnt/c/Users/LEGION/.agent-tooling/templates/project-harness/AGENTS.md.template "$TARGET_REPO/AGENTS.md"
cp /mnt/c/Users/LEGION/.agent-tooling/templates/project-harness/feature_list.example.json "$TARGET_REPO/feature_list.json"
chmod +x "$TARGET_REPO/scripts/init.sh" "$TARGET_REPO/scripts/ralph-runner.sh"
```

Chỉnh lại các lệnh build/lint/test trong `AGENTS.md` và danh sách tính năng thật trong `feature_list.json`.

## Chạy thử & kiểm tra

```bash
# 1. Smoke check đầu phiên
bash scripts/init.sh

# 2. Xem tiến độ feature_list.json (fail-closed)
node scripts/validate-feature-list.mjs feature_list.json --summary

# 3. Sensor sau khi sửa file
node scripts/post-edit-check.mjs --cmd "npm test" -- src/index.js

# 4. Chạy dry-run vòng lặp (an toàn, không gọi agent)
bash scripts/ralph-runner.sh --feature-file feature_list.json --dry-run
```

## Chạy vòng lặp tự trị (tùy chọn, cần đủ 3 khóa an toàn)

1. **Branch riêng (không chạy trực tiếp trên `main`/`master`).**
2. **Sandbox / quyền giới hạn phù hợp + trần vòng lặp (`--max-iters`) + circuit breaker (`--max-consecutive-fails 3`).**
3. **Fresh-Context Evaluator:** truyền `--evaluator-cmd "<lệnh gọi phiên chỉ đọc>"` để một ngữ cảnh sạch kiểm chéo độc lập trước khi tính là hoàn thành.

Ví dụ:

```bash
bash scripts/ralph-runner.sh \
  --feature-file feature_list.json \
  --agent-cmd "your-cli-agent --prompt-file PROMPT.md" \
  --evaluator-cmd "your-readonly-evaluator" \
  --max-iters 5 \
  --max-consecutive-fails 3
```

Mỗi tiến trình agent nhận các biến môi trường: `HARNESS_FEATURE_ID`, `HARNESS_ITERATION`, `HARNESS_FEATURE_FILE`. Agent chỉ được làm **đúng 1 tính năng**, chạy `verificationCmd`, cập nhật `evidence` trong `feature_list.json`, ghi log/commit git rồi thoát.

## Kiểm thử mẫu này

```bash
node --test /mnt/c/Users/LEGION/.agent-tooling/templates/project-harness/scripts/*.test.mjs
```
