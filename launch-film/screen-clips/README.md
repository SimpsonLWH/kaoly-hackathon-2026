# Brévane screen clips for Ash

Open [index.html](index.html) to play the nine clips, or scan [contact-sheet.png](contact-sheet.png). [clips.json](clips.json) lists the files, durations in seconds, start URLs, prompts, camera targets, and clicks for the delivered takes.

The clips total 2:12.92. Each MP4 has one 1920 × 1080 H.264 High video stream at 25 fps, yuv420p, CRF 16, fast start, and no audio stream.

## What each clip shows

| Clip | Seconds | On screen |
| --- | ---: | --- |
| 01 Team overview | 9.56 | Tom, Billing chaser, Dispatch, and Parts coordinator, then the two visitor counters. |
| 02 Org gaps | 11.32 | 150 people, three AI employees and their owners, then the parts, renewals, and warranty gaps. |
| 03 Tom quote | 28.32 | The cold-room leak, Tom's question, travel, labour, and part prices, the €240.33 total before VAT, and one approval. |
| 04 Email | 11.92 | The ice-machine request, Tom's reply marked **Sent by email**, and the case's €232.39 quote PDF. |
| 05 Billing | 12.72 | 176 overdue restaurant-chain invoices worth €131,781.96 including VAT, followed by the largest balances. |
| 06 Dispatch | 11.24 | Dispatch reports 8 of 18 technicians free in Lyon. The app interprets Thursday as 3 December 2026. |
| 07 Hire | 24.04 | Three bottlenecks, the warranty hire, the new employee, then the **Warranty claims to file now** document: its 16-claim table and the drafted claim message in French. |
| 08 Dead quotes | 13.72 | 34 unsent drafts with €527,644.71 face value. Tom reviews the €8,242.09 refrigerated-cabinet quote after 78 days. |
| 09 Contradictions | 10.08 | The CEO's billing claim, its detail page, then the crossed-out claim beside 484 visits and €119,710 before VAT. |

All amounts, dates, counts, and wording come from [the live app](https://kaoly-brevane.vercel.app/) on 19 December 2026. Each take used a fresh browser context. The overview counters cover all visitors and changed during capture. The other numbers come from the displayed cases, employee replies, document summary, waiting list, and company brain. These are app results, not independently verified financial figures.

## Differences from the brief

- **03:** The app said **waiting for your OK** before approval. It then showed **Quote · sent**, **Approval: approved**, and **You approved a quote**. The timeline did not display **No email was sent** within 65 seconds. The take ends on the approved state. The approval was not repeated. The recording used the original timestamped browser frames after the wait timed out.
- **04:** Headless Chromium downloads the PDF. The last shot uses the first page of that case's PDF rendered by Poppler at frame width, without a browser toolbar.
- **07:** Re-recorded after the hire reset: the script now clicks the **Warranty claims to file now** link after the hire, which opens the document table (16 claims, €4,040.64) and the drafted claim message in French. The take is 24.04 s. The earlier 20.24 s take ended at the summary; it was replaced.
- **08:** The first case never showed **Send this 78-day-old quote**. The second take uses the app's wording, **It has waited 78 days**, and shows the original price. Each fresh session used **Let Tom work this one** once. Neither quote was approved or sent.
- **09:** The specified claim and numbers are on **Are we billing everything?**, not **Quote Turnaround Claim**. The detail page rounds the figures, so the clip returns to the card for the exact figures and strike-through.

The app's own hover controls and reactions appear in some shots. The only added graphic is the pointer. No one clicked **Reject it**, **Record the customer's yes**, a send action, a plan approval, or the voice control.

## Rerun

Run these commands from `screen-clips/` on the capture Mac. `node capture.cjs` visits the live site again, including the quote approval and warranty hire in new sessions. It replaces each successful export. To capture selected clips only, pass their numbers, for example `node capture.cjs 1 2 9`. The script does not retry failed actions automatically.

To check the existing exports and rebuild the review files **without any live actions**, run `python3 review.py`. It probes each stream, checks fast start, decodes each video through its last frame, and saves boundary sheets as `.work/first.png` and `.work/last.png`.

The capture uses Playwright 1.50.1 and Chromium headless shell 1248 at the paths in `capture.cjs`. It also needs Python 3 with Pillow, `pdftoppm`, macOS Menlo, and Homebrew FFmpeg and ffprobe. Chromium supplies timestamped PNG frames. `render.py` crops the camera inside those frames, draws the pointer, and pipes RGB frames to FFmpeg. Only idle waits and loading were cut. `.work/` holds local takes and review data. It is not needed to play the MP4s.
