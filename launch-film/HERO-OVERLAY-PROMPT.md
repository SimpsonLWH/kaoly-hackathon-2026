# Build the “A Week Late” overlay pack

Devin (`gpt-6.3-astra`): build the hero-film overlay assets from the live app’s real UI, following C’s timeline and D’s layers, then composite them with the proven HTML → RGBA → VP9 alpha → FFmpeg pipeline.

Work in `launch-film/`. Read `C-hero-script-shooting-direction.md`, `D-overlay-edit-cue-sheet.md`, and `B-research-digest.md`. Read `test-overlay/BRIEF-v2.md`, `test-overlay/quote-overlay.html`, and `test-overlay/quote-overlay-take1.html` for the clock and capture method **only**. This prompt replaces their art direction and D’s generic card styling.

## Copy the product first

1. Open [the live app](https://kaoly-brevane.vercel.app) in a fresh sandbox session. Open the bakery freezer case. Inspect the request, thread, quote, and pending controls. Copy the actual DOM, inherited variables, computed CSS, and assets. Start with `.bubble-row.agent-row`, `.bubble-stack`, `.table-scroll`, `blockquote`, and `.thr-react`. Keep the real element hierarchy, spacing, weights, wrapping, and link-buttons. No redesign.
2. Compare at the same width against `test-overlay/ref/quote-ui-live.png`, a real 2× crop. **It shows sent/approved.** Use it for geometry and table text. Capture ready/pending separately. Never relabel an approved screenshot or animate a state change that didn’t happen.
3. Use native crops or exact local DOM/CSS copies. Scale the whole block uniformly or crop to the relevant detail. Use the app’s chips, pills, and `/faces/{tom,billing,dispatch,parts}.png` assets only where they occur. Tom is the only employee demonstrated. If no element exists, use a plain editorial caption in the app’s font and ink. Never invent UI.

Measured 19 Dec: **Neue Regrade** (`test-overlay/fonts/NeueRegrade-*.woff2`, 400/500/600/700). Paper `#FDFDFC`, ink `#1a1a16`, sub `#737266`, accent `#41607f`. Table border `#ECECE9`, radius `10px`, `th` background `rgba(25,25,21,.06)`. Body cells `14px/20px`, padding `6px 12px`. Bubble paragraph `15px/24.375px`, author `600 14px/21px`. These are CSS pixels before camera scaling.

**Quote fidelity check.** Match `Quote · ready for review · €250.42 excl. VAT` and these cells character for character. This table is a text check, not a layout template.

| Line | Qty | Unit | Source |
|---|---|---|---|
| Travel (flat fee, Île-de-France) | 1 | €79.00 | 2026 rate card |
| Labour, 1.5 h (median 72 min on site over 1893 similar visits; billed per half-hour started, 1 h minimum) | 1.5 | €92.00 | 2026 rate card |
| Joint de porte magnétique (JOINT-UNI-100) | 1 | €33.42 | Parts catalogue |

Keep `Approval: pending. Approve the quote · Reject it` with both real link-buttons and `Open the quote PDF`. No rolling digits, substitute totals, or fake send toast.

## Build to the cut

Master: 1:58, 1920×1080, 25 fps. Open on the thermometer. Keep the real continuous screen capture under S01–S08 (0:36–1:33), including the human click, reload, and PDF. Leave the payoff (1:33–1:54) completely clear.

| D layer · nominal time | Source and action |
|---|---|
| L01 · 0:04.8–0:11 | Beside Lewis on “Our”, use the real `Customer to Tom` bubble: “Our bakery freezer died overnight. The door does not close and there is ice on the seal. Can you quote a repair?” Keep the phone and shoulder clear. If only the opening sentence fits, crop to it and let S02 show the full request. |
| L02 · 0:25–0:31.8 | On “six days”, use the quote paragraph `Historical median: 6 days from request to send.` For D’s editorial version set `6 days`, `median · request → sent quote`, `4,830 sent quotes · historical` in the app’s type and sub colour. Keep the denominator visible. Optional 1 px line to the scrap. |
| L03a/b · 0:48.6 / 0:52.8 | Track the top edges of `Tom to Sandrine Henry · Internal question, not delivered` and `Sandrine Henry to Tom · Reply from Sandrine (technician)` through the scroll. Copy the app’s pill CSS for the editorial `SANDBOX` label. Leave the labels and `JOINT-UNI-100` visible. |
| L04a–d · 0:59.8 / 1:04.6 / 1:07.3 / 1:08.3 | Use the actual Quote block. Measure cell bounds after scaling. Draw 2 px app-accent outlines 4 px outside both `2026 rate card` cells, underline `over 1893 similar visits`, then ring `Parts catalogue`. Optional bracket under the header amount. Never obscure digits or redraw the table. |
| L05 · 1:19–1:23 | After real approval, leave `Quote approved. No email was sent` visible. Place `Sandbox: approved. No email sent.` in app paragraph CSS beside the timeline, not over it. |
| L06a/b · 1:23.4 / 1:26 | Plain `RELOAD` at the real ⌘R. Only after the page returns, put `After reload — still approved` below the unchanged approved state. No simulated loader. |
| L07 · 1:54–1:58 | Use the app’s headline and secondary text styles on paper over a black base. C’s lines: `Brévane can't hire its way out.` / `So it hires software.` / `EDINA · Tom, the quote desk · kaoly-brevane.vercel.app` / `Live build, 19 Dec 2026 · sandbox: no email was sent`. Fade the overlay to transparent over black in 8 frames. |

For L00 dates and optional TAGs use plain app type. For CLK-1/2 (0:39.6, 1:15.6) use a thin accent ring under the recorded pointer, never a replacement click.

**Read the take before setting `TL`.** Inspect frames through each gesture and align cues to Whisper word timestamps, actual clicks, and scroll positions. `recordings/quote-overlay-take1-1620x1080.mp4` had a centred speaker and bright sky. We switched to ink on light, used `translate(56px,153px) scale(.65)` from top left (x 56–555), and retimed 18 s to 29 s. Don’t reuse those coordinates or timings blindly.

## Borrow motion, not styling

- [Maritime, YC F26 · 1:12](https://launchscene.app/v/maritime-maritime-yc-f26-the-managed-cloud-for-ai-agents): 0:06–0:18 big thin numeral and small-caps label for L02. Borrow the 0:15–0:18 black pills’ entrance, not their skin.
- [Veriad · 0:45](https://launchscene.app/v/veriad-veriad-yc-w26-launch-video): 0:00–0:05 reveals lines beside a held actor. Keep the bubble still as text appears.
- [Vexo · 1:43](https://launchscene.app/v/vexo-introducing-vexo): two-person scene into product on an action. Cut on the trackpad click.
- [Oxus · 1:21](https://launchscene.app/v/oxus-oxus-modern-intelligence-for-better-audits): typed sentence hook at 0:00–0:04.2. Reserve that move for the date change.
- [Ramp, Introducing Glass](https://launchscene.app/v/ramp-glass): 0:25–0:28 thin leader from object to value. Draw it in HTML.
- [Wato](https://launchscene.app/v/wato-y-combinator-wato-watolabs-is-building-the-collaboratio): word captions with one keyword. Emphasise “not” once, not every word.
- X breakdowns to consult: [debxdesign](https://x.com/debxdesign/status/2015765137500860573) for brand continuity, [amirdzm](https://x.com/amirdzm/status/2065613031099289973) and [leomeethewoo](https://x.com/leomeethewoo/status/2063382227124379853) for two views of Totalis, [_ganimate_](https://x.com/_ganimate_/status/2133219534148690353) for launch pacing. B did not verify the linked articles.

Fade in with 8–10 px translation over 8–10 frames at 25 fps, cubic ease-out. Hold still for **≥ 1.0 s + 0.33 s per word** excluding fades. No bounce, glow, drift, dark glass cards, or scale pops. Some D windows cannot fit all the copy. Keep the cut locked: drop optional labels, use exact excerpts, or use D’s URL-only fallback for L07 with the full VO. Log omissions.

## Render and deliver

Build a 1920×1080 page with `html,body{background:transparent;margin:0;overflow:hidden}`. Expose `window.TOTAL`, one editable `TL`, and deterministic `window.setT(t)` in seconds. No timers, CSS transitions, or autoplay. Wait for fonts and images. At `t=n/25`, capture twice without advancing: `document.body.style.background='#fff'`, then `'#000'`. Downscale both 2× shots from 3840×2160 to 1920×1080. In Pillow with float arrays compute `a = 1 - mean(white - black)/255` across RGB. Recover straight RGB as `black/a` where `a>0`, else zero. Save RGBA `alpha/f%04d.png`.

Use `OVERLAY-METHOD-FFMPEG.md` for capture and checks. For a matched 1080p master with audio, run in the render folder:

```sh
ffmpeg -framerate 25 -i alpha/f%04d.png -c:v libvpx-vp9 -pix_fmt yuva420p -auto-alt-ref 0 -b:v 0 -crf 26 overlay_alpha_1080.webm
ffmpeg -i take.mov -c:v libvpx-vp9 -i overlay_alpha_1080.webm \
  -filter_complex "[0:v]fps=25,scale=1920:1080[v0];[v0][1:v]overlay=0:0:format=auto:shortest=1[v]" \
  -map "[v]" -map 0:a:0 -c:v libx264 -crf 18 -pix_fmt yuv420p \
  -c:a aac -ar 48000 -movflags +faststart hero-preview.mp4
```

Force `-c:v libvpx-vp9` **before the WebM input** or the default decoder can discard alpha. WebM already carries 25 fps. Match the overlay length to the cut, including transparent gaps.

Deliver under `hero-overlay/`: `index.html`, local CSS/assets, `timeline.js`, `crops.json`, `render.py`, `preview.html`, `overlay_alpha_1080.webm`, `alpha-check.mp4`, `hero-preview.mp4`, and `README.md` with source selectors, cue times, cuts, and rerun commands. If the master is missing, label the preview provisional and list unverified anchors.

Verify transparent `t=0`, last frame, and `t=TOTAL`; compare the quote and pending controls with the real DOM. Scrub backwards and forwards. Composite over moving `testsrc2`, then review on the actual take and a phone. Check edge halos, speaker clearance, scroll tracking, readable holds, and unobstructed approval evidence. **Cut the card if it doesn’t work — the real UI capture beneath is the fallback.**
