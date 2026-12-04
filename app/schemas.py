from pydantic import BaseModel, Field
from typing import Any


class ProductCreate(BaseModel):
    code: str = Field(min_length=1, max_length=100)
    category: str = Field(min_length=1, max_length=50)
    unit: str = "piece"
    description: str = ""
    length: float | None = Field(default=None, gt=0)
    color: str = ""


class ProductUpdate(ProductCreate):
    active: bool = True


class StockReceive(BaseModel):
    product_id: int
    variant: dict[str, Any] = Field(default_factory=dict)
    quantity: float = Field(gt=0)
    note: str = ""


class StockSubtract(BaseModel):
    quantity: float = Field(gt=0)
    note: str = Field(min_length=1, max_length=1000)


class DoorSystemCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str = ""
    components: list[dict[str, Any]] = Field(default_factory=list)


class DoorSystemUpdate(DoorSystemCreate):
    active: bool = True


class DoorInput(BaseModel):
    system_id: int
    label: str = ""
    configuration: dict[str, Any] = Field(default_factory=dict)


class OrderCreate(BaseModel):
    order_number: str = Field(min_length=1, max_length=100)
    customer: str = ""
    notes: str = ""
    doors: list[DoorInput] = Field(default_factory=list)


class OrderUpdate(BaseModel):
    order_number: str = Field(min_length=1, max_length=100)
    customer: str = ""
    notes: str = ""
    doors: list[DoorInput] = Field(default_factory=list)
