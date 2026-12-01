VASOOLI BHAI · FOUR ANDROID PHONE WALKTHROUGHS
Sourabh ke Swadisht Soumose

WATCH
1. Vasooli-Bhai-Merchant.mp4 — Sourabh sets up the agent, checks permission, reviews reminders and proposals, verifies cash, follows up, and reconciles the ledger.
2. Vasooli-Bhai-YN.mp4 — Y N proposes two payments, experiences a failed attempt, retries, pays the remaining amount on the agreed date and sees both receipts.
3. Vasooli-Bhai-Vinayak-K.mp4 — Vinayak opens an SMS response page and obtains approval for a salary-date promise.
4. Vasooli-Bhai-Jaipal.mp4 — Jaipal asks Sourabh to verify cash already handed over, then receives a cash receipt.

Each video starts on its own Android home screen, with a different photographic wallpaper, native-style notification and original Android system sounds. Files are 1080 x 2160, 30 fps, H.264/AAC. Optional English subtitles are selectable and off by default. Playback devices may initially mute video; enable sound to hear notifications and touch clicks.

STORY CLOCK
Opening: Monday, 30 November 2026, 17:30 IST.
Y N follow-up: Friday, 4 December 2026, 18:00 IST.
Vinayak promise: Monday, 7 December 2026, 18:00 IST; remains outstanding at the end.

FINAL LEDGER
Opening purchases: INR 2,700.
Confirmed digital: INR 850 (Y N: 450 + 400).
Verified cash: INR 600 (Jaipal).
Credits: INR 0.
Collected: INR 1,450.
Outstanding: INR 1,250 (Vinayak K).
A failed attempt and a promise do not count as collected money.

GUIDE AND EVIDENCE
Walkthrough-Guide.html is self-contained and can be opened in a browser or printed to three A4 pages. It separates on-screen stories, engine-tested behaviors and design-only gaps.
Evidence/final-ledger.csv and Evidence/final-log.json come from the interactive demo export. The raw log retains 37 events including two presenter clock changes; the merchant UI shows 35 business events.
Evidence includes the 15/15 engine-test result and frame audit.

SCOPE
These phone-screen concept videos simulate messages, payments and AI responses. They do not connect to live Paytm services or run an on-device model. The Android launcher and messaging screens are authored simulations; the app states were captured from the interactive prototype. Some long navigation and review intervals are editorial cuts. No real person was contacted and no money moved. People, balances and conversations are fictional demo scenarios.

SOURCE
Source/android_v3/studio/dist contains the capture-only web prototype. Serve that directory with a local static HTTP server to explore the three perspectives. The existing published project is separate.
Source/android_v3 contains the Python renderer, Android shell, keyboard and manifests; Source/captures contains screenshot assets. Install Python packages pillow and numpy and ensure ffmpeg and ffprobe are on PATH. Example, from the Source directory:
  python3 android_v3/render_android_video.py --person merchant --output Merchant.mp4
The manifests use relative image paths inside this pack. The renderer uses the included fonts, wallpapers and original AOSP audio derivatives.

AUDIO AND BRAND ASSETS
See AUDIO_ATTRIBUTION.txt and LICENSE-AOSP-APACHE-2.0.txt. The notification is AOSP Pixie Dust; the touch effect is AOSP Effect_Tick_48k. Android manufacturers can choose different defaults. The Paytm brand is used for this requested concept demonstration; this is not an official shipped Paytm feature.
