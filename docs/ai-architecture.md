# Kaoly AI Architecture · Team Edina (Ash + Lewis) · Brévane 2.0

## 1. Runtime AI workflow (each step names its module in the public repo)
1. IN
   - Customer email: Cloudflare Email Routing → `web/app/api/email/inbound`, `web/lib/email/inbound.ts`
   - Logged call / chat: `web/app/api/cases`
   - Voice call: ElevenLabs agent with client tools → `web/app/api/voice`, `web/lib/voice/`
2. ROUTE + READ
   - Guarded Claude call (claude-sonnet-5-5 reads intent): `web/lib/guard/index.ts`, `web/lib/tom/understand.ts`
   - Data index from Brévane's 20 raw CSV/JSONL files: `web/lib/data/build.ts`, `web/lib/tom/data.ts`, `csv.ts`
3. AI EMPLOYEE WORKS: Tom · Repair quotes. Opens one case (dedupe by Message-ID), prices lines from rate card and parts, chases one missing fact, drafts a PDF where each line cites its source. `web/lib/tom/machine.ts`, `useCase.ts`, `quotePdf.ts`, `followUp.ts`
   - Event store (Upstash Redis): `web/lib/store/redis.ts`, `events.ts`, `session.ts`
4. HUMAN: approval queue, one click: approve / reject / ask for changes. Nothing leaves before this. `web/lib/approvals/`
5. OUT: Resend email with PDF on the same thread (`web/lib/email/outbound.ts`, `web/app/api/email/send`); live feed (`web/app/api/feed`)
6. HAND-OFFS: Tom (`web/lib/tom/server.ts`) → Dispatch books a slot (`web/lib/dispatch/run.ts`) → Parts matches local stock (`web/lib/parts/match.ts`). Billing chaser, voice Gabe (`web/lib/billing/detect.ts`, `service.ts`) sends a cash-risk note to Tom.
- Hiring engine: new AI employees from data gaps (Warranty claims, Renewals), human clicks Create, overlap guard stops duplicates. `web/lib/hire/engine.ts`, `vote.ts`, `warranty.ts`
- Company brain: 104 pages from 20 raw files, 13 memos, 15 interviews; 16 contradictions, e.g. "we bill everything" vs 484 unbilled visits worth €119,710.15. `web/lib/wiki/ask.ts`, `prose.ts`

Stack: Next.js API on Vercel (fra1), Vite React UI, Upstash Redis, Anthropic Claude, ElevenLabs, Cloudflare Email Routing, Resend.

## 2. AI employees and their numbers
- Tom · Repair quotes: median 6 days request → sent quote (4,830 sent); 34 never-sent quotes, €527,644.71
- Billing chaser: €1.94M overdue; 484 visits unbilled, €119,710.15
- Dispatch: accepted quote → technician slot
- Parts coordinator: 43 jobs blocked on a part; 15 have the part in local stock
- Hired by the engine: Warranty claims, Renewals

Safety in code: one guard for every Claude call; duplicate mail returns "duplicate"; forged webhooks return 401; isolated session per visitor; money counted only with a receipt; approval before any email, invoice or booking.

### Verify it yourself (1 minute)
- Live app: https://kaoly-brevane.vercel.app
- Code: https://github.com/SimpsonLWH/kaoly-hackathon-2026
- Tests: 284 web tests (vitest) plus a guard red-team suite
1. Open Chat, log a call "freezer not cold". Tom opens a case, prices it, puts a PDF in the approval queue.
2. Open the quotes waiting list: 34 never-sent quotes, €527,644.71.
3. Open Company brain → Contradictions.
4. Open any file above to see the step it runs.

## 3. How we built it: the agent factory
- 58 background Claude agents (67 launches) · 2 workflow swarms · 2 Boat VM jobs · 53 work/* branches (one worktree each) · 315 commits on 19 Dec (103 merges) · 284 web tests
- Ash (natural language only) → Lead Claude (orchestrator, shared rules file: canonical numbers, banned words, worktree/merge/deploy rules)
  - Parallel background agents, one worktree + branch each; tsc + tests + build green before merge
  - Workflow swarms: fan-out, then adversarial verifiers (duplicate mail, forged webhook 401, session isolation, 14/14 court quotes exact, no secrets in repo)
  - Boat VMs (remote cloud machines): submission package + clean-machine Playwright QA (desktop, mobile, reduced motion)
- Lewis → research, org chart, film direction; Devin (gpt-6.3-astra): 9 screen clips, org chart PR, quote overlays; video agents (Remotion / Cinetic, Motion Library)
- → Merge to main (merge main in first, never rebase main) → adversarial QA (headless, desktop + mobile, 0 console errors) → Vercel prod from a clean main worktree
- Commit authors: Ash's agents 282 · Lewis 30 · Devin 1 PR

## 4. Timeline (Paris time)
- 09:25 brief + raw data · 11:16 Lewis research · 12:22 shared contract, Tom · 14:45 rules file · 15:55–16:06 email path, overlap guard · 16:57 case replies
- Merges per hour: 12h 11 · 13h 19 · 14h 25 · 15h 32 · 16h 16
