from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Response, status
from tinydb import Query as TinyQuery

from services.api.database import get_by_id, get_database, supplier_table
from services.api.models import (
    Country,
    Supplier,
    SupplierCategory,
    SupplierCreate,
    SupplierRateUpdate,
    SupplierStatus,
    SupplierStatusUpdate,
    utc_now,
)

router = APIRouter(prefix="/suppliers", tags=["suppliers"])


def _as_supplier(row: dict) -> Supplier:
    return Supplier.model_validate(row)


@router.post("", response_model=Supplier, status_code=status.HTTP_201_CREATED)
def create_supplier(payload: SupplierCreate) -> Supplier:
    database = get_database()
    table = supplier_table(database)
    data = payload.model_dump(mode="json")
    data["updated_at"] = utc_now().isoformat()
    document_id = table.insert(data)
    result = _as_supplier({**data, "id": document_id})
    database.close()
    return result


@router.get("", response_model=list[Supplier])
def list_suppliers(
    country: Country | None = None,
    category: Annotated[SupplierCategory | None, Query()] = None,
    product_category: Annotated[SupplierCategory | None, Query()] = None,
) -> list[Supplier]:
    database = get_database()
    table = supplier_table(database)
    search = TinyQuery()
    rows = table.search(search.country == country.value) if country else table.all()
    selected_category = category or product_category
    if selected_category:
        rows = [row for row in rows if selected_category.value in row.get("categories", [])]
    suppliers = [_as_supplier({**row, "id": row.doc_id}) for row in rows]
    database.close()
    return suppliers


@router.get("/{supplier_id}", response_model=Supplier)
def get_supplier(supplier_id: int) -> Supplier:
    database = get_database()
    row = get_by_id(supplier_id, database)
    database.close()
    if row is None:
        raise HTTPException(status_code=404, detail="Supplier not found")
    return _as_supplier(row)


@router.patch("/{supplier_id}/rate", response_model=Supplier)
def update_rate(supplier_id: int, payload: SupplierRateUpdate) -> Supplier:
    database = get_database()
    table = supplier_table(database)
    row = get_by_id(supplier_id, database)
    if row is None:
        database.close()
        raise HTTPException(status_code=404, detail="Supplier not found")
    table.update({"monthly_rate": payload.monthly_rate, "updated_at": utc_now().isoformat()}, doc_ids=[supplier_id])
    updated = get_by_id(supplier_id, database)
    database.close()
    return _as_supplier(updated)


@router.patch("/{supplier_id}/status", response_model=Supplier)
def update_status(supplier_id: int, payload: SupplierStatusUpdate) -> Supplier:
    database = get_database()
    table = supplier_table(database)
    row = get_by_id(supplier_id, database)
    if row is None:
        database.close()
        raise HTTPException(status_code=404, detail="Supplier not found")
    table.update({"status": payload.status.value, "updated_at": utc_now().isoformat()}, doc_ids=[supplier_id])
    updated = get_by_id(supplier_id, database)
    database.close()
    return _as_supplier(updated)


@router.delete("/{supplier_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_supplier(supplier_id: int) -> Response:
    database = get_database()
    table = supplier_table(database)
    if get_by_id(supplier_id, database) is None:
        database.close()
        raise HTTPException(status_code=404, detail="Supplier not found")
    table.remove(doc_ids=[supplier_id])
    database.close()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
