# AI Optimization Plan for the kali-ai System

| Field | Value |
|---|---|
| Client | Codex |
| Thread ID | `01a298b2-efb1-79f0-bd35-8f9e56af851a` |
| Date | 2026-12-21 |
| Time Window | 2026-12-21 13:03:13 UTC → 2026-12-21 13:09:01 UTC |
| CWD | `E:\Work\Local\Projects\kali-ai` |
| CLI version / Provider | `0.179.0-alpha.5.1` / `openai` |
| Merged rollout files | 1 |
| User Turns | 1 |
| Primary Responses (`final_answer`) | 1 |
| Intermediate commentary (omitted) | 3 |
| Total Tool Calls | 16 |
| Cumulative tokens (input / cached / output) | 852,671 / 790,927 / 7,570 |
| Source | `/mnt/c/Users/LEGION/.codex/sessions/2026/12/21/rollout-2026-12-21T20-03-13-01a298b2-efb1-79f0-bd35-8f9e56af851a.jsonl` |

---

## Turn 1 — User (2026-12-21 13:05:01 UTC)

Is the system's AI already optimized? Please plan upgrades to make it smarter, and advise whether I should focus on better optimization techniques/skills or upgrade RAM to 48 GB to run [**Qwen3.6-35B-A3B**](https://huggingface.co/HauhauCS/Qwen3.6-35B-A3B-Uncensored-HauhauCS-Aggressive/resolve/main/Qwen3.6-35B-A3B-Uncensored-HauhauCS-Aggressive-Q8_K_P.gguf)

| Q8_K_P | 10.06 | 44 GB |
| ------ | ----- | ----- |

### Codex Response

# Current AI Assessment and Upgrade Plan

**I recommend upgrading RAM to 48 GB if compatibility is confirmed, while also improving software and testing Qwen3.6-35B-A3B at Q5 or Q6 first.** I do not recommend using the 44 GB `Q8_K_P` build as the default model.

The system is already fairly well tuned for inference performance. However, evidence evaluation, catching false conclusions, and handling long documents still have substantial room to improve.

## 1. Current Hardware

I inspected the machine hardware directly.

| Component | Observed Configuration |
|---|---|
| Laptop | Lenovo Legion R7000 AHP10 – 83M0 |
| CPU | AMD Ryzen 7 H 255 |
| GPU | RTX 5060 Laptop 8 GB |
| RAM | 16 GB DDR5-5600, single stick |
| RAM slots | 2 |
| Max capacity per SMBIOS | 48 GB |
| Available RAM during check | ~1.1–1.6 GiB |
| Current model | Gemma 4 26B-A4B IQ4_XS |
| Model size | 12.96 GiB |
| Context | 32,768 tokens |

**RAM is the clearest hardware bottleneck.** Even when the model server was stopped, very little RAM remained free.

