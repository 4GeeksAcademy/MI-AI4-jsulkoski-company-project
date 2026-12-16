"""SQLModel tables for Nexova's inventory domain (no mirrored user table)."""

from datetime import UTC, datetime
from enum import StrEnum

from sqlalchemy import Integer
from sqlmodel import Field, SQLModel


class Category(StrEnum):
    HARDWARE = "hardware"
    PERIPHERALS = "peripherals"
    OFFICE_SUPPLIES = "office_supplies"
    TRAINING_MATERIALS = "training_materials"


class Office(StrEnum):
    VALENCIA = "Valencia"
    MIAMI = "Miami"


class ExitType(StrEnum):
    ALLOCATION = "allocation"
    CONSUMPTION = "consumption"


def utc_now() -> datetime:
    return datetime.now(UTC)


class Asset(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(min_length=1, max_length=200)
    sku: str = Field(unique=True, index=True, min_length=1, max_length=64)
    category: Category = Field(index=True)
    office: Office = Field(index=True)


class AssetEntry(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    asset_id: int = Field(foreign_key="asset.id", index=True)
    quantity: int = Field(gt=0, sa_type=Integer)
    supplier: str = Field(min_length=1, max_length=200)
    office: Office = Field(index=True)
    created_at: datetime = Field(default_factory=utc_now)
    user_uuid: str = Field(min_length=1, max_length=128, index=True)


class AssetExit(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    asset_id: int = Field(foreign_key="asset.id", index=True)
    quantity: int = Field(gt=0, sa_type=Integer)
    exit_type: ExitType
    assigned_to: str | None = Field(default=None, max_length=200)
    office: Office = Field(index=True)
    created_at: datetime = Field(default_factory=utc_now)
    user_uuid: str = Field(min_length=1, max_length=128, index=True)