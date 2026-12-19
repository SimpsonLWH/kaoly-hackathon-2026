# F · Source-check log — what was checked, what conflicts

**Checked:** Sat 19 Dec 2026, 14:32–14:45 CET (13:32–13:45 UTC). Read-only: no repo edits, no merges, no posts, no uploads.

---

## 1. Repo state (SimpsonLWH/kaoly-hackathon-2026)

| Item | What was true at the check |
|---|---|
| `main` | **`5013a73d0a366af8cd52b729eae7fdbc554f3dd9`** — 14:32:40 CET, Ash, "Org chart, calmer: CEO over five departments with tree lines, one department open at a time as an even grid…". Moved twice while being checked (`336910b` 14:28:44 → `5013a73d` 14:32:40). **Ash is pushing to main throughout the hour; freeze a commit before recording.** |
| `main` files from the brief | `DEMO-SCRIPT.md` (3,486 B) and `assets/orchestration.{mmd,png,svg}` are present on main, as is Ash's `README.md` (15,559 B) — with placeholders `TODO_TEAM_NAME`, `TODO_DEMO_LINK` still in the top table. |
| Local clone | `…/Kaoly/kaoly-hackathon-2026`, on `docs/readme-submission` @ `9eb6ca3`, clean working tree. `git fetch origin main` done (read only). |
| PR #2 | **OPEN**, not merged. `docs/readme-submission` head `9eb6ca37`, base main, **README.md only (+113 / −53)**. GitHub still reports its base sha as the old `3d0d27d`; mergeable state `unknown` (main has moved a long way since). |
| Other PRs open | #1 quote-risk scorer (ml branch) · #3 wiki inline-link CSS fix · #4 pixel office (SWF/polish) — none merged, none touched. |

The brief's "last reported snapshot 3d0d27d" is stale: main passed it (README + DEMO-SCRIPT + assets landed there) and has gone on to `5013a73d`.
Practical consequence: **write the commit sha and the served asset hash into the take log immediately before recording.** The live site is serving a new bundle every few pushes.

## 2. Official rubric and rules (abhinxx/kaoly-hackathon-2026 main, read 14:35 CET)

From `docs/05-judging-and-scoring.md`:
- **Demo, Clarity & Live Proof — 35 pts** ("working hosted product accessible in 1 click … live proof running on real Brévane data. No slides-only vaporware")
- **Real Business Value — 30 pts**
- **Creativity & "Beyond the Obvious" Vision — 25 pts**
- **AI Workflow & Technical Architecture — 10 pts** (the visual flowchart + post-demo code/architecture check)
- Stage 2 finals: **3 min live demo + 2 min Q&A**. Stage 1: judges watch the Demo Link and click the Live URL themselves.
- Instant DQ: localhost-only, fake/hardcoded execution, prior project, zero comprehension.

From `docs/04-rules-and-submission.md`:
- Demo format is 100% flexible; **"~2 minutes recommended"**; "NOT agency video editing or marketing polish" is what is graded.
- **No numeric video length cap exists in the official docs.** The only time figure is the "~2 minutes recommended" line (and the 3-minute stage slot). FORKOFF's 1,075-video study (via Content Cabinet) also puts the best range at 60–120 s.
- Therefore the film's ceiling is the **~2 min recommendation**: target **1:55–1:59**, hard-stop at **1:59**.

## 3. Live build — what is actually deployed (checked signed out, no login)

