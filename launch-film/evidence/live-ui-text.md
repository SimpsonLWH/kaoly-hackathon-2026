# Live UI text dumps — kaoly-brevane.vercel.app, 19 Dec 2026 ~14:35–14:38 CET

Two independent fresh sessions (x-session-id header, no cookie change). Copy is verbatim from the page's innerText.
Build served: HTML asset `index-DX5EtabH.js`, main `5013a73d`.

---

## A. Quote · ready for review (case 865c5d8b…, Q-2026-L0086, 14:37 CET)

```
Customer to Tom

Our bakery freezer died overnight. The door does not close and there is ice on the seal. Can you quote a repair?

TOM 14:37
Tom to Sandrine Henry · Internal question, not delivered

Hi Sandrine, I'm preparing a quote for a negative-temperature cold room (chambre froide négative). The likely part is the door seal. Which exact part reference should the quote use? Please send me the reference so I can copy it exactly. Thank you.

SANDRINE HENRY 14:37
Sandrine Henry to Tom · Reply from Sandrine (technician)

Fit JOINT-UNI-100 (Joint de porte magnétique). It is the most used door seal on past visits of this type (58 part rows).

TOM 14:37
Tom to Customer · Draft, awaiting review

Hello, please find your quote for the repair of your chambre froide négative. The total is €250.42 excluding VAT. If you wish to proceed, reply "I accept". A member of the Brévane team will then handle the next steps. This quote is not a commercial offer.

TOM 14:37
Quote · ready for review · €250.42 excl. VAT

Line	Qty	Unit	Source
Travel (flat fee, Île-de-France)	1	€79.00	2026 rate card
Labour, 1.5 h (median 72 min on site over 1893 similar visits; billed per half-hour started, 1 h minimum)	1.5	€92.00	2026 rate card
Joint de porte magnétique (JOINT-UNI-100)	1	€33.42	Parts catalogue

Approval: pending. Approve the quote · Reject it

Open the quote PDF

BRÉVANE AI TEAM 14:37
Timeline

14:37 Tom received a bakery request: freezer down
14:37 Tom opened a new repair case
14:37 Tom checked the 2026 rate card and 1893 past breakdown visits on this machine type
14:37 Missing: exact door seal reference (most used part family on 187 past part rows)
14:37 Tom asked Sandrine which door seal fits
14:37 Reply from Sandrine (technician): JOINT-UNI-100
14:37 Tom drafted a quote: €250.42
```

### The same state, other run (Q-2026-L0085, 14:33 CET) — shows what varies

- Chase text: "Hi Sandrine, I'm preparing a repair quote for a chambre froide négative (negative-temperature cold room). The likely part is the door seal. Which exact part reference should the quote use? Please reply with the reference so it can be copied correctly. Thank you."
- Draft cover: "Hello, please find your quote for the repair of your chambre froide négative. The total is €250.42 excluding VAT. To accept, reply \"I accept\". A person at Brévane will then handle the next steps. This quote is not a commercial offer."

**Fixed (identical both runs):** the customer request; the two thread labels; the reply line starting "Fit JOINT-UNI-100 (Joint de porte magnétique). It is the most used door seal on past visits of this type (58 part rows)."; the quote header; all three table rows incl. "over 1893 similar visits"; "Approval: pending. Approve the quote · Reject it"; "Open the quote PDF"; all seven timeline entries except `Reply from Sandrine (technician): JOINT-UNI-100`.

---

## B. After clicking "Approve the quote" (Q-2026-L0085)

Header: `Quote · sent · €250.42 excl. VAT`
Paragraph: `Approval: approved. Quote approved. When the customer says yes: record the customer's yes`
Link: `Open the quote PDF`
Timeline adds:
```
14:34 You approved a quote
14:34 Quote approved. No email was sent
```

