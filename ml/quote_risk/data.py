"""Pinned devis.csv access, normalisation and integrity checks.

The source is pinned to a commit + sha256. A local copy that matches the pin
is reused; otherwise the pinned URL is fetched and verified. Set
KAOLY_DEVIS_CSV (or pass an explicit path) to override the location.
"""

from __future__ import annotations

import csv
import hashlib
import os
import urllib.request
from dataclasses import dataclass
from datetime import date
from pathlib import Path
from typing import Iterable

PINNED_COMMIT = "c15718258f037136489e2aea5a8225390ad3687d"
PINNED_URL = (
    "https://raw.githubusercontent.com/abhinxx/kaoly-hackathon-2026/"
    f"{PINNED_COMMIT}/data/commerce/devis.csv"
)
PINNED_SHA256 = "101300712b790538ecf1715ba0bd82baf62ffb6ecee8caadbe94289c86d3cc40"
PINNED_ROWS = 4864

# The export snapshot date declared by data/SCHEMA.json (_meta.export_date).
EXPORT_DATE = date(2026, 12, 1)

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_CSV = REPO_ROOT / "data" / "commerce" / "devis.csv"
CACHE_CSV = REPO_ROOT / "ml" / ".cache" / "devis.csv"

REQUIRED_COLUMNS = (
    "devis_id",
    "agence",
    "date_demande",
    "date_envoi",
    "origine",
    "objet",
    "montant_ht",
    "statut",
    "date_reponse",
)


class DataIntegrityError(RuntimeError):
    """Raised when the pinned source cannot be verified."""


@dataclass(frozen=True)
class Quote:
    """One quote record, trimmed to the fields the scorer may touch.

    client_ref, redige_par and intervention_liee are deliberately not kept:
    they are not verified at intake and must never become features.
    """

    devis_id: str
    agence: str
    date_demande: str
    date_envoi: str
    origine: str
    objet: str
    montant_ht: str
    statut: str
    date_reponse: str


def sha256_bytes(payload: bytes) -> str:
    return hashlib.sha256(payload).hexdigest()


def sha256_file(path: os.PathLike | str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def verify_sha(path: os.PathLike | str, expected: str = PINNED_SHA256) -> str:
    digest = sha256_file(path)
    if digest != expected:
        raise DataIntegrityError(
            f"{path} sha256 {digest} does not match pinned {expected}"
        )
    return digest


def fetch_pinned(dest: os.PathLike | str = CACHE_CSV, url: str = PINNED_URL) -> Path:
    """Download the pinned devis.csv and verify its sha256 before use."""
    dest = Path(dest)
    dest.parent.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(url, timeout=60) as resp:  # nosec - pinned URL
        payload = resp.read()
    digest = sha256_bytes(payload)
    if digest != PINNED_SHA256:
        raise DataIntegrityError(
            f"pinned fetch sha256 {digest} does not match {PINNED_SHA256}"
        )
    tmp = dest.with_suffix(".part")
    tmp.write_bytes(payload)
    tmp.replace(dest)
    return dest


def resolve_csv(explicit: os.PathLike | str | None = None) -> tuple[Path, str]:
    """Return a verified local path to the pinned devis.csv plus its sha256.

    Order: explicit argument, KAOLY_DEVIS_CSV, repo copy, cache copy, then a
    verified fetch of the pinned URL. A hash mismatch is an error, never a
    silent fallback.
    """
    candidates = []
    if explicit is not None:
        candidates.append(Path(explicit))
    env = os.environ.get("KAOLY_DEVIS_CSV")
    if env:
        candidates.append(Path(env))
    candidates.extend([DEFAULT_CSV, CACHE_CSV])

    for path in candidates:
        if path.exists():
            return path, verify_sha(path)
    fetched = fetch_pinned(CACHE_CSV)
    return fetched, verify_sha(fetched)


def parse_iso_date(value: str) -> date | None:
    value = (value or "").strip()
    if not value:
        return None
    try:
        return date.fromisoformat(value)
    except ValueError:
        return None


def load_quotes(path: os.PathLike | str) -> list[Quote]:
    """Read devis.csv (verifying the pin when it is the resolved source)."""
    path = Path(path)
    with open(path, newline="", encoding="utf-8") as fh:
        reader = csv.DictReader(fh)
        header = reader.fieldnames or []
        missing = [c for c in REQUIRED_COLUMNS if c not in header]
        if missing:
            raise DataIntegrityError(f"devis.csv missing columns: {missing}")
        out = [
            Quote(
                devis_id=row["devis_id"],
                agence=row["agence"],
                date_demande=row["date_demande"],
                date_envoi=row["date_envoi"],
                origine=row["origine"],
                objet=row["objet"],
                montant_ht=row["montant_ht"],
                statut=row["statut"],
                date_reponse=row["date_reponse"],
            )
            for row in reader
        ]
    return out


def request_date(q: Quote) -> date | None:
    return parse_iso_date(q.date_demande)


def send_date(q: Quote) -> date | None:
    return parse_iso_date(q.date_envoi)


def by_id(quotes: Iterable[Quote]) -> dict[str, Quote]:
    return {q.devis_id: q for q in quotes}
