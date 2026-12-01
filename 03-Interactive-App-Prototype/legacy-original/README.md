# Vasooli Bhai prototype
Version 0.1.0 • 30 November 2026 IST

## Run
Download and open Vasooli-Bhai-Demo.html in a desktop browser. No account,
installation, internet access, or backend is required. Use fictional data only.
If your browser denies storage for local files, the demo still runs but may not
retain state when closed. Reset demo replaces only this demo's browser state.

## Walkthrough
1. Select Sharma ji. The opening balance is ₹850 and the shop requires 50% upfront.
2. Optionally simulate the due friendly nudge. Submit the prefilled ₹450 + ₹400
   split. The mock payment does not reduce the ledger balance until confirmed.
3. Confirm the mock ₹450 payment. The remaining ₹400 has a promise due Friday
   4 December at 6 PM IST. Advance five demo days to Friday evening or Saturday.
4. Simulate the due promise reminder and confirm the mock ₹400. The ledger is
   settled and stops scheduling reminders. Preview customer page switches to
   a fictional customer perspective; it is not secure or shareable.
5. Try a sub-minimum split, an evening outside contact hours, a dispute, or an
   opt-out. Review the activity log after each action.

## Develop
- `index.html`: merchant UI and styles; `ui.js`: interactions and browser storage;
  `engine.js`: deterministic ledger, scheduling and payment state transitions.
- Run `node --test engine.test.js` (Node's built-in runner). There are no package dependencies.
- Run `python3 build.py` to generate single-file `dist/index.html`.

## Boundaries
No sign-in, backend, real customer-link access, WhatsApp, Paytm, voice capture,
transcription, generation model, or automatic scheduled processing. The demo
voice sentence is a fixture. The customer preview and mock payment buttons are
not suitable for real balances. Amounts are stored as integer paise.
