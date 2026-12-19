# TEST SCRIPT — the quote line (from C · S04)

Read this on camera; I overlay the quote UI on top of your video.

---

## Say this (exactly)

> Tom prices it from the 2026 rate card.
>
> Travel: €79.
>
> Labour: €92 an hour for one and a half hours — the median of 1,893 similar visits.
>
> The seal: €33.42 from the parts catalogue.
>
> Total: €250.42 excluding VAT.
>
> Every line shows its source.

(6 sentences, ~41 words, ~15 seconds at a calm read.)

**Delivery:** calm, flat, explaining. A small pause after each full stop (about half a second).
Say euro amounts as "seventy-nine", "ninety-two", "thirty-three forty-two", "two fifty forty-two".
No smile to camera, no pointing. You're talking to the viewer, not selling.

---

## How to shoot it (phone, 1 take)

- **Landscape 16:9**, 1080p or 4K, **25 or 30 fps**, main rear lens 1× (no ultra-wide, no portrait).
- **Stand in the LEFT THIRD of the frame.** Leave the right half completely empty — plain wall.
  The overlay is 1036 px wide and hangs on the right side (x ≈ 790→1820 of 1920).
- Camera about 1.5–2 m away, at eye level; frame from mid-chest up. Don't move around much.
- **Start the recording, clap once, wait 1 second, then read.** (The clap is my sync point.)
- Quiet room. No music. One continuous take, no cuts. If you fluff a line, stop and start a fresh take.
- Send me the file (path or upload) — I'll matte the overlay, composite it over your video with the
  leader lines, the numeral and the source highlights, and send it back.

---

## What the overlay will do (built from the live app's own quote block)

| while you say | on screen, right half |
|---|---|
| "Tom prices it from the 2026 rate card." | The real quote block fades up: **Quote** · ready for review · €250.42 excl. VAT + the Line / Qty / Unit / Source table |
| "Travel: €79." | Travel row wash + a thin leader line from €79.00 → `FLAT FEE · ÎLE-DE-FRANCE` |
| "Labour: €92 an hour for one and a half hours — the median of 1,893 similar visits." | Labour row wash + leader line → `1.5 H × €92.00 = €138.00`; then a highlight on **1893 similar visits** + leader → `MEDIAN 72 MIN ON SITE · 1,893 VISITS` |
| "The seal: €33.42 from the parts catalogue." | Joint row wash + leader line → `JOINT-UNI-100 · PARTS CATALOGUE` |
| "Total: €250.42 excluding VAT." | The table dims; a big `€250.42` rolls to rest with small-caps `TOTAL EXCL. VAT` |
| "Every line shows its source." | The table returns; the three Source cells get thin underlines |
| (silence, then out) | Hold 1.5 s, then everything fades |

Built by Devin (`gpt-6-3-astra-medium`) from `BRIEF.md`; source in `quote-overlay.html`; stills to check
`?plate=1&t=6.5` and `?plate=1&t=12`.
