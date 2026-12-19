# EDINA — Kaoly launch film pack · QUICK START

**Folder:** `~/My Small Bets/Hackathons/2026/Kaoly/launch-film/` (new; nothing in `submission-pack/` or the repo was touched).
**Checked:** 19 Dec 2026, 14:32–14:45 CET against `main` `5013a73d` and the live build (asset `index-DX5EtabH.js`). Read-only — nothing filmed, uploaded, submitted or messaged.

**Two films, in this order:**
1. **A · the straight demo — record first, 1:52.** Submittable on its own. → `A-record-first-straight-demo.md`
2. **C · the hero film "A Week Late" — 1:58.** → `C-hero-script-shooting-direction.md` + `D-overlay-edit-cue-sheet.md`

---

## 1 · RECORD FIRST — the safe straight demo (1:52, one take, one fresh window)

**Setup (5 min).** Fresh **incognito** window (never your normal window — its session is already approved) → `https://kaoly-brevane.vercel.app/` → home lead line must say **"Approve a card to see the money move."** → zoom 110–125 % → DND on → ⌘⇧5 record window with **Show Mouse Pointer** → log `main` sha + asset hash. **Never click "Reject it" or anything in the sidebar.** The first click on "Your bakery freezer died" makes the session's only case — don't click it until recording.

| clock | on screen | say (exact) |
|---|---|---|
| 0:00–0:09 | Home · "What I can take off your plate today" · row **"Your bakery freezer died. Ask Tom for a repair quote."** | "Brévane fixes commercial fridges. It can't hire its way out — so it hires software. This is Tom: its quote desk." |
| 0:09–0:21 | Cursor → row → **click** → case "Freezer repair quote" opens (at the bottom) | "A bakery's freezer died. One click: 'Your bakery freezer died. Ask Tom for a repair quote.'" |
| 0:21–0:42 | Scroll to top: Customer to Tom → **Tom to Sandrine Henry · Internal question, not delivered** → **Reply from Sandrine (technician)** · JOINT-UNI-100 | "The request: the door doesn't close, ice is on the seal. Tom needs the exact door seal reference, so it asks Sandrine — the technician on the record. The question is marked not delivered. Her reply is a technician reply: JOINT-UNI-100." |
| 0:42–1:02 | Quote · ready for review · **€250.42 excl. VAT** · 3-row table · 2026 rate card / 2026 rate card / Parts catalogue · "over 1893 similar visits" | "Tom prices it from the 2026 rate card. Travel: €79. Labour: €92 an hour for one and a half hours — the median of 1,893 similar visits. The seal: €33.42 from the parts catalogue. Total: €250.42 excluding VAT. Every line shows its source." |
| 1:02–1:24 | **Approval: pending. Approve the quote · Reject it** → click **Approve the quote** → "Approval: approved…" · "Quote · sent…" · **"Quote approved. No email was sent"** | "Nothing goes out without a human. Approve the quote — or reject it." *(click)* "Approved. The quote is marked sent — and no email was sent. This is a sandbox." |
| 1:24–1:40 | **⌘R reload** → same approved state | "Reload the page." … "Still approved — the state is saved." |
| 1:40–1:52 | stay on the approved case | "Brévane can't hire its way out. So it hires software. Tom is the quote desk." → end card: **EDINA · Tom, the quote desk · kaoly-brevane.vercel.app** |

Full table (cursor rules, failed-take signs, slow-load handling, cut order, contingencies): **`A-record-first-straight-demo.md`**.

---

## 2 · THE HERO FILM — "A Week Late" · 1:58 · locked

Dead freezer → a request under a coffee mug a week later → "our median quote takes six days. This one's on day seven. Right on schedule." → the pitch → **Tom works for real on screen (0:36–1:33, 57 s)** → the human **Approve** click → **reload still approved** → two-shot payoff ("I accept." / "Tell Tom.") → end card.