API after the click: `quote.state = "sent"`, `approval.state = "approved"`, `quote.sent_simulated = true`, `quote.sent_at` absent.
The JSON labels before the plain-text sweep were: `"Internal question, not delivered"`, `"Reply from Sandrine (technician)"`; event modes: chase `simulated:true, mode:"sandbox"`, reply `simulated:true, mode:"sandbox"`, sent `simulated:true, mode:"sandbox"`.

After a full page reload at `/job/case_…`: the same "Approval: approved…" text and the same two extra timeline lines are still there.

---

## C. Old case (created 13:31, session 1d63e125…, Q-2026-L0038) — do not use for the film

```
13:31 … Tom asked Sandrine which door seal fits
13:31 Sandrine confirmed the part
13:31 Tom drafted a quote: €250.42
13:33 You approved a quote
13:33 send of Q-2026-L0038: marked sent, no email left the system
```
Old wording; a new case differs (above). This session is the Mac's normal browser window and is already approved.

---

## D. PDF text — Q-2026-L0085 (2,688 B, 1 page)

```
QUOTE, NOT A COMMERCIAL OFFER
Prepared by Tom (AI employee, repair quotes). No work is booked and no payment is taken.

Quote Q-2026-L0085 Reference TOM-7WXD9B
For: Bakery visitor 7WXD9B
Machine: Chambre froide négative Branch rates: Île-de-France
Date: 19 Dec 2026

Lines (amounts excl. VAT)
Travel (flat fee, Île-de-France)  1 x 79.00 EUR = 79.00 EUR  Source: 2026 rate card
Labour, 1.5 h (median 72 min on site over 1893 similar visits; billed per half-hour started, 1 h minimum)  1.5 x 92.00 EUR = 138.00 EUR  Source: 2026 rate card (Hours from Past visits)
Joint de porte magnétique (JOINT-UNI-100)  1 x 33.42 EUR = 33.42 EUR  Source: Parts catalogue (Reference from the technician reply)

Total excl. VAT: 250.42 EUR
VAT is not included. VAT basis: HT.

Missing information and how it was resolved
- Part reference: asked of a technician; answered by a technician

… This quote is not a commercial offer.
```
(The file is saved beside this note: `quote-Q-2026-L0085-sandbox.pdf`.)

---

## E. Timings (quote.requested_at → quote.ready_at, from the case JSON)

| Case | Quote | requested_at | ready_at | Δ |
|---|---|---|---|---:|
| case_09b5a97f… | Q-2026-L0085 | 13:33:57.131Z | 13:33:58.940Z | **1.809 s** |
| case_865c5d8b… | Q-2026-L0086 | 13:37:24.705Z | 13:37:26.324Z | **1.619 s** |

Method: `GET /api/cases/<id>` → `view.quote.requested_at`, `view.quote.ready_at`. The same two timestamps are on the case's `quote` object in the `POST /api/bakery` response. This is a sandbox request-to-draft measure only. Historical request-to-send: 6 days median over 4,830 sent quotes (stat-sheet; manifest id `six_days`), 5 days before 2025-07-01.

## F. Home, signed-out fresh session

- Before any approval: lead line reads **"Approve a card to see the money move."** (source: `ui/src/pages.tsx` `counterLine`).
- After approving: **"Today: €250.42 in quotes approved"**.
- First row: **"Your bakery freezer died. Ask Tom for a repair quote."** — sub "Tom opens a repair case, prices it from the 2026 rate card and asks you to approve the quote."
- Other rows: "Billing chaser: review finished visits with no invoice" · "Dispatch: see accepted jobs and their bookings" · "Parts coordinator: check jobs blocked waiting for a part".
- Also present: a "2 things need your OK" badge, a "New: Quote for an email customer: freezer room repair" status, two pinned "Repair quote by email" threads — not part of this story, do not click.

## G. Screenshots (this folder)

- `screenshot-live-unapproved-quote.png` — quote · ready for review, 14:37, 1440×900 CSS (2×).
- `screenshot-live-approved-case.png` — approved state (13:31 cookie-session case), 14:35.
