"""Chronological split and label-maturity rules.

Split by whole request dates:
    train       request date < 2026-05-01
    validation  2026-05-01 .. 2026-08-11
    test        2026-08-12 .. 2026-12-01   (locked)

Maturity: a quote requested on day d is late iff it is unsent after day d+2.
At the start of day C the label is fully observable only for d + 2 < C, i.e.
request date <= C - 3. A model fit at cutoff C may therefore only use rows
requested on or before C - 3 days ("the last two request days are purged").
"""

from __future__ import annotations

from datetime import date, timedelta

from .data import EXPORT_DATE, Quote, request_date
from .labels import ONTIME, LATE, outcome

VAL_START = date(2026, 5, 1)
TEST_START = date(2026, 8, 12)
TRAIN_END = VAL_START  # exclusive
VAL_END = TEST_START  # exclusive

MATURITY_PURGE_DAYS = 3  # request date <= cutoff - 3 days

SPLITS = ("train", "validation", "test")


def split_of(d: date) -> str:
    if d < VAL_START:
        return "train"
    if d < TEST_START:
        return "validation"
    return "test"


def in_split(q: Quote, split: str) -> bool:
    rd = request_date(q)
    return rd is not None and split_of(rd) == split


def eligible_training(quotes: list[Quote], cutoff: date) -> list[Quote]:
    """Rows whose label is observable at the start of `cutoff`.

    request date <= cutoff - 3 days and a known (late/on-time) outcome.
    Sorted deterministically (request date, devis_id).
    """
    latest = cutoff - timedelta(days=MATURITY_PURGE_DAYS)
    rows = [
        q
        for q in quotes
        if (rd := request_date(q)) is not None
        and rd <= latest
        and outcome(q) in (LATE, ONTIME)
    ]
    rows.sort(key=lambda q: (request_date(q), q.devis_id))
    return rows


def snapshot_dates(start: date, end_exclusive: date) -> list[date]:
    """Start-of-day decision dates whose two-day queue window sits inside
    [start, end_exclusive).

    The queue at D covers request dates D-2 and D-1, so D ranges from
    start + 2 to end_exclusive (inclusive), capped at the export snapshot.
    """
    first = start + timedelta(days=2)
    last = min(end_exclusive, EXPORT_DATE)
    out = []
    d = first
    while d <= last:
        out.append(d)
        d += timedelta(days=1)
    return out


VALIDATION_SNAPSHOTS = snapshot_dates(VAL_START, TEST_START)
TEST_SNAPSHOTS = snapshot_dates(TEST_START, date(2026, 12, 2))

# Cutoffs at which the frozen models are fitted.
VAL_FIT_CUTOFF = VAL_START
TEST_FIT_CUTOFF = TEST_START
