# E · Capture checklist & handoff — one page for set

**Order = the order you shoot. Tick as you go. Operator = the person NOT in the shot.**
Main shoot: C / D. Record-first: A. This page is deliberately short — the detail lives in C and D.

**File name:** `EDINA_<V|S|A|G>_<SHOT>_<take>_<res>.<ext>` → `EDINA_V_H02_t03_4K.mov` · `EDINA_S_MASTER_2880.mov` · `EDINA_A_VO_S04_t02.m4a` · `EDINA_G_L02_median.png`
**Folder:** `launch-film/captures/` → `01_screen/ 02_phone/ 03_audio/ 04_graphic/ 05_edit/media/ 06_export/`

---

## 0 · FREEZE + FALLBACK (do this first — 15 min)
- [ ] Write in the take log: `main` sha (github SimpsonLWH/kaoly-hackathon-2026) + served asset hash (view-source → `assets/index-*.js`). Build may move — the log makes it reproducible. **Mine at check: main 5013a73d · asset index-DX5EtabH.js**
- [ ] **Record film A (straight demo, 1:52) in a fresh incognito window.** One continuous take: Home → bakery row → case → missing seal → quote → Approve → reload. (Full script + pitfalls in `A-record-first-straight-demo.md`.)
- [ ] Save as `EDINA_S_STRAIGHT_t01_<res>.mov` — this is the fallback for everything.
- [ ] If A fails: stop the hero shoot and report. Don't shoot B-roll over a missing fallback.

## 1 · LAPTOP / SCREEN — `01_screen/` (new incognito window for the hero take)
- [ ] NEW incognito window (never the normal window: its session is already approved). Home must read "Approve a card to see the money move."
- [ ] Zoom 110–125 % · check quote table *Line/Qty/Unit/Source* all visible · hide bookmarks bar · DND on · other tabs closed
- [ ] ⌘⇧5 → Record Selected Portion = browser window → Options → Show Mouse Pointer ✓
- [ ] Record **one continuous master**: Home → click bakery row → case loads → scroll to top → chase/reply → scroll to quote → **Approve the quote** → approved state → **⌘R reload** → still approved → click **Open the quote PDF** → new tab → PDF heading → stop. (~2 min raw.)
- [ ] Required frames on the master (check them — these are the proof): request message · "Internal question, not delivered" · "Reply from Sandrine (technician)" · quote table + "2026 rate card" ×2 + "Parts catalogue" + "1893 similar visits" · "Approval: pending. Approve the quote · Reject it" · "Quote · sent · €250.42 excl. VAT" · "You approved a quote" · "Quote approved. No email was sent" · reloaded same state · "QUOTE, NOT A COMMERCIAL OFFER"
- [ ] Optional: `EDINA_G_STILL_01…12` window grabs at native res (list in D §2) — **required if any overlay is used**; else optional
- [ ] Save `EDINA_S_HERO_MASTER_t01_<res>.mov`