| section | clock | what | file |
|---|---|---|---|
| H01–H02 | 0:00–0:11 | thermometer at 22 °C · the baker's voicemail = the app's literal request line | C §4 |
| X01 + O01–O04 | 0:11–0:36 | whip-pan to the mug · the scrap · "the nineteenth" · the 6-day median · "hire software" + click | C §4 |
| S01–S08 | 0:36–1:33 | live UI: Home → case → missing seal → **€250.42 sourced quote** → gate → **Approve** → **reload** → PDF | C §4 + D §3 |
| P01–P02 | 1:33–1:58 | two-shot payoff · end card | C §4 |

Overlays (all timings, wording, anchors, fallbacks): **`D-overlay-edit-cue-sheet.md`**. On-set page: **`E-capture-checklist-handoff.md`**.

---

## 3 · The claim guardrails (say only these)

- **One number in the film:** "6 days — median request → sent quote · 4,830 sent quotes", labelled **Historical median**.
- **Sandbox only.** "marked sent — no email was sent." Never "sent to the customer". Never stage an email.
- **Labels stay visible:** "Internal question, not delivered" · "Reply from Sandrine (technician)" · "Quote approved. No email was sent" — plus one editorial **SANDBOX** chip (source: case JSON `simulated:true, mode:sandbox`).
- **Approval is the only yes on screen.** Never click "record the customer's yes".
- **Not in the film:** €527,645 · 43/15 parts · 17.3 % · €63.6k · €119,710 · €250/month or any price · "four AI employees" · anything about the billing chaser / dispatch / parts coordinator being demonstrated · "time saved" or any seconds-vs-days comparison.
- **Timing (optional, verified):** sandbox request → sourced draft **1.809 s** (Q-2026-L0085) and **1.619 s** (Q-2026-L0086), from `quote.requested_at` → `quote.ready_at`. Label separately from the 6-day figure or drop it.

## 4 · Three conflicts you must know (full log: `F-source-check-log.md`)

1. **The live UI no longer says "sandbox" or "simulated".** The copy sweep (`ui/src/backend/plain.ts`) rewrote it: the thread now reads "Internal question, not delivered" / "Reply from Sandrine (technician)". Use those; add the editorial SANDBOX chip. If you want the app itself to say sandbox again, that's a copy change for Lewis/Ash.
2. **After approval the quote chip reads "Quote · sent"** while the timeline says "Quote approved. No email was sent." Say both, carefully.
3. **Pricing contradicts itself across the submission files** (€470/mo + €3,000 = €8,640/yr vs €250/mo per seat = €9,000/yr for three). Don't put a price in the film. Also `DEMO-SCRIPT.md` is stale vs the build and its "six days → seconds" line breaks the rules.

---

## 5 · Files in this folder

| File | What |
|---|---|
| `00-QUICK-START.md` | this page |
| `A-record-first-straight-demo.md` | **record-first** straight demo: 1:52 script, setup, pitfalls, contingencies |
| `B-research-digest.md` | rubric map + 16 timestamped references + the moves Edina takes/rejects |
| `C-hero-script-shooting-direction.md` | locked hero treatment, shot-by-shot direction, dialogue |
| `D-overlay-edit-cue-sheet.md` | every layer's timing/source/tracking/type/fallback + Resolve workflow |
| `E-capture-checklist-handoff.md` | one-page on-set checklist + final QC + what Lewis/Ash must do |
| `F-source-check-log.md` | repo/rubric/live findings, conflicts, limits |
| `evidence/` | exact live UI text dumps, quote PDF, two screenshots |

**Rubric map (in B §0):** 35 live proof → S01–S08 (57 s of real UI) · 30 business value → dead freezer, 6-day median, sourced €250.42, human gate · 25 creativity → the scrap skit, "right on schedule", the phone payoff · 10 architecture → Tom's visible steps + one line in the end card.

**Next thing Lewis should do:** open a fresh incognito window and record film A (straight demo) in one take — it is submittable on its own and it is the fallback for the hero shoot.
