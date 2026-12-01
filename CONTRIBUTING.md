# Contributing

Thanks for helping improve the Vasooli Bhai concept.

## Before you start

- Read the current [product requirements](01-Product-Vision-and-Requirements/Current-PRD.md).
- Treat the project as a fictional offline concept. Do not add real customer data, credentials, payment details, or provider access.
- Check the [licensing and provenance notice](NOTICE.md) before changing or redistributing media and brand assets.

## Local workflow

```bash
npm start
npm test
npm run test:legacy
npm run test:ai
npm run verify
```

Keep source and regression tests together when behavior changes. Prefer small, reviewable commits. Update the current PRD, architecture, or roadmap when a decision changes the intended behavior.

## Pull requests

Describe the user problem, the behavior changed, the tests run, and any assumptions. Mark statements as `concept`, `simulated`, `proposed`, or `verified-in-demo`. Include screenshots or a short recording for visible UI changes.

## Issues

Use the issue templates for bugs and product ideas. Security and privacy concerns should follow [SECURITY.md](SECURITY.md) instead of a public issue.
