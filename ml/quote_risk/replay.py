"""Locked same-budget replay of the quote-risk ranking.

Convention (start of day, date-only fields):
  * a decision snapshot on date D sees only dates < D;
  * a quote is *open* at D when it has no send date or its send date is >= D
    (a send on the decision day is not yet known);
  * the primary "savable" queue at D is every open quote requested on D-2 or
    D-1, i.e. still inside the two-calendar-day on-time window. Quotes
    requested earlier are already past their deadline (they would make the
    "late pick" metric trivially 100% - see the open_backlog mode, reported
    as a saturation check only);
  * the queue is never filtered by future outcomes.

Budget: every ranker sees the identical quote IDs and gets
min(TOP_K, queue size) slots. Ties break on oldest request date, then
devis_id (oldest-first uses the same tie-break).
"""

from __future__ import annotations

import random
from collections import defaultdict
from datetime import date, timedelta
from statistics import mean, median

from .data import Quote, request_date, send_date
from .labels import LATE, ONTIME, UNKNOWN, outcome

TOP_K = 10
QUEUE_WINDOW_DAYS = 2
QUEUE_MODES = ("savable", "open_backlog")
BOOTSTRAP_SEED = 20261219


def build_queue(quotes: list[Quote], snapshot_date: date, mode: str = "savable") -> list[Quote]:
    """Start-of-day eligible queue for one snapshot date.

    savable:      requested D-2 or D-1 and not sent before D.
    open_backlog: requested any earlier date and not sent before D.
    """
    if mode not in QUEUE_MODES:
        raise ValueError(f"unknown queue mode {mode!r}")
    lo = snapshot_date - timedelta(days=QUEUE_WINDOW_DAYS)
    out: list[Quote] = []
    for q in quotes:
        rd = request_date(q)
        if rd is None:
            continue
        if mode == "savable":
            if rd < lo or rd >= snapshot_date:
                continue
        elif rd >= snapshot_date:
            continue
        if q.date_envoi.strip():
            sd = send_date(q)
            if sd is None or sd < snapshot_date:
                continue  # already sent before the snapshot (or malformed)
        out.append(q)
    out.sort(key=lambda q: (request_date(q), q.devis_id))
    return out


def select_top(queue: list[Quote], scores: dict[str, float], slots: int) -> list[Quote]:
    """Rank by score desc, then oldest request date, then devis_id."""
    missing = [q.devis_id for q in queue if q.devis_id not in scores]
    if missing:
        raise KeyError(f"scorer returned no score for {len(missing)} queue rows")
    ranked = sorted(queue, key=lambda q: (-scores[q.devis_id], request_date(q), q.devis_id))
    return ranked[:slots]


def select_oldest_first(queue: list[Quote], slots: int) -> list[Quote]:
    """Oldest request date first, same devis_id tie-break."""
    ranked = sorted(queue, key=lambda q: (request_date(q), q.devis_id))
    return ranked[:slots]


def _count_outcomes(picks: list[Quote]) -> dict[str, int]:
    counts = {LATE: 0, ONTIME: 0, UNKNOWN: 0}
    for q in picks:
        o = outcome(q)
        if o == LATE or o == ONTIME:
            counts[o] += 1
        else:
            counts[UNKNOWN] += 1
    return counts


def intake_view(q: Quote) -> Quote:
    """As-of-intake view handed to scorers: outcome-bearing fields blanked.

    The scorer sees the quote as it stands when the request is recorded:
    work type, branch, source, request date. Send date, response date, status
    and amount are wiped so no scorer can read the future by accident.
    """
    return Quote(
        devis_id=q.devis_id,
        agence=q.agence,
        date_demande=q.date_demande,
        date_envoi="",
        origine=q.origine,
        objet=q.objet,
        montant_ht="",
        statut="",
        date_reponse="",
    )


def run_replay(
    quotes: list[Quote],
    snapshot_dates: list[date],
    scorers: dict[str, object],
    *,
    mode: str = "savable",
    k: int = TOP_K,
) -> list[dict]:
    """Replay one decision snapshot per date.

    scorers maps a model name to a callable(queue) -> {devis_id: score}, or to
    None for the built-in oldest_first baseline. Scorers receive intake-only
    views of the queue (no send date, status, response date or amount); the
    real records are used only to count outcomes after the picks are fixed.
    """
    records: list[dict] = []
    for d in snapshot_dates:
        queue = build_queue(quotes, d, mode)
        if not queue:
            continue
        slots = min(k, len(queue))
        q_out = _count_outcomes(queue)
        originals = {q.devis_id: q for q in queue}
        views = [intake_view(q) for q in queue]
        rec = {
            "date": d.isoformat(),
            "queue_size": len(queue),
            "slots": slots,
            "queue_outcomes": q_out,
            "queue_ids": [q.devis_id for q in queue],
            "picked": {},
            "pick_ids": {},
        }
        for name, fn in scorers.items():
            if fn is None:
                picks = select_oldest_first(views, slots)
            else:
                picks = select_top(views, fn(views), slots)  # type: ignore[operator]
            picked_ids = [p.devis_id for p in picks]
            rec["picked"][name] = _count_outcomes([originals[i] for i in picked_ids])
            rec["pick_ids"][name] = picked_ids
        records.append(rec)
    return records


