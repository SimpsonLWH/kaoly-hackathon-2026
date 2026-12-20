# Release rule (fixed before the locked replay was run)

Written 2026-12-19 ~12:55 CET, after validation-only tuning and before
`ml/scripts/run_locked_replay.py` first loaded the locked test window.

CatBoost ships only if, on the **fully observable snapshots** of the locked
same-budget replay (test request dates >= 2026-08-12, daily start-of-day
snapshots, eligible queue = quotes requested D-2 or D-1 still open at D,
`min(10, queue size)` slots per snapshot), ALL of the following hold:

| # | Rule | Threshold |
|---|------|-----------|
| a | Mean paired delta (CatBoost − work-type ranking), late picks per ten filled slots | >= +0.50 |
| b | Chronological slices (3 contiguous, near-equal snapshot counts) where that paired delta is > 0 | >= 2 of 3 |
| c | 95% ISO-week block bootstrap lower bound of the mean paired delta (2000 replicates, seed 20261219) | > 0 |
| d | Export contract tests pass (schema, bounds, timestamps, duplicate keys, deterministic scoring) | pass |

If any rule fails, the **work-type ranking** ships. Ties, weak coverage,
noisy lift or a failed export all count as not earning its place.

Metrics are ranking signals only: picking more late quotes is not proof of
faster sends, throughput, or revenue impact. Nothing here is a calibrated
probability.
