#!/usr/bin/env python3
"""Bounded validation-only tuning.

Fits candidates at the validation cutoff (start of 2026-05-01, so only rows
requested on or before 2026-04-28 are eligible) and scores them with the same
daily same-budget replay on the validation window. The locked test window is
never touched here.

Grids (fixed before running):
  work-type smoothing m in {0, 5, 10, 20, 40, 80}
  CatBoost: iterations {200, 400, 800} x depth {3, 4, 6} x lr {0.05, 0.10}
"""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from quote_risk.catboost_model import fit_catboost  # noqa: E402
from quote_risk.data import load_quotes, resolve_csv  # noqa: E402
from quote_risk.replay import aggregate, run_replay  # noqa: E402
from quote_risk.splits import (  # noqa: E402
    VAL_FIT_CUTOFF,
    VALIDATION_SNAPSHOTS,
    eligible_training,
)
from quote_risk.worktype import fit_worktype  # noqa: E402

RESULTS = Path(__file__).resolve().parents[1] / "results"
SMOOTHING_GRID = (0, 5, 10, 20, 40, 80)
CATBOOST_GRID = [
    {"iterations": it, "depth": d, "learning_rate": lr}
    for it in (200, 400, 800)
    for d in (3, 4, 6)
    for lr in (0.05, 0.10)
]


def _validation_line(quotes, model):
    """Validation replay for one fitted model object (worktype or catboost)."""

    def scorer(queue):
        if hasattr(model, "score_many"):
            return model.score_many(queue)
        return {q.devis_id: model.score_one(q) for q in queue}

    records = run_replay(quotes, VALIDATION_SNAPSHOTS, {"model": scorer}, mode="savable")
    agg = aggregate(records, ["model"])["models"]["model"]
    return {
        "mean_snapshot_late_per_ten": agg["mean_snapshot_late_per_ten"],
        "late_per_ten": agg["late_per_ten"],
        "late_picks": agg["late_picks"],
        "slots": agg["slots"],
        "unknown_picks": agg["unknown_picks"],
        "distinct_quotes_picked": agg["distinct_quotes_picked"],
        "repeated_picks": agg["repeated_picks"],
    }


def main() -> int:
    t0 = time.time()
    path, sha = resolve_csv()
    quotes = load_quotes(path)
    eligible = eligible_training(quotes, VAL_FIT_CUTOFF)

    out = {
        "validation_window": {
            "fit_cutoff": VAL_FIT_CUTOFF.isoformat(),
            "latest_eligible_request_date": "2026-04-28",
            "snapshots": [VALIDATION_SNAPSHOTS[0].isoformat(), VALIDATION_SNAPSHOTS[-1].isoformat()],
            "snapshot_count": len(VALIDATION_SNAPSHOTS),
            "eligible_training_rows": len(eligible),
        },
        "worktype_smoothing_grid": [],
        "catboost_grid": [],
        "selected": {},
    }

    # ---- work-type smoothing ----
    for m in SMOOTHING_GRID:
        model = fit_worktype(quotes, VAL_FIT_CUTOFF, float(m))
        line = _validation_line(quotes, model)
        line["smoothing"] = m
        out["worktype_smoothing_grid"].append(line)
        print(
            f"worktype m={m:<3} val mean/10={line['mean_snapshot_late_per_ten']:.4f} "
            f"pooled/10={line['late_per_ten']:.4f} late={line['late_picks']}/{line['slots']}"
        )
    best_wt = max(
        out["worktype_smoothing_grid"],
        key=lambda r: (round(r["mean_snapshot_late_per_ten"], 6), -r["smoothing"]),
    )
    out["selected"]["worktype_smoothing"] = best_wt["smoothing"]
    print("selected work-type smoothing:", best_wt["smoothing"])

    # ---- catboost grid ----
    for i, params in enumerate(CATBOOST_GRID, 1):
        t1 = time.time()
        model = fit_catboost(quotes, VAL_FIT_CUTOFF, params)
        line = _validation_line(quotes, model)
        line.update(params)
        line["fit_seconds"] = round(time.time() - t1, 2)
        out["catboost_grid"].append(line)
        print(
            f"catboost [{i:2d}/{len(CATBOOST_GRID)}] it={params['iterations']} d={params['depth']} "
            f"lr={params['learning_rate']} -> val mean/10={line['mean_snapshot_late_per_ten']:.4f} "
            f"pooled/10={line['late_per_ten']:.4f} ({line['fit_seconds']}s)"
        )

    best_cb = max(
        out["catboost_grid"],
        key=lambda r: (
            round(r["mean_snapshot_late_per_ten"], 6),
            -r["iterations"],
            -r["depth"],
            -r["learning_rate"],
        ),
    )
    out["selected"]["catboost_params"] = {
        "iterations": best_cb["iterations"],
        "depth": best_cb["depth"],
        "learning_rate": best_cb["learning_rate"],
    }
    print("selected catboost params:", out["selected"]["catboost_params"])

    out["seconds"] = round(time.time() - t0, 1)
    out["data_sha256"] = sha
    RESULTS.mkdir(parents=True, exist_ok=True)
    (RESULTS / "validation_tuning.json").write_text(
        json.dumps(out, indent=2) + "\n", encoding="utf-8"
    )
    print("wrote", RESULTS / "validation_tuning.json", f"in {out['seconds']}s")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
