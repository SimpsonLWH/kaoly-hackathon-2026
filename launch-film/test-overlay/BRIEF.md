# BUILD TASK — "Quote" overlay for the Edina launch-film test read

You are building a **video overlay**: a transparent 1920×1080 HTML page that is composited over a phone video of one person (Lewis) reading a 15-second line from the script. We capture its frames in a browser and matte them to alpha, so the page must be deterministic: `window.setT(seconds)` sets the exact visible state for any time; no CSS animations, no timeouts, no requestAnimationFrame.

Work only inside this folder (`test-overlay/`). Do not edit anything outside it.

---

## 1 · What the reader says (the timeline is built on this exact read)

He stands in the **left third** of a 1920×1080 frame, facing camera; **the right half of the frame is empty wall**. The whole overlay lives in that right half.

| clock (s) | spoken line (exact) |
|---|---|
| 0.0–2.4 | "Tom prices it from the 2026 rate card." |
| 2.4–3.6 | "Travel: €79." |
| 3.6–9.0 | "Labour: €92 an hour for one and a half hours — the median of 1,893 similar visits." |
| 9.0–11.2 | "The seal: €33.42 from the parts catalogue." |
| 11.2–13.4 | "Total: €250.42 excluding VAT." |
| 13.4–15.4 | "Every line shows its source." |
| 15.4–17.0 | hold (silence) |
| 17.0–17.8 | everything fades out |

These are nominal timings for the build. They will be nudged to the real take later — put every time in one `const TL = {...}` object at the top of the script.

---

## 2 · The rule: it must be OUR UI, exactly

