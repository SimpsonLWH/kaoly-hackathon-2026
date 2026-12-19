# AI Workflow & Technical Architecture

**Team Edina** · Ash Thapa + Lewis · Kaoly Hackathon, Paris · 19 December 2026

**Live app:** https://kaoly-brevane.vercel.app/ · **Repo:** https://github.com/SimpsonLWH/kaoly-hackathon-2026

> How we designed, researched and built with AI, and how the thing we built uses AI.
> Field 9 upload · AI Workflow & Technical Architecture criterion (10 pts) · no prompt dumps.

| At a glance | |
|---|---|
| **Build model** | Claude Opus 5.5 in Claude Code; Devin Cloud (gpt-6.3-astra); Aside |
| **In-app model** | `claude-sonnet-5-5` (intent, brain answers, wiki prose) · ElevenLabs voice |
| **Agents and branches** | 58 background Claude agents (67 launches) · 53 `work/*` branches · 2 swarms · 2 Boat VMs |
| **Day's output** | 315 commits (103 merges) · 284 web tests green · 0 console errors · 1 Devin PR |
| **Live proof** | Vercel prod (fra1) from a clean worktree of main |

---

## 1 · The build: the agent factory

```mermaid
flowchart TB
    subgraph S1["Stage 1 · Research · 09:25–11:30"]
        RAW["Raw French data<br/>20 CSV/JSONL exports · 13 memos · 15 interviews"] --> RES["Research agents<br/>Claude Opus 5.5"]
        RES --> EVD["Evidence manifest + verify script<br/>every number recomputed from raw files"]
    end

    subgraph S2["Stage 2 · Contract and rules · 12:22–14:45"]
        CON["Shared contract<br/>schema · event store · approval queue · ledger"] --> RULES["Rules file read by every agent<br/>canonical numbers · banned words · code ids<br/>worktree · merge · deploy rules"]
    end

    subgraph S3["Stage 3 · Build · two lanes in parallel · 09:25–16:57"]
        subgraph ASH["Ash · Claude Code agent factory"]
            AG["58 background Claude agents · 67 launches<br/>53 work/* branches · one worktree each"] --> SW["2 workflow swarms<br/>fan-out → adversarial verify"]
            SW --> BOAT["2 Boat VM jobs<br/>submission docs · clean-machine Playwright QA"]
            BOAT --> MERGE["Merge to main<br/>tsc + 284 tests + build green<br/>never rebase main"]
        end
        subgraph LEW["Lewis · Aside → Devin Cloud"]
            L1["Aside research<br/>recompute · probe · caveat"] --> L2["Build prompt to Devin<br/>files · exact copy · acceptance criteria"]
            L2 --> L3["Devin Cloud Software Factory<br/>gpt-6.3-astra · cloud worktree · opens a PR"]
            L3 --> L4["QA analyst<br/>tests the build like a user<br/>posts the video recording"]
            L4 --> L5{"Lewis watches<br/>the recording"}
            L5 -->|"works → merge"| L6["PR merged to main"]
            L5 -->|"not working → new prompt"| L2
        end
    end

    subgraph S4["Stage 4 · Ship and verify"]
        QA["Adversarial QA<br/>headless browser · desktop + mobile<br/>0 console errors"] --> VER["Vercel prod from a clean worktree of main<br/>fra1 · kaoly-brevane.vercel.app"]
        VER --> LIVE["Signed-out live check<br/>check_submission.py"]
    end

    EVD --> CON
    CON --> AG
    CON --> L1
    MERGE --> QA
    L6 --> QA
    QA -->|"fix, re-merge"| MERGE
```

### The setup, in plain words

- **Two humans, one lead agent.** Ash gave every instruction in plain English and made yes/no calls; Lewis did the research, the org chart and the film direction. A **Lead Claude orchestrator** kept the chat free and wrote the **rules file** every agent reads: canonical numbers only (checked against raw data), a banned-words list for visible text, fixed code ids (Tom, Billing, Dispatch, Parts), one worktree per agent, merge and deploy rules.
- **Parallel background agents.** 58 background Claude agents (67 launches) worked in 53 `work/*` branches, each in its own git worktree: `work/tom`, `work/email`, `work/billing`, `work/org`, `work/court-controller`, `work/home2` and more. Each diff stayed inside its own area; a branch merged only when `tsc` + 284 web tests + build were green.
- **Workflow swarms.** 2 swarms fanned work out to many agents, then sent adversarial verifiers over the result. The logic swarm proved duplicate mail is rejected, forged webhooks get 401, sessions are isolated, 14 of 14 court quotes are exact, and no secrets are in the repo.
- **Boat VMs.** 2 remote-machine jobs: one wrote the submission README, orchestration chart, demo script and exhibit checker; one ran clean-machine Playwright QA: desktop, mobile, reduced motion, fresh browser.
- **Merge and ship.** Merge main into the branch first, never rebase main, rebuild the UI. Adversarial QA: headless browser, desktop and mobile, 0 console errors. Vercel prod deploys from a clean worktree of main (region fra1); a bad build goes back to fix and re-merge.
- **Lewis's review loop.** Aside researched and wrote the build prompt → Devin Cloud's Software Factory (gpt-6.3-astra) shipped it → the QA analyst tested the build the way a user would and posted the video recording → Lewis watched the recording and merged only if it worked. Nothing reached main on an agent's say-so.

