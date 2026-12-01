# On-device AI | Development environment

## Proposed architecture, not an implemented model

A tiny specialist extracts an intent and amount/date text. A deterministic validator and the authoritative ledger own arithmetic, scheduling, consent, payment matching, approvals and state. Use cached read-only account data with last-sync timestamp on-device. Backend processes incoming replies and scheduled tasks even when merchant is offline. No model has been trained, downloaded, benchmarked or integrated in the current concept.

| Candidate | Prior artifact size estimate | Role / runtime |
|---|---:|---|
| FunctionGemma 270M | ~289 MB | Task-specific fine-tuning; LiteRT-LM Android candidate |
| Qwen3.5-0.8B Q4 GGUF | ~563 MB | Multilingual comparison; llama.cpp |
| Compact classifier + extraction | Target <100 MB, unmeasured | Alternative if download/device constraints demand it |

These are previously shortlisted artifact sizes, not total installed size or RAM; reverify exact artifacts, terms/license, runtime compatibility and hardware coverage. FunctionGemma is specialized function calling, not a conversational chatbot. Optional model download on feature enablement, device capability check, offline structured controls/server fallback, signed/hash-verified model assets, bounded context/output. No weights included.

## Run the starter evaluation

`npm run test:ai` or `python3 evaluate.py` from this directory. This validates the output contract and scores a deliberately abstaining baseline plus a gold-record integrity check on the fictional seed examples. It is not an inference benchmark and does not claim accuracy. Implement an adapter with `interpret(message, actor, context) -> dict` returning the contract and point the evaluator to it with `--adapter path/to/module.py`. Model outputs must not be applied directly to ledger actions. Test both model-generated and adversarial outputs. The seed corpus is not adequate for training or a meaningful held-out evaluation; create disjoint train/dev/test sets, review annotations with fluent speakers, remove near duplicates, and freeze a held-out set before training.

## Dataset and evaluation gates

Collect consented/de-identified or synthetic, realistic Hindi (Devanagari/Roman), Hinglish, Marathi and English; amount words, dates, negation, multi-intent, typo, dialect, ambiguous references, prompt injection and unsafe requests. Keep labels separate from raw messages and do not train from real conversations without authorization. Measure exact intent, amount/date extraction, clarification coverage, and false actions; separately require zero observed unauthorized ledger mutations and missed explicit opt-outs in a representative safety suite (not proof of zero risk in deployment). Proposed initial quality targets after benchmark design: ≥95% intent accuracy on clear requests and ≥98% exact extraction on correctly identified amounts/dates; evaluate per language, avoid conflating abstention with correctness. Set actual thresholds with product and risk owners.

## Device benchmark protocol

Budget and midrange Android phones, representative iPhone; measure cold load p50/p95, warm inference p50/p95, peak total app RSS/PSS, download and disk footprint, battery and thermal behavior, repeated 50-turn sessions, background/foreground transitions and low-memory fallback. Track exact device, OS, runtime/model artifact SHA256, quantization, context, prompt, warmups and repetitions. `benchmark-template.csv` captures fields. Set go/no-go limits with actual Paytm app constraints before selection; do not use parameter count as RAM estimate.

## Sources for future verification

- https://gemma.ai/models/functiongemma/model-card/
- https://developers.google.com/edge/litert-lm/overview
- https://huggingface.co/Qwen/Qwen3.5-0.8B
- https://huggingface.co/ggml-org/Qwen3.5-0.8B-GGUF
- https://github.com/ggml-org/llama.cpp
- https://developer.android.com/google/play/on-device-ai

These are prior reference starting points, not a newly verified compatibility matrix. The Android project/runtime installation is a next milestone after selecting and validating a model.