Reference screenshot: `ref/quote-ui-live.png` (a crop of the live app's quote message, 2× — read it first).
Live app: https://kaoly-brevane.vercel.app. Fonts: `fonts/NeueRegrade-{Regular,Medium,Semibold,Bold}.woff2` (the site's own face — use them via @font-face; never a system or Google font).

**Live design tokens (measured from the app, 19 Dec 2026):**

- Page paper: `#FDFDFC` · ink: `#1a1a16` · muted ink: `rgba(25,25,21,.72)` · sub text: `#737266`
- Accent (links / focus): `#41607f`
- Table: border `1px solid #ECECE9`, radius `10px`, no outer shadow
- Table header cell: background `rgba(25,25,21,.06)`, font `500 14px/20px`, padding `6px 12px`
- Body cells: font `400 14px/20px`, padding `6px 12px`, colour `#1a1a16`
- Paragraph in a bubble: `15px/24.375px` Neue Regrade; `strong` = Bold 700
- Author name: 600 14px/21px · timestamp: `rgba(25,25,21,.72)`
- The app is paper-flat: no gradients, no glow, no shadows except a hairline.
- At 1080p the app's thread column is 714 CSS px wide. **Scale the UI up ≈1.45×** so the 714-px-wide block becomes ~1040 px wide in the overlay's right half (x ≈ 860–1900 … keep 80 px right margin). All type sizes scale with it (body cell 14→20.3 px, paragraph 15→21.8 px, etc.). Keep pixels crisp (even sizes where you can).

**Exact text (copy character for character — these are the live app's words):**

- Header paragraph: **Quote** · ready for review · €250.42 excl. VAT   (the word Quote is `<strong>`)
- Table header: `Line` · `Qty` · `Unit` · `Source`
- Row 1: `Travel (flat fee, Île-de-France)` | `1` | `€79.00` | `2026 rate card`
- Row 2: `Labour, 1.5 h (median 72 min on site over 1893 similar visits; billed per half-hour started, 1 h minimum)` | `1.5` | `€92.00` | `2026 rate card`
- Row 3: `Joint de porte magnétique (JOINT-UNI-100)` | `1` | `€33.42` | `Parts catalogue`

(Same numbers/characters as the live app: note "1893" has no comma in the app text; "1.5 h" has a space; the euro sign is directly before the number.)

Layout: the quote block is one column in the right half, top-aligned around y ≈ 170 (leave a 96 px safe margin top/right). A small **quote mark / eyebrow** is allowed above it only if it uses the same type (e.g. `TOM · QUOTE DESK` in 500 13 px letterspaced caps `rgba(25,25,21,.45)`) — nothing else decorative.

---

## 3 · The inspiration — these are the ONLY motion ideas allowed

From the YC launch-film research (all verified earlier today):

1. **Ramp — "Introducing Glass", 0:25–0:28**: a token counter rises above a desk on a **thin 1 px leader line** attached to the mouse. → Use **thin 1px leader lines** (ink at ~35–45 % opacity, 1 px, square ends) from a word in the quote to a small annotation in the same Neue Regrade (small caps, ~20 px at 1080p). No boxes around annotations, no arrows, no glow.
2. **Maritime (YC F26, 1:12), 0:06–0:18**: big thin numeral over live action with a small-caps label ("CONCURRENT USERS" / "10,000"), then "03 MONTHS" + pill labels. → For "Total: €250.42 excluding VAT" show a **large numeral `€250.42`** (≈ 150–170 px, Neue Regrade Medium, tabular) with the small-caps label `TOTAL EXCL. VAT` above it in the same accent as the topline. One **roll** (like a slot counter settling: 4→5→2, 2→5→0) is allowed once, ~200 ms, ease-out; it must land exactly on €250.42. Nothing else animates about it.
3. **Wato — 1:21–1:32**: white captions build word by word with ONE keyword highlighted. → On "the median of 1,893 similar visits", **highlight `1893 similar visits` inside the Labour row** with a soft wash in accent at 12–16 %, and let a leader line run from it to the small annotation `1,893 similar visits · median 72 min on site` (caps, small).
4. **Veriad (0:00–0:05), Wato, Oxus (0:00–0:04)**: quiet word-by-word / line-by-line build on a held frame; **no boxes, no cards, no fly-ins with bounce**. Entrances are opacity + 8–12 px translate, ease-out, 6–10 frames at 25 fps, and then flat — never floating, never springy.
5. **Composal teardown**: on-screen text holds still for at least **1.0 s + 0.33 s per word**; motion is calm and physical; no glitch, no light leak, no bouncing logo.

**Banned (the earlier sample was rejected as AI slop):** dark glass cards, `backdrop-filter` blur panels, gradients, neon/glow, big rounded-corner cards (~20 px+) as containers, drop-shadow bloom, emoji or icons, spinner rings, "AI" sparkle, generic Inter/system fonts. No container cards at all: use the app's real table (border `#ECECE9`, radius 10 px) and paper-flat text on transparent background. Text colour on transparent must stay ink `#1a1a16`; where it needs to be legible over dark footage put it on a **paper `#FDFDFC` panel with a hairline border** — the same as the app's own paper.

---

## 4 · The beat-by-beat animation (must be driven by `window.setT(t)`, t in seconds)

Define everything on the same `TL` timeline.

- **0.0 → 2.4 — "Tom prices it from the 2026 rate card."**
  - 0.1–0.9: the quote block fades up: the header paragraph, then the table header row and its 3 rows (blank rows fade in at once). Opacity 0→1, translateY 8→0, ease-out, 8 f. No scale.
  - On "2026 rate card" (~1.6–2.3) the three Source cells (`2026 rate card` ×2, `Parts catalogue`) brighten from 60 % to 100 % ink for ~0.6 s. Nothing else.
- **2.4 → 3.6 — "Travel: €79."**
  - The Travel row gets a wash (accent 10 %) and a **leader line** runs from `€79.00` to an annotation outside the table's right edge: `FLAT FEE · ÎLE-DE-FRANCE` (caps, 500, 13–20 px scaled). The line draws left→right in ~10 f.
  - Row wash clears when the next phrase starts.
- **3.6 → 9.0 — "Labour: €92 an hour for one and a half hours — the median of 1,893 similar visits."**
  - ~3.6: the Labour row wash + a leader line from `€92.00` to `1.5 H × €92.00 = €138.00`. (Plain text, no box.)
  - ~5.5: highlight `1893 similar visits` inside the Labour cell (wash accent 14 %); a second leader line from that phrase to the annotation `MEDIAN 72 MIN ON SITE · 1,893 VISITS`. Keep both visible until the row dissolves (~9.0).
- **9.0 → 11.2 — "The seal: €33.42 from the parts catalogue."**
  - Joint row wash; leader line from `€33.42` to `JOINT-UNI-100 · PARTS CATALOGUE`.
  - On "parts catalogue" the `Parts catalogue` cell brightens (ink 60→100 %).
- **11.2 → 13.4 — "Total: €250.42 excluding VAT."**
  - The table dims to 45 % for this beat.
  - The big numeral enters at ~11.4: `€250.42` (Medium 500, ~160 px, tabular figures), with the small-caps label above: `TOTAL EXCL. VAT`. It replaces the header paragraph's amount (same words, same numbers).
  - One digit settle roll, 11.4 → 11.65 (ease-out), landing exactly on `€250.42`. It must be a hard value at t ≥ 11.7.
  - Label stays; numeral holds until fade.
- **13.4 → 15.4 — "Every line shows its source."**
  - The table returns to 100 %; the three Source cells get a thin underline (1 px, ink 35 %), drawn left→right in ~8 f, one after another 4 f apart. The numeral stays.
- **15.4 → 17.0** — hold everything still.
- **17.0 → 17.8** — whole overlay fades out (opacity 1→0).
- After 17.8 nothing (t ≥ 18.0: fully empty).

Nothing may move except as listed. No continuous drift, no parallax, no particles.

---

## 5 · Deliverables (write these files here)

1. **`quote-overlay.html`** — the overlay. Requirements:
   - 1920×1080 fixed, `html,body{background:transparent;margin:0;overflow:hidden}`.
   - All CSS/JS inline; fonts referenced as `fonts/NeueRegrade-*.woff2` relative paths (`@font-face`).
   - A single `window.setT(t)` that sets every element's style for time t. Nothing time-based outside it.
   - `?plate=1` adds the stand-in background (use a dark warm gradient like the earlier sample) for preview; `?t=3.2` sets a still frame for screenshots; without `?t` call `setT(0)`.
   - expose `window.TOTAL = 18`.
2. **`preview.html`** — `<video>`-free simple page that shows the overlay in an iframe at `?plate=1` with a button to scrub `setT` (optional, small).
3. **`README.md`** — the timeline table (beat → time → what happens), the tokens used, and how to change the copy.

Sanity: at t=0 and t=18 the frame must be fully transparent (nothing visible). At t=12.0 the big numeral must read exactly `€250.42`.

Do not add extra UI like buttons, loading spinners, or debug text to `quote-overlay.html`. (`preview.html` may have controls.)