### The day in numbers and on one line

**58** background Claude agents (67 launches) · **2** workflow swarms · **2** Boat VM jobs · **53** `work/*` branches · **315** commits, **103** of them merges · **284** web tests green before each merge · commit authors: Ash's agents 282, Lewis 30, Devin 1 PR.

| Time | What landed |
|---|---|
| 09:25 | brief + raw data |
| 11:16 | Lewis: research |
| 12:22 | shared contract, Tom |
| 14:45 | rules file |
| 15:55–16:06 | email path; overlap guard |
| 16:57 | case replies |

Merges to main per hour (Paris time, real git history): 11 · 19 · 25 · 32 · 16.

---

## 2 · The runtime: one request through the AI team

```mermaid
flowchart LR
    IN["IN<br/>Customer email: Cloudflare Email Routing → webhook<br/>logged call / chat · voice call: ElevenLabs agent"] --> READ["ROUTE + READ<br/>guarded Claude call: claude-sonnet-5-5 reads intent<br/>untrusted text in data blocks · output checked for leaks, new links, new amounts"]
    READ --> EMP["AI EMPLOYEE WORKS · Tom, Repair quotes<br/>1 open case (dedupe by Message-ID)<br/>2 price lines from rate card + parts<br/>3 find the missing fact, chase once<br/>4 draft PDF, each line cites its source"]
    EMP --> APR["HUMAN<br/>approval queue: approve / reject / ask for changes<br/>nothing leaves before this"]
    APR --> OUT["OUT<br/>email + PDF on the same thread (Resend)<br/>live feed: every step, with its source"]
    EMP --> HAND["HAND-OFFS, each through the approval queue<br/>Dispatch · Parts coordinator · Billing chaser (Gabe)<br/>hiring engine (Warranty claims, Renewals) · Company brain"]
    HAND --> APR
```

### What each AI employee owns

| AI employee | What it does | The number it owns |
|---|---|---|
| **Tom · Repair quotes** | reads the request, prices it from the rate card and parts catalogue, chases one missing fact, drafts a sourced PDF | 6 days median request to sent quote (4,830 sent quotes) · 34 quotes never sent, €527,644.71 |
| **Billing chaser** (voice: Gabe) | finds done-but-unbilled visits, drafts invoices and reminders, sends a cash-risk note to Tom | €1.94M overdue invoices · 484 visits with no invoice, €119,710.15 |
| **Dispatch** | checks technician availability, books a slot; timing questions from case threads route here | 1 hand-off: accepted quote → technician slot |
| **Parts coordinator** | part blocked? matches stock in the branch's own depot | 43 → 15: jobs blocked on a part, and 15 whose part is already in that branch's stock |
| **Hired by the engine** | reads the data, proposes a role with owner and cost; a human clicks Create | +2: Warranty claims and Renewals, with an overlap guard against existing employees |

**Company brain.** 104 pages built from the 20 raw files, 13 memos and 15 interviews; 16 contradictions, for example "we bill everything" against 484 unbilled visits worth €119,710.15. Answers cite the raw files.

**Safety rules in code.**
- Every Claude call goes through one guard (`web/lib/guard`): untrusted input in delimited data blocks; output checked for secrets, new links and new amounts; a red-team suite guards it.
- Duplicate inbound mail returns "duplicate" (same svix-id or Message-ID); forged webhooks return 401; each visitor gets an isolated session.
- Money is counted only when a receipt exists. Approval is required before any email, invoice or booking leaves.

**Stack.** Next.js API on Vercel (fra1) · Vite React UI · Upstash Redis · Anthropic Claude · ElevenLabs · Cloudflare Email Routing · Resend.

---

## 3 · Key AI Workflow Choices (3 bullets)

