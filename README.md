# Pick My Ad (ad-or-nah)

Built for **The Next Bet x Jammie** (Round 2).

**Live link:** https://x0suji0x.github.io/Jammie.ai-Project/  
**Jammie Waitlist:** https://jammie.ai/?utm_source=viralhack&utm_campaign=ad-or-nah

## What it is

Type your brand (or a dream side hustle), get 3 ad options in seconds, pick one or write your own, get a shareable brand-voice card, and send it to friends asking *"which one would you run?"*. Every friend who votes can then make ads for their own brand — no sign-up required.

## How it works

1. **Input:** Enter brand name, what you sell, and who buys it (or tap *"no brand? make one up"*).
2. **Pick:** Choose from 3 instant ad options (bold, warm, clever) or write your own.
3. **Result & Share:** Get your 1080×1350 brand voice card and share via WhatsApp, LinkedIn, or copy link.
4. **Friend Loop:** Friends open the `?v=` link, vote on which ad they'd run, send their vote back on WhatsApp, and make ads for their own brand.

## Who built what

| Person | Role | Branch | Files |
|---|---|---|---|
| **Shourya** | Repo, deploy, analytics, share buttons, link preview | `feat/share` | `share.js`, `analytics.js`, `<head>` of `index.html` |
| **Vibhor** | App flow, screens, link packing, friend view | `feat/app` | `app.js` |
| **Sujay** | UI design & 1080×1350 share card | `feat/design` | `styles.css`, `card.js`, body of `index.html` |
| **Sambhavi** | Ad templates, voices, dream brands | `feat/templates` | `templates.js` |
| **Faiz** | Blocked words, README, phone QA, video, status sheet | `docs/qa` | `blocked.js`, `README.md` |

## QA Checks

- **JS syntax (`node --check`):** Verified `analytics.js`, `blocked.js`, `templates.js`, `card.js`, `share.js`, and `app.js` pass with no syntax errors.
- **DOM & script contract (`index.html`):** Verified all 22 contract DOM IDs are present and scripts load in order (`analytics.js` → `blocked.js` → `templates.js` → `card.js` → `share.js` → `app.js`).
- **Blocked words (`blocked.js`):** Verified `window.isBlocked` returns `true` for blocked terms and `false` for normal brand inputs.
