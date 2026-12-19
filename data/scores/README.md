# data/scores — quote-risk lookup for the quote desk

Static handoff for Ash's app: no API, no migrations, no Python at runtime.

## Files

| File | What it is |
|---|---|
| `quote_risk.json` | 4,864 rows keyed by the real `devis_id`; value `{ "score": number, "model": "worktype_ranking", "computed_at": "ISO8601 UTC" }` |
| `quote_risk.provenance.json` | model/data provenance kept separately; no row data |

## Contract

- `score` is finite in **[0, 1]**, **higher is riskier**. It is a ranking
  signal, not a calibrated probability.
- `model` is `worktype_ranking` for every row today (allowed: `catboost` |
  `worktype_ranking`). It is the smoothed work-type late rate (m=5, fit at the
  2026-08-12 cutoff).
- `computed_at` is the actual UTC computation time.
- **Static historical lookup, not a live classifier.** Scores for quotes
  requested from 2026-08-12 are the held-out scores of the tested artifact;
  earlier rows are in-sample.

## App import step

```js
const scores = JSON.parse(readFileSync('data/scores/quote_risk.json', 'utf8'));
const entry = Object.prototype.hasOwnProperty.call(scores, quote.devis_id)
  ? scores[quote.devis_id]
  : null;
quote.risk = entry;            // null -> show "Not scored"
// quote.state is untouched; quote.risk never changes quote.state
```

- For an unmatched or new `devis_id`: **no score**; the app shows "Not scored".
  Do **not** substitute the training mean for a missing lookup key.
- `quote.state` is independent of `quote.risk`. A high score is "At risk",
  never automatically `blocked_chasing`.
- Demo case `DV26-01439` is a precomputed replay (kept out of sent-label
  evaluation).

Full method, benchmark and tests: `ml/README.md` on branch
`kaoly-2026-hackathon-ml` (PR #1). Import helper:
`ml/examples/quote_risk_import.mjs`.