- URL: https://kaoly-brevane.vercel.app — a new tab opened with no login, anonymous session (cookie `kaoly_sid`, HttpOnly).
- HTML at 14:33 served **`index-DX5EtabH.js`** (a tab opened a few minutes earlier was still running `index-CVHUpROe.js` — the deployment changed under us). So: asset hash = one more thing to freeze/log.
- Home at the root: greeting "Good afternoon" → "What I can take off your plate today" → first row **"Your bakery freezer died. Ask Tom for a repair quote."** (sub: "Tom opens a repair case, prices it from the 2026 rate card and asks you to approve the quote."). Sidebar has two pinned "Repair quote by email" threads and the AI-employee threads; nothing in the sidebar is needed.
- **Fresh-session flow verified end to end** using a new anonymous session id (`x-session-id` header on the API — the browser's own cookie session was left untouched):
  1. `POST /api/bakery` → new case, quote **`ready_for_review`**, value 25042 cents, `requested_at` → `ready_at` **1.809 s** (`Q-2026-L0085`) and **1.619 s** (`Q-2026-L0086`) on two separate runs.
  2. Thread, in order (exact live text; see `evidence/live-ui-text.md`):
     - Customer to Tom: "Our bakery freezer died overnight. The door does not close and there is ice on the seal. Can you quote a repair?"
     - **Tom to Sandrine Henry · Internal question, not delivered** (chase text is LLM-phrased, varies run to run)
     - **Sandrine Henry to Tom · Reply from Sandrine (technician)**: "Fit JOINT-UNI-100 (Joint de porte magnétique). It is the most used door seal on past visits of this type (58 part rows)."
     - Tom to Customer · Draft, awaiting review: cover text is LLM-phrased, must end "This quote is not a commercial offer."
     - **Quote · ready for review · €250.42 excl. VAT** table:
       | Line | Qty | Unit | Source |
       |---|---|---|---|
       | Travel (flat fee, Île-de-France) | 1 | €79.00 | 2026 rate card |
       | Labour, 1.5 h (median 72 min on site over 1893 similar visits; billed per half-hour started, 1 h minimum) | 1.5 | €92.00 | 2026 rate card |
       | Joint de porte magnétique (JOINT-UNI-100) | 1 | €33.42 | Parts catalogue |
     - **"Approval: pending. Approve the quote · Reject it"** — live links in the quote message. Then "Open the quote PDF" → `/api/cases/<id>/pdf` (opens in a new tab, verified in `SafeLink`).
     - Timeline: "Tom received a bakery request: freezer down" / "Tom opened a new repair case" / "Tom checked the 2026 rate card and 1893 past breakdown visits on this machine type" / "Missing: exact door seal reference (most used part family on 187 past part rows)" / "Tom asked Sandrine which door seal fits" / "Reply from Sandrine (technician): JOINT-UNI-100" / "Tom drafted a quote: €250.42".
  3. Clicked **"Approve the quote"** in the quote message → "Working…" → **"Approval: approved. Quote approved. When the customer says yes: record the customer's yes"**; quote chip becomes **"Quote · sent · €250.42 excl. VAT"**; timeline adds **"You approved a quote"** and **"Quote approved. No email was sent"**. API: `quote.state = sent`, `approval.state = approved`, `sent_simulated: true`, `sent_at` absent (never set).
  4. **Reload → state persists.** Verified two ways: (a) a later `GET /api/cases/<id>` with the same session returned `sent`; (b) full page reload at `/job/case_…` on the cookie session re-rendered "Approval: approved…" and the same timeline.
  5. **PDF is real**: HTTP 200, `application/pdf`, 2,688 B, one page. Text: "QUOTE, NOT A COMMERCIAL OFFER / Prepared by Tom (AI employee, repair quotes). No work is booked and no payment is taken. / Quote Q-2026-L0085 Reference TOM-7WXD9B / For: Bakery visitor 7WXD9B / Machine: Chambre froide négative … / Total excl. VAT: 250.42 EUR / … / This quote is not a commercial offer." Copy saved: `evidence/quote-Q-2026-L0085-sandbox.pdf`.

## 4. Conflicts to know before anyone promises a shot

**C1 — the words "sandbox" and "simulated" are no longer displayed by this build.**
The plain-language sweep on main (`ui/src/backend/plain.ts`) rewrites stored text for every screen: `Simulated reply → Technician reply`, strips `(sandbox…)`/`(internal question…)`, strips the word `sandbox`, and turns `Demo quote…` into `This quote is not a commercial offer.` The live case text now reads **"Internal question, not delivered"** and **"Reply from Sandrine (technician)"** and, after approval, **"Quote approved. No email was sent"**. No visible "sandbox" or "simulated" string exists in the case UI.
Camera-safe version: use the build's own labels in VO, and put one clearly editorial overlay chip — **SANDBOX** — over the chase and reply (its source is the case JSON: `simulated: true, mode: "sandbox"`). If Lewis/Ash want the app itself to say "sandbox", that is a copy change for them (not ours, not today). Do not say "simulated reply" as if the screen says it.

**C2 — after approval the quote chip reads "Quote · sent".**
Same screen says "Quote approved. No email was sent". Never say "sent to the customer". Camera-safe line: "marked sent — no email was sent". The verification API flag is `sent_simulated: true`; `sent_at` is not set.

**C3 — DEMO-SCRIPT.md (main) is behind the build and breaks the claim rules.**
- It says to "Click **Approve** on Tom's card … Then **Approve** a Billing chaser card" — current flow is the **Approve the quote / Reject it** link inside the quote message (verified).
- "Today a quote takes a median of six days to go out. Tom did it in seconds" — a same-metric comparison; the brief forbids it. Use two separately labelled measures, or the untimed line.
- It still describes the voice call, the /team hire and the company-brain beats — none of them in this film.
- It says "Demo quote, not a commercial offer" on the PDF — live copy is "This quote is not a commercial offer." / "QUOTE, NOT A COMMERCIAL OFFER".
- **Pricing is inconsistent across the submission files.** DEMO-SCRIPT.md and README §4 say €470/month for all four + €3,000 setup = €8,640/yr; `submission-pack/stat-sheet.md` says €250/month per AI employee → €9,000/yr for three; field-8 says "€250 a month per software subscription". The brief allows €250/month only "if the current submission backs it up" — it currently contradicts itself. **Do not use a price in the film until Lewis/Ash pick one.**

**C4 — "3 sources" is not what the UI shows.**
The quote table's Source column shows **2026 rate card** on the travel line, **2026 rate card** on the labour line, and **Parts catalogue** on the seal line. The 1,893 visits are part of the labour line's own label: "median 72 min on site over 1893 similar visits". So the evidence the UI actually displays is: 2026 rate card (×2), 1893 similar visits (inside the Labour label), Parts catalogue. The approval record's `evidence` array has 3 entries (two rate-card keys + one catalogue key). Word it in VO as "the rate card, past visits, the parts catalogue", not "three source chips".

**C5 — phrasing is not deterministic.**
The chase text and the draft cover are written by the Claude phrasing pass and differed between two runs (e.g. "Please send me the reference so I can copy it exactly" vs "Please reply with the reference so it can be copied correctly"; "If you wish to proceed…" vs "To accept…"). Fixed text: request, table lines, amounts, labels, timeline event text. **Do not write VO that quotes the LLM-phrased lines word-for-word.**

**C6 — old cases show old wording.**
A case created 13:31 (before the copy change) shows "Sandrine confirmed the part" and "send of Q-2026-L0038: marked sent, no email left the system"; cases created after it show "Reply from Sandrine (technician): JOINT-UNI-100" and "Quote approved. No email was sent". Record a **fresh** case (fresh session), never an old session's case.

**C7 — session is a cookie (`kaoly_sid`, HttpOnly, `Max-Age=86400`), state is in Redis per session.**
`/api/session` mints a new id and sets the cookie; the bakery case is `setIfAbsent(sessionCase(sid))`, so a session gets exactly one case; the counter endpoint reads the cookie session only (`/api/counter` → `session`), while the `all` totals are global (they were €3,255.46 at 14:35 CET from everyone's testing and €3,756.30 by 14:37 — my one throwaway approval plus concurrent activity from other testers).
- **This Mac's normal browser window is already on session `1d63e125-…` whose bakery case Q-2026-L0038 is already approved (13:33).** The home line there says "Today: €250.42 in quotes approved". Do not record in that window.
- **A fresh case = a fresh cookie jar** = a new incognito window (or another browser/profile). We minted two independent fresh sessions (`aside-film-check-…`) without touching the cookie session, and each `POST /api/bakery` created a brand-new case. Closing all incognito windows and reopening gives another new session. Nothing server-side is reset by incognito — it is the new `kaoly_sid` that makes it fresh. Old sessions stay in Redis; don't reuse them.
- Before any approval the home lead line (source: `ui/src/pages.tsx` `counterLine`) reads **"Approve a card to see the money move."**; after approval it reads "Today: €250.42 in quotes approved".

**C8 — extra "approval" items exist from shared/other sessions.**
Home can show a "2 things need your OK" badge and "New: Quote for an email customer: freezer room repair" and two pinned "Repair quote by email" threads in the sidebar. They are not part of this story. **Do not click anything in the sidebar, the badge, or the big composer.**

**C9 — never click "record the customer's yes".**
After approval the quote message offers "[record the customer's yes]". Pressing it moves the quote to accepted → Dispatch. The film ends on approved.

**C10 — deployment churn.**
Between 14:33 and 14:40 the HTML asset changed and a second tab showed a previous bundle. Two consequences for the record: (i) log the served asset hash + `main` sha before the take; (ii) if a take shows wording that is not in this pack, treat the build as changed and re-verify, don't argue with the screen.

## 5. What I did NOT verify / limits

- No drone: no equipment list, operator permission or venue airspace check exists in what I can see — so the pack's action beat is the phone version only (as the brief instructs).
- No actual shoot happened; no footage exists; no upload, no submission, no message sent to anyone.
- Vercel deployment pinning/rollback was not tested — I only observed the served bundle hash.
- I did not test a real incognito window in this browser (the API-level fresh session is what was verified); the cookie-to-session logic above is read from `web/lib/store/http.ts`, `web/lib/tom/server.ts` and `web/app/api/session/route.ts` on main.
- X (Twitter) was reachable signed in; the launch-video breakdown threads were read (see B). Some external t.co articles linked from those threads were not opened.
- Launchscene's day limit (2 free films) blocked a third full breakdown after Oxus; the others were read from their rendered pages/search excerpts.

## 6. Side effects of this check (disclosed)

- Created two throwaway anonymous sessions (`aside-film-check-…`, `aside-film-check2-…`) by header, created a bakery case in each, and approved one of them (the second, Q-2026-L0086, was left in `ready_for_review`). This moved the global `all` counter, not the browser's own session.
- Opened and closed several tabs (launchscene, the live app). The normal browser session `1d63e125-…` cookie was never changed.
- No repo file, PR, README, BuilderBase field, upload or message was touched.
