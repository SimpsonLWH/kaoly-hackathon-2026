"""Split, maturity and snapshot-window tests."""

from __future__ import annotations

from datetime import date

from quote_risk.data import load_quotes, resolve_csv
from quote_risk.splits import (
    MATURITY_PURGE_DAYS,
    TEST_FIT_CUTOFF,
    TEST_SNAPSHOTS,
    TEST_START,
    VAL_START,
    VALIDATION_SNAPSHOTS,
    eligible_training,
    split_of,
    snapshot_dates,
)


def test_split_boundaries_are_whole_request_dates():
    assert split_of(date(2026, 4, 30)) == "train"
    assert split_of(date(2026, 5, 1)) == "validation"
    assert split_of(date(2026, 8, 11)) == "validation"
    assert split_of(date(2026, 8, 12)) == "test"
    assert VAL_START == date(2026, 5, 1)
    assert TEST_START == date(2026, 8, 12)


def test_eligible_training_purges_last_two_request_days(q):
    rows = [
        q("a", "2026-08-08", "2026-08-11"),  # request 08-08 (<= 08-09) -> eligible
        q("b", "2026-08-09", "2026-08-12"),  # deadline 08-11 -> label known at 08-12
        q("c", "2026-08-10", "2026-08-15"),  # only 2 days before cutoff -> purged
        q("d", "2026-08-11", ""),  # purged
        q("e", "2026-08-12", "2026-08-12"),  # same-day request at cutoff -> never training
    ]
    elig = {x.devis_id for x in eligible_training(rows, TEST_FIT_CUTOFF)}
    assert elig == {"a", "b"}


def test_delayed_label_availability(q):
    # a quote requested 2026-08-09 sent on 2026-08-12 (3 days, late) is only
    # fully observable once the deadline 08-11 has passed -> eligible at 08-12.
    ok = q("ok", "2026-08-09", "2026-08-12")
    # requested 2026-08-10 sent 2026-08-12 (2 days, ontime): at the start of
    # 08-12 the send is not yet known, so the label is not available -> purged.
    early = q("early", "2026-08-10", "2026-08-12")
    avail = {x.devis_id for x in eligible_training([ok, early], TEST_FIT_CUTOFF)}
    assert avail == {"ok"}
    assert MATURITY_PURGE_DAYS == 3


def test_no_test_row_ever_enters_training_q():
    path, _ = resolve_csv()
    quotes = load_quotes(path)
    elig = eligible_training(quotes, TEST_FIT_CUTOFF)
    assert elig, "expected eligible training rows"
    assert max(x.date_demande for x in elig) <= "2026-08-09"
    # no quote requested inside the two-day purge (08-10, 08-11) is eligible
    assert not any(x.date_demande in ("2026-08-10", "2026-08-11") for x in elig)
    assert len(elig) == 4083
    assert all(x.date_demande < "2026-08-12" for x in elig)
    # nothing from the locked test window
    assert all(split_of(date.fromisoformat(x.date_demande)) != "test" for x in elig)
    # train and validation rows do get used at the test cutoff (rolling origin)
    kinds = {split_of(date.fromisoformat(x.date_demande)) for x in elig}
    assert kinds == {"train", "validation"}


def test_snapshot_windows_stay_inside_their_request_windows():
    assert TEST_SNAPSHOTS[0] == date(2026, 8, 14)
    assert TEST_SNAPSHOTS[-1] == date(2026, 12, 1)
    assert all(d - TEST_SNAPSHOTS[0] == __import__("datetime").timedelta(days=i) for i, d in enumerate(TEST_SNAPSHOTS))
    # every test snapshot queue window (D-2, D-1) is inside the locked window
    for d in TEST_SNAPSHOTS:
        assert d - __import__("datetime").timedelta(days=2) >= TEST_START
    assert VALIDATION_SNAPSHOTS[0] == date(2026, 5, 3)
    assert VALIDATION_SNAPSHOTS[-1] == date(2026, 8, 12)
    for d in VALIDATION_SNAPSHOTS:
        assert VAL_START <= d - __import__("datetime").timedelta(days=2)
        assert d - __import__("datetime").timedelta(days=1) < TEST_START


def test_snapshot_dates_cap_at_export():
    ds = snapshot_dates(date(2026, 11, 20), date(2027, 1, 1))
    assert ds[-1] == date(2026, 12, 1)
