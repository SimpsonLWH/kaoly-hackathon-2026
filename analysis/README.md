# Brévane research and product analysis

## Working agreement

Keep future research findings, reproducible calculations, assumptions, and product decisions in this directory. The repository owner has authorized committing and pushing analysis updates to this repository. Preserve unrelated work and never commit credentials.

## Discussion and decisions

- [Conversation archive](conversation.md): user requests, assistant replies, and progress updates through the request to publish all chats.
- [Decisions, ideas, and open questions](decisions-and-ideas.md): confirmed instructions, proposed product directions, corrections, and remaining choices.
- [Company agents and small ML](company-agents-and-small-ml.md): candidate predictions, virtual-worker responsibilities, and the limits of ranking company-wide ROI.

The owner reports that Ash has been added to the repository. The shared quote desk and ML model remain proposals; no final product choice or implementation has been approved in the discussion so far.

## Reproduce the financial exploration

From the repository root, using Python's standard library:

```sh
python3 analysis/revenue_leakage.py > analysis/revenue_leakage.json
```

The analysis uses the dataset export date, **December 1, 2026**, rather than the computer's current date. Historical exports cover December 2024–November 2026; 2026 totals cover January–November unless stated otherwise.

## Company and problem

Brévane is a synthetic 150-person refrigeration and commercial kitchen service company. Paris uses Sellsy/Sage and a field app; Lyon uses EBP and paper reports. Under safeguard proceedings it must improve performance with existing staff: hiring is restricted, layoffs are ruled out, and investments above €10k need approval.

The detailed financial memo forecasts 2026 revenue of €14.15M and a €660k net loss. Operating earnings before depreciation and financing are −€50k; depreciation (€360k), financing (€210k), and extraordinary expense (€40k) explain the rest. The introductory documentation sometimes assigns approximately €14.2M to the wrong year; use the detailed financial statements for year-specific figures.

## Findings and limits

| Area | Finding | Interpretation |
|---|---|---|
| Collections | €1,935,921.89 overdue, including VAT, at export | Already billed revenue; cash recovery is not new sales. |
| Open quotes | 112 quotes with face value €1,219,828.83 excluding VAT | Pipeline, not guaranteed lost or recoverable revenue. |
| Nonrenewals | 223 expired, nonrenewed contracts; €306,260 annual contract value | Potential win-back/retention opportunity, not proof all renewals were accidentally missed. |
| Missing billing | €63,588.70 of older 2026 candidates after conservative same-customer unlinked-invoice offsets | Partial scope, excludes unknown equipment coverage. Needs reconciliation; historical work beyond the six-week cutoff is a prevention lesson, not a promise of recovery. |
| Repeat visits | 5,190 completed returns in 2026; 8,083.6 recorded hours including Paris travel | Capacity consumed; Lyon travel is unavailable. Not all returns are avoidable, and fixed payroll does not disappear if visits are prevented. |
| Warranty | €20,783.46 of unclaimed 2026 candidates from logged parts; €4,722.50 still within 60 days | Eligibility requires validation. Includes estimated purchase reimbursement and one labor allowance per visit. |
| Unlogged Lyon parts | 514 completed visits mention explicit replacement of catalog parts absent from the formal log; €99,381.68 at selling price assuming quantity one | Text-based candidates. Contract exclusions and existing invoices reduce the billable gap. Do not add to missing-invoice totals without deduplication. |

Initial exploration also found:

- All 20 CSV/JSONL files load with the supplied loader.
- Breakdown records marked resolved: Paris 66.0%, Lyon 64.8%. These are recorded outcomes, not a reconciled first-visit success metric.
- Lyon report entry delay: median eight days across 12,807 parseable records.
- 37 normalized nonempty SIRETs occur in both customer databases.
- The December 1–5 schedule contains 190 jobs: 131 scheduled, 16 in progress, and 43 awaiting parts. These are dataset states, not a current live feed.

## Quoting investigation

The quote table has 4,864 records: 1,603 accepted, 1,170 declined, 1,979 with no response, 78 pending, and 34 awaiting sending. Sources are inbound (2,317), sales representative (1,300), prospecting (700), and intervention (547). Only 547 quotes link to technician visits; quoting is not universally a separate onsite assessment.

A technician may perform a routine repair under existing terms/rates, or identify a major repair/replacement needing a quote. Three sales administration assistants prepare quotes across both branches. Their interview describes requests getting buried in reports and discovered a week later. Simple replacement quotes take an estimated 30 minutes and installation quotes three hours; these are employee estimates, not measured durations.

Median request-to-send delay is six days across 4,830 sent quotes. Across the full historical dataset, excluding open/pending quotes:

| Sending delay | Quotes | Acceptance |
|---|---:|---:|
| 0–2 days | 813 | 42.2% |
| 3–6 days | 1,786 | 34.4% |
| 7+ days | 2,153 | 30.0% |

This is an association, **not causal evidence**: work complexity, size, branch, customer mix, and observation time may confound it. Sending delay is distinct from customer decision delay.

January–November 2026 sent quotes total €26,435,281.47; accepted quotes total €7,660,895.48. A hypothetical five-percentage-point improvement in conversion by quoted value represents €1.32M in additional orders. This is a scale illustration, not a forecast of orders, recognized revenue, profit, or available delivery capacity.

## Product direction under consideration

The company brain is the broader vision. A shared quote desk is a proposed first workflow, not a finalized build decision: capture requests, retrieve customer/equipment/contract context, prepare drafts, identify blockers, coordinate follow-up, and update a shared pipeline. Technicians, sales administration, and sales representatives collaborate around the same case.

A small acceptance model is feasible to evaluate on 4,864 quotes, but must outperform simple oldest-first/largest-first baselines on a later-time holdout. Use only information available at the moment of prediction. Final price may not exist when prioritizing an undrafted request. Pending/no-response records need an explicit outcome horizon; missing response is not necessarily a permanent loss.

Acceptance probability does not measure the incremental benefit of a follow-up. Prioritize useful next actions and profitable work rather than labeling customers as a waste of time. Emergency/contractual service obligations remain separate from sales ranking. Quote-level margins, preparation times, decline reasons, and complete follow-up histories are not reliably available.

An email agent could use CC'd threads and authorized mailbox/CRM integrations to draft replies and update records. The repository contains exports, not connected live systems; no email or CRM integration has been built or connected. No ML model has been trained. Quoting is a promising revenue hypothesis, not an established largest source of loss.

## Sources

- [Data schema](../data/SCHEMA.json)
- [Financial statements](../data/context-en/documents/comptes_simplifies_2024-2026.md)
- [Contract terms](../data/context-en/documents/conditions_contrats_2026.md)
- [Rate card](../data/context-en/documents/grille_tarifaire_2026.md)
- [Sales administration interview](../data/context-en/entretiens/13_adv_devis.md)
- [Sales representative interview](../data/context-en/entretiens/12_commercial_terrain.md)
- [Reproducible calculations](revenue_leakage.py)
- [Computed results and methodological caveats](revenue_leakage.json)
