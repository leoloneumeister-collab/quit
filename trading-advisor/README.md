# News Trade Advisor

A small, password-protected web app for your phone:

- **Upload Trading 212 screenshots.** Claude reads the positions and account figures, and only the numbers are kept, never the images.
- **Daily review.** Runs automatically (07:30 UK time on weekdays by default). Claude searches the web for fresh news on each holding and on upcoming catalysts, then writes a review: Hold / Add / Trim / Exit / Watch for each holding, with sources.
- **Ask questions** about your account at any time.
- Optional **read-only Trading 212 API** sync, so the daily check uses live positions instead of old screenshots.
- Optional **phone push** of the TL;DR through the free [ntfy](https://ntfy.sh) app.

It gives advice but **never places trades**. That's deliberate (see below).

## Run it

```bash
cd trading-advisor
npm install
cp .env.example .env   # add ANTHROPIC_API_KEY and APP_PASSWORD
npm start              # http://localhost:3000
```

The daily check only fires while the server is running, so host it on something that's always on, such as Railway, Render, Fly.io, a small VPS or a Raspberry Pi. Put it behind HTTPS before you open it on your phone. To use your own scheduler instead, run `npm run check`.

## Settings (`.env`)

| Variable | What it does |
|---|---|
| `ANTHROPIC_API_KEY` | Required. Get one from console.anthropic.com |
| `APP_PASSWORD` | Required, 8+ characters |
| `CHECK_CRON` / `CHECK_TZ` | When the daily review runs |
| `RISK_PROFILE` | How you trade. Claude sizes ideas to fit it |
| `T212_API_KEY` / `T212_API_SECRET` / `T212_ENV` | Optional. Create the key in Trading 212 under Settings > API, with **read-only** permissions |
| `NTFY_TOPIC` / `PUBLIC_URL` | Optional phone notifications |
| `CLAUDE_MODEL` | Defaults to `claude-opus-5-5` |

## Cost

Each review makes several web searches plus one long Claude Opus call. Expect a few tens of cents per review, and look at your Anthropic usage page after the first week. If that's too high, set `CLAUDE_MODEL=claude-sonnet-5-5`.

## Why it doesn't trade for you

- A model that misreads one screenshot, or acts on one wrong headline, can place a real order with real money. Advice you confirm yourself is the safety net.
- Trading 212's public API only covers Invest/ISA accounts, not CFD.
- News trading by hand is tough: algorithms price in headlines within seconds. The realistic edge here is scheduled catalysts (earnings, macro data) and how you size risk, not reaction speed.

Not financial advice. You make the calls.
