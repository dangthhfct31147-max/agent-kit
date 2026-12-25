# Đánh giá workflow 30 bot chạy qua đêm & kho skill của Lauren Tan

| Trường | Giá trị |
|---|---|
| Client | Codex |
| Thread ID | `01a29c8d-3a40-7761-8528-01a1f66d88f1` |
| Ngày | 2026-12-22 |
| Thời gian | 2026-12-22 07:00:30 UTC → 2026-12-22 07:19:37 UTC |
| CWD | `E:\Work\Local\Projects\kali-ai` |
| CLI version / Provider | `0.179.0` / `openai` |
| Số file rollout đã gộp | 1 |
| Số lượt User | 3 |
| Số phản hồi chính (`final_answer`) | 2 |
| Commentary trung gian (đã lược) | 9 |
| Tổng bước tool call | 36 |
| Tokens cộng dồn (input / cached / output) | 3,167,950 / 3,050,418 / 23,416 |
| Nguồn | `/mnt/c/Users/LEGION/.codex/sessions/2026/12/22/rollout-2026-12-22T14-00-30-01a29c8d-3a40-7761-8528-01a1f66d88f1.jsonl` |

---

## Lượt 1 — User (2026-12-22 07:01:35 UTC)

Lauren Tan đang nổi tiếng vì có thể vừa ngủ vừa làm một cách hiệu suất cao bằng cách giao cho 30 con bot chạy sáng đêm. Liệu điều đó có tốt? Kho skill của cô có đủ tốt để học hỏi không? Liệu các học sinh cấp 3 biết sử dụng agent làm việc với RAG thì có thay thế được cô gái này không? Cô ấy có điều gì mà spacex phải tuyển dụng

### Phản hồi Codex

**Mình đánh giá Lauren Tan thực sự giỏi về kỹ thuật phần mềm, nhưng câu chuyện 30 bot đang khiến nhiều người hiểu sai về năng lực đáng giá nhất của cô.**

Một học sinh cấp 3 có năng lực tốt, biết sử dụng AI Agent, RAG, MCP và xây dựng hệ thống tự động hóa hoàn toàn có thể cạnh tranh với cô ở một số loại công việc. Tuy nhiên, để thay thế toàn bộ vai trò kỹ sư của cô thì khoảng cách vẫn khá lớn.

Sau khi tìm hiểu hồ sơ nghề nghiệp, các buổi phỏng vấn và đọc trực tiếp kho skill của Lauren Tan, mình có những nhận định sau.

## 1. Lauren Tan thực sự có năng lực gì?

Lauren Tan, biệt danh **poteto**, đã có sự nghiệp kỹ thuật đáng kể từ trước khi AI Agent trở nên phổ biến.

| Giai đoạn | Công việc |
|---|---|
| Đại học | Học tài chính tại Monash University, tự học lập trình |
| Netflix | Tech Lead, sau đó quản lý đội ngũ UI Engineering |
| Meta | Tham gia React Core Team, từng quản lý đội React |
| 2024–2025 | Tham gia phát triển và phát hành React Compiler |
| Tháng 3/2026 | Gia nhập Cursor |
| Tháng 5/2026 | Công khai pstack |
| Tháng 8/2026 | Cursor trở thành công ty con của SpaceX |
| Hiện tại | Phát triển Grok Bot tại SpaceX Super Intelligence |

