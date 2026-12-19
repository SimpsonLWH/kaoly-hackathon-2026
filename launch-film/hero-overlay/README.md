# A Week Late: hero overlay pack

**Status: PROVISIONAL.** The master live-action take (Lewis on camera, `take.mov`) did not exist on 19 Dec 16:15. `hero-preview.mp4` uses a provisional master: dark slates where the actor shots go, plus one real continuous screen capture of the live app (0:36 to 1:33).

## Files

| File | What it is |
|---|---|
| `index.html` | 1920x1080 overlay page. Transparent body. `window.TOTAL`, `window.TL`, `window.setT(t)`. No timers, transitions or autoplay. |
| `timeline.js` | The one editable `TL` (cue in/out, seconds) and `GEO` (geometry copied from `crops.json`). |
| `crops.json` | Source selectors, measured boxes (film pixels), film offset, event times of the take. |
| `assets/crop_customer.png` | Native 2x element screenshot of `.bubble-row` "Customer to Tom" from the live app. |
| `fonts/` | Neue Regrade 400/500/600/700 (from `test-overlay/fonts`). |
| `record.py` | Records the provisional screen capture (Playwright `recordVideo`) and logs DOM text, boxes and event times to `record-log.json`. |
| `make_provisional_take.sh` | Builds the 1:58 provisional `take.mov` from the capture. |
| `render.py` | White/black double capture at 2x, alpha recovery, straight RGB, `alpha/f%04d.png`. |
| `overlay_alpha_1080.webm` | VP9 + alpha, 1920x1080, 25 fps, 118.00 s (2950 frames). |
| `alpha-check.mp4` | Overlay over moving `testsrc2`. |
| `hero-preview.mp4` | Overlay on the provisional take, 1920x1080, 25 fps, 1:58.00, silent AAC track. |
| `preview.html` | Plays the preview and scrubs the live overlay page. |
| `source/` | `record-log.json` (all strings and boxes from the take), still frames. |

## Live UI facts used (copied 19 Dec 16:17 from kaoly-brevane.vercel.app)

- Path: `/assistant` → button "Try a repair quote" → `/job/case_…` (new case per click). No hire buttons clicked.
- Request bubble: "Customer to Tom" / "Our bakery freezer died." (the request is now one short sentence).
- Technician name changes per case. This take: "Tom to Mélanie Dufour · Internal question", "Mélanie Dufour to Tom · Reply from Mélanie (technician)", part FLUID-UNI-100.
- Quote: "Quote · ready for your OK · €303.62 excl. VAT". "Approval: waiting for your OK." big button "Approve the quote" · "Reject it". "Historical median: 6 days from request to send." Rows: Travel €79.00 / 2026 rate card; Labour 1.5 h €92.00 "over 532 similar visits" / 2026 rate card (Île-de-France)…; Recharge fluide frigorigène (kg) (FLUID-UNI-100) €86.62 / Parts catalogue; fitted on 29 of 532 past visits. "Open the quote PDF".
- After approve and after reload: "Quote · sent · €303.62 excl. VAT", "Approval: approved. When the customer says yes: Record the customer's yes", timeline line "You approved a quote".
- Tom page: "6 days: the median wait from request to sent quote." and "834 of 4,830" sent quotes (source for L02).
- Lewis's prompt strings (€250.42, JOINT-UNI-100, 1893 visits, "Approval: pending") no longer match the app. They are not used.

## Cue log (film time, 25 fps)

