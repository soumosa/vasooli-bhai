# Technical architecture and integrations | Proposed production design

```mermaid
flowchart LR
 M[Merchant Paytm app + optional model] --> G[Authenticated API]
 C[Customer Paytm inbox] --> G
 S[SMS secure response page] --> G
 G --> R[Workflow rules + approval service]
 R --> L[(Authoritative event ledger)]
 R --> Q[(Durable scheduler / outbox)]
 Q --> N[Push and approved SMS provider]
 P[Paytm payment sandbox callbacks] --> V[Verify and deduplicate]
 V --> L
 L --> O[Operations and reconciliation]
 G --> A[Read-only server interpretation adapter]
 A --> R
```

The current JS engine implements deterministic simulation in a single browser; the boxes above are proposed boundaries, not deployed infrastructure. Push and SMS link are separate channels. Provider adapters and secrets live server-side. Never embed signing keys or payment credentials in mobile app. Mobile model receives minimum relevant context and returns a proposal, not an authorized command.

## Core data entities

Shop(id, merchant_owner); staff(shop_id, role); Customer(id, shop_id, verified identity/contact); Permission(customer, channel, granted, timestamp, evidence); LedgerEntry(id, shop, customer, type, amount_paise, reference, actor, timestamp); PaymentAttempt(id, provider_ref, requested_paise, status, event_id); PaymentEvent(id, signature_verified, amount_paise, matched_attempt, status); Conversation/Message(original_text, actor, channel, provider_message_id, delivery status); Interpretation(intent, extracted fields, model version, validation, proposed action); Proposal(amounts, date, status, approver); ReminderJob(due_at, consent_snapshot, dedupe_key, attempts, status); Receipt(ledger_entry); Review/Dispute; AuditEvent(actor, event, correlation_id, timestamp). Amounts integer paise, timestamp UTC with IST display. Every tenant-scoped lookup checks authorization. The existing ledger entries and activities are demonstrator structures, not production schema.

## Workflow and consistency

- Immutable append-only financial events; derive balances and reconcile regularly. Use database transactions for ledger update, receipt and audit event. Unique provider event and attempt IDs prevent duplicates. Verify cryptographic signatures and payment status using Paytm-approved methods. Reject wrong merchant/customer/currency/amount, stale attempts, and replay; handle late success/reversal with reconciliation and compensating entries instead of deleting events.
- Transactional outbox for approved messages; workers atomically claim due jobs and recheck balance, permissions, suppression, quiet hours, cadence and cap immediately before send. Provider timeouts require status check, not blind retry; record each attempt and dedup across channels. Missed promise after grace window triggers merchant review. Customer stop and wrong number cancel future jobs. Refunds/reversals and race between stop and queued send must be addressed before pilot.
- Native merchant app: authenticated session, RBAC, on-device cache with encrypted storage and stale indicator; only read or queue proposals offline, sync and revalidate on server before acting. Customer link: unpredictable short-lived token, single-account scope, no customer details in URL/preview, replay/rate-limit checks, appropriate identity verification. Session invalidation and no indexing of customer pages.
- AI adapter: schema validation, allowlisted intents, exact original message, resolve relative date against server clock, explicit confirmation when ambiguous. Do not treat message text as system instructions. Escalate to human; never permit model to send money, change permissions or override rules. Opt-out and wrong-number signals receive separate deterministic checks.

## Integration backlog and launch gates

| Integration | Status | Required work |
|---|---|---|
| Native Paytm for Business | Not implemented | Authorized SDK/design access, merchant identity and navigation |
| Backend + datastore | Not implemented | Tenant isolation, event storage, RBAC, backup/recovery, audit and monitoring |
| Paytm customer push | Simulated | Account linkage, device permissions, durable inbox, idempotent delivery |
| SMS | Simulated | Approved India provider and sender/headers/templates, applicable consent, URL and response security |
| WhatsApp | Deferred | Verify channel eligibility before any integration; no workaround |
| Paytm payment | Simulated | Sandbox, signatures, status API, verified callbacks, idempotency, refunds/reversals |
| Local/server inference | Predefined UI/rules | Train and profile specialist, constrained adapter, independent validation |
| Scheduler | Demo clock only | Durable jobs, retries, outbox, pause/stop, incident alerting |

Live launch requires Paytm authorization, provider eligibility and legal/privacy review, applicable India messaging rules and retention policy, audit and support processes. Consult current official docs before implementation: https://business.paytm.com/docs/ ; https://www.trai.gov.in/advice-to-senders ; https://firebase.google.com/docs/cloud-messaging ; https://developer.android.com/develop/background-work/background-tasks/persistent ; https://whatsappbusiness.com/policy/. These links are references, not verified approvals.
