# Connected merchant and customer journeys

**Shop:** Sourabh ke Swadisht Soumose. Personas and amounts are fictional. Each video opens on a distinct Android home screen with generic notification, AOSP chime, tap and app launch. The merchant dashboard shows one shared case across roles. Y N receives Paytm; Vinayak K and Jaipal use SMS with response-page links. Do not infer collection pressure from employment or hobbies.

## Main story | IST

| Persona | Starting balance | Response | Merchant/agent action | Ending |
|---|---:|---|---|---:|
| Y N | ₹850 | ₹450 now, ₹400 on 4 Dec 18:00 | Approve; first attempt fails; retry confirmed; follow-up on 4 Dec and verified final payment | ₹0 |
| Vinayak K | ₹1,250 | Salary-date extension, 7 Dec 18:00 | Approve request and schedule; no money yet | ₹1,250 |
| Jaipal | ₹600 | Already paid cash | Pause, verify independently, record cash with note and receipt | ₹0 |

Start 30 Nov 2026, 17:30; follow-up 4 Dec 18:00; stop demo before Vinayak's 7 Dec promise. Opening ₹2,700 = ₹850 confirmed digital + ₹600 verified cash + ₹1,250 outstanding. No credits. A failed payment and promise never count as collection. Raw log includes presenter clock events; merchant view excludes those.

## Merchant happy path

Android notification → Paytm for Business → Vasooli Bhai tile → agent onboarding → select mode → record separate permission → draft queue → approve → view inbox replies → approve valid plans or hold exceptions → verify cash/payment evidence → follow-up → overview/receipt/activity/export. Can add purchases, adjust balance with reason, change channel only with eligible permission, pause, take over, resolve review or decline proposal without automatically contacting customer.

## Customer/agent decision table

| Intent | Next action | Finance |
|---|---|---|
| Pay now | Customer starts request; wait for provider result | Only verified success reduces balance |
| Split | Extract amount and date; confirm and submit to merchant | No change before confirmed payment |
| Promise date | Confirm exact date; merchant approves | Outstanding unchanged |
| Already paid | Pause; seek matched payment/verified cash | No change from text alone |
| Dispute | Pause, review bill and evidence | Only authorized correction/receipt changes balance |
| Human help/other | Preserve exact message; route to merchant | No change |
| Stop | Suppress both channels; cancel drafts | Balance persists |
| Wrong number | Quarantine; require separate verified contact | Balance persists, no private details shown |
| Delivery failed | Review, no automatic fallback | No change |
| Missed promise | Queue internal review | Outstanding persists |

## Privacy and message rules

SMS header may be one-way; do not depict SMS replies as ingested. Open a private response page; production link must be short-lived, account-scoped, authenticated as appropriate. Generic notification previews do not include balance or name. Customer receives respectful language and clear assistance/opt-out. Merchant hears accurate summaries, not speculative payment status. Delivery acknowledgment is not payment. No real recipient was contacted.
