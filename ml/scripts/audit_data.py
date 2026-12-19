#!/usr/bin/env python3
"""Audit the pinned devis.csv: revision, encoding, IDs, dates, target.

Writes ml/results/data_audit.json and prints the key numbers.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from quote_risk.data import (  # noqa: E402
    PINNED_COMMIT,
    PINNED_SHA256,
    PINNED_URL,
    load_quotes,
    resolve_csv,
)
from quote_risk.labels import audit  # noqa: E402
from quote_risk.splits import TEST_START, VAL_START  # noqa: E402

RESULTS = Path(__file__).resolve().parents[1] / "results"


def main() -> int:
    path, sha = resolve_csv()
    quotes = load_quotes(path)
    report = audit(quotes)
    report["source"] = {
        "path": str(path),
        "sha256": sha,
        "pinned_sha256": PINNED_SHA256,
        "pinned_commit": PINNED_COMMIT,
        "pinned_url": PINNED_URL,
        "matches_pin": sha == PINNED_SHA256,
    }
    report["split_windows"] = {
        "train_request_lt": VAL_START.isoformat(),
        "validation_request_from": VAL_START.isoformat(),
        "validation_request_lt": TEST_START.isoformat(),
        "test_request_from": TEST_START.isoformat(),
    }
    RESULTS.mkdir(parents=True, exist_ok=True)
    out = RESULTS / "data_audit.json"
    out.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    summary = {
        "rows": report["rows"],
        "unique_devis_id": report["unique_devis_id"],
        "duplicates": report["duplicate_id_count"],
        "missing_request": report["missing_request_date"],
        "malformed_request": report["malformed_request_date"],
        "missing_sent": report["missing_sent_date"],
        "malformed_sent": report["malformed_sent_date"],
        "negative_intervals": report["negative_intervals"],
        "sent": report["sent_rows"],
        "sent_late": report["sent_late"],
        "sent_ontime": report["sent_ontime"],
        "sent_late_rate_pct": round(100 * report["sent_late_rate"], 2),
        "unsent_known_late": report["unsent_known_late"],
        "unsent_unknown_censored": report["unsent_unknown_censored"],
        "all_known_late_rate_pct": round(100 * report["all_known_late_rate"], 2),
        "reconciliation": report["reconciliation"],
        "trailing": report["trailing_request_day_sensitivity"],
        "sha_matches_pin": report["source"]["matches_pin"],
        "wrote": str(out),
    }
    print(json.dumps(summary, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
