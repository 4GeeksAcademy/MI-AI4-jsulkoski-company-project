"""Nexova inventory endpoints backed exclusively by the SQLModel database."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlmodel import Session, select

from api.inventory_database import get_db
from api.inventory_models import Asset, AssetEntry, AssetExit
from api.inventory_schemas import (
    AssetCreate,
    AssetEntryCreate,
    AssetEntryRead,
    AssetExitCreate,
    AssetExitRead,
    AssetRead,
    InventoryOrderRead,
)
from api.security import get_current_user

router = APIRouter(
    prefix="/inventory",
    tags=["inventory"],
    dependencies=[Depends(get_current_user)],
)
DbSession = Annotated[Session, Depends(get_db)]
CurrentUser = Annotated[dict, Depends(get_current_user)]


def _current_stock(session: Session, asset_id: int, office: str | None = None) -> int:
    entries_query = select(func.coalesce(func.sum(AssetEntry.quantity), 0)).where(AssetEntry.asset_id == asset_id)
    exits_query = select(func.coalesce(func.sum(AssetExit.quantity), 0)).where(AssetExit.asset_id == asset_id)
    if office is not None:
        entries_query = entries_query.where(AssetEntry.office == office)
        exits_query = exits_query.where(AssetExit.office == office)
    incoming = session.exec(entries_query).one()
    outgoing = session.exec(exits_query).one()
    return int(incoming) - int(outgoing)


def _asset_response(session: Session, asset: Asset) -> AssetRead:
    return AssetRead.model_validate({**asset.model_dump(), "current_stock": _current_stock(session, asset.id)})


@router.get("/products", response_model=list[AssetRead])
def list_assets(session: DbSession) -> list[AssetRead]:
    assets = session.exec(select(Asset).order_by(Asset.id)).all()
    if not assets:
        return []
    asset_ids = [asset.id for asset in assets]
    entry_totals = dict(session.exec(select(AssetEntry.asset_id, func.sum(AssetEntry.quantity)).where(AssetEntry.asset_id.in_(asset_ids)).group_by(AssetEntry.asset_id)).all())
    exit_totals = dict(session.exec(select(AssetExit.asset_id, func.sum(AssetExit.quantity)).where(AssetExit.asset_id.in_(asset_ids)).group_by(AssetExit.asset_id)).all())
    return [AssetRead.model_validate({**asset.model_dump(), "current_stock": int(entry_totals.get(asset.id, 0) or 0) - int(exit_totals.get(asset.id, 0) or 0)}) for asset in assets]


@router.post("/products", response_model=AssetRead, status_code=status.HTTP_201_CREATED)
def create_asset(payload: AssetCreate, session: DbSession, _current_user: CurrentUser) -> AssetRead:
    existing = session.exec(select(Asset).where(Asset.sku == payload.sku)).first()
    if existing is not None:
        raise HTTPException(status_code=409, detail="An asset with this SKU already exists")
    asset = Asset(**payload.model_dump())
    session.add(asset)
    session.commit()
    session.refresh(asset)
    return _asset_response(session, asset)


@router.get("/products/{asset_id}", response_model=AssetRead)
def get_asset(asset_id: int, session: DbSession) -> AssetRead:
    asset = session.get(Asset, asset_id)
    if asset is None:
        raise HTTPException(status_code=404, detail="Asset not found")
    return _asset_response(session, asset)


@router.post("/orders/inbound", response_model=AssetEntryRead, status_code=status.HTTP_201_CREATED)
def create_inbound(payload: AssetEntryCreate, session: DbSession, current_user: CurrentUser) -> AssetEntryRead:
    asset = session.exec(
        select(Asset).where(Asset.id == payload.asset_id).with_for_update()
    ).first()
    if asset is None:
        raise HTTPException(status_code=404, detail="Asset not found")
    if payload.office != asset.office:
        raise HTTPException(status_code=400, detail=f"Asset '{asset.name}' belongs to the {asset.office} office")
    entry = AssetEntry(**payload.model_dump(), user_uuid=current_user["id"])
    try:
        session.add(entry)
        session.commit()
        session.refresh(entry)
    except Exception:
        session.rollback()
        raise
    return AssetEntryRead.model_validate(entry)


@router.post("/orders/outbound", response_model=AssetExitRead, status_code=status.HTTP_201_CREATED)
def create_outbound(payload: AssetExitCreate, session: DbSession, current_user: CurrentUser) -> AssetExitRead:
    asset = session.exec(
        select(Asset).where(Asset.id == payload.asset_id).with_for_update()
    ).first()
    if asset is None:
        raise HTTPException(status_code=404, detail="Asset not found")
    if payload.office != asset.office:
        raise HTTPException(status_code=400, detail=f"Asset '{asset.name}' belongs to the {asset.office} office")
    available = _current_stock(session, asset.id, payload.office)
    if payload.quantity > available:
        session.rollback()
        raise HTTPException(status_code=400, detail=f"Insufficient stock for asset '{asset.name}'. Available: {available}, requested: {payload.quantity}.")
    exit_record = AssetExit(**payload.model_dump(), user_uuid=current_user["id"])
    try:
        session.add(exit_record)
        session.commit()
        session.refresh(exit_record)
    except Exception:
        session.rollback()
        raise
    return AssetExitRead.model_validate(exit_record)


@router.get("/orders", response_model=list[InventoryOrderRead])
def list_orders(session: DbSession) -> list[InventoryOrderRead]:
    assets = {asset.id: asset for asset in session.exec(select(Asset)).all()}
    entries = session.exec(select(AssetEntry).order_by(AssetEntry.created_at.desc(), AssetEntry.id.desc())).all()
    exits = session.exec(select(AssetExit).order_by(AssetExit.created_at.desc(), AssetExit.id.desc())).all()
    orders: list[InventoryOrderRead] = []
    for entry in entries:
        asset = assets.get(entry.asset_id)
        if asset is not None:
            orders.append(InventoryOrderRead(order_type="inbound", id=entry.id, asset_id=entry.asset_id, asset_name=asset.name, sku=asset.sku, quantity=entry.quantity, office=entry.office, created_at=entry.created_at, user_uuid=entry.user_uuid, supplier=entry.supplier))
    for exit_record in exits:
        asset = assets.get(exit_record.asset_id)
        if asset is not None:
            orders.append(InventoryOrderRead(order_type="outbound", id=exit_record.id, asset_id=exit_record.asset_id, asset_name=asset.name, sku=asset.sku, quantity=exit_record.quantity, office=exit_record.office, created_at=exit_record.created_at, user_uuid=exit_record.user_uuid, exit_type=exit_record.exit_type, assigned_to=exit_record.assigned_to))
    orders.sort(key=lambda order: (order.created_at, order.id), reverse=True)
    return orders