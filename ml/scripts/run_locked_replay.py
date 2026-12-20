#!/usr/bin/env python3
"""Locked chronological replay on the test window (request date >= 2026-08-12).

Frozen artifacts (nothing is tuned here):
  * work-type ranking: smoothing m from validation, fit at cutoff 2026-08-12
    on rows request <= 2026-08-09;
  * CatBoost: validation-selected params, same cutoff and eligible rows;
  * oldest-first: no fitting.

Release rule, fixed before this run:
  CatBoost ships only if, on the fully observable snapshots of the locked
  replay, ALL hold:
    (a) mean paired delta (CatBoost - work-type) in normalised late picks per
        ten filled slots is at least +0.50;
    (b) the paired delta is positive in at least 2 of 3 chronological slices;
    (c) the 95% ISO-week block-bootstrap lower bound of the mean paired delta
        is above 0.
  Otherwise the work-type ranking ships. The export contract is checked
  separately by the tests and build_export.py.

Also runs the all-open backlog variant purely as a saturation check.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from quote_risk.catboost_model import fit_catboost  # noqa: E402
from quote_risk.data import load_quotes, resolve_csv  # noqa: E402
from quote_risk.replay import (  # noqa: E402
    aggregate,
    block_bootstrap_delta,
    paired_delta,
    run_replay,
    split_slices,
)
from quote_risk.splits import (  # noqa: E402
    TEST_FIT_CUTOFF,
    TEST_SNAPSHOTS,
    eligible_training,
)
from quote_risk.worktype import fit_worktype  # noqa: E402

HERE = Path(__file__).resolve().parents[1]
RESULTS = HERE / "results"

RELEASE_RULE = {
    "min_mean_paired_delta_per_ten": 0.5,
    "min_positive_slices_of_three": 2,
    "bootstrap_ci95_low_gt": 0.0,
    "bootstrap_blocks": "ISO week",
    "bootstrap_replicates": 2000,
    "bootstrap_seed": 20261219,
    "primary_population": "locked snapshots whose queue has no unknown outcome",
    "metric": "mean per-snapshot late picks per ten filled slots, paired by snapshot",
}


def _scorers(wt_model, cb_model):
    return {
        "worktype_ranking": lambda queue: {q.devis_id: wt_model.score_one(q) for q in queue},
        "catboost": cb_model.score_many,
        "oldest_first": None,
    }


def _block(records, models):
    names = list(models)
    agg = aggregate(records, names)
    agg["paired_catboost_minus_worktype"] = paired_delta(records, "catboost", "worktype_ranking")
    agg["paired_catboost_minus_oldest"] = paired_delta(records, "catboost", "oldest_first")
    agg["paired_worktype_minus_oldest"] = paired_delta(records, "worktype_ranking", "oldest_first")
    return agg


def main() -> int:
    tuning = json.loads((RESULTS / "validation_tuning.json").read_text())
    smoothing = tuning["selected"]["worktype_smoothing"]
    cb_params = tuning["selected"]["catboost_params"]

    path, sha = resolve_csv()
    quotes = load_quotes(path)

    wt_model = fit_worktype(quotes, TEST_FIT_CUTOFF, float(smoothing))
    cb_model = fit_catboost(quotes, TEST_FIT_CUTOFF, cb_params)

    models = ("worktype_ranking", "catboost", "oldest_first")
    scorers = _scorers(wt_model, cb_model)

    records = run_replay(quotes, TEST_SNAPSHOTS, scorers, mode="savable")
    main_records = [r for r in records if r["queue_outcomes"]["unknown"] == 0]

    all_agg = _block(records, models)
    main_agg = _block(main_records, models)

    boot = block_bootstrap_delta(main_records, "catboost", "worktype_ranking")
    boot14 = block_bootstrap_delta(main_records, "catboost", "worktype_ranking", block_days=14)
    slices = []
    for i, chunk in enumerate(split_slices(main_records, 3), 1):
        a = _block(chunk, models)
        slices.append(
            {
                "slice": i,
                "first_date": chunk[0]["date"],
                "last_date": chunk[-1]["date"],
                "snapshots": len(chunk),
                "slots": a["slots"],
                "late_per_ten": {m: a["models"][m]["late_per_ten"] for m in models},
                "mean_snapshot_late_per_ten": {
                    m: a["models"][m]["mean_snapshot_late_per_ten"] for m in models
                },
                "paired_catboost_minus_worktype": a["paired_catboost_minus_worktype"],
            }
        )

    delta = main_agg["paired_catboost_minus_worktype"]["mean_delta_per_ten"]
    positive_slices = sum(1 for s in slices if (s["paired_catboost_minus_worktype"]["mean_delta_per_ten"] or 0) > 0)
    rule_a = delta is not None and delta >= RELEASE_RULE["min_mean_paired_delta_per_ten"]
    rule_b = positive_slices >= RELEASE_RULE["min_positive_slices_of_three"]
    rule_c = boot["ci95_low"] > RELEASE_RULE["bootstrap_ci95_low_gt"]
    selected = "catboost" if (rule_a and rule_b and rule_c) else "worktype_ranking"

    out = {
        "window": {
            "test_start": "2026-08-12",
            "fit_cutoff": TEST_FIT_CUTOFF.isoformat(),
            "latest_eligible_training_request": "2026-08-09",
            "eligible_training_rows": len(eligible_training(quotes, TEST_FIT_CUTOFF)),
            "snapshot_first": TEST_SNAPSHOTS[0].isoformat(),
            "snapshot_last": TEST_SNAPSHOTS[-1].isoformat(),
            "snapshots_planned": len(TEST_SNAPSHOTS),
        },
        "convention": {
            "start_of_day": "dates < D known; a send on D is not yet known (date_envoi >= D stays open)",
            "queue": "open quotes requested on D-2 or D-1 (still inside the two-calendar-day on-time window)",
            "budget": "min(10, queue size) slots per snapshot, identical quote IDs for every ranker",
            "tie_break": "oldest request date, then devis_id (oldest-first uses the same devis_id tie-break)",
            "excluded_from_queue": "none by outcome; quotes already sent before D are closed; quote request dates span the locked window",
        },
        "frozen_artifacts": {
            "worktype_smoothing": smoothing,
            "worktype_prior": wt_model.prior,
            "worktype_n_train": wt_model.n_train,
            "catboost_params": cb_params,
            "catboost_prior": cb_model.prior,
            "catboost_n_train": cb_model.n_train,
            "catboost_known_work_types": len(cb_model.known_work_types),
        },
        "release_rule": RELEASE_RULE,
        "release_rule_checks": {
            "mean_paired_delta_per_ten": delta,
            "rule_a_min_delta_met": rule_a,
            "positive_slices": positive_slices,
            "rule_b_two_positive_slices": rule_b,
            "bootstrap_ci95_low": boot["ci95_low"],
            "rule_c_ci95_low_above_zero": rule_c,
        },
        "selected_for_export": selected,
        "aggregate_all_snapshots": all_agg,
        "aggregate_fully_observable": main_agg,
        "bootstrap": boot,
        "bootstrap_14day_blocks_sensitivity": boot14,
        "slices": slices,
        "snapshots": [
            {
                "date": r["date"],
                "queue_size": r["queue_size"],
                "slots": r["slots"],
                "queue_outcomes": r["queue_outcomes"],
                "picked": r["picked"],
            }
            for r in records
        ],
    }

    # Saturation check only: all-open backlog queue.
    backlog = run_replay(quotes, TEST_SNAPSHOTS, scorers, mode="open_backlog")
    out["open_backlog_saturation_check"] = _block(backlog, models)

    RESULTS.mkdir(parents=True, exist_ok=True)
    (RESULTS / "locked_replay.json").write_text(json.dumps(out, indent=2) + "\n", encoding="utf-8")

    print("snapshots (all / fully observable):", len(records), "/", len(main_records))
    print("slots all:", all_agg["slots"], "main:", main_agg["slots"])
    for m in models:
        a = main_agg["models"][m]
        print(
            f"{m:18s} late={a['late_picks']:4d} slots={a['slots']:4d} "
            f"late/10={a['late_per_ten']:.3f} mean-snap/10={a['mean_snapshot_late_per_ten']:.3f} "
            f"distinct={a['distinct_quotes_picked']} repeated={a['repeated_picks']} unknown={a['unknown_picks']}"
        )
    print("paired catboost-worktype (main):", json.dumps(main_agg["paired_catboost_minus_worktype"]))
    print("bootstrap (ISO week):", json.dumps(boot))
    print("bootstrap (14-day blocks):", json.dumps(boot14))
    print("slices:", [(s["first_date"], s["last_date"],
                        round(s["paired_catboost_minus_worktype"]["mean_delta_per_ten"], 3)) for s in slices])
    print("release checks:", json.dumps(out["release_rule_checks"]))
    print("SELECTED:", selected)

    bb = out["open_backlog_saturation_check"]["models"]
    print("backlog saturation check (mean-snap late/10):",
          {m: round(bb[m]["mean_snapshot_late_per_ten"], 2) for m in models})
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
