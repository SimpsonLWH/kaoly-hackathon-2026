# Edina quote overlay

Open `preview.html` to scrub the warm stand-in plate. The buttons step one frame at 25 fps.
For a still, open `quote-overlay.html?plate=1&t=3.2`. Omit `plate=1` for capture.

## Capture

Use a 1920 × 1080 viewport at device scale 1. Enable transparent screenshots
(`omitBackground: true` in Playwright). Wait for `document.fonts.ready` once.
Call `window.setT(frame / 25)` before each capture. Frames 0 through 449 cover
`window.TOTAL` (18 seconds). Seeks work in either direction.

## Timing

Edit `TL` at the start of the overlay script. Values are seconds.

| Beat | Seconds | Picture |
| --- | --- | --- |
| Rate card | 0–2.4 | Heading, table and rows enter from 0.1 to 0.9. Sources brighten at 1.6–2.3. |
| Travel | 2.4–3.6 | Wash and flat-fee leader. |
| Labour | 3.6–9 | Hourly calculation. At 5.5 the sample size gets a highlight and a second leader. |
| Seal | 9–11.2 | Part number and catalogue leader. The source brightens at 10.1. |
| Total | 11.2–13.4 | Table dims to 45%. The header price gives way to the total, which rolls from 11.4 to 11.65. |
| Sources | 13.4–15.4 | Table returns to full opacity. Underlines draw 0.16 seconds apart. |
| Hold | 15.4–17 | Table, underlines and total stay still. |
| Fade | 17–17.8 | Paper and ink fade together. |
| Tail | 17.8–18 | Transparent without the preview plate. |

## Copy and layout

Edit the paragraph, table cells and `.note` spans in `quote-overlay.html`.
The large total reads `#price`. The line amounts and calculation are literal copy,
so update them together. Keep `#sample` around the words the second leader points to.
Check long replacements at `?plate=1&t=6.4` and the final price at `?plate=1&t=12`.

The 1036 px paper sheet ends 96 px from the right edge. It reserves 210 px for
annotations so the leaders can end outside the table without leaving the frame.

| Token | Value |
| --- | --- |
| Paper, ink, accent | `#FDFDFC`, `#1a1a16`, `#41607f` |
| Table | 1 px `#ECECE9`, 10 px radius, `rgba(25,25,21,.06)` header |
| Neue Regrade | Local WOFF2, weights 400, 500, 600 and 700 |
| Cells | 20.3/29 px, 9 × 17.4 px padding, medium headers, regular body |
| Paragraph | 21.75/35.344 px, bold Quote |
| Notes and total | Medium 18/23 px notes, 20 px label, 160 px tabular digits |
| Emphasis | 10% accent rows, 14% sample, 40% ink leaders, 35% ink underlines |
