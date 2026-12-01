# Workspace verification | 0.5.0

Executed during packaging on 30 November 2026.

| Check | Result |
|---|---|
| Current personalized engine regression | 12/12 passed (includes full three-customer reconciliation, permission, retry, duplicate/stale callback, STOP and wrong-number cases) |
| Original legacy engine regression | 6/6 passed |
| Model contract scaffold | 24 fictional examples validated structurally; 3 invalid outputs rejected. Deliberately abstaining baseline: 3/24 exact, 24 abstentions and 4 explicit opt-out misses. NOT a deployable model. |
| Workspace inventory | 21 required files and 4 video files present; embedded source ZIP and current PPTX integrity passed |
| MP4 streams and provenance | 1080 × 2160 H.264/AAC on all four, duration 184.9 / 106.8 / 53.0 / 53.5 seconds; exact SHA-256 match to the recovered originals |
| Pitch | Eight slides rendered and visually reviewed; slide overflow check passed |
| Local browser smoke test | Attempted; Chromium policy blocked localhost (`ERR_BLOCKED_BY_ADMINISTRATOR`) before loading the new hub. The new local browser layout and navigation were not re-verified end to end in this environment. Existing walkthroughs and prior evidence are preserved. |
| Production functionality | Not implemented: native Paytm/Android integration, AI weights/inference, authenticated backend, real SMS/push or payments. |

The `current-*-results.txt` files record this run. `prior-evidence/` contains earlier project QA evidence (not re-run as part of this packaging step). Browser checks can be performed locally using README instructions. The four current videos are preserved as originally delivered, not re-rendered. The new workspace hub and responsive entry are convenience additions; the capture-stage app engine/UI are the recovered baseline.
