# D · Overlay & edit cue sheet — "A Week Late"

Nothing here is a caption over a screen recording. Every overlay is either (a) the app's own words, captured from the live UI, or (b) one clearly editorial label sourced from the case data. **If a layer can't be placed, cut it — the native UI underneath is always the fallback.**

Timecodes match sheet C exactly. `f` = frames @25 fps (1 f = 0.04 s).

---

## 1 · The look in one page

| Element | Spec |
|---|---|
| Canvas | 1920×1080 · 25 fps · Rec.709 · audio 48 kHz |
| Screens in the frame | the native screen recording, 16:9, **never scaled below 100 %** and never recoloured; any crop is a slow 100 %→110 % push at most |
| Card | fill #FFFFFF at 96 % · radius 10 px · shadow `0 12px 32px rgba(0,0,0,.18)` · 1 px inner stroke `rgba(0,0,0,.06)` · 24 px padding at 1080p |
| Type | **Inter** (SIL Open Font Licence) or system SF Pro. One family. Body 30 px / 1.35 · label 15 px caps, tracking .08em, #5A5A5F · numeral 128 px tabular, weight 600 · headline 44 px weight 600 |
| Ink | #121214 on white · #F5F5F7 on near-black (#0E0E10) |
| Accent | one only — sample the app's own link colour from a still; use it for highlight strokes and nothing else |
| Contrast | body text ≥ 12 : 1 on card; labels ≥ 4.5 : 1; verify with a checker before export |
| Entry | opacity 0→100 and scale 96→100 % over **8 f** (0.32 s), ease-out · exit opacity 1→0 over **6 f** · then **flat, no float, no bounce** |
| Hold rule | every text layer stays still ≥ **1.0 s + 0.33 s per word** (Composal; our holds below already meet it — the request card is also spoken aloud) |
| Sound | sound cue = a recorded tick (the real trackpad click or a finger tap), −18 dBFS, placed on the layer's in-point · no stock SFX · no music in the first 36 s; later only if Lewis clears it, 12–20 dB under dialogue |
| Motion | calm and physical. No glitch, no light leak, no whip in the graphics, no counting numerals |
| Grain | one 35 mm grain (strength ~1.2) over the whole timeline so cards and live action sit in the same film |

**Shooting note that makes the overlays cheap:** H02 and O03 are shot **locked on a tripod** (or on books) with the speaker in the left third and the right half empty. Then no card needs a tracker — only a fixed anchor and a tiny 1–2 px manual drift for life.

---

## 2 · Sources to collect (native resolution, before any editing)

| File | What it is | How |
|---|---|---|
| `SCREEN_MASTER_<date>.mov` | **one continuous native screen recording**, Home → click → case → approve → reload → PDF, exactly as in A (fresh incognito window, 110–125 % zoom, pointer visible, 2880×1800 or 2560×1600 native) | ⌘⇧5 record window · no edits · keep the raw file |
| `STILL_01_home.png` | Home: lead line "Approve a card to see the money move." + the bakery row | ⌘⇧4 window grab / Chrome DevTools capture screenshot |
| `STILL_02_case_top.png` | Customer to Tom message | scroll to top, grab the window |
| `STILL_03_chase.png` | "Tom to Sandrine Henry · Internal question, not delivered" | window grab |
| `STILL_04_reply.png` | "Sandrine Henry to Tom · Reply from Sandrine (technician) … JOINT-UNI-100" | window grab |
| `STILL_05_timeline_missing.png` | Timeline: "Missing: exact door seal reference …" | window grab |
| `STILL_06_quote_table.png` | Quote · ready for review · €250.42 excl. VAT + the 3-row table | window grab |
| `STILL_07_quote_labour_line.png` | crop: the Labour line incl. "over 1893 similar visits" | crop from STILL_06, keep native pixels |
| `STILL_08_quote_pending.png` | "Approval: pending. Approve the quote · Reject it" + "Open the quote PDF" | window grab |
| `STILL_09_approved.png` | "Approval: approved. Quote approved…" + chip "Quote · sent…" | window grab |
| `STILL_10_timeline_approved.png` | the two new timeline lines incl. "Quote approved. No email was sent" | window grab |
| `STILL_11_reloaded.png` | same state after ⌘R | window grab |
| `STILL_12_pdf_heading.png` | PDF top: "QUOTE, NOT A COMMERCIAL OFFER" | window grab of the PDF tab |

