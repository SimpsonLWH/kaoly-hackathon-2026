"""Label policy and data audit for the quote-risk scorer.

Target: a quote is *late* when it takes more than two calendar days to send:

    (sent_date - request_date).days > 2

on the local calendar dates as written. Exactly two days is not late; this is
not a 48-hour threshold. Unsent rows are only late when the export snapshot
proves they were still unsent after their deadline; otherwise they are
censored/unknown and are never turned into negatives.
"""

from __future__ import annotations

from collections import Counter, defaultdict
from datetime import date, timedelta

from .data import EXPORT_DATE, Quote, parse_iso_date, request_date, send_date

LATE_AFTER_DAYS = 2

LATE = "late"
ONTIME = "ontime"
UNKNOWN = "unknown"
INVALID = "invalid"


def outcome(q: Quote, export_date: date = EXPORT_DATE) -> str:
    """Return 'late' | 'ontime' | 'unknown' | 'invalid' for one quote.

    * sent with valid dates: late iff (sent - request).days > 2 (negative
      intervals are invalid, not on-time).
    * no send date: known late only when the deadline has already passed
      at the export snapshot (request_date + 2 <= export_date); otherwise
      the label is censored/unknown. The export file is dated 2026-12-01 and
      contains events dated 2026-12-01 (six sends, one request), so the
      snapshot covers the whole export date: a deadline that ended on or
      before 2026-12-01 is proven missed.
    """
    rd = request_date(q)
    if rd is None:
        return INVALID
    if q.date_envoi.strip():
        sd = send_date(q)
        if sd is None:
            return INVALID
        delta = (sd - rd).days
        if delta < 0:
            return INVALID
        return LATE if delta > LATE_AFTER_DAYS else ONTIME
    # Unsent at export: the label is only known if the deadline is past.
    if rd + timedelta(days=LATE_AFTER_DAYS) <= export_date:
        return LATE
    return UNKNOWN


def late_flag(q: Quote, export_date: date = EXPORT_DATE) -> int | None:
    """1 = late, 0 = on-time, None = censored/unknown or invalid."""
    value = outcome(q, export_date)
    if value == LATE:
        return 1
    if value == ONTIME:
        return 0
    return None


