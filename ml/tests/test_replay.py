"""Replay tests: start-of-day convention, queues, ties, budget equality."""

from __future__ import annotations

from datetime import date, timedelta

from quote_risk.data import load_quotes, resolve_csv
from quote_risk.replay import (
    build_queue,
    paired_delta,
    run_replay,
    select_oldest_first,
    select_top,
    split_slices,
)
from quote_risk.splits import TEST_SNAPSHOTS, TEST_START


D = date(2026, 9, 10)


def test_queue_includes_only_earlier_request_dates(q):
    rows = [
        q("too_old", "2026-09-07", ""),  # D-3: already past deadline -> not savable
        q("d2", "2026-09-08", ""),  # D-2: eligible
        q("d1", "2026-09-09", ""),  # D-1: eligible
        q("same_day", "2026-09-10", ""),  # requested on D: not earlier -> excluded
    ]
    ids = {x.devis_id for x in build_queue(rows, D, "savable")}
    assert ids == {"d2", "d1"}


def test_queue_treats_send_dates_on_the_decision_day_as_not_yet_known(q):
    rows = [
        q("sent_yesterday", "2026-09-08", "2026-09-09"),  # sent before D -> closed
        q("sent_today", "2026-09-08", "2026-09-10"),  # send date == D: still open
        q("sent_earlier", "2026-09-09", "2026-09-09"),  # sent on request day -> closed
    ]
    ids = {x.devis_id for x in build_queue(rows, D, "savable")}
    assert ids == {"sent_today"}


def test_queue_never_filters_on_future_outcomes(q):
    # unsent, unknown outcome at export, still inside the window -> in queue
    rows = [
        q("unknown_outcome", "2026-11-29", ""),
        q("late_outcome", "2026-11-28", "2026-12-05"),
        q("ontime_outcome", "2026-11-28", "2026-11-30"),
    ]
    ids = {x.devis_id for x in build_queue(rows, date(2026, 11, 30), "savable")}
    assert ids == {"unknown_outcome", "late_outcome", "ontime_outcome"}


def test_savable_queue_contains_no_already_late_quote():
    path, _ = resolve_csv()
    quotes = load_quotes(path)
    for d in TEST_SNAPSHOTS[:10]:
        for x in build_queue(quotes, d, "savable"):
            rd = date.fromisoformat(x.date_demande)
            assert rd + timedelta(days=2) >= d  # deadline has not passed at start of D
            assert d - timedelta(days=2) <= rd < d


def test_ties_break_on_oldest_request_date_then_devis_id(q):
    rows = [
        q("B", "2026-09-08", ""),
        q("A", "2026-09-08", ""),
        q("C", "2026-09-09", ""),
        q("Z", "2026-09-08", ""),
    ]
    scores = {x.devis_id: 0.5 for x in rows}
    order = [x.devis_id for x in select_top(rows, scores, 4)]
    assert order == ["A", "B", "Z", "C"]


def test_oldest_first_uses_same_id_tiebreak(q):
    rows = [q("B", "2026-09-08", ""), q("A", "2026-09-08", ""), q("C", "2026-09-09", "")]
    order = [x.devis_id for x in select_oldest_first(rows, 3)]
    assert order == ["A", "B", "C"]


def test_ranking_respects_slots_and_identical_queue_ids(q):
    rows = [
        q(f"q{i}", "2026-09-08" if i < 5 else "2026-09-09", "") for i in range(12)
    ]
    seen = {}

    def scorer(queue):
        seen["ids"] = sorted(x.devis_id for x in queue)
        return {x.devis_id: float(i) for i, x in enumerate(sorted(queue, key=lambda z: z.devis_id))}

    recs = run_replay(rows, [D], {"m": scorer, "oldest_first": None})
    rec = recs[0]
    assert rec["slots"] == 10
    assert len(rec["pick_ids"]["m"]) == 10 == len(rec["pick_ids"]["oldest_first"])
    assert rec["slots"] == min(10, rec["queue_size"])
    assert seen["ids"] == sorted(rec["queue_ids"])


