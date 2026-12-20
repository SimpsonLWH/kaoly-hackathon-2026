#!/usr/bin/env python3
"""Build data/scores/quote_risk.json and its separate provenance file.

The exported model is the one selected by the locked replay
(ml/results/locked_replay.json -> selected_for_export). The artifact is the
frozen model fitted at the test cutoff (start of 2026-08-12, eligible rows up
to 2026-08-09); no later refit is done.

Usage:
    python ml/scripts/build_export.py [--computed-at 2026-12-19T13:00:00Z]
"""

from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from quote_risk import __version__  # noqa: E402
from quote_risk.data import PINNED_COMMIT, PINNED_SHA256, PINNED_URL, load_quotes, resolve_csv  # noqa: E402
from quote_risk.export import (  # noqa: E402
    build_export,
    resolve_computed_at,
    validate_export,
    write_export,
)
from quote_risk.splits import TEST_FIT_CUTOFF, eligible_training  # noqa: E402
from quote_risk.worktype import fit_worktype  # noqa: E402

HERE = Path(__file__).resolve().parents[1]
REPO = HERE.parent
RESULTS = HERE / "results"
SCORES_DIR = REPO / "data" / "scores"
EXPORT_PATH = SCORES_DIR / "quote_risk.json"
PROVENANCE_PATH = SCORES_DIR / "quote_risk.provenance.json"

MODEL_ID = "worktype_ranking"
MODEL_VERSION = "quote-risk-worktype-v1"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--computed-at", default=None, help="injected test clock (ISO8601 UTC)")
    args = ap.parse_args()

    tuning = json.loads((RESULTS / "validation_tuning.json").read_text())
    locked = json.loads((RESULTS / "locked_replay.json").read_text())
    selected = locked["selected_for_export"]
    if selected != MODEL_ID:
        raise SystemExit(
            f"locked replay selected {selected!r}; this script exports the work-type ranking only"
        )

    smoothing = float(tuning["selected"]["worktype_smoothing"])
    path, sha = resolve_csv()
    quotes = load_quotes(path)
    model = fit_worktype(quotes, TEST_FIT_CUTOFF, smoothing)

    computed_at = resolve_computed_at(args.computed_at)
    payload = build_export(quotes, model.score_one, MODEL_ID, computed_at)
    summary = validate_export(payload, expected_ids=[q.devis_id for q in quotes])

    write_export(EXPORT_PATH, payload)

    eligible = eligible_training(quotes, TEST_FIT_CUTOFF)
    provenance = {
        "artifact": "data/scores/quote_risk.json",
        "contract_version": "1.0",
        "model": MODEL_ID,
        "model_version": MODEL_VERSION,
        "scorer_version": __version__,
        "generated_at": resolve_computed_at(None),
        "computed_at": computed_at,
        "data_source": {
            "url": PINNED_URL,
            "commit": PINNED_COMMIT,
            "sha256": PINNED_SHA256,
            "sha256_matches_pin": sha == PINNED_SHA256,
            "rows": len(quotes),
        },
        "scoring": {
            "method": "smoothed work-type late rate (empirical Bayes)",
            "formula": "rate(t) = (late_t + m * prior) / (n_t + m)",
            "smoothing_m": smoothing,
            "prior": model.prior,
            "fit_cutoff": TEST_FIT_CUTOFF.isoformat(),
            "eligible_request_date_max": "2026-08-09",
            "eligible_training_rows": len(eligible),
            "eligible_training_late": model.n_late,
            "work_type_counts": {k: {"late": v[0], "n": v[1]} for k, v in sorted(model.counts.items())},
            "rates": {k: round(v, 6) for k, v in sorted(model.rates.items(), key=lambda kv: -kv[1])},
            "fallback": "prior (frozen train-wide late rate) for missing or unseen work types",
            "is_calibrated_probability": False,
        },
        "evaluation": {
            "selected_by_locked_replay": True,
            "holdout_request_start": "2026-08-12",
            "snapshots_fully_observable": locked["aggregate_fully_observable"]["snapshots"],
            "slots_fully_observable": locked["aggregate_fully_observable"]["slots"],
            "late_per_ten": {
                m: locked["aggregate_fully_observable"]["models"][m]["late_per_ten"]
                for m in locked["aggregate_fully_observable"]["models"]
            },
            "paired_catboost_minus_worktype_per_ten": locked["release_rule_checks"][
                "mean_paired_delta_per_ten"
            ],
            "release_rule": locked["release_rule"],
            "note": (
                "Static historical lookup. Scores for quotes requested before 2026-08-10 are "
                "in-sample (the model was fitted on them); scores for quotes requested from "
                "2026-08-12 onward are the held-out scores of the tested artifact. No refit "
                "was done after the locked replay."
            ),
        },
        "row_count": summary["rows"],
        "distinct_scores": summary["distinct_scores"],
        "score_min": summary["score_min"],
        "score_max": summary["score_max"],
    }
    PROVENANCE_PATH.write_text(json.dumps(provenance, indent=2) + "\n", encoding="utf-8")

    print(json.dumps(summary, indent=2))
    print("wrote", EXPORT_PATH, f"({EXPORT_PATH.stat().st_size} bytes)")
    print("wrote", PROVENANCE_PATH)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