def audit(quotes: list[Quote], export_date: date = EXPORT_DATE) -> dict:
    """Compute the label audit and the reconciliation numbers.

    Nothing here is hard-coded: every figure is recomputed from the rows.
    """
    ids = [q.devis_id for q in quotes]
    id_counts = Counter(ids)
    duplicates = sorted(k for k, v in id_counts.items() if v > 1)
    blank_ids = sum(1 for i in ids if not str(i).strip())

    malformed_request = 0
    missing_request = 0
    malformed_send = 0
    missing_send = 0
    negative = 0

    for q in quotes:
        rd = parse_iso_date(q.date_demande)
        if not q.date_demande.strip():
            missing_request += 1
        elif rd is None:
            malformed_request += 1
        if q.date_envoi.strip():
            sd = parse_iso_date(q.date_envoi)
            if sd is None:
                malformed_send += 1
            elif rd is not None and (sd - rd).days < 0:
                negative += 1
        else:
            missing_send += 1

    sent = [q for q in quotes if q.date_envoi.strip()]
    unsent = [q for q in quotes if not q.date_envoi.strip()]

    sent_outcomes = Counter()
    deltas = []
    for q in sent:
        rd, sd = request_date(q), send_date(q)
        if rd is None or sd is None:
            sent_outcomes[INVALID] += 1
            continue
        d = (sd - rd).days
        if d < 0:
            sent_outcomes[INVALID] += 1
            continue
        deltas.append(d)
        sent_outcomes[LATE if d > LATE_AFTER_DAYS else ONTIME] += 1

    sent_late = sent_outcomes[LATE]
    sent_ontime = sent_outcomes[ONTIME]
    sent_valid = sent_late + sent_ontime

    unsent_known_late = sum(1 for q in unsent if outcome(q, export_date) == LATE)
    unsent_unknown = sum(1 for q in unsent if outcome(q, export_date) == UNKNOWN)

    all_late = sent_late + unsent_known_late
    all_known = sent_valid + unsent_known_late

    # Reconciliation against the prior check quoted in the brief.
    cutoff = date(2026, 8, 12)
    since = [q for q in quotes if (request_date(q) or date.min) >= cutoff]
    since_sent = [q for q in since if q.date_envoi.strip()]
    since_sent_valid = [q for q in since_sent if outcome(q, export_date) in (LATE, ONTIME)]
    since_late = sum(1 for q in since_sent_valid if outcome(q, export_date) == LATE)
    by_type = defaultdict(lambda: [0, 0])
    for q in since_sent_valid:
        by_type[q.objet][1] += 1
        if outcome(q, export_date) == LATE:
            by_type[q.objet][0] += 1
    installs = by_type.get("Installation chambre froide / cuisine complète", [0, 0])
    maintenance = by_type.get("Contrat de maintenance", [0, 0])

    # Sensitivity to dropping trailing request days (censored labels live at
    # the end of the window).
    trailing = {}
    for n_days in (0, 1, 2, 3, 5):
        cut = export_date - timedelta(days=n_days)
        sub = [q for q in quotes if (request_date(q) or date.max) < cut]
        c = Counter(outcome(q, export_date) for q in sub)
        known = c[LATE] + c[ONTIME]
        trailing[f"drop_request_dates_ge_{cut.isoformat()}"] = {
            "rows": len(sub),
            "late": c[LATE],
            "ontime": c[ONTIME],
            "unknown": c[UNKNOWN],
            "late_rate_known": (c[LATE] / known) if known else None,
        }

    monthly = defaultdict(Counter)
    for q in quotes:
        rd = request_date(q)
        if rd is not None:
            monthly[rd.strftime("%Y-%m")][outcome(q, export_date)] += 1

    return {
        "export_date": export_date.isoformat(),
        "rows": len(quotes),
        "unique_devis_id": len(id_counts),
        "duplicate_ids": duplicates[:20],
        "duplicate_id_count": len(duplicates),
        "blank_ids": blank_ids,
        "missing_request_date": missing_request,
        "malformed_request_date": malformed_request,
        "missing_sent_date": missing_send,
        "malformed_sent_date": malformed_send,
        "negative_intervals": negative,
        "sent_rows": len(sent),
        "unsent_rows": len(unsent),
        "sent_late": sent_late,
        "sent_ontime": sent_ontime,
        "sent_valid": sent_valid,
        "sent_late_rate": sent_late / sent_valid if sent_valid else None,
        "unsent_known_late": unsent_known_late,
        "unsent_unknown_censored": unsent_unknown,
        "all_known_late": all_late,
        "all_known_rows": all_known,
        "all_known_late_rate": all_late / all_known if all_known else None,
        "delay_days_min": min(deltas) if deltas else None,
        "delay_days_max": max(deltas) if deltas else None,
        "delay_days_zero": sum(1 for d in deltas if d == 0),
        "delay_days_exactly_two": sum(1 for d in deltas if d == 2),
        "delay_days_three": sum(1 for d in deltas if d == 3),
        "request_date_min": min(q.date_demande for q in quotes if q.date_demande),
        "request_date_max": max(q.date_demande for q in quotes if q.date_demande),
        "reconciliation": {
            "cutoff": cutoff.isoformat(),
            "quote_rows": len(quotes),
            "with_send_date": len(sent),
            "without_send_date": len(unsent),
            "sent_late": sent_late,
            "sent_late_rate_pct": round(100 * sent_late / sent_valid, 2) if sent_valid else None,
            "rows_requested_since_cutoff": len(since),
            "share_of_rows_since_cutoff_pct": round(100 * len(since) / len(quotes), 2),
            "sent_since_cutoff": len(since_sent),
            "late_since_cutoff": since_late,
            "late_rate_since_cutoff": since_late / len(since_sent_valid) if since_sent_valid else None,
            "installation_since_cutoff": f"{installs[0]}/{installs[1]}",
            "maintenance_since_cutoff": f"{maintenance[0]}/{maintenance[1]}",
        },
        "trailing_request_day_sensitivity": trailing,
        "monthly_outcomes": {
            k: {"late": v[LATE], "ontime": v[ONTIME], "unknown": v[UNKNOWN], "invalid": v[INVALID]}
            for k, v in sorted(monthly.items())
        },
    }
