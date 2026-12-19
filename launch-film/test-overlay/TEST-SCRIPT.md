# TEST SCRIPT — the quote line (from C · S04)

Read this on camera; the overlay goes on top of your video.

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
  The overlay column is 768 px wide at x = 1056→1824 of 1920.
- Camera about 1.5–2 m away, at eye level; frame from mid-chest up. Don't move around much.
- **Start the recording, clap once, wait 1 second, then read.** (The clap is the sync point.)
- Quiet room. No music. One continuous take, no cuts. If you fluff a line, stop and start a fresh take.
- Send the file (path or upload) — the overlay is matted to alpha and composited on your take.

---

## What the overlay does (v2 — typographic, no table, no card)

White Neue Regrade over your footage. Everything in the right-half column, left-aligned at x 1056.

| while you say | on screen (right half) |
|---|---|
| "Tom prices it from the 2026 rate card." | Eyebrow `TOM · QUOTE DESK`; then `Quote · ready for review` with a black pill `2026 RATE CARD` on a 1 px leader |
| "Travel: €79." | `TRAVEL (FLAT FEE, ÎLE-DE-FRANCE)` + leader + pill `2026 RATE CARD`; **€79.00** at 208 px |
| "Labour: €92 an hour for one and a half hours — the median of 1,893 similar visits." | `LABOUR, 1.5 H` + pill; **€92.00**; then `1.5 h × €92.00 = €138.00`; then the paper chip **1,893 similar visits** + `median 72 min on site` |
| "The seal: €33.42 from the parts catalogue." | `JOINT DE PORTE MAGNÉTIQUE · JOINT-UNI-100` + pill `PARTS CATALOGUE`; **€33.42** |
| "Total: €250.42 excluding VAT." | `TOTAL · EXCL. VAT`; **€250.42** at 268 px (one digit settle, lands at 11.68 s) |
| "Every line shows its source." | three rows: `Travel → 2026 rate card`, `Labour → 2026 rate card`, `Joint → Parts catalogue`, with thin leader lines fanning from the total |
| (silence) | hold to 17 s, fade 17.0–17.8 s |

Built by Devin `gpt-6.3-astra-medium` from `BRIEF-v2.md`; source `quote-overlay.html`.
Stills to check: `?plate=1&t=2.9` (travel), `?plate=1&t=6.9` (labour), `?plate=1&t=12` (total), `?plate=1&t=14.5` (sources).
v1 (the rejected table version) is kept as `quote-overlay-v1.html`.
