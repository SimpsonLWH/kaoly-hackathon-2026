# Loom-style screen clips for Ash's video

Devin (`gpt-6.3-astra`): record a handful of clean, silent screen clips from the live Brévane app. Ash cuts them into the bigger video. The look is a plain Loom screen recording: the real app at 1920×1080, a pointer that moves and clicks, and Loom-style zooms onto what matters. Nothing else on screen.

Work in `launch-film/screen-clips/` (new folder). Do not modify the app or the repo.

## The 9 clips

Every clip starts at https://kaoly-brevane.vercel.app in a **fresh browser context** (new cookies = a fresh visitor session). Type exactly the prompts below. Record only what the app does: the live app's own wording wins over any note here (numbers below were seen on 19 Dec and may move). Never invent, reword or redraw UI.

| file | starts at | flow | the camera zooms on | ~length |
|---|---|---|---|---|
| `clip-01-team-overview.mp4` | `/` Team overview | settle; pointer glides over the 4 AI employee cards, then the counter strip | the 2×2 grid of faces (Tom, Billing chaser, Dispatch, Parts coordinator); then `ACROSS ALL VISITORS` (Quotes approved · Missed invoices found) | 8–10 s |
| `clip-02-org-gaps.mp4` | `/team/org` | settle; pointer crosses the chart | `150 people`; Tom, Billing chaser and Dispatch under their owners; the dashed `Gap found: …` cards | 10–12 s |
| `clip-03-tom-quote.mp4` | `/home` (the chat) | click the composer; type `Our walk-in cold room is leaking water on the floor`; Enter; wait for Tom's reply and the quote | Tom's reading (cold room, leak); the priced quote lines and the total; the approval line; after the click, the approved state | 20–30 s after trims |
| `clip-04-email.mp4` | `/home` → Recents | click the row `Ice machine: no ice production` (email icon) | the customer's email; Tom's reply marked `Sent by email`; the quote PDF | 10–14 s |
| `clip-05-billing.mp4` | `/team/employee/emp_billing_01` | in `Ask Billing chaser about what you see`, type `How much do restaurant chains owe us?`; Enter; wait | the answer's `176 overdue invoices · €131,781.96` and the top customers | 10–14 s |
| `clip-06-dispatch.mp4` | `/team/employee/emp_dispatch_01` | ask `Who is free Thursday morning in Lyon?`; Enter; wait | `8 of 18 technicians free` | 8–12 s |
| `clip-07-hire.mp4` | `/home` composer | type `What's slowing us down?`; Enter; three cards appear; click `Hire for this` on the warranty claims card | the three cards; the Hire button; the new employee; its document `Warranty claims to file now` | 15–25 s |
| `clip-08-dead-quotes.mp4` | `/quotes/waiting` | settle; read; click `Let Tom work this one` on the `€8,242.09` row; wait | the counter line (`34 quotes were drafted and never sent · €527,644.71 face value`); the €8,242.09 row; then `Send this 78-day-old quote` | 10–15 s |
| `clip-09-contradictions.mp4` | `/wiki/contradictions` | open the quote-speed contradiction | "I'm sure we bill everything we do." against `484 visits · €119,710`, with the strike-through | 8–12 s |

### The flows, in detail

**clip-03 · Tom quotes.** Start on `/home`. Click the composer. Type exactly `Our walk-in cold room is leaking water on the floor` and press Enter. Wait for Tom's reply and the quote to arrive (10–40 s; cut the dead wait). Zoom on Tom's reading, then the priced quote lines, then the total, then the approval line `Approval: pending. Approve the quote · Reject it`. Click `Approve the quote` once. Wait until the thread shows `Quote approved. No email was sent` (the quote chip reads `Quote · sent`). Hold on that. **End the clip there — do NOT click `Record the customer's yes`.**

**clip-04 · Real email.** Start on `/home`. In the Recents list, click the row `Ice machine: no ice production`. In the case that opens: the customer's email, Tom's reply marked `Sent by email`, and the quote PDF (click `Open the quote PDF` if it needs a click).

**clip-05 · Billing chaser.** Go to `/team/employee/emp_billing_01`. In the ask field type exactly `How much do restaurant chains owe us?` and press Enter. Wait for the answer. Zoom the overdue-invoices figure and the top customers list.

**clip-06 · Dispatch.** Go to `/team/employee/emp_dispatch_01`. Ask exactly `Who is free Thursday morning in Lyon?`. Zoom the technicians-free line.

**clip-07 · Hire for a gap.** On `/home`, in the chat composer type exactly `What's slowing us down?`. Three choke-point cards appear. Zoom them briefly, then click `Hire for this` on the warranty claims card. The new employee appears; its document `Warranty claims to file now` opens (table + a drafted claim). Zoom the document, hold.

**clip-08 · Dead quotes.** Go to `/quotes/waiting`. Zoom the counter line and the `€8,242.09` row. Click `Let Tom work this one` on that row. Wait for the case page; zoom the line `Send this 78-day-old quote`. Hold.

**clip-09 · Contradictions.** Go to `/wiki/contradictions`. Open the quote-speed contradiction (the claim "I'm sure we bill everything we do."). Zoom the claim against the 484-visits finding and the strike-through. Hold.

