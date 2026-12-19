# Tom, Brévane's AI Quote Desk — Brévane 2.0

> **Pitch:** Brévane can't hire its way out, so it hires software.

| Field | Details |
|---|---|
| **Team Name** | **Edina** |
| **Builders (2)** | Lewis Simpson ([SimpsonLWH](https://github.com/SimpsonLWH)) · Akshat Thapa ([Akshaz7](https://github.com/Akshaz7)) |
| **Live App URL** | **https://kaoly-brevane.vercel.app/** |
| **Repository** | **https://github.com/SimpsonLWH/kaoly-hackathon-2026** |
| **Demo Link** | **[Lewis: replace with the verified recording URL after recording]** |
| **AI Agent Orchestration Chart** | **[Section 5 below](#5-ai-agent-orchestration-chart)** |

**Judge 1-click access:** no login, no setup, no local install. Open the Live App URL and you land on Home.

---

## 1. The Problem & Who This Is Built For

Brévane Froid & Cuisine is a 150-person French refrigeration company under a court safeguard procedure: no hiring, no firing, and no investment above €10k without approval. It cannot hire its way out of its quote backlog, so it has to hire software.

**Who it is for:** the agency director and the quote desk, the small sales-administration team that assembles quotes for both branches.

What the Brévane records show:

- **Median request-to-send is 5–6 days** — 6 days across all 4,830 sent quotes (5 days for requests before July 2025, 6 days since). Only **17.3% (834 of 4,830)** of sent quotes went out within two days.
- **34 quotes sit in status `a_envoyer` (waiting to be sent) at export, worth €527,645 excl. VAT** — face value, median age 5 days, oldest 60 days. This is pipeline, not cash.
- **43 of the 190 jobs in the 1–5 December planning export are waiting for a part, and 15 of those already have the part in the branch warehouse.**
- Only **547 of 4,864 quotes** link to a technician visit: requests arrive through several channels and much of the quoting is manual.

## 2. What We Built — Brévane 2.0 in Action

Edina built the layer where a company hires software instead of staff. **Tom, the Quote Desk** (`emp_tom_01`), is the first hire, and one of four AI employees in the live app alongside the Billing chaser, Dispatch and the Parts coordinator.

1. **Intake.** "Your bakery freezer died. Ask Tom for a repair quote." → Tom opens a case and a quote.
2. **Chase.** The door-seal reference is missing → Tom asks Sandrine Henry, the technician named on the record. In the sandbox the message is not delivered, and the answer is labelled **Simulated reply**: `JOINT-UNI-100`.
3. **Sourced draft.** Tom prices the quote from the 2026 rate card and the parts catalogue: travel €79, labour 1.5 h × €92/h, door seal €33.42 → **€250.42 excl. VAT**. Every line shows its source file.
4. **Human approval gate.** The quote waits for a person: **Approve the quote** / **Reject it** in the quote message, and the same review card on Home.
5. **Sandbox send.** Approving marks the quote sent in test mode — **no email leaves the system** — and the state survives a reload.

The demo uses Brévane's synthetic data. Sandbox steps are labelled "Test mode"; steps that read real Brévane data say "Live on test data". Nothing is presented as a production outcome.

## 3. Live Proof & How to Test in 60 Seconds

Open **https://kaoly-brevane.vercel.app/** — no login.

1. On **Home**, under **"What I can take off your plate today"**, click **"Your bakery freezer died. Ask Tom for a repair quote."**
2. Read the thread top to bottom: the request → *"Missing: exact door seal reference"* → *"Tom asked Sandrine which door seal fits (sandbox, not delivered)"* → *"Simulated reply from Sandrine: JOINT-UNI-100"* → the quote.
3. Check the quote: **€250.42 excl. VAT**, three lines, each with its source (`documents/grille_tarifaire_2026.md`, `stock/catalogue_pieces.csv`), and the **Open the quote PDF** link.
4. Approve it: **Approve the quote** in the quote message (or the review card on Home). You should see *"Approval: approved. Sent to the customer (test mode)."* and the timeline row *"Sandbox send of Q-…: marked sent, no email left the system"*.
5. Reload: the quote is still **sent** in test mode. No email leaves the system.

## 4. Business Value & Bigger Vision

**The buyer.** The agency director buys a seat for the quote desk.

**The pilot.** Put Tom on one desk and measure two clocks separately: **request → ready** (draft) and **request → send** (after human review and approval). Also count throughput and corrections. The 5–6 day median is request-to-send; it is not a draft-speed claim.

**The pricing.** €250 per month per AI employee as a software subscription; €9,000 per year for three. The proposed total sits below the €10k investment line in Brévane's safeguard procedure. We make no claim about whether approval is needed.

**The bigger vision.** Every small European service business with a quote desk has the same chase. Brévane can't hire its way out; it hires software, one job at a time, with a person on the gate.

### Numbers we use, with definitions and caveats

| Stat | Value | Source and caveat |
|---|---:|---|
| Median request-to-send | **5–6 days** (6 days over 4,830 sent quotes; 5 days before July 2025) | `commerce/devis.csv`; calendar days from request to quote sent; not acceptance, not a draft SLA |
| Unsent quote face value | **€527,645 excl. VAT** | 34 quotes in status `a_envoyer` at export (median age 5 days); pipeline, not cash or revenue recovered |
| Jobs awaiting a part | **43**, of which **15** have the part in the branch warehouse | `interventions/interventions_planifiees.csv` + `stock/stock_magasins.csv`, 1–5 Dec export; a stock snapshot with no reservations |
| Sent within 2 days | **17.3% (834 of 4,830)** | `commerce/devis.csv` |

We quote no candidate-unbilled-work figure here: an earlier estimate did not reproduce in our own evidence check.

## 5. AI Agent Orchestration Chart

```mermaid
%%{init: {"theme":"base","themeVariables":{"fontFamily":"'Schibsted Grotesk', 'Helvetica Neue', Arial, sans-serif","fontSize":"13px","primaryColor":"#fbf9f4","primaryBorderColor":"#121210","primaryTextColor":"#121210","lineColor":"#67635a","textColor":"#121210","edgeLabelBackground":"#f2eee4","clusterBkg":"#f2eee4","clusterBorder":"#cfc8b8"},"flowchart":{"curve":"stepAfter","nodeSpacing":28,"rankSpacing":44}}}%%
flowchart TD
    subgraph DEMO["RECORDED DEMO PATH · TOM, QUOTE DESK WORKER (emp_tom_01) · SANDBOX"]
        REQ["Bakery freezer request"]
        TOM["Tom · Quote Desk · emp_tom_01<br/>web/lib/tom/machine.ts"]
        CHASE["Missing door-seal reference → sandbox chase to<br/>Sandrine Henry (human:paris:E058)<br/>Simulated reply: JOINT-UNI-100"]
        DRAFT["Sourced draft · €250.42 excl. VAT<br/>3 lines: rate card · past visits · parts catalogue"]
        GATE{"Human approval gate"}
        SENT["Sandbox send — marked sent<br/>no email leaves the system"]
        REJ["Quote rejected"]
        REQ --> TOM --> CHASE --> DRAFT --> GATE
        GATE -->|"Approve"| SENT
        GATE -->|"Reject"| REJ
    end

    subgraph WORKERS["OTHER AI EMPLOYEES · WORKERS · LIVE CODE, NOT IN THE RECORDED PATH"]
        BILL["Billing chaser · emp_billing_01<br/>web/lib/billing/detect.ts · service.ts"]
        DISP["Dispatch · emp_dispatch_01<br/>web/lib/dispatch/consume.ts"]
        PARTS["Parts coordinator · emp_parts_01<br/>web/lib/parts/match.ts · hire.ts<br/>starts not_hired"]
    end

    subgraph INFRA["INFRASTRUCTURE · NOT AGENTS"]
        CF["Cloudflare email worker<br/>web/lib/email/worker/worker.js<br/>signed inbound webhook · allow-listed send"]
        LEDGER["Idempotent counter / event ledger<br/>web/app/api/counter/route.ts<br/>web/lib/store/events.ts"]
    end

    HIRE["Hire action · POST /api/hire"] -->|"activates emp_parts_01"| PARTS
    PARTS -->|"stock_candidate handoff"| DISP
    TOM -->|"accepted_job handoff"| DISP
    DISP --> CAL["Sandbox calendar record<br/>simulated slot, or left for a human"]
    BILL -->|"cash_risk_note handoff"| TOM
    BILL -->|"approved drafts to ledger"| LEDGER
    TOM -->|"pipeline ledger event on approval"| LEDGER
    CF -->|"signed inbound webhook → /api/email/inbound"| TOM
    LLM["Claude · claude-sonnet-5-5<br/>optional pass: intake + phrasing<br/>deterministic rules fallback<br/>web/lib/tom/llm.ts"]
    TOM -.->|"intake + phrasing<br/>rules fallback"| LLM

    classDef default fill:#fbf9f4,stroke:#121210,stroke-width:1px,color:#121210
    classDef gate fill:#ff4b1f,stroke:#ff4b1f,color:#121210
    classDef infra fill:#f2eee4,stroke:#67635a,stroke-width:1px,stroke-dasharray:4 3,color:#121210
    classDef ghost fill:#f2eee4,stroke:#a49f93,stroke-width:1px,color:#67635a
    class GATE gate
    class CF,LEDGER infra
    class REJ ghost
    style DEMO fill:#f2eee4,stroke:#cfc8b8,stroke-width:1px
    style WORKERS fill:#f8f5ec,stroke:#cfc8b8,stroke-width:1px
    style INFRA fill:#f2eee4,stroke:#cfc8b8,stroke-width:1px
    linkStyle default stroke:#67635a,stroke-width:1px
```

**Legend:** solid arrows = real workflow or state changes and handoffs, including writes to sandbox state; the dashed arrow = optional Claude pass: intake + phrasing; deterministic rules fallback. Palette and type follow Ferry from Ash's design vault: cream ground, paper cards, signal vermilion for the human gate.

**Reading the chart.**

- **Recorded demo path (top):** Tom, Quote Desk — intake, missing detail, sandbox chase, simulated reply, sourced draft, human approval gate, sandbox send. Quote states: `new → triaging → blocked_chasing → ready_for_review → approved → sent` (plus `rejected`, and `accepted` / `booked` after the customer's yes).
- **Other AI employees (live code, not in the 2-minute recording):** Billing chaser (detects unbilled visits and overdue invoices; approved drafts go to the ledger; cash-risk notes go to Tom), Dispatch (takes Tom and Parts handoffs, checks availability, records a sandbox slot or leaves the job for a human), Parts coordinator (starts `not_hired`; the live hire activates it and it sends one `stock_candidate` handoff to Dispatch). Employee definitions: `web/lib/seed/employees.ts`.
- **Infrastructure, not agents:** the Cloudflare email worker (signed inbound webhook, allow-listed send; `web/lib/email/worker/worker.js`) and the idempotent counter / event ledger (`web/app/api/counter/route.ts`, `web/lib/store/events.ts`).
- **Claude** is an optional pass for intake (reads an inbound email's intent into a fixed schema) and phrasing (chase notes, cover notes, thread replies): `TOM_MODEL = "claude-sonnet-5-5"` in `web/lib/tom/llm.ts`, with deterministic rules fallback (`ruleIntent`, `ruleLlm`). It never decides state, amounts or recipients.

## 6. Architecture, External APIs & Credits

- **Hosted on:** Vercel. Next.js API routes in `web/` (Redis store, session cookie `kaoly_sid`), React app in `ui/` built to `web/public`.
- **Models:** Claude `claude-sonnet-5-5`, optional for inbound intent and phrasing (deterministic rules fallback); no model decides state, amounts or recipients.
- **Email:** Cloudflare Email Worker, signed inbound webhook, allow-listed send. The demo flow leaves outbound email off: the send is a sandbox send.
- **Data:** the Brévane synthetic data room in `data/`.
- **Tests:** `web` unit tests (vitest); evidence manifest at `web/data/evidence/manifest.json`.
- **Credits:** Next.js, React, Vite, Mermaid, and the Kaoly hackathon starter repo and docs.

---

*100% synthetic data: Brévane Froid & Cuisine and every person, company, SIRET, phone number and email inside `data/` are fictional. Never contact anyone listed in the data.*