Record the crop rectangles you use in `crops.json` (x, y, w, h in native px). **All of these are sandbox captures of a fresh case** — no personal data, no other session's thread. Before exporting, check the stills for the sidebar's "2 things need your OK", "Repair quote by email", or any name that is not in the script: crop or blur the sidebar out.

---

## 3 · Layer cue table

| ID | In → out (dur) | Source capture · crop | Wording (exact) · label | Anchor · tracking | Mask / occlusion | Entry · hold · exit | Sound cue | Native-UI fallback |
|---|---|---|---|---|---|---|---|---|
| **L00a** *(optional)* | 0:10.6 → 0:11.2 (0.6) | pure type, no source | `FRI 11 DEC · 16:42` (caps label, bottom-left) | bottom-left safe margin (x 96, y 960) — no tracking | none | 0→100 % in 6 f; killed by the whip at 0:11.2 | none | cut it |
| **L00b** | 0:12.8 → 0:14.0 (1.2) | pure type | `SAT 19 DEC · 09:12` — same style as L00a | top-left safe margin (x 96, y 84) over the X01 landing | none — sits over the mug's empty upper-left | 0→100 % in 8 f, hold 0.6 s, out 6 f | mug touch at 0:12.6 | type card over black: two lines, 11 Dec / 19 Dec (the H03-G fallback in C · X01) |
| **L01** | 0:04.8 → 0:11.0 (6.2) | **text only, exact from the case**: the customer message. Not a screenshot — set as text. Source: STILL_02. | Label `THE REQUEST` · body: “Our bakery freezer died overnight. The door does not close and there is ice on the seal. Can you quote a repair?” · tiny footer `Customer to Tom` | **right third of H02** — x 960→1800, vertically centred on Lewis’s eyeline (~y 420). If H02 is locked: fixed. If handheld: planar-track the window-frame corner (never the face or the text) with Fusion’s Planar Tracker | mask behind Lewis’s shoulder: hand-drawn polygon on the card’s left edge so it appears to sit *behind* him, not on top (26 f feather) | in: word "Our…" (0:05.2) → 8 f scale 96→100 + fade; hold; out at 0:10.8 in 6 f | soft tick on in | cut the card: the same words appear on screen at S02, in the real case |
| **L02** | 0:25.0 → 0:31.8 (6.8) | pure type — the number's source is `data/commerce/devis.csv`, 4,830 sent quotes (stat-sheet); put the footnote on the card | **`6 days`** (128 px numeral) / `median · request → sent quote` (30 px) / `4,830 sent quotes · historical` (15 px caps, #5A5A5F) · optional thin leader-line to the scrap | right half of O03 — x 980→1820, y centre ~470. Locked shot: fixed anchor. Small 2 px drift over the hold | none | appears on the word "six days": numeral mask-rise 10 f (translateY 16→0 + fade); no counting; hold; out 6 f at 0:31.8 | soft tick | cut the card; the VO still says it. Do not replace with another figure. |
| **L03a** | 0:48.6 → 0:52.6 (4.0) | chip graphic | `SANDBOX` (caps) · `internal question, not delivered` | top-right corner of the chase message block (x ≈ 1150, y ≈ 250 in the screen frame), **tracked to the message as the page scrolls** — anchor to the message block's top edge, not to the screen | none; sits above the message's top rule only, never over its text | 0→100 % 8 f; hold; out 6 f | tick | the UI already says "not delivered" — cut the chip |
| **L03b** | 0:52.8 → 0:56.8 (4.0) | chip graphic | `SANDBOX` · `technician reply — not a real message sent` *(short form: `technician reply`)* | top-right of the reply block, same tracking rule | none | same | tick | UI already says "Reply from Sandrine (technician)" — cut the chip |
| **L04a** | 0:59.8 → 1:02.8 (3.0) | STILL_06 crop: the two Source cells reading "2026 rate card" (Travel + Labour rows) | no words — a 2 px accent ring + soft outer glow round the two cells | tracked to the table rows; the table is in the screen recording (static) | ring only, 4 px outside the cell bounds; never over text | ring draws on 8 f left→right | tick | none needed — the cells say "2026 rate card" themselves |
| **L04b** | 1:04.6 → 1:07.4 (2.8) | STILL_07 crop: the words "over 1893 similar visits" inside the Labour label | small underline bracket + label chip `1,893 similar visits` (15 px caps) | bracket anchored to that phrase; chip sits in the empty cell margin right of the Labour line | underline below the text baseline; chip outside the table cell | bracket draws 8 f | tick | cut — the phrase is in the UI text |
| **L04c** | 1:07.3 → 1:09.6 (2.3) | STILL_06 crop: the "Parts catalogue" cell (Joint row) | no words — accent ring | as L04a | as L04a | ring draws 8 f | tick | cut |
| **L04d** *(optional)* | 1:08.3 → 1:10.0 (1.7) | STILL_06 crop: the header "€250.42 excl. VAT" | no words — a bracket under the amount | anchored to the quote header | never covers the digits | bracket 8 f | tick | cut — the header is the number |
| **L05** | 1:19.0 → 1:23.0 (4.0) | caption (type only) | `Sandbox: approved. No email sent.` (30 px, white card, bottom-right) | bottom-right over the timeline area, x 1180→1820 y 840→940; does **not** cover the timeline line itself | soft-edged shadow only; opacity 92 % so the page shows through slightly | in 8 f; hold; out 6 f | tick | the timeline already reads "Quote approved. No email was sent" — cut the caption |
| **L06a** | 1:23.4 → 1:26.0 (2.6) | graphic: a small `↻ RELOAD` flag — or simply the word `reload` in caps | `RELOAD` | top-left of the screen frame (x 90, y 70); no tracking | none | in 6 f, hold, out with the state returning | the real ⌘R key sound (record it) | the page's own reload is the evidence — cut the flag |
| **L06b** | 1:26.0 → 1:29.0 (3.0) | caption | `After reload — still approved` (30 px) | bottom-centre, below the timeline block | not over the quote chip or the timeline text | in 8 f; hold; out 6 f | tick | cut — the screen itself shows the unchanged state |
| **CLK-1** | 0:39.6 (12 f) | a 44 px circle ring, accent, 40 % opacity | none | at the click point on the bakery row | under the cursor, above the row text but ring-only | expands 0.6→1.0 scale, fades 12 f | the recorded click | the cursor itself |
| **CLK-2** | 1:15.6 (12 f) | as CLK-1 | none | centre of "Approve the quote" | ring only | as CLK-1 | the recorded click | the cursor itself |
| **TAG-1** *(optional)* | 0:04.4 → 0:08.0 | caption | `THE BAKERY · 11 DECEMBER` (caps label) | bottom-left | safe margin | in 8 f, out 6 f | none | cut |
| **TAG-2** *(optional)* | 0:17.4 → 0:21.0 | caption | `BRÉVANE OFFICE · 19 DECEMBER` | bottom-left | safe margin | same | none | cut |
| **L07** | 1:54.0 → 1:58.0 (4.0) | pure type (end card) | line 1: **Brévane can't hire its way out.** → line 2 (1:55.2): **So it hires software.** → 1:56.2: `EDINA · Tom, the quote desk · kaoly-brevane.vercel.app` → microline: `Live build, 19 Dec 2026 · sandbox: no email was sent` | centred block, black (#0E0E10) full frame | full | each line fades up 8 f, 1.0 s apart; hold to 1:57.6; fade 8 f to black | VO only; no sting | white URL on the last frozen frame of the approved case |