## 2 · PHONE A-ROLL — `02_phone/` (4K 25 fps · 1× lens · AE/AF locked · clap at head of each take)
- [ ] **Set** (photo first): bakery end · office end · thermometer 22 °C · apron · scrap · mug · laptop
- [ ] **H01** thermometer insert, tap, 3 takes (op: Ash · actor: Lewis's hand) — **REQUIRED**
- [ ] **H02** baker voicemail line, 4–5 takes, Lewis in left third, right half empty (op: Ash) — **REQUIRED**
- [ ] **X01** whip-pan bakery → mug + push-in, 4 takes · fallback: static date type card (op: Ash or Lewis) — **REQUIRED (phone version; no drone assumed)**
- [ ] **O01** mug lift → scrap, 3 takes (op: Lewis · actor: Ash's hand) — **REQUIRED**
- [ ] **O02 / O03 / O04** Ash at desk: the read / median joke / pitch+click — one setup, 4–5 takes each — **REQUIRED**
- [ ] **P01** two-shot: phone locked on tripod/books, both in frame, full dialogue 5 takes; then **singles fallback** (Ash MCU / Lewis MCU) — **REQUIRED**
- [ ] Check eyelines: Lewis → frame right in H02 · both look at each other in P01 · "I accept." → the thermometer

## 3 · CLEAN PLATES + PICKUPS — `02_phone/`
- [ ] Clean plate H01 (thermometer, no hand) · clean plate O01 (mug **on** the scrap) · clean plate of the office desk (no Ash) — **needed for masks**
- [ ] **PU-1** PDF open in a separate fresh incognito (D §8) — only if S08 in the master is weak
- [ ] **PU-2** reload pickup · **PU-3** approved-state pickup — only if the master misses them
- [ ] **PU-6** 2 s of the address bar: `kaoly-brevane.vercel.app/job/case_…`
- [ ] Continuity photo of the set at start; compare before last takes (mug position, scrap fold, apron, thermometer reading)

## 4 · SOUND — `03_audio/`
- [ ] 30 s **room tone** at each end of the table (silence, record everything)
- [ ] **Foley** (phone 20 cm, 2 takes each): mug lift & set-down · thermometer tap · trackpad click · page ruffle
- [ ] **VO** recorded separately in a quiet corner, phone Voice Memos 15 cm off mouth: S01–S08 narration + the P02 end line; clap at head of each take
- [ ] `EDINA_A_ROOMTONE_bakery.wav` · `EDINA_A_ROOMTONE_office.wav` · `EDINA_A_VO_S01..S08.m4a` · foley files
- [ ] Playback check on a **phone** at arm's length: dialogue audible over room tone, no clipping, no whisper

## 5 · OPTIONAL DRONE / ACTION BEAT — only if ALL four are true
- [ ] Equipment + an authorised operator with insurance · [ ] venue permission obtained today · [ ] a safe/legal flight plan inside the venue rules · [ ] time before hand-in (17:30)
- If any box is unticked: **use X01 the phone whip-pan. No exceptions.** (Same cut point 0:11.0–0:14.0, same left→right direction, same 3.0 s runtime.)

---

## 6 · PLAYBACK CHECK ON A PHONE (before anything else)
- [ ] Watch the straight demo and the hero master on the phone at arm's length — text legible? dialogue audible?
- [ ] Play the hero rough cut on the phone: the quote table readable without zoom; "No email was sent" readable; URL on end card readable
- [ ] No notification, no personal tab, no other-session thread ("2 things need your OK" / "Repair quote by email") anywhere in frame

## 7 · FINAL QC (on the export, not the timeline)
- [ ] **Runtime** — actual time against the ~2 min recommendation: hero ≤ 1:59 (target 1:58); straight demo ≤ 1:59
- [ ] **Dialogue audible** word for word; no clipping; music (if any) 12–20 dB under voice and cleared by Lewis
- [ ] **Labels readable**: "Internal question, not delivered" · "Reply from Sandrine (technician)" · the SANDBOX chip(s) · "Quote approved. No email was sent" · "NOT A COMMERCIAL OFFER"
- [ ] **No private data / notifications**: no personal names, no other session, no Slack, no tab titles
- [ ] **Actual click and reload** both visible: Approve clicked once · the reload shown · the approved state persists after it
- [ ] **Claims check**: nothing said that the capture doesn't show · no "sent to the customer" · no "seconds vs 6 days" comparison · no invented number · no pricing · no claim about other AI employees
- [ ] **Working export**: file opens in QuickTime AND on a phone; 1920×1080, 25 fps, stereo, plays to the last frame
- [ ] Take log complete: main sha · asset hash · time · filenames · who spoke · any wording difference from this pack

---

## 8 · Lewis / Ash must do or approve (not the agent)
- [ ] **Film it** — both halves: A first, then the hero (C/D)
- [ ] **Perform the approved demo run** — the run must be the real live build; no edits to the app for the film
- [ ] **Clear any music / footage rights** — no music goes in unless Lewis clears it; no stock, no third-party asset
- [ ] **Approve the final edit** — watch the export on a phone before it goes anywhere
- [ ] **Upload** — YouTube unlisted / Loom, check it plays signed out, paste the URL into BuilderBase field 6 and the README Demo Link placeholder
- [ ] **Submit** on BuilderBase before 17:30 (not the agent's action)
