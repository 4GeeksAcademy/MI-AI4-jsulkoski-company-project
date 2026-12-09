from contextlib import closing
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Response, status
from tinydb import Query as TinyQuery

from api.suppliers.database import get_by_id, get_database, supplier_table
from api.suppliers.models import (
    Country,
    Supplier,
    SupplierCategory,
    SupplierCreate,
    SupplierRateUpdate,
    SupplierStatusUpdate,
    utc_now,
)

router = APIRouter(prefix="/suppliers", tags=["suppliers"])


def _as_supplier(row: dict) -> Supplier:
    return Supplier.model_validate(row)


@router.post("", response_model=Supplier, status_code=status.HTTP_201_CREATED)
def create_supplier(payload: SupplierCreate) -> Supplier:
    with closing(get_database()) as database:
        table = supplier_table(database)
        data = payload.model_dump(mode="json")
        data["updated_at"] = utc_now().isoformat()
        document_id = table.insert(data)
        return _as_supplier({**data, "id": document_id})


@router.get("", response_model=list[Supplier])
def list_suppliers(
    country: Country | None = None,
    category: Annotated[SupplierCategory | None, Query()] = None,
    product_category: Annotated[SupplierCategory | None, Query()] = None,
) -> list[Supplier]:
    with closing(get_database()) as database:
        table = supplier_table(database)
        search = TinyQuery()
        rows = table.search(search.country == country.value) if country else table.all()
        selected_category = category or product_category
        if selected_category:
            rows = [row for row in rows if selected_category.value in row.get("categories", [])]
        return [_as_supplier({**row, "id": row.doc_id}) for row in rows]


@router.get("/{supplier_id}", response_model=Supplier)
def get_supplier(supplier_id: int) -> Supplier:
    with closing(get_database()) as database:
        row = get_by_id(supplier_id, database)
        if row is None:
            raise HTTPException(status_code=404, detail="Supplier not found")
        return _as_supplier(row)


@router.patch("/{supplier_id}/rate", response_model=Supplier)
def update_rate(supplier_id: int, payload: SupplierRateUpdate) -> Supplier:
    with closing(get_database()) as database:
        table = supplier_table(database)
        if get_by_id(supplier_id, database) is None:
            raise HTTPException(status_code=404, detail="Supplier not found")
        table.update({"monthly_rate": payload.monthly_rate, "updated_at": utc_now().isoformat()}, doc_ids=[supplier_id])
        return _as_supplier(get_by_id(supplier_id, database))


@router.patch("/{supplier_id}/status", response_model=Supplier)
def update_status(supplier_id: int, payload: SupplierStatusUpdate) -> Supplier:
    with closing(get_database()) as database:
        table = supplier_table(database)
        if get_by_id(supplier_id, database) is None:
            raise HTTPException(status_code=404, detail="Supplier not found")
        table.update({"status": payload.status.value, "updated_at": utc_now().isoformat()}, doc_ids=[supplier_id])
        return _as_supplier(get_by_id(supplier_id, database))


@router.delete("/{supplier_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_supplier(supplier_id: int) -> Response:
    with closing(get_database()) as database:
        table = supplier_table(database)
        if get_by_id(supplier_id, database) is None:
            raise HTTPException(status_code=404, detail="Supplier not found")
        table.remove(doc_ids=[supplier_id])
    return Response(status_code=status.HTTP_204_NO_CONTENT)