- **Models & roles.** **Claude Opus 5.5 in Claude Code** built the product: a Lead orchestrator wrote the rules file, 58 background agents built in parallel worktrees, 2 swarms fanned out and verified adversarially, 2 Boat VMs ran submission docs and clean-machine QA. In the app, `claude-sonnet-5-5` reads intent, answers from the Company brain and writes wiki prose; every AI employee runs on deterministic rules and Claude never decides state, amounts or recipients; ElevenLabs runs the voice agent. **Lewis's lane:** Aside (research, numbers, build prompts) → **Devin Cloud Software Factory**, gpt-6.3-astra (screen clips, org-chart PR, quote overlays) → **QA analyst** → **Lewis watches the recording and merges only if it works**.
- **Orchestration & parallelism.** One shared contract, one rules file, one worktree and one `work/*` branch per agent (53 branches); a branch merges only when `tsc` + 284 tests + build are green. 2 workflow swarms fan out, then adversarial verifiers check the result. Lewis's side runs alongside: Aside writes the prompt, Devin ships a PR from the cloud, the QA analyst posts a recording, Lewis is the merge gate.
- **Verification loop (how we avoided AI slop).** The evidence manifest is recomputed from the raw French files by `verify.ts` (fails on any difference) and `canonical.ts` checks every README number against the raw data. 284 web tests before every merge, a red-team suite on the prompt-injection guard, headless-browser QA on desktop and mobile with 0 console errors, a clean-machine Playwright run on a Boat VM, and the signed-out live check `check_submission.py`. Claims that did not reproduce were withdrawn: the ~€63.6k estimate is out, and the 2-day stat is 17.3% (834 of 4,830), never 19.4%.

---

## 4 · Who did what, and why

| Stage | Model / agent | Why this one |
|---|---|---|
| Read the raw French data | Claude Opus 5.5 research agents (Claude Code) | One reader over 20 exports, 13 memos and 15 interviews; the reasoning tier for cross-table joins and French parsing. |
| Re-derive the numbers | Aside (research agent) | Independent second pass over `data/`: recomputed the stats and killed what did not reproduce. A number counted once is a number waiting to be wrong. |
| Orchestrate the build | Lead Claude orchestrator + rules file | Keeps the chat free; one file gives every agent the same canonical numbers, banned words, code ids, worktree, merge and deploy rules. |
| Build workers | 58 background Claude agents, 53 `work/*` branches, one worktree each | Parallel branches on one shared contract; each diff stays in its own area; merge only when tsc + 284 tests + build are green. |
| Swarms | 2 workflow swarms (fan-out → adversarial verify) | Finds what one agent misses: duplicate mail, forged webhook 401, session isolation, 14/14 court quotes exact, no secrets. |
| Remote QA and docs | 2 Boat VM jobs | One wrote the submission docs and the exhibit checker; one ran clean-machine Playwright QA (desktop, mobile, reduced motion, fresh browser). |
| Lewis's lane | Aside → Devin Cloud Software Factory (gpt-6.3-astra) → QA analyst → recording → merge | Aside writes the prompt (files, copy, acceptance criteria); Devin ships a branch and PR from the cloud; the QA analyst tests it like a user and posts the video; Lewis merges only if the recording works. Shipped this way: court demo controller (PRs #7, #8), org-chart responsive fix (PR #9), nine Loom-style screen clips (`abff2a6`). |
| Evidence review | Devin reviewers gpt-6-sol-medium, gpt-6-3-astra-medium | Hostile second read of the aggregate tables; caught mixed denominators and a zero-fast stratum. |
| Runtime | `claude-sonnet-5-5`; deterministic rules; ElevenLabs | Claude reads intent and phrases replies; rules decide state, amounts and recipients; the rules give the same result if Claude fails; ElevenLabs agent with Scribe STT and TTS for voice. |
| Verification | 284 vitest · red-team suite · `verify.ts` · `canonical.ts` · `check_submission.py` | Machines check every number and every guard; the evidence manifest fails on any difference. |

---

## 5 · Where the logs are

- **Aside** · research and review sessions: the recomputed stats, hypothesis tests, and the prompts written for Devin. Prompts live in the repo (for example `launch-film/SCREEN-CLIPS-PROMPT.md`).
- **Devin** · cloud sessions, branches and PRs on `SimpsonLWH/kaoly-hackathon-2026` (`devin/*` branches), QA analyst recordings, reviewer runs on the evidence packet.
- **Git** · 315 commits on 19 Dec, 103 merges, 53 `work/*` branches; the evidence manifest and verify scripts are in `web/scripts/evidence/`.

*Team Edina · Ash + Lewis · Live: kaoly-brevane.vercel.app*
