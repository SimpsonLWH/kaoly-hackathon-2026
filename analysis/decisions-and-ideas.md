# Decisions, ideas, and open questions

This is the current state of the discussion, including the owner's question about small ML models and virtual employees. See [the conversation](conversation.md) for the sequence and [the research overview](README.md) for evidence. Recommendations are not automatically owner-approved decisions.

## Confirmed owner instructions and updates

- Use `SimpsonLWH/kaoly-hackathon-2026` as the shared repository.
- Explore the company and understand the problem before building.
- Prioritize the largest credible revenue improvement; distinguish revenue from profit and cash.
- Save and push current and future analysis, discussion, decisions, and ideas to GitHub.
- The owner requested adding `Akshaz7`, then reported that Ash has been added. The earlier automated invitation failed because the integration could not manage collaborators. No further invitation is needed on the basis of the owner's update.

## Ideas raised by the owner

1. **A multiplayer agent with a shared company brain.** Shared context across roles and agents rather than an isolated assistant for each employee.
2. **A small ML model to prioritize quote opportunities.** Decide where limited staff time is most likely to produce revenue; initially framed as avoiding low-probability onsite quote visits.
3. **An agent CC'd into customer email.** Assist follow-up and maintain CRM/pipeline state using company context and prioritization.
4. **Virtual employees for uncovered tasks.** Create task-specific agents that help the existing staff and direct human effort toward the best next return on time. This is a product idea, not an instruction to start delegating the current research.

## Recommendations and how they evolved

| Stage | Assistant recommendation | Current status |
|---|---|---|
| Initial exploration | Prepare technicians to finish repairs on the first visit | Earlier option; not selected |
| Company-brain discussion | Demonstrate collaboration by unblocking a parts-waiting repair; 43 scheduled jobs available | Earlier candidate workflow; not selected |
| Revenue analysis | Investigate stalled quoting as a larger direct sales opportunity | Current research hypothesis; not proven largest loss |
| Quote workflow discussion | Shared quote desk: capture request → retrieve context → draft → review → send → resolve blockers/follow up → update pipeline | Current proposed product scope; owner has not finalized it |
| ML discussion | Test a small model against simple baselines; prioritize useful next actions rather than score customers as inherently valuable/wasteful | Proposed evaluation; no model trained |
| Virtual employees discussion | Shared quote workspace, small acceptance model, quote-preparation and follow-up virtual roles; consider collections-risk and repair-outcome models later | Current proposal; not owner-approved implementation |

See [Company agents and small ML](company-agents-and-small-ml.md) for the proposed division of responsibilities. A company-wide ROI optimizer is not supported by the current task-level effort/margin/intervention data. Start with transparent prioritization and collect actions, effort, and outcomes for future learning. Software agents support the no-hiring goal but do not add physical repair capacity.

## Important corrections retained

- A Brévane field worker is a refrigeration/kitchen technician, not necessarily a sales engineer making a dedicated quote visit.
- Only 547 of 4,864 quote records link to a technician visit. Direct inbound, sales, and prospecting requests form most of the quote dataset.
- Six days is median **request-to-send** time, not customer acceptance time.
- Faster sending and higher acceptance are correlated; causality and achievable uplift are unproven.
- Quoting was initially described too confidently as the strongest opportunity. It remains a promising hypothesis, not a confirmed largest source of loss.
- €1.94M overdue invoices are billed sales awaiting cash, not new revenue.
- €1.22M open quotes are pipeline face value, not guaranteed incremental revenue.
- €306k in annual expired-contract value is a win-back opportunity, not guaranteed recoverable profit.
- Avoided repeat visits release capacity; they do not automatically reduce fixed payroll.
- The detailed financial statement assigns €14.15M to the **2026 forecast**. Some introductory material inconsistently associates approximately €14.2M with 2025.

## Proposed product, if selected

**Primary user:** sales administration, collaborating with technicians and sales representatives.

**Shared brain:** source-linked customer, equipment, maintenance coverage, repair history, quote, and conversation records. Corrections persist in shared state with an audit trail.

**Agent actions:** identify a new quote request; retrieve context; detect missing details; prepare a draft using available supported pricing; route for human review; prepare a follow-up answering an actual blocker; update an owned task/pipeline record.

**ML's possible role:** prioritize the queue or predict acceptance, subject to demonstrated value. Distinguish prioritizing an undrafted request from following up on an already sent offer. Neither an LLM nor a small classifier can create missing manufacturer specifications or quote-level margins from absent data.

**Demo candidate:** one actual request moving through multiple roles with persisted state and a clear next action. Use a repeatable quote category with supported input data. No app, model, email integration, or CRM integration has been built yet.

## Evaluation proposed, not executed

- Establish oldest-first, largest-first, and simple rule-based baselines.
- Train a small interpretable classifier only if enough eligible historical outcomes exist.
- Use a chronological holdout and features available at prediction time. Do not use future response dates or eventual outcomes as inputs.
- Set an explicit outcome horizon for pending/no-response cases.
- Assess probability calibration and useful ordering under a fixed staff workload; separate quote amount from expected margin.
- Measure request-to-send time, accepted orders, and eventual delivered gross margin. A historical acceptance model does not prove that its recommended follow-ups cause extra wins.
- Preserve urgent service and contractual response requirements independently of sales ranking.

## Open decisions

1. Confirm the first workflow: shared quote desk, parts-blocked dispatch, or another quantified opportunity.
2. Pick the first quote category and define what a complete, supported draft requires.
3. Identify how much of quote delay is missing information, office preparation, approval, or customer decision time.
4. Evaluate whether the existing emails can be reliably joined to quote records and reveal actionable blockers.
5. Test whether a small model beats simple prioritization and whether the score changes an agent's next action.
6. Choose integrations, stack, hosting, and the boundary between drafts and executed actions.
7. Validate delivery capacity and margins before promising revenue uplift.

## Repository state

- Original clone: `c157182` on `main`.
- Analysis first pushed: `42265a8` on `main`.
- Existing artifacts: `analysis/revenue_leakage.py`, `analysis/revenue_leakage.json`, and `analysis/README.md`.
- This change adds the conversation archive and this decision/idea record. Future updates should maintain both the current conclusions and their supporting conversation context.

## Court controller v2

- Confirmed: the clerk launches a case and advances or retries each live action. The stage clicks the app's own enabled controls, not a parallel business API.
- Implementation choice: keep the case iframe mounted behind the scene so returning to a job does not repeat its last approval.
- Evidence: use verified manifest sample sizes for quote, visit and invoice counts. Parts and dispatch provide the operational counts. Ledger totals are approved quotes and draft invoices, not cash collected.