def _aggregate_one(records: list[dict], name: str) -> dict:
    slots = sum(r["slots"] for r in records)
    late = sum(r["picked"][name][LATE] for r in records)
    ontime = sum(r["picked"][name][ONTIME] for r in records)
    unknown = sum(r["picked"][name][UNKNOWN] for r in records)
    ids = [i for r in records for i in r["pick_ids"][name]]
    per_snapshot = [10.0 * r["picked"][name][LATE] / r["slots"] for r in records]
    return {
        "slots": slots,
        "late_picks": late,
        "ontime_picks": ontime,
        "unknown_picks": unknown,
        "late_rate_of_slots": late / slots if slots else None,
        "late_rate_known": late / (late + ontime) if (late + ontime) else None,
        "late_per_ten": 10.0 * late / slots if slots else None,
        "late_per_ten_upper_unknown_late": 10.0 * (late + unknown) / slots if slots else None,
        "mean_snapshot_late_per_ten": mean(per_snapshot) if per_snapshot else None,
        "distinct_quotes_picked": len(set(ids)),
        "repeated_picks": len(ids) - len(set(ids)),
    }


def aggregate(records: list[dict], names: list[str]) -> dict:
    slots = sum(r["slots"] for r in records)
    queue_ids = [i for r in records for i in r.get("queue_ids", [])]
    q_late = sum(r["queue_outcomes"][LATE] for r in records)
    q_ontime = sum(r["queue_outcomes"][ONTIME] for r in records)
    q_unknown = sum(r["queue_outcomes"][UNKNOWN] for r in records)
    return {
        "snapshots": len(records),
        "slots": slots,
        "queue_memberships": sum(r["queue_size"] for r in records),
        "queue_size_min": min((r["queue_size"] for r in records), default=0),
        "queue_size_max": max((r["queue_size"] for r in records), default=0),
        "queue_outcomes": {LATE: q_late, ONTIME: q_ontime, UNKNOWN: q_unknown},
        "queue_late_rate_known": q_late / (q_late + q_ontime) if (q_late + q_ontime) else None,
        "distinct_queue_quotes": len(set(queue_ids)) if queue_ids else None,
        "models": {name: _aggregate_one(records, name) for name in names},
    }


def paired_delta(records: list[dict], a: str, b: str) -> dict:
    """Paired per-snapshot difference a - b in late picks per ten filled slots."""
    diffs = [
        10.0 * (r["picked"][a][LATE] - r["picked"][b][LATE]) / r["slots"]
        for r in records
    ]
    return {
        "a": a,
        "b": b,
        "mean_delta_per_ten": mean(diffs) if diffs else None,
        "median_delta_per_ten": median(diffs) if diffs else None,
        "min_delta_per_ten": min(diffs) if diffs else None,
        "max_delta_per_ten": max(diffs) if diffs else None,
        "snapshots_a_better": sum(1 for d in diffs if d > 1e-12),
        "snapshots_b_better": sum(1 for d in diffs if d < -1e-12),
        "snapshots_tied": sum(1 for d in diffs if abs(d) <= 1e-12),
    }


def _iso_week_key(day: date) -> tuple[int, int]:
    iso = day.isocalendar()
    return (iso[0], iso[1])


def block_bootstrap_delta(
    records: list[dict],
    a: str,
    b: str,
    n_boot: int = 2000,
    seed: int = BOOTSTRAP_SEED,
    block_days: int | None = None,
) -> dict:
    """Paired uncertainty that respects overlap: resample time blocks.

    Snapshots inside a block share quotes, so the block is the resampling
    unit; the statistic is the mean per-snapshot paired delta of the resample.

    Default blocks are ISO weeks. A quote requested on a Saturday sits in a
    Sunday snapshot and in the following Monday snapshot, so adjacent ISO
    weeks still share a thin overlap; block_days=14 (two-week blocks) is run
    as a wider sensitivity check.
    """
    if block_days is None:
        key = lambda r: _iso_week_key(date.fromisoformat(r["date"]))  # noqa: E731
    else:
        origin = date.fromisoformat(records[0]["date"])
        key = lambda r: (date.fromisoformat(r["date"]) - origin).days // block_days  # noqa: E731

    blocks: dict[object, list[dict]] = defaultdict(list)
    for r in records:
        blocks[key(r)].append(r)
    keys = sorted(blocks)
    rng = random.Random(seed)
    stats = []
    for _ in range(n_boot):
        sample: list[dict] = []
        for _k in keys:
            sample.extend(blocks[keys[rng.randrange(len(keys))]])
        diffs = [
            10.0 * (r["picked"][a][LATE] - r["picked"][b][LATE]) / r["slots"] for r in sample
        ]
        stats.append(mean(diffs))
    stats.sort()

    def pct(p: float) -> float:
        return stats[int(p * (len(stats) - 1))]

    return {
        "block_days": block_days if block_days is not None else "iso_week",
        "n_blocks": len(keys),
        "n_boot": n_boot,
        "seed": seed,
        "ci95_low": pct(0.025),
        "ci95_high": pct(0.975),
        "p_delta_le_zero": sum(1 for s in stats if s <= 0) / len(stats),
    }


def split_slices(records: list[dict], n_slices: int = 3) -> list[list[dict]]:
    """Contiguous, near-equal-count time slices of the snapshot list."""
    if not records:
        return []
    size = len(records) / n_slices
    out = []
    for i in range(n_slices):
        start = round(i * size)
        end = round((i + 1) * size)
        out.append(records[start:end])
    return [s for s in out if s]


def slim(records: list[dict]) -> list[dict]:
    """Public per-snapshot rows: counts only, no pick IDs."""
    return [
        {
            "date": r["date"],
            "queue_size": r["queue_size"],
            "slots": r["slots"],
            "queue_outcomes": r["queue_outcomes"],
            "picked": r["picked"],
        }
        for r in records
    ]