Checklist for every layer's **export / readability**: 1080p render → look on a phone at arm's length → every word readable without zoom → no layer covers evidence (the quote table, the "No email was sent" line, the approved chip) → smallest type ≥ 20 px on a 1080p screen → a single accent colour → no more than one card on screen at a time.

---

## 4 · The editing workflow (free tools, one laptop)

**Primary: DaVinci Resolve (free) on the Mac.** Design the type cards in **Figma (free)** — or literally as HTML/CSS screenshotted with Chrome — then import as transparent PNGs at 2×.

1. **Project:** Resolve → New Project `EDINA_LAUNCH_HERO` → Project Settings: Timeline 1920×1080, 25 fps; Colour Rec.709 Gamma 2.4; Audio 48 kHz 24-bit.
2. **Media:** make `05_edit/media/` with the naming rule in E. Import all.
3. **Timeline layers:** V1 picture (live action + the cut-up `SCREEN_MASTER`) · V2 cards/captions (`Lxx_*.png`) · V3 highlight rings/brackets (accent only) · A1 VO · A2 camera sync sound · A3 foley/clicks · A4 music (only if cleared).
4. **Cut the S section from SCREEN_MASTER:** place the master, set in/out per C's table (S01 0:36.0–0:42.0 … S08 1:29.0–1:33.0), blade on the timecodes, ripple-trim the gaps out. Leave 1-frame handles. Never time-stretch the UI; never speed-ramp the click.
5. **Cards:** build each in Figma at 1920×1080 (same layer list as the table), export `PNG 2×` with transparent background; drop on V2 at the in-time. Set the layer's clip attributes so the scale matches 1:1.
6. **Tracking (only if a shot moves):** Fusion page → **Planar Tracker** on a patch of the backdrop (table edge, window frame — never text, never a face) → attach the card's merge to the tracker. For the locked-off H02/O03, skip it: anchor by hand and keyframe a 2 px drift from frame 1 to the out-point.
7. **Easing:** keyframes are Bezier by default — set in the Keyframe Editor to `Ease In/Out`; entry 8 f, exit 6 f exactly.
8. **Sound cues:** put the recorded trackpad click / finger tap on A3, level −18 dBFS, at each in-point; the real ⌘R hits at 1:23.4. No stock library.
9. **Grade:** one Adjustment Layer over everything: 35 mm grain strength ~1.2. Bakery clips +150 K, office clips −100 K, screens untouched. Match the blacks by eye on a frame with Lewis's apron next to the screen frame.
10. **Audio master:** select VO → Fairlight → Loudness → Normalise to **−14 LUFS integrated**; keep dialogue peaks ≈ −3 dBFS; apply an 80 Hz high-pass only; no noise reduction.
11. **Export:** Deliver page → Custom → MP4 H.264, 1920×1080 25 fps, Quality `Restrict to 20 000 kb/s`, Audio AAC 320 kb/s → `06_export/EDINA_LAUNCH_HERO_v1.mp4`.
12. **Readability pass** (§3 checklist) and the final QC list in E.