| Cue | In–out | Source selector / text | Note |
|---|---|---|---|
| L01 | 4.8–10.8 | `.bubble-row` "Customer to Tom" native crop, x1.25 | Over slate. Needs real take for speaker clearance. |
| L02 | 25.0–31.8 | Editorial: "6 days" / "median · request → sent quote" / "4,830 sent quotes · historical" on app paper | Over slate. Needs real take. |
| CLK1 | 39.6–40.4 | Ring at `button "Try a repair quote"` centre | Headless capture has no pointer; ring marks the logged click point. |
| L03a | 51.6–58.4 | Underline: "Tom to Mélanie Dufour · Internal question" | Shifted from nominal 48.6: case was ready at 48.7, scroll settled 51.4. |
| L03b | 53.6–58.4 | Underline: "Mélanie Dufour to Tom · Reply from Mélanie (technician)" | Nominal 52.8. |
| L04a | 59.8–74.6 | 2 px accent rings 4 px outside both "2026 rate card" cells | Measured from `.table-scroll td`. |
| L04b | 64.6–74.6 | Underline "over 532 similar visits" (2 client rects, wraps) | |
| L04c | 67.3–74.6 | Ring "Parts catalogue; fitted on 29 of 532 past visits" cell | |
| L04d | dropped | Optional amount bracket | Omitted: header amount sits near the Approve button. |
| CLK2 | 75.6–76.4 | Ring at `button "Approve the quote"` | Real click at 75.61. |
| L05 | 79.0–83.0 | Caption "Approved by a person" in right gutter | Approved state visible from 78.1. SANDBOX lines dropped (owner decision). |
| L06a | 83.4–85.4 | Caption "RELOAD" | Real reload at 83.40. |
| L06b | 88.0–92.6 | Caption "After reload, still approved" | Page returned at 87.8. |
| L07 | 114.0–117.92 | End card on paper: "Brévane can't hire anyone." / "So it hires software." / "EDINA · kaoly-brevane.vercel.app" | Fades to clear over black in 8 frames. Hold is 3.3 s; the 11-word rule asks 4.6 s. Cut kept locked. |
| L03 SANDBOX pill | dropped | | Owner decision. |

Checks done: alpha YMAX = 0 at first and last frame; t=0, last frame and t=TOTAL asserted transparent in `render.py`; `alpha-check.mp4` shows testsrc2 through all empty areas, no halos on strokes.

## What needs the real take

- 0:00–0:36: thermometer opening, actor shots H01–O03. L01 and L02 positions are not verified for speaker and phone clearance.
- 1:33–1:54: payoff shots (left clear in the overlay).
- The PDF beat (S08): not in the provisional capture. A headless recorder cannot show the PDF tab.
- All 0:36–1:33 cue times and boxes are measured on this capture. A new capture (new case, new technician name, other zoom) needs a rerun of steps 1–2 below.
- No audio: Whisper word alignment not done.

## Rerun

```sh
cd launch-film/hero-overlay
python3 -m venv .venv && . .venv/bin/activate && pip install Pillow numpy playwright && python -m playwright install chromium
# 1. Provisional capture (skip with a real take.mov). Creates one new case on the live app.
python record.py rec && cp rec/record-log.json source/ && cp rec/crop_customer.png assets/
#    then copy boxes/text from source/record-log.json into crops.json and timeline.js GEO (film offset = 39.6 - events.clk1)
./make_provisional_take.sh rec/*.webm "$(python3 -c "import json;print(json.load(open('source/record-log.json'))['events']['clk1']-3.6)")" take.mov
# 2. Frames
python render.py render && cd render && cp ../take.mov .
ffmpeg -framerate 25 -i alpha/f%04d.png -c:v libvpx-vp9 -pix_fmt yuva420p -auto-alt-ref 0 -b:v 0 -crf 26 overlay_alpha_1080.webm
ffmpeg -f lavfi -i "testsrc2=size=1920x1080:rate=25" -c:v libvpx-vp9 -i overlay_alpha_1080.webm \
  -filter_complex "[0:v][1:v]overlay=0:0:format=auto:shortest=1[v]" -map "[v]" -c:v libx264 -crf 30 -pix_fmt yuv420p alpha-check.mp4
ffmpeg -i take.mov -c:v libvpx-vp9 -i overlay_alpha_1080.webm \
  -filter_complex "[0:v]fps=25,scale=1920:1080[v0];[v0][1:v]overlay=0:0:format=auto:shortest=1[v]" \
  -map "[v]" -map 0:a:0 -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a aac -ar 48000 -movflags +faststart hero-preview.mp4
```

`render.py` captures each unique layer state once (168 of 2950 frames) and reuses it for identical frames. The capture method is unchanged.
