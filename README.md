# Northpost — AI Christmas Card Studio

**Send a little North Pole magic.** Northpost turns two names and a mood into a
finished Christmas card in about a minute: an AI-written blessing (or a
hand-written classic), four hand-drawn card designs rendered on canvas, a
1080 × 1350 PNG export, and a share link that carries the whole card inside
the URL. No accounts, no backend, no tracking.

Built for the **Merry Shipmas** hackathon (Dec 12–19, 2026).

## What it does

- **Names + tone** — recipient, sender, and a tone picker (warm, funny,
  romantic, formal).
- **AI blessing** — "Generate blessing with AI" runs an open model on
  **Nebius Token Factory** (OpenAI-compatible API; OpenAI also supported)
  with a key *you* paste in (see below). With no key, or if
  the call fails, it gracefully falls back to 28 hand-written blessings
  (7 per tone), so the card always works.
- **Four card designs**, drawn programmatically on a 1080 × 1350 canvas —
  Classic Red & Gold, Snowy Night, Minimal Cream, Playful Retro. No image
  assets, no web fonts, nothing to block or break.
- **Live preview** — the card redraws as you type.
- **Download PNG** — share-ready portrait image for any feed or chat app.
- **Share link** — names, tone, design and blessing are encoded in the URL;
  whoever opens the link sees the exact card and can remix it.

## Run locally

It's plain HTML/CSS/JS with no build step:

```bash
cd greeting-card
python3 -m http.server 8000
# open http://localhost:8000
```

(Opening `index.html` directly as a file also works, except the clipboard
share button may need the `http://` origin.)

## Deploy to GitHub Pages

1. Create a GitHub repo and push this folder's contents to `main`.
2. Repo **Settings → Pages → Build and deployment**: source *Deploy from a
   branch*, branch `main`, folder `/ (root)`.
3. Your card studio is live at `https://<username>.github.io/<repo>/` in a
   minute or two. Total size is a few dozen KB.

Any static host (Netlify, Vercel, Cloudflare Pages) works the same way —
there is no server code.

## How the AI key flow works

Northpost is bring-your-own-key by design:

- Open **AI settings** on the page, pick a provider (Nebius Token Factory
  by default, OpenAI if that is the key you have) and paste its API key.
- The key is stored **only in your browser's localStorage** (per provider)
  and sent **only to that provider** (`api.tokenfactory.nebius.com` or
  `api.openai.com`) when you press Generate. There is no Northpost
  server to send it to.
- The model field defaults to `meta-llama/Meta-Llama-3.1-70B-Instruct` on
  Nebius (`gpt-4o-mini` on OpenAI) and can be changed to any chat model
  your key can access, e.g. event-provided credits.
- No key? Generation still works from the built-in classics. A failed call
  (bad key, no network, rate limit) falls back the same way and tells you why.

## Hackathon submission blurb (draft)

> **Northpost — AI Christmas Card Studio**
>
> Everyone means to send Christmas cards; almost nobody gets around to
> writing them. Northpost removes the blank page: enter two names, pick a
> tone (warm, funny, romantic, formal) and one of four hand-drawn designs,
> and AI drafts a blessing that actually sounds like you meant it. Download
> a 1080 × 1350 PNG for any feed, or send a link that carries the whole
> card in the URL — the recipient opens it and sees your card, ready to
> remix and send onward. Fully static, bring-your-own-key, works offline
> from a built-in library of hand-written blessings when there's no key.
> Built in a weekend for Merry Shipmas. 🎄
>
> Name ideas considered: Northpost (chosen — the North Pole's post office),
> MerryPost, Cardshack, Postmark, Elfmail.

## Project layout

```
index.html   page structure
style.css    design tokens + layout (pine desk, paper editor, airmail mat)
app.js       blessings, share-link codec, canvas themes, AI call, wiring
README.md    this file
```
