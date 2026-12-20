"""Label policy tests: calendar boundaries, censoring, audit reconciliation."""

from __future__ import annotations

from datetime import date

from quote_risk.data import load_quotes, resolve_csv
from quote_risk.labels import LATE, ONTIME, UNKNOWN, INVALID, audit, late_flag, outcome


def test_two_days_is_not_late_three_is(q):
    assert outcome(q("a", "2026-01-01", "2026-01-03")) == ONTIME  # exactly 2 days
    assert outcome(q("b", "2026-01-01", "2026-01-04")) == LATE  # 3 days
    assert outcome(q("c", "2026-01-01", "2026-01-01")) == ONTIME  # same day
    assert outcome(q("d", "2026-01-01", "2026-01-02")) == ONTIME  # 1 day


def test_negative_interval_is_invalid_not_ontime(q):
    assert outcome(q("x", "2026-01-05", "2026-01-01")) == INVALID
    assert late_flag(q("x", "2026-01-05", "2026-01-01")) is None


def test_missing_dates_are_invalid_or_censored_not_negative(q):
    assert outcome(q("x", "", "2026-01-01")) == INVALID
    # unsent, deadline passed before the export snapshot -> known late
    assert outcome(q("y", "2026-11-20", "")) == LATE
    assert late_flag(q("y", "2026-11-20", "")) == 1


def test_unsent_deadline_boundary_against_export_snapshot(q):
    # The export is dated 2026-12-01 and contains events dated 2026-12-01, so
    # the snapshot covers the whole export date: a deadline that ended on or
    # before 2026-12-01 is proven missed; later deadlines are censored.
    assert outcome(q("l", "2026-11-28", "")) == LATE  # deadline 11-30 <= export
    assert outcome(q("l2", "2026-11-29", "")) == LATE  # deadline 12-01 == export date
    assert outcome(q("u2", "2026-11-30", "")) == UNKNOWN  # deadline 12-02 > export
    assert outcome(q("u3", "2026-12-01", "")) == UNKNOWN


def test_unknown_is_never_turned_into_a_negative(q):
    assert late_flag(q("u", "2026-11-30", "")) is None
    tiny = [q("u", "2026-11-30", "")]
    rep = audit(tiny)
    assert rep["unsent_unknown_censored"] == 1
    assert rep["sent_ontime"] == 0
    assert rep["all_known_rows"] == 0


def test_audit_on_synthetic_rows(q, tmp_path):
    rows = [
        q("a", "2026-01-01", "2026-01-04"),  # late
        q("b", "2026-01-01", "2026-01-03"),  # ontime
        q("c", "2026-01-01", ""),  # unsent, deadline passed -> late
        q("d", "2026-11-30", ""),  # unsent, censored -> unknown
        q("e", "2026-01-05", "2026-01-01"),  # negative -> invalid
    ]
    rep = audit(rows)
    assert rep["rows"] == 5
    assert rep["duplicate_id_count"] == 0
    assert rep["sent_rows"] == 3
    assert rep["sent_late"] == 1
    assert rep["sent_ontime"] == 1
    assert rep["negative_intervals"] == 1
    assert rep["unsent_known_late"] == 1
    assert rep["unsent_unknown_censored"] == 1


def test_audit_on_pinned_data_reproduces_prior_check():
    path, sha = resolve_csv()
    quotes = load_quotes(path)
    rep = audit(quotes)
    assert rep["rows"] == 4864
    assert rep["duplicate_id_count"] == 0
    assert rep["missing_request_date"] == 0
    assert rep["malformed_request_date"] == 0
    assert rep["malformed_sent_date"] == 0
    assert rep["negative_intervals"] == 0
    assert rep["missing_sent_date"] == 34
    assert rep["sent_rows"] == 4830
    assert rep["sent_late"] == 3996
    assert rep["sent_ontime"] == 834
    assert round(100 * rep["sent_late_rate"], 1) == 82.7
    assert rep["unsent_known_late"] == 27
    assert rep["unsent_unknown_censored"] == 7
    # sent-only late rate is not dragged by mixing censored rows in
    assert rep["all_known_rows"] == 4857
    assert rep["all_known_late"] == 4023

    rec = rep["reconciliation"]
    assert rec["with_send_date"] == 4830
    assert rec["without_send_date"] == 34
    assert rec["sent_late"] == 3996
    assert rec["rows_requested_since_cutoff"] == 761
    assert rec["installation_since_cutoff"] == "71/81"
    assert rec["maintenance_since_cutoff"] == "106/157"
    assert rec["cutoff"] == "2026-08-12"


def test_trailing_day_sensitivity_is_reported(q):
    path, _ = resolve_csv()
    rep = audit(load_quotes(path))
    trailing = rep["trailing_request_day_sensitivity"]
    assert trailing["drop_request_dates_ge_2026-12-01"]["unknown"] == 6
    assert trailing["drop_request_dates_ge_2026-11-30"]["unknown"] == 0
    # the known late rate barely moves when trailing request days are dropped
    assert abs(trailing["drop_request_dates_ge_2026-11-30"]["late_rate_known"] - 0.8286) < 0.001
