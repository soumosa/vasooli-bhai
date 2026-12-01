# Paytm-inspired concept design system

Public Paytm for Business visual reference; no internal design-system package or official approval is asserted. Logo retained from original concept source. Use concept labels in presentations and do not repurpose branding for real payment solicitations.

| Token | Hex | Use |
|---|---|---|
| Navy | #002970 | Brand, titles, text and strong actions |
| Deep navy | #001D50 | Dark emphasis |
| Cyan | #00BAF2 | Primary accent |
| Blue | #0085FE | Links and secondary emphasis |
| Ink | #132C4B | Main content |
| Muted | #65758A | Secondary text |
| Canvas | #F4F7FB | App background |
| Surface | #FFFFFF | Cards |
| Line | #E2E9F1 | Dividers |
| Success | #187C5E | Confirmed payment / settled |
| Warning | #865607 | Pending / needs review |
| Danger | #B33442 | Failed / suppressed / destructive action |

Typography: Inter (400/500/600/700) where installed; system sans-serif fallback. Mobile body 14–16 px; headings 18–24 px; tabular numbers for currency. Primary actions at least 44 px high, keyboard focus and labels, color never the only state signal. Use Indian currency formatting, readable absolute dates, explicit time zone. Prefer plain words: pending, verified, settled, pause, permission, customer, udhaar. Never show paid before verified result. Do not show a customer name or balance on a lock/home-screen preview.

## Mobile component map

Merchant host home: disabled existing services, active Vasooli Bhai tile. Overview: agent card, collection stats, review queue. Customers: searchable status list, tab detail, receipts, conversation and merchant actions. Bhai: status, commands and approval. Activity: timestamped attributed entries and filters. Settings: mode, language, cap, channel setup. Customer: notification or SMS entry, account page and intent buttons, structured forms and receipts. Operations: provider event simulator. Native navigation in recordings includes Android launcher, notification banners, Messages/custom-tab and Paytm-style screens.

Wallpapers and personas are in 05. Android sounds are AOSP assets with attribution. See `Brand-Asset-Provenance-Original.md` for the historical source notes; the font files referenced there are deliberately not redistributed in this workspace. Design tokens are in `tokens.json`. The demo CSS is the actual implementation.
