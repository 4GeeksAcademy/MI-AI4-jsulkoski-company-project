"""Idempotent demo inventory data for Nexova's Valencia and Miami offices."""

from sqlmodel import Session, select

from api.inventory_models import Asset, AssetEntry, AssetExit

SEED_USER_UUID = "system-seed"

ASSET_SEED = [
    {"name": 'Laptop 14" Business', "sku": "NXV-IT-001", "category": "hardware", "office": "Valencia"},
    {"name": 'Laptop 14" Business', "sku": "NXV-IT-002", "category": "hardware", "office": "Miami"},
    {"name": "Ergonomic mouse", "sku": "NXV-PER-001", "category": "peripherals", "office": "Valencia"},
    {"name": "USB-C Hub", "sku": "NXV-PER-002", "category": "peripherals", "office": "Miami"},
    {"name": "A4 paper ream", "sku": "NXV-OFF-001", "category": "office_supplies", "office": "Valencia"},
    {"name": "Leadership training workbook", "sku": "NXV-TRN-001", "category": "training_materials", "office": "Valencia"},
]


def seed_inventory(session: Session) -> int:
    """Insert briefing assets and movement history once; return inserted row count."""
    inserted = 0
    by_sku: dict[str, Asset] = {}
    for values in ASSET_SEED:
        asset = session.exec(select(Asset).where(Asset.sku == values["sku"])).first()
        if asset is None:
            asset = Asset(**values)
            session.add(asset)
            inserted += 1
        by_sku[values["sku"]] = asset
    session.flush()

    if session.exec(select(AssetEntry).limit(1)).first() is None:
        entries = [
            ("NXV-IT-001", 10, "TechDistrib Valencia S.L.", "Valencia"),
            ("NXV-IT-001", 5, "TechDistrib Valencia S.L.", "Valencia"),
            ("NXV-IT-002", 8, "Office Depot Miami", "Miami"),
            ("NXV-PER-001", 20, "TechDistrib Valencia S.L.", "Valencia"),
        ]
        for sku, quantity, supplier, office in entries:
            session.add(AssetEntry(asset_id=by_sku[sku].id, quantity=quantity, supplier=supplier, office=office, user_uuid=SEED_USER_UUID))
        inserted += len(entries)

    if session.exec(select(AssetExit).limit(1)).first() is None:
        exits = [
            ("NXV-IT-001", 2, "allocation", "Elena Vargas", "Valencia"),
            ("NXV-IT-002", 1, "allocation", "Miami Support Agent 01", "Miami"),
            ("NXV-PER-001", 3, "consumption", None, "Valencia"),
        ]
        for sku, quantity, exit_type, assigned_to, office in exits:
            session.add(AssetExit(asset_id=by_sku[sku].id, quantity=quantity, exit_type=exit_type, assigned_to=assigned_to, office=office, user_uuid=SEED_USER_UUID))
        inserted += len(exits)

    session.commit()
    return inserted
