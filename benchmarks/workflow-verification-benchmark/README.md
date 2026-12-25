# Workflow Verification Benchmark

Bộ kiểm chứng thực nghiệm tái lập được (thuần Node.js v24 built-in, không dependency ngoài) để so sánh:

1. **Micro-folder (2 file/folder) + Scoped RAG + Sequential Context Reset + Changelog/Memory (`Seq-Reset`)**
2. **Subagent song song** — gồm cả hai biến thể:
   - `Subagent (Loose / No-Contract)`
   - `Subagent (Contract-First + DAG)`
3. **Baseline `Single-Context (No Reset)`** và khảo sát độ mịn thư mục (`2`, `4`, `8`, `16` files/folder).

## Cấu trúc thư mục

- `webapp-micro/`: Ứng dụng Mini Storefront & Cart Checkout chia 8 folder × 2 file code + `rag-skill.md` + `GLOBAL_RULES.md` + `contracts/contracts.mjs` + `CHANGELOG_COMPACT.md` + `MEMORY_NOTES.md` + `CHANGELOG_DETAILED.md`.
- `webapp-cohesive/`: Cùng chức năng 100%, gom thành 3 module gắn kết (`01-commerce-core`, `02-auth-session`, `03-storefront-ui`).
- `tests/webapp.test.mjs`: Bộ unit & integration test chạy chung cho cả hai phiên bản.
- `experiments/exp1-codebase-metrics.mjs`: Đo token thật (BPE-like regex + `chars/4`), đồ thị static `import`, DAG depth, và BM25 Scoped RAG (`Recall@3`, `Precision@3`) trên 12 truy vấn thật.
- `experiments/exp2-fault-injection.mjs`: Thực thi thật 6 lỗi tích hợp chéo (`F1..F6`) để đo unit pass, integration fail, lỗi im lặng, mức độ đủ thông tin của compact/detailed changelog, và hiệu quả chặn của `contracts/contracts.mjs`.
- `experiments/exp3-scale-and-granularity.mjs`: Mô hình hiệu chuẩn từ số liệu thực đo của Exp1 & Exp2 để quét quy mô `N ∈ {4, 8, 16, 32, 64}`, độ mịn folder (64 files cố định), và độ nhạy tham số.
- `run-all.mjs`: Chạy toàn bộ test + 3 thí nghiệm, kiểm tra sanity, xuất `results/report.json` và `results/summary.md`.

## Cách chạy

```bash
node --test tests/webapp.test.mjs && node run-all.mjs
```

## Giới hạn phương pháp

- **Exp1** và **Exp2** là đo trực tiếp trên mã nguồn và thực thi test thật.
- **Exp3** là mô hình toán học hiệu chuẩn từ hằng số của Exp1/Exp2 (không tự ý gọi live multi-LLM subagent runs để tránh tốn token ngoài ý muốn).
