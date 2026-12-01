# Interactive app prototype

Start from the workspace hub or serve `studio/dist` directly with `python3 studio/dev.py --port 3000`. Normal responsive page: `studio/dist/index.html`; original video capture stage: `studio/dist/capture.html` (fixed 430 × 850 capture viewport, hidden cursor; use only for recording). For the normal page use Merchant, Customer, Operations perspective switch. It uses the same browser-local state, so switch perspectives to see the consequence of an action. Use Restart mobile demo to reset.

The recovered source is vanilla JavaScript, HTML and CSS. `mobile-engine.js` is a pure state transition engine; `mobile-ui.js` renders and dispatches actions. No framework, external APIs, npm dependencies or credentials. The normal entry restores the responsive layout already provided by CSS, removes the fixed capture override, and repairs the original-ledger link. The engine and UI source remain unchanged. Local font files are not supplied; the normal CSS uses the installed Inter font or system fallback.

## Try the three-person walkthrough

1. Start on merchant home; open Vasooli Bhai, enable review mode and configure both channels as simulated. Record fictional SMS permission for Vinayak K.
2. Prepare due reminders and approve drafts. Operations simulates delivered/failed status if needed.
3. Customer Y N: choose split ₹450 / ₹400, 4 December. Merchant approves. Customer starts payment; Operations simulates failure; customer retries; Operations confirms. Balance remains ₹400. Advance demo clock to 4 December 18:00 IST, prepare and approve reminder, start and confirm remaining payment.
4. Vinayak K: open SMS response page and request 7 December. Merchant approves. Balance unchanged at ₹1,250.
5. Jaipal: claim ₹600 already paid. Merchant records verified cash with note. Account settles only then.
6. Merchant overview: ₹1,450 received (₹850 digital + ₹600 cash), ₹1,250 outstanding. Activity and export show evidence. Use the walkthrough guide for detailed ordering and alternate cases.

For direct studio serving, the original ledger link is only available if using the root workspace server. Legacy source is available under `legacy-original/` and `Original-Source.zip`; it is a separate historical prototype. The earlier private published site is not changed by this package. It may not show the personalized video build.
