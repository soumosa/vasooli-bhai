# Product vision and requirements | Current baseline

**Vision:** Vasooli Bhai is an AI-assisted udhaar workflow embedded in the merchant's Paytm for Business mobile app. Let a small merchant manage balances and respectful follow-up without spending the day chasing payments. The merchant remains in control of financial decisions and customer relationships.

## Users and scope

Sourabh, owner of **Sourabh ke Swadisht Soumose**, has a fictional ₹2,700 opening balance across Y N (local with irregular earnings), Vinayak K (call center worker), and Jaipal (gym trainer). Their circumstances are storytelling details, not inputs to pricing, eligibility, or pressure. Linked Paytm customers use an in-app inbox; customers on SMS open a secure response page. Operations is a demo perspective for payment and delivery events and exception review, not another customer-facing role.

## P0 functional requirements and acceptance

| ID | Requirement | Acceptance criterion |
|---|---|---|
| R01 | Paytm-native merchant entry | Existing Paytm features are visible but disabled in concept; active Vasooli Bhai tile opens overview. |
| R02 | Agent activation and control | Review-first default; bounded automatic demo option; global and per-customer pause; no outbound action while paused. |
| R03 | Customer ledger | Record opening balance, new purchase, verified cash and reasoned credit; every change audited; money in integer paise. |
| R04 | Finances | Separate purchases, confirmed digital receipts, verified cash, credits and remaining balance; pending/failed payment and promises never count as collected. |
| R05 | Consent and identity | Separate per-channel permission, source/time and selected channel; wrong number quarantines record; opt-out stops all outreach. |
| R06 | Reminders | Merchant can review/send eligible drafts, use contact hours and cooldown; no automatic channel switch; stale drafts rejected. |
| R07 | Customer response | Pay full; propose split/date; claim paid; dispute; ask for human help; stop; wrong number; unclear reply. Preserve original text. |
| R08 | Payment plan | Split demo requires at least 50% upfront, amounts sum to current balance; date within 90 days; no change until merchant approval. |
| R09 | Payment verification | Start, processing, failed, retry, successful result; stale ID or mismatched amount rejected, duplicate applied once. |
| R10 | Exceptions | Claim paid/dispute pauses outreach; no credit based on a claim; merchant resolves with evidence. |
| R11 | History and reporting | Every important action records customer, actor, time, event, amount/decision where relevant; export finances and log. |
| R12 | Customer privacy | Generic notification text; production account access authenticated and isolated; opt-out available. |
| R13 | AI interpretation | Future local/server model interprets only allowed intents and entities; unclear and risky cases escalate; rules own decisions. |
| R14 | Persistence | Demo restores validated action history. Production requires durable shared store, authenticated roles, offline sync and reconciliation. |

## Defaults and exclusions

Demo clock starts Monday 30 November 2026, 17:30 IST. Default contact window 09:00–20:00 IST, routine 72-hour cooldown, cap 1 reminder/customer/day (configurable to 2). Missed promise triggers review. A production cumulative attempt cap is open. No threats, public shaming, coercive language, contacts of unrelated people, automated credit decisions, hidden fees, direct SMS reply assumption, or autonomous ledger mutations. WhatsApp deferred because channel eligibility is unresolved; notification and SMS only. No native model or live integration yet.

## Success measures (proposed, not measured)

Pilot: confirmed collection amount and rate (cohort- and age-adjusted); median time from first eligible reminder to verified payment; promise-kept rate; reply/delivery rate; manual time saved and exception burden; suppression latency and opt-out errors; inaccurate balances, disputes and complaints. Establish baseline and pilot guardrails before target setting. Report denominator, time window, and excluded/adjusted balances. No production evidence claimed.

## Definition of done

All P0 acceptance criteria validated on representative native devices and authenticated sandbox; ledger and audit reconciliation, permission and payment callback tests, secure links, delivery and scheduler gates, accessibility, provider/compliance review and pilot approval. The current ZIP is a concept baseline, not the release.