Nguồn từ [React Team](https://react.dev/community/team), [AI Engineer](https://ai.engineer/speakers/lauren-tan), [GitHub của Cursor](https://github.com/cursor/plugins/pull/73) và [hồ sơ thương vụ trên SEC](https://www.sec.gov/Archives/edgar/data/1181412/000162828026056945/spcx-20260814.htm).

### Thành tích kỹ thuật đáng chú ý nhất

Theo [thông báo chính thức React Compiler 1.0](https://react.dev/blog/2025/10/07/react-compiler-1), Lauren là một trong bốn kỹ sư tham gia lần viết lại đầu tiên của kiến trúc React Compiler, chuyển sang biểu diễn trung gian HIR dựa trên Control Flow Graph.

Công việc này liên quan đến:

- Thiết kế trình biên dịch.
- Phân tích tĩnh mã nguồn.
- Phân tích luồng điều khiển.
- Suy luận kiểu dữ liệu.
- Tối ưu hiệu năng mà vẫn bảo toàn hành vi chương trình.

Đây là những vấn đề kỹ thuật khó, đòi hỏi kiến thức sâu về cách chương trình vận hành và cách chứng minh một phép tối ưu là đúng.

**Ngay cả khi bỏ toàn bộ thành tích sử dụng AI Agent, hồ sơ của cô vẫn đủ sức cạnh tranh ở các công ty công nghệ hàng đầu.**

### SpaceX có thực sự tuyển riêng cô ấy?

Có một chi tiết quan trọng mà nhiều bài viết bỏ qua.

Lauren gia nhập Cursor từ tháng 3/2026. Đến ngày 14/8/2026, SpaceX mới hoàn tất thương vụ mua lại Cursor với giá trị vốn chủ sở hữu quy đổi 60 tỷ USD, theo [hồ sơ 8-K của SpaceX](https://www.sec.gov/Archives/edgar/data/1181412/000162828026056945/spcx-20260814.htm).

Vì vậy, chưa có cơ sở để nói SpaceX chủ động săn đón cô vì khả năng điều khiển 30 bot. Cô đã làm việc tại Cursor trước thương vụ này.

---

## 2. Chạy 30 AI Agent xuyên đêm có thực sự hiệu quả?

### Những gì có thể xác minh

Trong các buổi chia sẻ, Lauren cho biết:

- Có tháng cô hoàn thành khoảng 1.000 pull request (PR).
- Có một buổi sáng thức dậy, cô thấy khoảng 20 PR đã được agent tự động gộp vào nhánh chính.
- Cô đã đầu tư hơn 600 PR vào việc tái cấu trúc Grok Bot.
- Cô làm việc tại một phòng nghiên cứu AI có ngân sách token mà chính cô mô tả là không giới hạn.

Nguồn từ [buổi chia sẻ 55 phút của Lauren](https://www.youtube.com/watch?v=EWSUvEyFwjc) và [bản ghi nội dung](https://prepublish.ai/youtube-transcript/EWSUvEyFwjc).

Đặc biệt, trong [buổi hỏi đáp ngày 20/11/2026](https://aipodcast.jasonlin.tech/e/laurentan-mattpalm-2026/), cô cho biết mình có khoảng **12 bot**, từng tạo quá nhiều bot đến mức khó quản lý và sau đó đã gộp bớt chúng lại.

Cô cũng phân biệt bot thường trực với các cloud agent được tạo tạm thời để xử lý công việc.

Vì vậy, con số 30+ agent trong [video đang được lan truyền](https://www.youtube.com/watch?v=6hxp0SpGxz8) không đủ để kết luận rằng cô duy trì 30 bot hoạt động đồng thời suốt ngày đêm.

### Vấn đề lớn nhất là cách đo năng suất

Giả sử có hai kỹ sư.

| Chỉ số giả định | Kỹ sư A | Kỹ sư B |
|---|---:|---:|
| Agent hoạt động | 30 | 3 |
| PR mỗi tháng | 1.000 | 100 |
| Tính năng được người dùng chấp nhận | 15 | 20 |
| Lỗi phát sinh | 45 | 5 |
| Chi phí AI | $10.000 | $500 |
| Thời gian sửa lại | 80 giờ | 10 giờ |

Trong ví dụ này, kỹ sư B có hiệu quả kinh tế và chất lượng tốt hơn rõ rệt.

Đây chỉ là ví dụ minh họa. Mình chưa tìm thấy dữ liệu công khai được kiểm chứng độc lập về tỷ lệ lỗi, chi phí thực tế, tỷ lệ rollback và giá trị sản phẩm tương ứng với hàng nghìn PR của Lauren.

Do đó, **1.000 PR chưa chứng minh được năng suất gấp 10 hay 30 lần một kỹ sư khác.**

### Khi nào chạy agent xuyên đêm đáng tiền?

| Công việc | Mức độ phù hợp |
|---|---|
| Chạy kiểm thử hồi quy | Rất cao |
| Tái hiện các lỗi đã được báo cáo | Rất cao |
| Đo và tối ưu hiệu năng theo chỉ số | Rất cao |
| Refactor có bộ kiểm thử đầy đủ | Cao |
| Thử nghiệm nhiều phương án độc lập | Cao |
| Phát triển tính năng có yêu cầu rõ ràng | Khá cao |
| Thiết kế kiến trúc khi yêu cầu còn mơ hồ | Thấp |
| Tự quyết định hướng phát triển sản phẩm | Thấp |
| Tự động triển khai thay đổi nhạy cảm lên production | Rủi ro cao |

Mình ủng hộ việc tận dụng thời gian ngủ để agent làm việc, với điều kiện có giới hạn chi phí, tiêu chí dừng, khả năng phục hồi và cơ chế kiểm chứng độc lập.

## 3. Kho skill pstack của cô có đáng học không?

**Có. Đây là một trong những bộ skill đáng nghiên cứu về quy trình phát triển phần mềm bằng AI.**

Kho chính thức nằm tại [cursor/plugins/pstack](https://github.com/cursor/plugins/tree/main/pstack).

Mình đã đọc README và một số quy trình quan trọng trong mã nguồn công khai. Phiên bản hiện tại có 22 quy trình được điều phối thông qua `/poteto-mode`.

### Những thành phần đáng học nhất

| Thành phần | Công dụng | Đánh giá cá nhân |
|---|---|---:|
| [Create Verification Skill](https://github.com/cursor/plugins/blob/main/pstack/skills/create-verification-skill/SKILL.md) | Tạo quy trình kiểm chứng riêng cho từng dự án | 10/10 |
| [Eval](https://github.com/cursor/plugins/blob/main/pstack/skills/poteto-mode/playbooks/eval.md) | Đánh giá mù hiệu quả của skill và prompt | 9,5/10 |
| [Bug Fix](https://github.com/cursor/plugins/blob/main/pstack/skills/poteto-mode/playbooks/bug-fix.md) | Tái hiện lỗi, loại trừ giả thuyết, kiểm chứng nguyên nhân | 9,5/10 |
| Hillclimb | Tối ưu một chỉ số qua nhiều vòng thử nghiệm | 9/10 |
| Runtime Forensics | Phân tích CPU, bộ nhớ và hành vi khi chạy | 9/10 |
| [Autopilot Stack](https://github.com/cursor/plugins/blob/main/pstack/skills/poteto-mode/playbooks/autopilot-stack.md) | Tự làm và kiểm tra PR, giữ quyền merge cho con người | 9/10 |
| Arena | Cho nhiều phương án cạnh tranh và đánh giá | 8/10 |
| Poteto Mode | Tự lựa chọn quy trình phù hợp | 8/10 |
| Autopilot Full | Tự động xử lý đến khi merge | 6,5/10 |

Điểm trên là đánh giá của mình về thiết kế và mức độ phù hợp với môi trường cá nhân, chưa phải kết quả benchmark thực nghiệm.

### Điều mình đánh giá cao nhất trong pstack

Ví dụ, bạn yêu cầu agent sửa chức năng lưu thông tin người dùng.

Một agent thông thường có thể thực hiện theo chuỗi sau.

```text
Đọc code
    ↓
Sửa code
    ↓
Build thành công
    ↓
Báo hoàn thành
```

Theo tư duy verification của Lauren, quy trình sẽ gần với:

```text
Mở ứng dụng thật
    ↓
Tái hiện lỗi như người dùng
    ↓
Thu thập bằng chứng và xác định nguyên nhân
    ↓
Sửa code
    ↓
Thao tác lại trên ứng dụng
    ↓
Kiểm tra dữ liệu thực sự được lưu
    ↓
Mở lại ứng dụng và kiểm tra trạng thái
    ↓
Kiểm thử hồi quy
    ↓
Bàn giao bằng chứng
```

Sự khác biệt này quyết định việc bạn có thể yên tâm đi ngủ sau khi giao việc hay không.

### Một tư duy khác rất đáng học

Khi agent liên tục mắc cùng một lỗi, Lauren ưu tiên biến lỗi đó thành một quy tắc mà máy tính có thể kiểm tra.

Ví dụ thực tế được ghi nhận trong [hồ sơ AI Engineer](https://ai.engineer/speakers/lauren-tan), đội của cô thiết lập kiểm tra phụ thuộc trong ứng dụng Electron để ngăn mã thuộc tiến trình chính bị sử dụng sai trong tiến trình hiển thị, vốn có thể khiến giao diện bị chậm.

So sánh hai cách xử lý:

| Cách xử lý | Khả năng ngăn lỗi |
|---|---|
| Thêm một lời nhắc vào AGENTS.md | Agent vẫn có thể quên |
| Viết một skill hướng dẫn | Tốt hơn nhưng phụ thuộc model |
| Viết lint rule | Có thể phát hiện tự động |
| Thiết lập CI từ chối thay đổi sai | Có thể chặn trước khi merge |
| Thiết kế kiến trúc khiến lỗi khó xảy ra | Giảm lỗi ngay từ đầu |

Đây là phần thể hiện kinh nghiệm của một kỹ sư từng làm trình biên dịch và hệ thống phần mềm quy mô lớn.

### Điểm yếu của pstack

- Phụ thuộc khá nhiều vào hệ sinh thái Cursor.
- Một số quy trình sử dụng nhiều model và subagent, dễ phát sinh chi phí lớn.
- Việc dùng nhiều AI để đánh giá lẫn nhau vẫn có thể dẫn đến những sai sót chung.
- Chất lượng phụ thuộc mạnh vào môi trường kiểm thử của dự án.
- Tự động merge có thể khuếch đại hậu quả khi bộ kiểm thử thiếu trường hợp quan trọng.

Ngay cả Lauren cũng nhận định trong [cuộc phỏng vấn với Latent Space, phút 16:45](https://ulisten.ai/channels/latent-space/why-ai-agents-are-turning-into-bots-lauren-tan-matt-palmer_wyM8cSv85hk/transcript) rằng pstack có thể ngày càng nhỏ đi khi model mạnh hơn. Đội của cô vẫn dành nhiều thời gian đọc mã nguồn và suy nghĩ về kiến trúc.

**Đánh giá tổng thể của mình là 8,5/10 về giá trị học hỏi. Mình sẽ không cài nguyên bộ làm mặc định cho mọi dự án.**

---

## 4. Học sinh cấp 3 biết Agent và RAG có thể thay thế Lauren Tan không?

Câu trả lời phụ thuộc vào loại công việc cần thay thế.

### So sánh theo năng lực

Giả sử một học sinh cấp 3 thực sự thành thạo:

- Codex, Claude Code, Cursor.
- RAG, vector database và semantic search.
- MCP, quản lý context và memory.
- Multi-agent orchestration.
- Git, Docker, CI/CD.
- Automated testing và browser automation.

Mình đánh giá khả năng cạnh tranh như sau.

| Nhiệm vụ | Khả năng cạnh tranh với Lauren |
|---|---|
| Xây dựng website thông thường | Cao |
| Phát triển MVP startup | Cao |
| Xây dựng chatbot RAG | Cao |
| Tạo hệ thống agent tự động hóa | Cao |
| Xây dựng kho skill cá nhân | Cao |
| Phát triển ứng dụng full-stack thông thường | Khá cao |
| Chẩn đoán lỗi phức tạp trong hệ thống lớn | Phụ thuộc kinh nghiệm |
| Thiết kế kiến trúc phục vụ hàng triệu người dùng | Khó |
| Xây dựng trình biên dịch như React Compiler | Rất khó |
| Dẫn dắt đội kỹ sư cấp cao | Cần kinh nghiệm thực tế |
| Chịu trách nhiệm dài hạn cho hệ thống production | Cần thành tích đã kiểm chứng |

Đây là nhận định theo yêu cầu kỹ năng của từng nhiệm vụ. Chưa có thử nghiệm trực tiếp giữa Lauren và một nhóm học sinh để xác định kết quả.

### RAG có thể thu hẹp khoảng cách kinh nghiệm đến đâu?

RAG giúp agent truy xuất nhanh:

- Tài liệu kỹ thuật.
- Quyết định kiến trúc trước đây.
- Mã nguồn.
- Báo cáo sự cố.
- Các phương án từng thất bại.
- Kinh nghiệm được ghi thành tài liệu.

Tuy nhiên, người sử dụng vẫn phải biết khi nào tài liệu đã lỗi thời, giả định nào cần kiểm tra và kết quả nào đủ đáng tin.

Ví dụ, cùng nhận được yêu cầu ứng dụng bị chậm sau 30 phút sử dụng.

Một học sinh giỏi RAG có thể tìm ra hàng chục nguyên nhân tiềm năng, từ memory leak, garbage collection đến event listener không được giải phóng.

Một kỹ sư giàu kinh nghiệm có thể thiết kế phép đo để phân biệt các nguyên nhân đó, nhận ra khi profiler gây nhiễu và xác định liệu việc giảm bộ nhớ có vô tình làm tăng CPU hay độ trễ giao diện hay không.

Một học sinh cũng hoàn toàn có thể học được các năng lực này thông qua thực hành.

**Tuổi tác không phải rào cản quyết định. Khả năng tự phát hiện mình đang sai mới là một trong những khác biệt quan trọng nhất.**

## 5. Nếu ai cũng tải được skill của Lauren, lợi thế của cô còn gì?

Theo mình, Lauren có năm lợi thế chính.

### ① Engineering judgment — Khả năng phán đoán kỹ thuật

Biết khi nào nên viết lại, khi nào nên sửa cục bộ, khi nào nên chấp nhận nợ kỹ thuật và khi nào nên loại bỏ hoàn toàn một phương án.

### ② System design — Khả năng thiết kế hệ thống

Cô có thể thay đổi cấu trúc dự án để hàng chục agent cùng làm việc mà giảm thiểu xung đột và sai sót.

### ③ Verification — Khả năng xác định thế nào là đúng

Đây là năng lực mình đánh giá cao nhất trong thời đại AI. Khi chi phí tạo mã nguồn giảm, khả năng xác minh chất lượng trở nên đặc biệt quan trọng.

### ④ Kinh nghiệm quản lý con người

Việc từng quản lý kỹ sư tại Netflix và Meta mang lại cho cô kinh nghiệm phân rã công việc, giao quyền, thiết lập tiêu chuẩn và xử lý bất đồng. Những kỹ năng này cũng hữu ích khi điều phối agent.

### ⑤ Khả năng tạo ra công cụ mới

Lauren vừa là người sử dụng agent, vừa tham gia xây dựng chính sản phẩm agent mà người khác sử dụng.

Cô có khả năng tác động đến tầng công nghệ bên dưới khi công cụ hiện tại chưa đáp ứng được nhu cầu.

---

## 6. So với hệ thống Agent mà bạn đang xây dựng thì sao?

Dựa trên những quy tắc và danh mục skill bạn đang có trong môi trường Codex hiện tại, mình nhận thấy khá nhiều điểm tương đồng.

| Tư duy của Lauren | Hệ thống hiện tại của bạn |
|---|---|
| Verification trước khi hoàn thành | Đã có quy định nghiệm thu bằng bằng chứng |
| Reproduce → Fix → Verify | Đã có |
| Đánh giá mù | Đã có quy trình |
| Kiểm chứng nguồn nghiên cứu | Có `evidence-research` |
| Đánh giá kiến trúc | Có `technical-design-review` |
| Điều phối nhiều agent | Đã có quy định phân công |
| Quản lý bộ nhớ dài hạn | Có AgentMemory và cơ chế bàn giao |
| Phân tích hiệu năng | Có quy trình riêng cho Windows |
| Dùng chung skill giữa nhiều client | Đã có định hướng triển khai |
| Tự động hóa kiểm chứng riêng cho từng ứng dụng | Đáng nghiên cứu sâu hơn |
| Đánh giá thực nghiệm từng skill một cách hệ thống | Đáng đầu tư thêm |
| Tự động chuyển lỗi lặp lại thành kiểm tra CI | Đáng đầu tư thêm |

Đây là so sánh ở mức hướng dẫn và danh mục có trong phiên hiện tại. Mình chưa kiểm thử toàn bộ kho skill của bạn với pstack nên chưa thể kết luận hệ thống nào tốt hơn.

Nếu là mình, mình sẽ chọn lọc ba phần từ pstack để nghiên cứu trước.

1. **Create Verification Skill** — Giúp mỗi dự án có một bộ công cụ tự nghiệm thu riêng.
2. **Eval** — Đo xem thêm một skill có thực sự làm agent tốt hơn hay chỉ làm context dài hơn.
3. **Hillclimb** — Tự cải thiện theo chỉ số đo được, có ngân sách và điều kiện dừng.

Mình sẽ thử nghiệm trên cùng một nhóm nhiệm vụ thực tế, giữ nguyên model, công cụ và quyền hạn, sau đó so sánh tỷ lệ hoàn thành, lỗi bị bỏ sót, chi phí token, thời gian và số lần người dùng phải can thiệp.

## 7. Nếu mình là học sinh cấp 3 muốn vượt qua Lauren Tan

Mình sẽ phân bổ thời gian học theo hướng sau.

| Lĩnh vực | Tỷ trọng đề xuất |
|---|---:|
| Nền tảng khoa học máy tính và lập trình | 25% |
| Kiến trúc phần mềm và hệ thống phân tán | 20% |
| Testing, debugging, profiling và verification | 20% |
| AI Agent, RAG, MCP và orchestration | 15% |
| Xây dựng sản phẩm có người dùng thật | 15% |
| Giao tiếp và quản lý công việc | 5% |

Mình đặc biệt khuyên bạn tránh biến việc sưu tầm skill thành thước đo năng lực.

Một người sở hữu 500 skill vẫn có thể thua người chỉ có 20 skill nhưng hiểu rõ từng công cụ, biết đo hiệu quả và có khả năng sửa chúng khi gặp vấn đề mới.

---

**Kết luận của mình**

Lauren Tan đáng học hỏi ở cách cô chuyển kinh nghiệm kỹ thuật cá nhân thành một hệ thống làm việc có thể tái sử dụng, kiểm chứng và mở rộng.

Một học sinh cấp 3 xuất sắc hoàn toàn có thể vượt cô trong một lĩnh vực cụ thể, thậm chí xây dựng quy trình agent hiệu quả hơn với chi phí thấp hơn. Điều đó cần được chứng minh bằng sản phẩm và kết quả thực tế.

Nếu phải chọn một mục tiêu để theo đuổi, mình sẽ chọn **xây dựng một agent có thể hoàn thành đúng 95 trên 100 nhiệm vụ thực tế với chi phí hợp lý, rồi mới tìm cách nhân rộng lên 30 agent.** Đó cũng là bài học có giá trị nhất mình rút ra từ Lauren.

---

## Lượt 2 — User (2026-12-22 07:11:15 UTC)

Hãy bắt đầu học hỏi Lauren, đồng thời tối ưu lại kho skill, viết macro, agent như codex, anti và cursor tự động sử dụng skill 1 cách tối ưu hơn.

### Phản hồi Codex

*(Không có `final_answer` trong rollout ở lượt này — có thể bị ngắt hoặc chỉ có `commentary`.)*

---

## Lượt 3 — User (2026-12-22 07:13:12 UTC)

<send_user_message_question_reply>
[{"questionItemId":"[\"request_user_input_async\",\"call_0053d121af144aa19d8cfbd25cfac29c\",0]","question":"Quy tắc AGENTS.md của bạn yêu cầu chốt số nhánh trước khi tạo agent. Bạn có muốn mình chạy thêm 3 phiên Codex độc lập, chỉ đọc dữ liệu giả, để kiểm tra việc tự chọn skill không? Các phiên này dùng thêm hạn mức model. Mình vẫn tiếp tục phần cài đặt và kiểm tra cục bộ.","answer":"Có, chạy 3 phiên kiểm thử"}]
</send_user_message_question_reply>

### Phản hồi Codex

**Đã hoàn thành đợt tối ưu đầu tiên cho Codex**, áp dụng những nguyên tắc đáng học nhất từ pstack của Lauren Tan.

## 1. Bổ sung 5 macro tự động

Bạn có thể giao việc bằng tiếng Việt bình thường. Codex sẽ tự chọn skill tương ứng mà không cần bạn nhớ tên.

| Macro | Chức năng | Ví dụ |
|---|---|---|
| `!loi` | Điều tra nguyên nhân lỗi | `!loi Tại sao ứng dụng bị treo?` |
| `!kiem` | Nghiệm thu thực tế | `!kiem Dữ liệu có được lưu sau khi mở lại app không?` |
| `!so` | So sánh skill, prompt | `!so Đánh giá hai phiên bản prompt này` |
| `!do` | Tối ưu theo chỉ số đo được | `!do Giảm 30% mức sử dụng RAM` |
| `!soat` | Review thay đổi mã nguồn | `!soat Kiểm tra những thay đổi từ nhánh main` |

Macro là cách gọi tắt tùy chọn.

## 2. Ba skill mới học hỏi từ Lauren

| Skill | Năng lực |
|---|---|
| [verify-app-flow](C:/Users/LEGION/.codex/skills/verify-app-flow/SKILL.md) | Kiểm tra ứng dụng thực tế, dữ liệu lưu trữ, trạng thái và bằng chứng |
| [compare-skill-runs](C:/Users/LEGION/.codex/skills/compare-skill-runs/SKILL.md) | Đánh giá A/B, chấm mù, phát hiện hồi quy và so sánh chi phí |
| [optimize-with-baseline](C:/Users/LEGION/.codex/skills/optimize-with-baseline/SKILL.md) | Đo trước và sau, thử từng giả thuyết, giữ phương án tốt nhất |

Mình cũng viết script tính toán kết quả so sánh để giảm sự phụ thuộc vào nhận xét chủ quan của AI.

## 3. Kết quả kiểm kê kho skill

| Chỉ số | Trước | Sau |
|---|---:|---:|
| Tệp SKILL.md | 263 | 266 |
| Tên skill riêng biệt | 230 | 233 |
| Skill Codex CLI nhận diện | 182 | 185 |
| Lỗi metadata phát hiện | 0 | 0 |
| Skill cũ bị mất | — | 0 |

Trong 33 nhóm trùng tên, có 18 nhóm giống toàn bộ nội dung và 15 nhóm khác nhau. Mình giữ nguyên chúng để bảo toàn các đường dẫn và phụ thuộc hiện có.

## 4. Kiểm thử thực tế — đạt 3/3

Đã chạy đúng ba phiên Codex độc lập được bạn cho phép, không nhắc tên skill trong đề.

| Tình huống thử nghiệm | Kết quả |
|---|---|
| Ứng dụng báo lưu thành công nhưng mở lại bằng tài khoản khác | ✅ Phát hiện thiếu bằng chứng |
| Prompt mới tiết kiệm 15% token nhưng làm hỏng ca bắt buộc | ✅ Từ chối đổi mặc định |
| Hiệu năng tăng 25% nhưng điều kiện cache khác nhau | ✅ Phát hiện phép so sánh thiếu công bằng |

Cả ba phiên đều tự đọc đúng skill. Script so sánh cũng vượt qua 8 ca kiểm tra.

Mỗi phiên có bốn sự kiện lỗi chưa xác định được nguyên nhân dù hoàn thành thành công. Chưa có đủ dữ liệu để kết luận mức tăng năng suất hoặc tiết kiệm token thực tế.

## 5. Phạm vi triển khai

| Client | Trạng thái |
|---|---|
| Codex | ✅ Đã cài đặt và kiểm thử |
| Cursor | Giữ nguyên |
| Antigravity | Giữ nguyên |

Mình không thể triển khai phần tự động hóa cho hai client còn lại do [điều kiện sử dụng Cursor](https://cursor.com/terms-of-service) và [Antigravity](https://antigravity.google/docs/faq/) yêu cầu người dùng từ đủ 18 tuổi.

Các quyền hiện tại, model, giới hạn chạy dài và quy tắc phân công agent đều được bảo toàn.

**Tài liệu bàn giao**

- [Quy tắc tự động chọn skill](C:/Users/LEGION/.agent-tooling/codex-macros.md)
- [Báo cáo kiểm thử và hướng dẫn sử dụng](C:/Users/LEGION/.agent-tooling/reports/codex-macros-2026-12-22.md)
- [Bản sao khôi phục](C:/Users/LEGION/.agent-tooling/backups/2026-12-22-codex-macros/)

**Ưu tiên tiếp theo mình đề xuất** là xây dựng bộ nghiệm thu riêng cho từng dự án và cơ chế tự phát hiện những lỗi agent thường xuyên lặp lại để chuyển thành kiểm thử tự động. Đây là phần mình đánh giá có giá trị nhất trong phương pháp của Lauren.

<oai-mem-citation>
<citation_entries>
MEMORY.md:860-861|note=[Canonical policy sources and client discovery verification]
MEMORY.md:174-174|note=[Codex-only skill routing and generated policy safeguards]
</citation_entries>
<rollout_ids>
01a26523-2972-7883-a2e5-39e4bbcec501
</rollout_ids>
</oai-mem-citation>

---