**If Resolve won't run on the machine:** CapCut desktop (free) does the same job for cards on V2 + keyframed position/scale — build the cards in Figma, set Bezier easing where available; the timing and hold rules do not change. Do not use a paid template.

**If there is no time for any graphics at all:** the film still works cut straight — the screen recording contains every word of the proof. Say the "6 days" line and the sandbox lines in VO; do not add homemade charts.

---

## 5 · Overlay timing sheet (one line per event, for the edit)

| Time | Layer | Trigger it lands on |
|---|---|---|
| 0:04.8 | L01 in | first words of H02 (VO "Our bakery…") |
| 0:10.6 | L00a (opt) | phone beep / end of H02 |
| 0:10.8 | L01 out | just before H02 ends |
| 0:12.8 | L00b | X01 landing on the mug |
| 0:25.0 | L02 in | VO "six days" |
| 0:31.8 | L02 out | end of O03 |
| 0:39.6 | CLK-1 | cursor click on the bakery row |
| 0:48.6 | L03a | VO "not delivered" |
| 0:52.8 | L03b | VO "technician reply" / "JOINT-UNI-100" |
| 0:59.8 | L04a | VO "2026 rate card" |
| 1:04.6 | L04b | VO "1,893 similar visits" |
| 1:07.3 | L04c | VO "parts catalogue" |
| 1:08.3 | L04d (opt) | VO "total: €250.42" |
| 1:15.6 | CLK-2 | click on Approve the quote |
| 1:19.0 | L05 | after "Approval: approved…" is on screen |
| 1:23.4 | L06a | ⌘R |
| 1:26.0 | L06b | state returns |
| 1:54.0 | L07 | end card, three lines + URL |
| 1:57.6 | fade out | end |
