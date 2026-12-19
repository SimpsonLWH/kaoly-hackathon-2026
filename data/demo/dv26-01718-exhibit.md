# Court exhibit: DV26-01718

Verified from `data/commerce/devis.csv` (sha256 1013007…3cc40) and
`data/rh/salaries.csv`, 19 Dec 2026 13:12 CET.

## The record

| Field | Value |
|---|---|
| devis_id | DV26-01718 |
| Branch | Gennevilliers |
| Work type | Remplacement équipement |
| Requested | 2026-11-25 |
| Amount (HT) | €8,963.75 (quote value, not revenue) |
| Status | `a_envoyer` (priced draft, never sent) |
| Sent date | none |
| Response date | none |
| Source | commercial |
| Drafter | E013 → Bruno Guillot, Commercial terrain, Gennevilliers (CDI, in post, no leaving date) |
| Linked visit | none |
| Emails mentioning it | 0 |

## The three-step beat

1. **Tom finds DV26-01718**: a priced draft that never went out
   (`a_envoyer`, €8,963.75 HT, requested 25 Nov, Remplacement équipement,
   Gennevilliers, drafted by E013).
2. **Tom asks the named drafter**: Bruno Guillot (E013) — is this still
   valid? (the reply is a demo simulation, label it as such)
3. **On confirmation Tom puts it in the approval queue** (`ready_for_review`).
   Tom does not send it.

## Say

> Tom found a priced draft that never went out, asked the drafter named on
> the record whether it was still valid, and moved it to the approval queue
> on their confirmation. Same team, no new hire, one real draft moved forward.

## Don't say

- "Tom recovered €8,964" — €8,963.75 is the quote amount ex VAT; it is not
  revenue and nothing was recovered.
- "We know why it was never sent" — the record is silent: no send date, no
  response, no linked visit, no emails. The reason is unknown.
- "Tom sent it", or any claim of a prevented delay. It only reaches the
  human approve/reject queue.
- Nothing from the score chart (kept for Q&A only).

## What the record does not show

- Why it never went out.
- Whether the price is still valid — only the drafter can confirm; that is
  the ask.

## Timing note

Requested 2026-11-25 → 6 days before the 2026-12-01 export → 24 days before
19 Dec 2026. Stored `quote.risk` exists (0.863948, `worktype_ranking`) but is
not part of this beat.
