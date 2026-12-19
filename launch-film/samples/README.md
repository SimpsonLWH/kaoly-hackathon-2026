# Overlay sample — "AI employees spinning up"

A 6-second proof that a transparent overlay built from the app's own UI elements works.

## Files

| File | What |
|---|---|
| `overlay_alpha_1080.webm` | **The transparent overlay.** 1920×1080, 25 fps, 6.0 s, VP9 with alpha (`alpha_mode=1`). Drop it on a track above footage in Resolve / Premiere / CapCut and it composites with transparency. |
| `sample_composite.mp4` | The same overlay composited over a stand-in plate (gradient), 6 s. |
| `sample_overlay_on_dark.mp4` | Overlay over near-black (#0E0E10), to see the alpha itself. |
| `poster_composite_t36.png` | Still at t=3.6 s (all four cards resolved, "3 online"). |
| `overlay.html` | The source. Deterministic: `window.setT(seconds)` sets any frame. `?plate=1` shows the stand-in plate; `?t=3.6` sets a still. |
| `assets/{tom,billing,dispatch,parts}.png` | The four AI-employee faces, downloaded from the live app (`/faces/*.png`). |
| `build.sh` | How it was rendered (below). |

## What is in the overlay

The four AI employees, words taken from the live Team overview (19 Dec):

1. **Tom** · REPAIR QUOTES — "Writes repair quotes from the price list"
2. **Billing chaser** · BILLING — "Finds finished work nobody invoiced"
3. **Dispatch** · SCHEDULING — "Books technicians for accepted jobs"
4. **Parts coordinator** · NEXT HIRE — "Finds parts for jobs that are stuck"

Timeline: heading at 0.15 s → cards slide in every 0.55 s from 0.55 s → each avatar shows a rotating ring + "spinning up…" for 0.95 s → resolves to a status ("online" / "next hire") and the counter reads "3 online" → all fade out 5.0–5.6 s → black at 6.0 s.

## How it was made (all local, no paid tools)

1. `overlay.html` rendered in Chrome at 1920×1080, `window.setT(t)` per frame.
2. For each of 150 frames: screenshot once over `#fff` and once over `#000` (JPEG).
3. Alpha matte = `1 − (white − black)/255` per pixel (Pillow); colour un-premultiplied from the black frame; saved as RGBA PNG.
4. `ffmpeg` → VP9 + alpha webm (`-pix_fmt yuva420p -auto-alt-ref 0`). Decode with `-c:v libvpx-vp9` for the alpha to be honoured.
5. Composite: `ffmpeg -loop 1 -i plate.jpg -c:v libvpx-vp9 -i overlay_alpha_1080.webm -filter_complex "[0:v][1:v]overlay=0:0:format=auto:shortest=1"` → H.264 mp4.

## In the real film

- Overlay sits in the **right half** of a 1920×1080 frame (cards at x≈1128–1824, y≈206–790). Shoot the speaker/plate in the left third and leave the right empty.
- This sample's 4-card list is for the "spin-up" moment. Per-sheet D, the proof shots themselves are the real UI; this kind of card is an editorial overlay, not evidence.
- Re-render anything by editing `overlay.html` and repeating steps 2–5.
