# Vasooli Bhai

> A respectful, review-first udhaar workflow concept for Paytm for Business.

[![Status: concept demo](https://img.shields.io/badge/status-concept%20demo-00a86b)](01-Product-Vision-and-Requirements/Current-PRD.md)
[![Tests](https://img.shields.io/badge/tests-18%20passing-2ea44f)](08-Testing-and-Edge-Cases/Verification.md)
[![Node](https://img.shields.io/badge/node-20%2B-339933?logo=node.js&logoColor=white)](package.json)
[![Python](https://img.shields.io/badge/python-3.10%2B-3776ab?logo=python&logoColor=white)](tools/serve.py)

Vasooli Bhai helps a small merchant keep an accurate customer ledger, review respectful reminders, handle payment promises, and resolve exceptions with evidence. The merchant stays in control of every financial decision and outbound action.

![Vasooli Bhai phone lineup](05-Demo-Videos-and-Wallpapers/Phone-Lineup.jpg)

## Project status

This repository is a **fictional, offline concept demo**. It is not an official Paytm product, does not connect to a payment provider, and is not ready for live collections. Names, balances, messages, and payment events are synthetic fixtures.

The current baseline is the personalized Android v3 concept, package revision 0.5.0. The project includes the responsive browser prototype, product requirements, design tokens, merchant and customer journeys, demo videos, AI contract scaffolding, test evidence, technical architecture, roadmap, and pitch materials.

## Run the demo

Requirements are Python 3.10+ and Node.js 20+.

```bash
npm start
```

Open [http://127.0.0.1:3000/](http://127.0.0.1:3000/). The hub links to the product workspace and the responsive mobile prototype.

The prototype has three perspectives.

- **Merchant** reviews reminders, permissions, balances, and evidence.
- **Customer** responds to a reminder, proposes a split, pays, or raises an exception.
- **Operations** simulates delivery and payment-provider outcomes.

The demo uses browser-local persistence and fictional data. Use **Restart mobile demo** to reset it.

## Verify the project

```bash
npm test              # current regression suite
npm run test:legacy   # historical engine suite
npm run test:ai       # AI contract scaffold evaluation
npm run verify        # manifest, media, and archive integrity checks
```

The current verification run reports 12 current tests passing, 6 legacy tests passing, and all required files and walkthrough videos intact. The AI command intentionally evaluates a default abstaining adapter and is not evidence of a trained or deployable model.

## Walkthrough

1. Start on the merchant home screen and open Vasooli Bhai.
2. Enable review mode and configure the two simulated channels.
3. Prepare and approve a reminder for a fictional customer.
4. Switch to the customer perspective and propose a split payment.
5. Switch to Operations to simulate a failed payment, retry, and confirmation.
6. Return to Merchant to inspect the reconciled ledger, activity history, and export.

The full three-person story and alternate cases are in [the prototype guide](03-Interactive-App-Prototype/README.md). The video set and captions are in [05-Demo-Videos-and-Wallpapers](05-Demo-Videos-and-Wallpapers/README.txt).

## Repository map

| Section | Purpose |
| --- | --- |
| `01-Product-Vision-and-Requirements` | Current product requirements and historical source material |
| `02-Paytm-Branding-and-Design-System` | Tokens, interface guidance, logo asset, and provenance |
| `03-Interactive-App-Prototype` | Responsive browser app, legacy prototype, and source archive |
| `04-Merchant-and-Customer-Journeys` | Persona journeys and decision tables |
| `05-Demo-Videos-and-Wallpapers` | Walkthrough videos, captions, wallpapers, renderer, and guide |
| `06-On-Device-AI-and-Model-Development` | Typed intent contract, synthetic corpus, adapter, and evaluation plan |
| `07-Technical-Architecture-and-Integrations` | Proposed service boundaries, events, data model, and gates |
| `08-Testing-and-Edge-Cases` | Executable regression checks, edge-case matrix, and verification evidence |
| `09-Development-Roadmap` | Sequenced backlog and decision register |
| `10-Pitch-and-Presentation-Materials` | Current pitch, presenter guide, and source decks |
| `11-Launch-and-Social` | Ready-to-publish Instagram, YouTube, X, and LinkedIn content |

## Design principles

- Review-first by default, with explicit merchant control.
- Integer-paise ledger entries and auditable state transitions.
- Permission is channel-specific and opt-out suppresses all outreach.
- Failed, pending, and promised payments never count as collected.
- Claims, disputes, wrong numbers, and unclear replies become human-review exceptions.
- AI may interpret an allowed intent in the future, while deterministic rules own decisions and safety enforcement.

## Contribution

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening an issue or pull request. Use synthetic fixtures, keep tests and source changes together, and label claims as concept, simulated, proposed, or verified-in-demo.

## Licensing and provenance

This is a public repository for review and collaboration. It does not grant a blanket license to the mixed code, brand assets, audio, videos, screenshots, documents, or pitch materials. See [LICENSE.md](LICENSE.md) and [NOTICE.md](NOTICE.md) before reusing anything.

The Paytm name and marks belong to their respective owner. This concept is unaffiliated and is not an official shipped product.