## The look (hard rules)

- **Only the app and the pointer.** No captions, titles, lower thirds, labels, pills, chips, badges, callouts, arrows, highlights, progress bars, timestamps, watermarks, logos, borders, device frames, background blur, vignettes, fades to black or end cards. Nothing is added on top of the app. The app's own chips and labels (e.g. `Approval: pending`, `Quote · sent`, the employee cards) are real UI: leave them exactly as drawn, never restyle them, never add an editorial SANDBOX chip.
- **Loom zoom.** The camera moves on the app: scale 1.35–1.9× toward the target, ease-in-out over 0.35–0.5 s, hold; then glide to the next target. Never zoom to blank space and never let a page edge or background show inside the frame (clamp the pan). No bounce, no blur, no speed ramp, no rounded masks.
- **Pointer.** One macOS arrow (~24–28 px, white outline). Natural glides that decelerate into the target; a ~150 ms pause before a click; one click. Optional Loom click ring: a small soft circle at the click point that pops and fades in ~300 ms. No spotlight, no trail.
- **Real time only.** No speed-ups. Cut out dead waiting only (loading, an answer taking more than ~3 s) with a hard cut; no fades.
- **Start clean.** First frame is the loaded page (fonts, data, images in place; no spinner, no half-loaded sidebar). Hold ~0.8–1.0 s before moving. End on a hold of the last state, ≥ 1.0 s: no outro, no fade.
- **Silent.** No audio track.
- **Format.** 1920×1080, 25 or 30 fps (keep one for all), H.264 High, yuv420p, CRF 14–18, `+faststart`, `.mp4`.

## What not to click

- Never click `Reject it`.
- Never click `Record the customer's yes` (after approving a quote). The clip ends on the approved state: `Quote approved. No email was sent`.
- Never click Approve, Hire or Send on anything except what the flow says. Do not touch the voice call.

## How to shoot it (verified on this machine, 19 Dec 16:25–16:40)

Node + Playwright headless + ffmpeg all work from a shell here.

- Playwright 1.50.1: `const { chromium } = require('/Users/lewissimpson/planfast-today/node_modules/playwright')`.
- Chromium binary (Playwright's default lookup asks for a build that isn't installed) — pass `executablePath`:
  `/Users/lewissimpson/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell`
- ffmpeg: `/opt/homebrew/bin/ffmpeg` (not on PATH).
- A fresh context loads the app in ~5–10 s. Wait for the text you need, not fixed sleeps.
- Record: `browser.newContext({ viewport: {width:1920,height:1080}, recordVideo: { dir, size: {width:1920,height:1080} } })` → the WebM (VP8, 1920×1080, 25 fps) is written when the context closes; `await page.video().path()` after `context.close()`.
- **Zoom:** while recording, apply a CSS transition on the page's own root wrapper (`document.documentElement.style.transition = 'transform .42s cubic-bezier(.4,0,.2,1)'`) and set `transform: translate(tx,ty) scale(s)` with `transform-origin: 0 0` so the zoom target's centre lands at the frame centre. Clamp tx/ty so the page edge never enters the frame; include `window.scrollY` in the maths. A `focus(selector, scale)` helper reading `getBoundingClientRect()` is enough. Reset to 1× for wide shots.
- **Pointer:** headless Chrome draws no cursor. Inject one fixed element (SVG arrow, white outline, highest z-index, pointer-events none) and animate it with JS. Also `page.mouse.move(x, y, {steps})` to the same point so hover states fire, then `page.mouse.down()/up()` for the real click. Add the small click ring element at the click point.
- After each recording: `ffmpeg -i in.webm -c:v libx264 -crf 16 -preset slow -pix_fmt yuv420p -an -movflags +faststart out.mp4`. Trim the head/tail and any dead wait with `-ss/-t` (re-encode).
- If the transform + record route fights the app (fixed rail, scroll), switch once to the frame pipeline: 1920×1080 screenshots of the states, a camera/cursor animated in an HTML page (like `test-overlay/quote-overlay-take1.html` but opaque), captured frame by frame and encoded with ffmpeg. Don't spend more than one retry on the switch.

## Deliver

In `launch-film/screen-clips/`:

- the 9 mp4s, named exactly as in the table;
- `capture.mjs` (or `.cjs`) and helpers, so a rerun is one command;
- `clips.json` — per clip: file, duration, start URL, typed text, zoom targets (selectors/text);
- `contact-sheet.png` — a 3×3 grid of one representative frame per clip, the file name in small text beside each frame;
- `README.md` — what each clip shows, where the numbers come from, what did not work;
- `index.html` — a plain list of the 9 `<video controls muted>` files to review.

Check before you finish: every clip plays; is 1920×1080; has no audio stream; first and last frames are clean; no inserted text exists anywhere (grep your own source: there must be none); none of the forbidden clicks happened. `ffprobe` each file.

It is ~16:50. Ash needs the clips by 17:20. Get clip-01 through the whole pipeline to a finished mp4 first, then run the rest with the same script. If a flow fails twice, note it in README and move on.
