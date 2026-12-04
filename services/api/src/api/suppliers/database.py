import os
from pathlib import Path
from typing import Any

from tinydb import Query, TinyDB

from api.config import API_DIRECTORY

DATABASE_PATH = Path(os.getenv("SUPPLIER_DB_PATH", API_DIRECTORY / "suppliers.json"))

if not DATABASE_PATH.is_absolute():
    DATABASE_PATH = API_DIRECTORY / DATABASE_PATH


def get_database() -> TinyDB:
    DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)
    return TinyDB(DATABASE_PATH, indent=2, ensure_ascii=False)


def supplier_table(database: TinyDB | None = None):
    return (database if database is not None else get_database()).table("suppliers")


def get_by_id(supplier_id: int, database: TinyDB | None = None) -> dict[str, Any] | None:
    table = supplier_table(database)
    row = table.get(doc_id=supplier_id)
    if row is None:
        return None
    return {**row, "id": supplier_id}


def find_by_name(name: str, database: TinyDB | None = None) -> dict[str, Any] | None:
    row = supplier_table(database).get(Query().name == name)
    if row is None:
        return None
    return {**row, "id": row.doc_id}
