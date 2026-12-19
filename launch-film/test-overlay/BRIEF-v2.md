# BUILD TASK v2 — "Quote" overlay, typographic (REPLACES the v1 table)

The v1 file `quote-overlay-v1.html` was rejected: it rebuilt the app's whole 4-column quote table as a big white sheet (dense text, wrapped cells, 20 px type, reads like an admin screenshot with annotation lines). **Do not make a table, a sheet, or a card.** This v2 is type over live action, the way the YC launch films do it.

Write `quote-overlay.html` (new file, 1920×1080, transparent, deterministic `window.setT(t)`), a `preview.html` (can be minimal) and README.md. You may read `BRIEF.md` for the shared context (the read, the tokens, the font files, the router) but **where this file conflicts with BRIEF.md, this file wins.**

## The reference look (this is the bar)

- **Maritime (YC F26, 1:12)** — 0:06–0:18: a huge thin numeral over live action with a small-caps label directly above it ("CONCURRENT USERS" / "10,000"); 0:15–0:18 "03 MONTHS" + black pills sliding in. White type, NO box behind it.
- **Ramp — "Introducing Glass"** — 0:25–0:28: a thin 1 px leader line linking a number to the thing it names.
- **Wato** — one keyword highlighted inside a caption.
- **Composal teardown rule** — text stays still ≥ 1.0 s + 0.33 s per word; calm, no bounce.

So: white Neue Regrade type on transparent, huge numerals, small-caps letterspaced labels above them, black pills for sources, one thin leader line — no white panels, no table borders, no washes.

## Frame & type

- 1920×1080, `html,body{background:transparent;margin:0;overflow:hidden}`; everything lives in the **right half**: a 768 px column, left edge **x = 1056**, right edge 1824. Left-aligned within the column. Vertical anchor: the numeral baseline sits around y = 520–560.
- Font: `fonts/NeueRegrade-*.woff2` only (Regular 400 / Medium 500 / Semibold 600 / Bold 700 — `@font-face` as in v1).
- Colours: main text `#FDFDFC` · muted `rgba(253,253,252,.62)` · pill: background `rgba(12,12,12,.82)`, text `#FDFDFC`, 1px border `rgba(253,253,252,.22)`, radius 999px · highlight chip: paper `#FDFDFC` with ink `#1a1a16` · leader line `rgba(253,253,252,.45)`.
- Every text element gets a soft shadow so it reads on any wall: `text-shadow: 0 2px 26px rgba(0,0,0,.45)`. Nothing else (no glow).
- Sizes (1920×1080): label caps 22 px / 500 / tracking .16em / uppercase · eyebrow 18 px / 500 / tracking .24em / muted · pill 17 px caps / padding 9px 20px · **numeral 208 px / 500 / tabular-nums / line-height .86** · total numeral 268 px · secondary line 46 px / 500 · chip 24 px / 500.
- Motion: opacity 0→1 + translateY 10→0, 8–10 frames, ease-out cubic; exit 5 frames; then still. **No counts, no scale pops, no continuous drift.** One exception: the total numeral gets ONE digit settle (11.42 → 11.68 s), then hard value.

## Exact strings (use these, character for character — they are the live app's words)

- eyebrow: `TOM · QUOTE DESK`
- line: **Quote** · ready for review   (word "Quote" is 700, the rest 400 — same as the app's message header)
- source values: `2026 rate card` · `Parts catalogue`
- travel label: `TRAVEL (FLAT FEE, ÎLE-DE-FRANCE)` · amount `€79.00`
- labour label: `LABOUR, 1.5 H` · amount `€92.00` · secondary `1.5 h × €92.00 = €138.00` · chip text `1,893 similar visits` · small note `median 72 min on site`
- joint label: `JOINT DE PORTE MAGNÉTIQUE · JOINT-UNI-100` · amount `€33.42`
- total label: `TOTAL · EXCL. VAT` · amount `€250.42`
- sources beat: three rows `Travel → 2026 rate card`, `Labour → 2026 rate card`, `Joint → Parts catalogue`

(Uppercase in labels is a CSS text-transform — keep the strings as written above in the markup.)

## Timeline (t = seconds; same beat clock as v1)

- **0.0–2.4 — "Tom prices it from the 2026 rate card."**
  - 0.15: eyebrow `TOM · QUOTE DESK` fades up (top, y≈232).
  - 0.8: the `Quote · ready for review` line (46 px) fades up under it.
  - 1.5: a black pill `2026 RATE CARD` fades in at the column's right edge, connected to the line by a 1 px leader (drawn 1.5→1.9).
  - 2.3–2.45: line + pill fade out (eyebrow stays).
- **2.4–3.6 — "Travel: €79."**
  - 2.45: label `TRAVEL (FLAT FEE, ÎLE-DE-FRANCE)`; a 1 px leader from the label's right end to a pill at the column right edge `2026 RATE CARD` (leader draws 2.6→3.0).
  - 2.55: numeral `€79.00` (208 px) fades up. Hold to 3.55, out by 3.6.
- **3.6–9.0 — "Labour: €92 an hour for one and a half hours — the median of 1,893 similar visits."**
  - 3.6: label `LABOUR, 1.5 H` + leader + pill `2026 RATE CARD`; 3.7: numeral `€92.00` (208 px).
  - 4.9 ("one and a half hours"): the secondary line `1.5 h × €92.00 = €138.00` (46 px) fades up under the numeral (still inside the column).
  - 6.4 ("the median of 1,893 similar visits"): the **paper chip** `1,893 similar visits` (paper bg, ink, 24 px) fades in under that line, with the small note `median 72 min on site` in muted 22 px beside it (no box).
  - Hold to 9.0; all these fade out 8.9–9.05.
- **9.0–11.2 — "The seal: €33.42 from the parts catalogue."**
  - 9.05: label `JOINT DE PORTE MAGNÉTIQUE · JOINT-UNI-100` (22 px caps; it is long, keep on one line at ~24 px if 22 overflows — no wrap); leader + pill `PARTS CATALOGUE`; 9.15: numeral `€33.42`.
  - Hold to 11.15.
- **11.2–13.4 — "Total: €250.42 excluding VAT."**
  - 11.2: everything above swaps out.
  - 11.25: label `TOTAL · EXCL. VAT`; 11.3: numeral `€250.42` at 268 px.
  - Digit settle: from 11.42 to 11.68 each digit shows two wrong digits then the right one (fixed intermediate digits, e.g. `€3049.17` → `€2599.42` → `€250.42`), easing out; at t ≥ 11.68 the text is exactly `€250.42`.
  - Hold to 13.45.
- **13.4–15.4 — "Every line shows its source."**
  - 13.5: three source rows fade in, stacked under the total (x = column left, y ≈ 700, 26 px, letter-spacing .04em, white 85%), 0.12 s apart: `Travel → 2026 rate card` / `Labour → 2026 rate card` / `Joint → Parts catalogue`.
  - Three thin leader lines fan from the bottom of the total numeral down to the left edge of each row (1 px, 45 % white; drawn 13.6→14.2 via clip or dash).
  - Hold to 15.4.
- **15.4–17.0** — hold.
- **17.0–17.8** — the whole overlay fades out (wrapper opacity 1→0).
- t = 18 → empty; t = 0 → empty.

`window.TOTAL = 18`, and all times in one top-of-script object `TL`.

## Technical

- Same deterministic API as v1: `window.setT(t)` sets every style; no CSS transitions/animations/timeouts.
- `?plate=1` = a dark warm stand-in background (as v1) for preview; `?t=12` = still.
- README: timeline table + which element is which.
- No debug text, no buttons in `quote-overlay.html`.
