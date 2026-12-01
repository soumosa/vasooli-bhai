# Development roadmap | Sequenced gates

No delivery dates or individual owners have been assigned. Use this as the backlog for a coordinated Paytm product/engineering review. Status refers to concept, not production completion.

| Milestone | Status | Deliverables and exit gate |
|---|---|---|
| M0 Original ledger | Complete concept | Offline ledger, full/split, original source preserved |
| M1 Role walkthrough | Complete concept | Merchant/customer/operations, six historical scenarios |
| M2 Mobile app concept | Complete concept | Paytm app shell, notifications/SMS, approval and financial log |
| M3 Personalised showcase | Complete concept | Four Android videos, distinct wallpapers, ₹2,700 reconciliation, evidence |
| M4 Local workspace handoff | Complete package | Recovered v3 source, runnable hub, docs, tests, video and deck |
| M5 Model preparation | Proposed next | Agree intent contract, annotated multilingual dataset, held-out safety cases, exact runtime artifacts |
| M6 Android inference spike | Proposed | Device benchmark, memory/latency/thermal/download criteria, fallback; choose model after evidence |
| M7 Authenticated ledger | Proposed | Multi-tenant API/database, roles, event and receipt, offline sync, audit/recovery |
| M8 Messaging and scheduler sandbox | Proposed | Approved sender/permission, durable inbox, jobs, delivery failures, secure response link and suppression |
| M9 Paytm payment sandbox | Proposed | Matching signatures/callbacks, idempotency, reversals/refunds, reconciliation and exception queue |
| M10 Pilot readiness | Proposed | Native E2E, accessibility/security/privacy, provider and product approvals, support and monitoring, consented limited pilot |

## Open decision register

- Maximum model download and supported device floor; native runtime/OS support; exact model license and distribution terms.
- Merchant approval thresholds and allowed automatic actions; upfront split rule and promise time range configurable or fixed; cumulative reminder attempts and quiet hours.
- Paytm customer linkage, sender identity, consent capture, SMS route/link auth, eligibility and message template review.
- Staff roles and accounting policy, refunds/reversals, retention/deletion/access export; shared storage and audit retention.
- Pilot cohort and metrics baselines, complaint/escalation SLA, incident rollback, release ownership and resourcing.

## Next sprint candidate (not scheduled)

Freeze source checksum and verify demo. Extend seed corpus and label definitions; write native Android text-in/JSON-out harness only after runtime/license review. Benchmark both candidates with identical prompts and device profiles. In parallel design API idempotency and customer permission/outbox policy. Keep real messaging disabled until approved. Review progress against explicit gates rather than a calendar estimate.
