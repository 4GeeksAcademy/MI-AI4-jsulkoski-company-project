"""Request and response schemas, deliberately separate from ORM tables."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

Category = Literal["hardware", "peripherals", "office_supplies", "training_materials"]
Office = Literal["Valencia", "Miami"]
ExitType = Literal["allocation", "consumption"]


class AssetCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    sku: str = Field(min_length=1, max_length=64)
    category: Category
    office: Office


class AssetRead(AssetCreate):
    model_config = ConfigDict(from_attributes=True)

    id: int
    current_stock: int


class AssetEntryCreate(BaseModel):
    asset_id: int = Field(gt=0)
    quantity: int = Field(gt=0)
    supplier: str = Field(min_length=1, max_length=200)
    office: Office


class AssetEntryRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    asset_id: int
    quantity: int
    supplier: str
    office: Office
    created_at: datetime
    user_uuid: str


class AssetExitCreate(BaseModel):
    asset_id: int = Field(gt=0)
    quantity: int = Field(gt=0)
    exit_type: ExitType
    assigned_to: str | None = Field(default=None, max_length=200)
    office: Office

    @model_validator(mode="after")
    def validate_assignment(self) -> "AssetExitCreate":
        if self.exit_type == "allocation" and not (self.assigned_to and self.assigned_to.strip()):
            raise ValueError("assigned_to is required for an allocation")
        if self.exit_type == "consumption" and self.assigned_to is not None:
            raise ValueError("assigned_to must be null for a consumption")
        return self


class AssetExitRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    asset_id: int
    quantity: int
    exit_type: ExitType
    assigned_to: str | None
    office: Office
    created_at: datetime
    user_uuid: str


class InventoryOrderRead(BaseModel):
    order_type: Literal["inbound", "outbound"]
    id: int
    asset_id: int
    asset_name: str
    sku: str
    quantity: int
    office: Office
    created_at: datetime
    user_uuid: str
    supplier: str | None = None
    exit_type: ExitType | None = None
    assigned_to: str | None = None