Lenovo sells a [32 GB (16 + 16) config in the same line](https://item.lenovo.com.cn/product/1048840.html). Firmware reports 48 GB max, though I did not verify official Lenovo documentation for a `2 x 24 GB` kit on this exact variant.

## 2. Is the Current AI Optimized?

### Performance — fairly good

The system already keeps several worthwhile optimizations:

- Flash Attention.
- Q8-quantized KV cache.
- Hybrid CPU/GPU layer offloading.
- Multi-tier conversation history compression.
- Loop detection.
- Lesson memory and data indexing.
- JSON output validation.

I re-analyzed [the Dec 21, 2026 inference log](E:/Work/Local/Projects/kali-ai/evidence/model-start-20261221-073054.stderr.log).

| Metric | Observed |
|---|---:|
| Median prompt eval speed | 221.23 tok/s |
| Median generation speed | 18.32 tok/s |
| Generation turns counted | 79 |
| Model weights buffer on GPU | 5,393 MiB |
| KV cache on GPU | 499 MiB |
| Compute buffer on GPU | 533 MiB |

These figures come from the saved session log rather than a fresh benchmark run in this turn.

### Reasoning quality — insufficient evidence to declare optimized

[The current benchmark](E:/Work/Local/Projects/kali-ai/evidence/dossier-review-v1-blind.json) reports:

| Metric | Result |
|---|---:|
| Correctly classified | 57/60 |
| Accuracy | 95% |
| Precision on sufficient-evidence label | 90.91% |
| Consistency across two passes | 100% |
| False-positive sufficient-evidence | 2/60 |
| Mock data leaks | 0 |

I verified SHA-256 hashes confirming the current reviewer code and prompt set match that benchmark run.

However, I found three major limits:

- **Dataset is too short.** All 60 dossiers had exactly two evidence snippets; the longest was 401 bytes.
- **Benchmark does not represent the full AI.** [The reviewer](E:/Work/Local/Projects/kali-ai/review-dossier.mjs#L116) calls the model directly with reasoning disabled and a 160-token output cap.
- **Checker does not verify citation semantics.** I tested a mock printer response claiming five pages were printed while citing evidence describing only the printer's color. The system still accepted `supported` and forwarded it for human review.

All four existing reviewer unit tests passed; the extra test revealed a coverage gap.

## 3. Should You Switch to Qwen3.6-35B-A3B?

Qwen3.6-35B-A3B is a solid candidate for reasoning, reading documents, and general coding.

Per the [official Qwen card](https://huggingface.co/Qwen/Qwen3.6-35B-A3B), it is an MoE model with 35B total parameters and ~3B active parameters per forward pass.

Memory still has to hold all model weights.

### Comparing quantizations

I checked actual file sizes on Hugging Face.

| Model | Actual Size | 32 GB RAM | 48 GB RAM |
|---|---:|---|---|
| Current Gemma 4 | 12.96 GiB | Comfortable | Comfortable |
| Qwen3.6 UD-Q4_K_M | 20.61 GiB | Conditional | Good |
| **Qwen3.6 UD-Q5_K_M** | **24.64 GiB** | Tight | **Recommended** |
| Qwen3.6 UD-Q6_K | 27.30 GiB | Very tight | Worth testing |
| Linked `Q8_K_P` | 40.61 GiB | Unsuitable | OOM risk |

Sizes sourced from [Unsloth GGUF](https://huggingface.co/unsloth/Qwen3.6-35B-A3B-GGUF/tree/main) and [the linked Q8_K_P file](https://huggingface.co/HauhauCS/Qwen3.6-35B-A3B-Uncensored-HauhauCS-Aggressive/blob/main/Qwen3.6-35B-A3B-Uncensored-HauhauCS-Aggressive-Q8_K_P.gguf).

Fit ratings are resource estimates, not live Qwen runs on your machine.

### Why 48 GB is still tight for `Q8_K_P`

Assume the GPU holds 5 GiB of weights and Windows plus background apps use 14 GiB.

| Item | Size |
|---|---:|
| Total RAM | 48 GiB |
| Windows & background apps | -14 GiB |
| Remaining weights in RAM | -35.61 GiB |
| **Headroom left** | **-1.61 GiB** |

That omits runtime overhead, caches, and additional apps.

Even cutting background usage to 10 GiB leaves only ~2.39 GiB before overhead.

Also, **10.06 in your table is BPW (bits per weight)**, not 10.06 tok/s or an intelligence score. The [author's model card](https://huggingface.co/HauhauCS/Qwen3.6-35B-A3B-Uncensored-HauhauCS-Aggressive) confirms this.

Modifying a model to reduce refusals does not prove better reasoning accuracy. I prefer evaluating GGUFs converted from Qwen's official base release.

## 4. AI Upgrade Plan

I recommend focusing on reasoning, document verification, and reliability for the local assistant. This plan does not expand automated discovery or exploitation capabilities on live targets.

### Phase 1 — Build a Trustworthy Benchmark

**Highest priority — requires no RAM purchase yet.**

Expand evaluation to 200 independent mock scenarios:

| Category | Cases |
|---|---:|
| Logical reasoning | 40 |
| Long-document comprehension | 40 |
| Contradictory evidence detection | 40 |
| Citation verification | 40 |
| Recognizing missing data | 40 |

Track latency, false conclusions, RAM/VRAM usage, and user correction counts.

Keep a blind holdout set to avoid overfitting.

### Phase 2 — Software & Skill Upgrades

| Upgrade | Purpose | Priority |
|---|---|---|
| Evidence verification | Verify quoted text actually supports the claim | P0 |
| Uncertainty calibration | Detect when evidence is insufficient | P0 |
| Contradiction detection | Flag conflicting facts across documents | P0 |
| Document retrieval | Retrieve the right internal passage | P1 |
| Structured memory | Separate facts, assumptions, and stale notes | P1 |
| Report review | Check internal consistency before export | P1 |

Reuse existing modules first; add new skills only when they demonstrably fix a specific error class.

### Phase 3 — RAM Upgrade

| Option | Assessment |
|---|---|
| Keep 16 GB | Too constrained for current workloads |
| 32 GB (16 + 16) | Economical if staying on Gemma |
| 48 GB (16 + 32) | Reuses existing stick; verify compatibility |
| **48 GB (24 + 24)** | **Preferred if supported and within budget** |

Matched sticks maintain symmetric memory channels, which matters when inference relies heavily on CPU and RAM.

### Phase 4 — Controlled Model Comparison

After upgrading RAM, benchmark current Gemma against Qwen3.6 Q4, Q5, and Q6 on the same offline document set.

Hold prompts, permissions, grading criteria, and 32K context constant. Vary one factor at a time to isolate gains.

**Proposed acceptance thresholds:**

| Metric | Target |
|---|---:|
| Accuracy on new suite | >= 95% |
| Precision on sufficient-evidence label | >= 97% |
| Semantic citation errors | <= 2% |
| Median generation speed | >= 12 tok/s |
| Free RAM under representative load | >= 5 GiB |
| Test data leaks | 0 |
| OOM errors | 0 |

Switch the default model only when gains are clear without materially hurting usability.

## 5. What I Would Choose

| Item | Decision |
|---|---|
| RAM | 48 GB DDR5-5600 if compatible |
| GPU | Keep RTX 5060 8 GB |
| First test model | Qwen3.6-35B-A3B UD-Q5_K_M |
| Higher-quality test model | UD-Q6_K |
| Fallback model | Current Gemma 4 |
| Context | Keep 32K |
| First software investment | Benchmark & evidence verification |
| 44 GB `Q8_K_P` | Skip |

**Conclusion: upgrade both RAM and software.** 48 GB RAM lifts the resource ceiling and widens model options. Stronger evidence verification, contradiction detection, and missing-data calibration are what let you measure whether the AI is actually getting smarter.

This turn completed evaluation and planning without changing code, configs, or downloading models. Live Qwen speed and 48 GB kit compatibility still require verification. The plan was self-reviewed without an independent reviewer.

<oai-mem-citation>
<citation_entries>
MEMORY.md:426-438|note=[Located the existing Kali AI review benchmark and project context]
MEMORY.md:445-450|note=[Identified historical benchmark limits and verified current evidence]
</citation_entries>
<rollout_ids>
01a27ea0-bf4e-7823-9d87-1c2a9474e58f
</rollout_ids>
</oai-mem-citation>

---
