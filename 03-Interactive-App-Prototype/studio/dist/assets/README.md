# Visual assets and sources

The Vasooli Bhai concept demo uses public Paytm Business visual references.
The interface is implemented locally; no internal Paytm design system or
component package is included. Branding does not imply a live Paytm integration.

## Paytm references

- [Paytm](https://paytm.com/) and [Paytm for Business](https://business.paytm.com/)
  supplied the public visual reference.
- [Paytm Business logo SVG](https://business.paytm.com/s3assets/images/newheader/business-website-logo.svg)
  is retained locally as paytm-business.svg and embedded inline in the app pages.
- Public [common styles](https://business.paytm.com/assets_v3/css/common1.css?version=1793370983)
  and [payments styles](https://business.paytm.com/assets_v3/css/payments/payments.css?version=1793370983)
  informed the navy #002970, cyan #00BAF2, and Inter typography.

The Paytm name and logo belong to their respective owner. The supplied logo is
used as a visual reference for this requested concept presentation.

## Inter fonts

The public font request was
[Inter, weights 400/500/600/700](https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap).
Its font files were fetched from fonts.gstatic.com. The TTF files were converted
to WOFF with fontTools without changing glyphs, and retained as:

- inter-400.woff
- inter-500.woff
- inter-600.woff
- inter-700.woff

Inter is copyright 2020 The Inter Project Authors and is distributed under the
SIL Open Font License 1.1. The complete notice and license are in
[Inter-OFL.txt](Inter-OFL.txt).

The build embeds each referenced local font as a data URL and includes the
Inter notice and license in each portable HTML page. Font conversion was an
asset-preparation step; building and running the app require no fontTools
installation and make no external font requests.