def test_budget_equality_and_no_duplicate_picks_on_real_locked_replay():
    path, _ = resolve_csv()
    quotes = load_quotes(path)
    calls = {}

    def wt(queue):
        calls.setdefault("wt_q", []).append(sorted(x.devis_id for x in queue))
        return {x.devis_id: (hash(x.objet) % 1000) / 1000 for x in queue}

    def cb(queue):
        calls.setdefault("cb_q", []).append(sorted(x.devis_id for x in queue))
        return {x.devis_id: (hash(x.agence + str(len(x.origine))) % 1000) / 1000 for x in queue}

    recs = run_replay(quotes, TEST_SNAPSHOTS, {"worktype_ranking": wt, "catboost": cb, "oldest_first": None})
    assert len(recs) == 105
    for i, r in enumerate(recs):
        assert calls["wt_q"][i] == calls["cb_q"][i] == sorted(r["queue_ids"])
        assert r["slots"] == min(10, r["queue_size"])
        for name in ("worktype_ranking", "catboost", "oldest_first"):
            ids = r["pick_ids"][name]
            assert len(ids) == r["slots"]
            assert len(set(ids)) == len(ids)  # no duplicate picks in one snapshot
            assert set(ids) <= set(r["queue_ids"])
        assert sum(r["picked"]["worktype_ranking"].values()) == r["slots"]


def test_replay_is_deterministic_with_mixed_scores_and_ties():
    path, _ = resolve_csv()
    quotes = load_quotes(path)

    def scorer(queue):
        # mixed scores with plenty of ties, deterministic per quote
        return {x.devis_id: (sum(ord(c) for c in x.devis_id) % 5) / 10 for x in queue}

    a = run_replay(quotes, TEST_SNAPSHOTS[:30], {"m": scorer, "oldest_first": None})
    b = run_replay(quotes, TEST_SNAPSHOTS[:30], {"m": scorer, "oldest_first": None})
    assert a == b
    assert any(len(set(r["pick_ids"]["m"])) > 1 for r in a)


def test_unknown_outcomes_are_reported_not_dropped(q):
    # A deterministic fixture: at the 2026-11-30 snapshot the queue holds one
    # late quote, one on-time quote and one quote whose outcome is censored.
    rows = [
        q("u1", "2026-11-29", ""),  # unsent, deadline 12-01 == export -> known late
        q("u2", "2026-11-30", ""),  # will sit in the 12-01 snapshot, censored
        q("l1", "2026-11-29", "2026-12-05"),  # late
        q("o1", "2026-11-28", "2026-11-30"),  # sent on the snapshot day: ontime
    ]
    recs = run_replay(rows, [date(2026, 11, 30), date(2026, 12, 1)], {"m": None})
    assert [r["date"] for r in recs] == ["2026-11-30", "2026-12-01"]
    r = recs[0]
    assert r["queue_ids"] == ["o1", "l1", "u1"]  # ordered by request date then id
    assert r["queue_outcomes"] == {"late": 2, "ontime": 1, "unknown": 0}
    assert r["picked"]["m"] == r["queue_outcomes"]
    assert sum(r["picked"]["m"].values()) == r["slots"]
    r2 = recs[1]
    assert r2["queue_outcomes"]["unknown"] == 1  # censored outcome kept in queue
    assert sum(r2["picked"]["m"].values()) == r2["slots"]

    # and on the real replay the censored snapshot is kept, not dropped
    path, _ = resolve_csv()
    quotes = load_quotes(path)
    real = run_replay(quotes, TEST_SNAPSHOTS, {"m": lambda s: {x.devis_id: 0.5 for x in s}, "oldest_first": None})
    unknown_snapshots = [x for x in real if x["queue_outcomes"]["unknown"] > 0]
    assert "2026-12-01" in [x["date"] for x in unknown_snapshots]
    for x in unknown_snapshots:
        assert sum(x["picked"]["m"].values()) == x["slots"]


def test_paired_delta_and_slices_shapes():
    path, _ = resolve_csv()
    quotes = load_quotes(path)

    def a(queue):
        return {x.devis_id: 0.4 for x in queue}

    def b(queue):
        return {x.devis_id: 0.6 for x in queue}

    recs = run_replay(quotes, TEST_SNAPSHOTS, {"a": a, "b": b, "oldest_first": None})
    pd = paired_delta(recs, "a", "b")
    assert pd["snapshots_a_better"] + pd["snapshots_b_better"] + pd["snapshots_tied"] == len(recs)
    slices = split_slices(recs, 3)
    assert len(slices) == 3
    assert sum(len(s) for s in slices) == len(recs)
    assert slices[0][0]["date"] == recs[0]["date"]
    assert slices[-1][-1]["date"] == recs[-1]["date"]
