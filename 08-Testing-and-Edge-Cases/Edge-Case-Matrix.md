# Regression and production edge-case matrix

Status: **demo test** = exercised by packaged regression suite; **historical** = covered in recovered evidence, not re-run by the current suite; **future** = acceptance case, not claimed implemented. See `Verification.md` for actual run results. All data fictional.

| ID | Scenario | Expected outcome | Status |
|---|---|---|---|
| T01 | Opening balances and per-channel permission | ₹2,700 due; Vinayak lacks SMS permission | Demo test |
| T02 | Merchant enables review-first; revoke permission after draft | Draft cannot send; cancel stale draft | Demo test |
| T03 | Quiet hours, 72-hour cooldown and preview privacy | Block premature/out-of-hours messages; no name/balance preview | Demo test |
| T04 | STOP then attempt another channel | Both channels suppressed; balance unchanged | Demo test |
| T05 | Wrong number then attempt to re-enable | Quarantine cannot be cleared by simple consent | Demo test |
| T06 | Amount dispute, unverified cash claim | Preserve reply, pause outreach, no credit | Demo test |
| T07 | ₹450/₹400 split proposal | Needs approval; failed attempt unchanged; retry confirms once | Demo test |
| T08 | Duplicate, stale, mismatched result | Reject stale/mismatch; duplicate matching callback idempotent | Demo test |
| T09 | Invalid split/date/amount; failed mutation | Reject atomically, no partial update | Demo test |
| T10 | Merchant cash entry during processing | Block conflict | Demo test |
| T11 | Delivery failure | Review; no automatic SMS fallback | Demo test |
| T12 | Pause while payment in progress | No outreach, valid payment still reconciles | Demo test |
| T13 | Merchant chat requests pause | Ask for explicit confirmation; no direct mutation | Demo test |
| T14 | Invalid restore or action | Reject unsupported state/history | Demo test |
| T15 | Full personalized story and refresh | ₹1,450 collected, ₹1,250 outstanding; action replay exact | Demo test |
| T16 | Missed promise, human takeover, stale request after charge/credit | Review; preserve financial history | Historical |
| T17 | Customer page permission and wrong-number isolation | Proper authentication/session/link expiry and revocation | Future |
| T18 | Duplicate provider event/late success/refund/reversal | Verified event and compensating entries, transactional reconcile | Future |
| T19 | Race: approval/STOP/payment with queued job | Atomically recheck at dispatch; no message after suppression | Future |
| T20 | Loss of connection, app kill, restart, clock drift | Server schedule unaffected; stale indicator and recoverable sync | Future |
| T21 | Device low storage/RAM, corrupt model, thermal pressure | Disable model safely; structured fallback remains available | Future |
| T22 | Multilingual ambiguity, negation, injection, multiple intents | Preserve text; clarify or human review; no unauthorized action | Future |
| T23 | Consent proof, DLT sender/templates, abuse and complaint process | Approved compliance and product review before any delivery | Future |
| T24 | Accessibility: text scale, talkback, focus, contrast | Native devices and assistive tech verified | Future |
| T25 | Merchant data export/delete, staff roles, cross-tenant query | Tenant isolation, audit, retention and recovery | Future |

## Release gates

Zero known critical ledger, authorization, suppression or privacy failures; all provider signatures and idempotency cases verified in sandbox; native device testing; customer permissions and regulatory/provider approval; model safety/quality and resource budgets demonstrated; operations escalation and incident rollback ready. The concept is not release-ready merely because local tests pass.
