#!/usr/bin/env python3
"""Validate, transform, and idempotently seed the historical incidents CSV.

Run from the repository root with:
    uv --project services/api run python scripts/seed_incidents.py [csv_path]
"""

import argparse
import csv
import sys
from collections import Counter
from datetime import UTC, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
API_SOURCE = ROOT / "services" / "api" / "src"
if str(API_SOURCE) not in sys.path:
    sys.path.insert(0, str(API_SOURCE))

from api.incident_database import _database_url
from api.incident_models import Incident, IncidentSeedKey
from api.inventory_database import get_engine
from nexova_shared.incident_validation import validate_record
from sqlmodel import Session, SQLModel

DEFAULT_CSV = ROOT / "scripts" / "incidents-nexova.csv"
STATUS_MAP = {"OPEN": "open", "CLOSED": "resolved", "DISCARDED": "discarded"}
CATEGORY_MAP = {
    "TECHNICAL": "technical_failure",
    "BILLING": "process_error",
    "ACCESS": "technical_failure",
    "HR_QUERY": "process_error",
    "COMPLAINT": "client_complaint",
}


def transform_row(row: dict[str, str]) -> tuple[dict[str, object] | None, str | None, str]:
    """Validate a source record and map it to the company incident model."""
    valid, _primary_error, errors = validate_record(row)
    if not valid:
        return None, ", ".join(errors), ""

    description = row.get("description", "")
    title = description[:120].strip()
    if not title:
        return None, "empty_title", ""

    status = STATUS_MAP.get((row.get("status") or "").strip())
    category = CATEGORY_MAP.get((row.get("category") or "").strip())
    if status is None:
        return None, "unmapped_status", ""
    if category is None:
        return None, "unmapped_category", ""

    source_date = (row.get("date") or "").strip()
    try:
        created_at = datetime.strptime(source_date, "%Y-%m-%d").replace(tzinfo=UTC)
    except ValueError:
        return None, "invalid_date", ""

    ticket_id = (row.get("ticket_id") or "").strip()
    source_key = ticket_id or f"{title}|{created_at.isoformat()}"
    return {
        "title": title,
        "description": description,
        "category": category,
        "status": status,
        "origin": "customer",
        "branch": "central",
        "created_at": created_at,
        "updated_at": created_at,
    }, None, source_key


def seed(csv_path: Path = DEFAULT_CSV) -> tuple[int, Counter[str]]:
    if not csv_path.is_file():
        raise FileNotFoundError(f"CSV file not found: {csv_path}")

    with csv_path.open("r", newline="", encoding="utf-8-sig") as file:
        reader = csv.DictReader(file)
        if not reader.fieldnames:
            raise ValueError("CSV file has no header row")
        rows = list(reader)

    _database_url()
    engine = get_engine()
    from api import incident_models  # noqa: F401

    SQLModel.metadata.create_all(engine)
    inserted = 0
    skipped: Counter[str] = Counter()
    with Session(engine) as session:
        for row_number, row in enumerate(rows, start=2):
            payload, reason, source_key = transform_row(row)
            if reason:
                skipped[reason] += 1
                print(f"Skipped CSV row {row_number}: {reason}")
                continue
            if session.get(IncidentSeedKey, source_key):
                skipped["duplicate"] += 1
                continue
            incident = Incident(**payload)
            session.add(incident)
            session.flush()
            session.add(IncidentSeedKey(source_key=source_key, incident_id=incident.id))
            inserted += 1
        session.commit()

    print(f"Seed complete: {inserted} inserted, {sum(skipped.values())} skipped.")
    if skipped:
        print("Skip reasons:")
        for reason, count in sorted(skipped.items()):
            print(f"  {reason}: {count}")
    return inserted, skipped


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv_path", nargs="?", type=Path, default=DEFAULT_CSV)
    args = parser.parse_args()
    try:
        seed(args.csv_path)
    except (FileNotFoundError, ValueError, OSError, RuntimeError) as error:
        print(f"Seed failed: {error}", file=sys.stderr)
        raise SystemExit(1) from error


if __name__ == "__main__":
    main()
