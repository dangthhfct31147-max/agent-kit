# Đánh giá harness2 của Google có xứng đáng cài làm skill?

| Trường | Giá trị |
|---|---|
| Client | Codex |
| Thread ID | `01a293fd-ecd3-7671-94ea-12c912c3f744` |
| Ngày | 2026-12-20 |
| Thời gian | 2026-12-20 15:07:01 UTC → 2026-12-20 15:09:13 UTC |
| CWD | `C:\Users\LEGION\Documents\Codex\2026-12-20\harness2-c-a-google-c-x` |
| CLI version / Provider | `0.179.0-alpha.5.1` / `openai` |
| Số file rollout đã gộp | 1 |
| Số lượt User | 1 |
| Số phản hồi chính (`final_answer`) | 1 |
| Commentary trung gian (đã lược) | 2 |
| Tổng bước tool call | 7 |
| Tokens cộng dồn (input / cached / output) | 487,374 / 410,460 / 4,190 |
| Nguồn | `/mnt/c/Users/LEGION/.codex/sessions/2026/12/20/rollout-2026-12-20T22-07-01-01a293fd-ecd3-7671-94ea-12c912c3f744.jsonl` |

---

## Lượt 1 — User (2026-12-20 15:07:06 UTC)

harness2 của google có xứng đáng để được cài làm skill của codex,anti và cursor không?

### Phản hồi Codex

**Chưa đáng cài Harness² nguyên bản làm skill mặc định cho Codex, Antigravity và Cursor.** Phần đáng dùng là cách nó thử và chọn bản sửa skill dựa trên hành vi thực tế. Với bộ công cụ của bạn, mình sẽ bổ sung cách đó vào `self-improvement-loops`, rồi thử trên một skill dùng chung trước.

| Client | Đánh giá |
|---|---|
| **Codex** | Ứng viên tốt nhất nếu muốn thử runner gốc. Google có executor cho Codex, nhưng hướng dẫn upstream dùng Linux và executor chạy với sandbox Codex bị tắt. Phù hợp để thử trong môi trường cô lập. [Hướng dẫn cài đặt](https://github.com/google-research/harness2/blob/main/docs/SETUP.md#codex-executor) |
| **Antigravity** | Dùng được quy trình viết dưới dạng `SKILL.md`. Runner gốc chỉ hỗ trợ OpenCode và Codex. Plugin cộng đồng mình xem có bước `probe` kiểm cú pháp và quy tắc văn bản, nên bước đó chưa đo được agent làm việc tốt hơn hay không. [Repo Google](https://github.com/google-research/harness2) · [Mã plugin cộng đồng](https://github.com/xylaes/antigravity-harness2/blob/main/scripts/harness2_core.py#L102-L146) |
| **Cursor** | Dùng được cùng quy trình `SKILL.md`. Muốn đo chất lượng của Cursor thì chạy mẫu trực tiếp bằng Cursor, vì upstream chưa có executor cho client này. [Tài liệu Cursor](https://cursor.com/changelog/2-4#skills) · [Repo Google](https://github.com/google-research/harness2) |

**Phần đáng lấy là Propose → Probe → Compose.** Khi một skill gây lỗi lặp lại, chạy bản hiện tại để lấy mốc, thử một bản sửa dùng chung và một bản sửa riêng cho dự án trên cùng ca, rồi chỉ ghép những thay đổi có bằng chứng cải thiện. Bộ skill trên máy bạn đã có `harness-engineering` cho phạm vi chỉnh sửa và rollback, `self-improvement-loops` cho kiểm hồi quy trên ca chưa dùng để chỉnh, và `autoresearch` cho vòng lặp theo chỉ số. Một hướng dẫn ngắn trong skill hiện có đủ để thử phần bổ sung này. [Phương pháp trong bài báo](https://arxiv.org/html/2610.14224v1#S2)

Kết quả của Google đủ hấp dẫn để thử. Trên WorkBuddy-Bench, **GLM-5 chạy qua Codex tăng từ 64,4 lên 75,3 điểm** sau một bước cải tiến. Kết quả đó dùng thêm lượt chạy, và bài báo cũng ghi nhận ca bộ chọn ưu tiên đầu ra 55 điểm thay cho đầu ra 95 điểm. Mình đã đối chiếu repo và bộ skill trên đĩa. Hiệu quả với tác vụ của bạn vẫn cần đo trực tiếp. [Bảng 1 và phân tích lỗi](https://arxiv.org/html/2610.14224v1)

**Cách thử hợp lý nhất:** chọn `technical-design-review`, giữ nguyên model, công cụ, quyền và tiêu chí trong từng client, rồi so bản hiện tại với bản sửa trên vài ca mới. Chỉ đồng bộ một bản dùng chung khi bản sửa giảm lỗi lặp lại, qua kiểm hồi quy và có chi phí chạy chấp nhận được.

<oai-mem-citation>
<citation_entries>
MEMORY.md:670-677|note=[uu tien mot nguon skill dung chung cho ba client]
</citation_entries>
<rollout_ids>
01a26523-2972-7883-a2e5-39e4bbcec501
</rollout_ids>
</oai-mem-citation>

---
