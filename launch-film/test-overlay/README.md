# Quote overlay v2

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
| Rate card | 0–2.45 | `#eyebrow` enters at 0.15 and stays. `#intro` starts at 0.8. The pill enters at 1.5 and the leader draws until 1.9. The intro fades at 2.3. |
| Travel | 2.45–3.6 | `#travel` shows the label and pill, then €79.00 at 2.55. The leader draws from 2.6 to 3. The group fades at 3.55. |
| Labour | 3.6–9.05 | `#labour` shows €92.00 at 3.7, `#calculation` at 4.9 and `#evidence` at 6.4. The group fades at 8.9. |
| Seal | 9.05–11.2 | `#joint` pairs the part number with the catalogue. €33.42 enters at 9.15. The group fades at 11.15. |
| Total | 11.25–13.5 | `#total` shows the VAT label, then `#price` at 11.3. Two fixed values flash at 11.42 and 11.51. The price locks at €250.42 at 11.68. |
| Sources | 13.5–15.4 | `#sources` adds three rows 0.12 seconds apart under the total. `#fan` draws three paths from 13.6 to 14.2. |
| Hold | 15.4–17 | The eyebrow, total, and sources stay still. |
| Fade | 17–17.8 | `#overlay` fades as a unit. |
| Tail | 17.8–18 | Transparent without the preview plate. |

## Copy and layout

Edit the text inside each `section` in `quote-overlay.html`. Update `.amount`,
`#calculation`, and `#price` together. The script reads the final price from the markup.
If you change a `.pill`, update its matching row in `#sources`.

The column spans x = 1056–1824. The joint label uses tighter tracking to fit its
leader and pill. The total uses a fixed 75% horizontal scale to keep its 268 px
type inside the column. Check these at `?plate=1&t=10` and `?plate=1&t=15`.

| Token | Value |
| --- | --- |
| Text and leaders | `#FDFDFC` at 100% for main text, 85% for sources, 62% for muted text, 45% for 1 px leaders |
| Text shadow | `0 2px 26px rgba(0,0,0,.45)` |
| Neue Regrade | Local WOFF2, weights 400, 500, 600 and 700 |
| Eyebrow and labels | 18 px at .24em and 22 px at .16em (.035em for the joint) |
| Amounts | 208 px, 268 px total, 500 weight, .86 line height |
| Intro and calculation | 46 px, regular with bold Quote for the intro, medium for the calculation |
| `.pill` | 17 px caps, 9 × 20 px padding, 82% black (`#0c0c0c`), 1 px paper border at 22% |
| `#sample` and note | 24 px `#1a1a16` on paper, 22 px muted note |
| Source rows | 26 px at .04em, 52 px line height including space between rows |
