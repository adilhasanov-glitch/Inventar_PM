import json
import os
from pathlib import Path
from fastapi import FastAPI, Depends, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import select, inspect, text, func
from .database import Base, engine, get_db
from . import models, schemas

# Local development keeps automatic table creation. For Vercel, initialize the
# hosted database once with `python -m app.seed`, then set AUTO_CREATE_TABLES=false
# so serverless cold starts do not attempt schema DDL.
if os.getenv("AUTO_CREATE_TABLES", "true").strip().lower() in {"1", "true", "yes", "on"}:
    Base.metadata.create_all(bind=engine)
    # Legacy compatibility migrations are intentionally SQLite-only. A fresh
    # PostgreSQL database is created from the complete current SQLAlchemy models.
    if engine.dialect.name == "sqlite":
        with engine.begin() as conn:
            product_cols = {c["name"] for c in inspect(engine).get_columns("products")}
            if "length" not in product_cols:
                conn.execute(text("ALTER TABLE products ADD COLUMN length FLOAT"))
            if "color" not in product_cols:
                conn.execute(text("ALTER TABLE products ADD COLUMN color VARCHAR(100) DEFAULT ''"))
            stock_cols = {c["name"] for c in inspect(engine).get_columns("stock_items")}
            if "hidden" not in stock_cols:
                conn.execute(text("ALTER TABLE stock_items ADD COLUMN hidden INTEGER DEFAULT 0"))

app = FastAPI(title="Inventar", version="0.4.6")
STATIC_DIR = Path(__file__).parent / "static"
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


@app.get("/")
def home():
    return FileResponse(STATIC_DIR / "index.html")


def product_dict(p):
    category = "accessory" if p.category == "rubber" else p.category
    return {
        "id": p.id, "code": p.code, "category": category, "unit": p.unit,
        "description": p.description, "length": p.length, "color": p.color,
        "active": bool(p.active), "created_at": p.created_at.isoformat()
    }


def system_dict(s):
    return {
        "id": s.id, "name": s.name, "description": s.description,
        "components": json.loads(s.components_json or "[]"), "active": bool(s.active)
    }


@app.get("/api/dashboard")
def dashboard(db: Session = Depends(get_db)):
    return {
        "products": db.query(models.Product).filter_by(active=1).count(),
        "stock_variants": db.query(models.StockItem).count(),
        "low_stock": db.query(models.StockItem).filter(models.StockItem.quantity <= 0).count(),
        "door_systems": db.query(models.DoorSystem).filter_by(active=1).count(),
        "orders": db.query(models.ProductionOrder).count()
    }


@app.get("/api/products")
def list_products(db: Session = Depends(get_db)):
    products = db.scalars(select(models.Product).where(models.Product.active == 1).order_by(models.Product.code)).all()
    return [product_dict(p) for p in products]


def _product_identity_matches(existing, category, code, length, color):
    existing_color = (existing.color or "").strip().casefold()
    requested_color = (color or "").strip().casefold()
    existing_length = None if existing.length is None else float(existing.length)
    requested_length = None if length is None else float(length)
    return (
        existing.category == category
        and (existing.code or "").strip().casefold() == code.strip().casefold()
        and existing_length == requested_length
        and existing_color == requested_color
    )


def _find_active_product_duplicate(db, category, code, length, color, exclude_id=None):
    candidates = db.scalars(select(models.Product).where(
        models.Product.active == 1,
        models.Product.category == category
    )).all()
    return next((candidate for candidate in candidates
                 if candidate.id != exclude_id
                 and _product_identity_matches(candidate, category, code, length, color)), None)


@app.post("/api/products")
def create_product(payload: schemas.ProductCreate, db: Session = Depends(get_db)):
    category = "accessory" if payload.category == "rubber" else payload.category
    existing = _find_active_product_duplicate(
        db, category, payload.code, payload.length, payload.color
    )
    if existing:
        raise HTTPException(409, "An active product with the same category, name, length and color already exists.")
    p = models.Product(
        code=payload.code.strip(), category=category, unit=payload.unit.strip(),
        description=payload.description, length=payload.length, color=payload.color
    )
    db.add(p)
    db.commit()
    db.refresh(p)
    return product_dict(p)


@app.put("/api/products/{product_id}")
def update_product(product_id: int, payload: schemas.ProductUpdate, db: Session = Depends(get_db)):
    p = db.get(models.Product, product_id)
    if not p:
        raise HTTPException(404, "Product not found.")
    category = "accessory" if payload.category == "rubber" else payload.category
    duplicate = _find_active_product_duplicate(
        db, category, payload.code, payload.length, payload.color, exclude_id=product_id
    )
    if duplicate:
        raise HTTPException(409, "Another active product has the same category, name, length and color.")
    p.code, p.category, p.unit = payload.code.strip(), category, payload.unit.strip()
    p.description = payload.description
    p.length, p.color = payload.length, payload.color
    p.active = 1 if payload.active else 0
    db.commit()
    db.refresh(p)
    return product_dict(p)


@app.delete("/api/products/{product_id}")
def delete_product(product_id: int, db: Session = Depends(get_db)):
    p = db.get(models.Product, product_id)
    if not p:
        raise HTTPException(404, "Product not found.")
    # Remove from active catalog while retaining the row for historical foreign-key references.
    p.active = 0
    db.commit()
    return {"message": "Product removed from the active catalog. Historical records were preserved."}


@app.get("/api/stock")
def list_stock(db: Session = Depends(get_db)):
    rows = db.scalars(select(models.StockItem).join(models.Product).where(models.StockItem.hidden == 0, models.Product.active == 1).options(joinedload(models.StockItem.product))).all()
    return [{
        "id": r.id, "product_id": r.product_id, "code": r.product.code,
        "category": "accessory" if r.product.category == "rubber" else r.product.category,
        "unit": r.product.unit, "length": r.product.length, "color": r.product.color,
        "variant": json.loads(r.variant_json or "{}"), "quantity": r.quantity
    } for r in rows]


@app.post("/api/stock/receive")
def receive_stock(payload: schemas.StockReceive, db: Session = Depends(get_db)):
    product = db.get(models.Product, payload.product_id)
    if not product or not product.active:
        raise HTTPException(404, "Select an active product from the catalog.")
    variant_json = json.dumps(payload.variant, sort_keys=True)
    row = db.scalar(select(models.StockItem).where(
        models.StockItem.product_id == payload.product_id,
        models.StockItem.variant_json == variant_json
    ))
    if row is None:
        row = models.StockItem(product_id=payload.product_id, variant_json=variant_json, quantity=0)
        db.add(row)
        db.flush()
    row.quantity += payload.quantity
    db.add(models.StockTransaction(
        stock_item_id=row.id, transaction_type="received",
        quantity=payload.quantity, note=payload.note.strip()
    ))
    db.commit()
    db.refresh(row)
    return {"message": "Stock received.", "stock_item_id": row.id, "quantity": row.quantity}


@app.post("/api/stock/{stock_item_id}/subtract")
def subtract_stock(stock_item_id: int, payload: schemas.StockSubtract, db: Session = Depends(get_db)):
    row = db.get(models.StockItem, stock_item_id)
    if not row:
        raise HTTPException(404, "Stock item not found.")
    if row.hidden:
        raise HTTPException(404, "Inventory item not found.")
    if payload.quantity > row.quantity:
        raise HTTPException(400, f"Insufficient stock. Available quantity: {row.quantity:g} {row.product.unit}.")
    row.quantity -= payload.quantity
    db.add(models.StockTransaction(
        stock_item_id=row.id, transaction_type="subtracted",
        quantity=payload.quantity, note=payload.note.strip()
    ))
    db.commit()
    db.refresh(row)
    return {"message": "Stock subtracted.", "stock_item_id": row.id, "quantity": row.quantity}


@app.delete("/api/stock/{stock_item_id}")
def delete_stock_item(stock_item_id: int, db: Session = Depends(get_db)):
    row = db.get(models.StockItem, stock_item_id)
    if not row or row.hidden:
        raise HTTPException(404, "Inventory item not found.")
    if row.quantity > 0:
        raise HTTPException(400, "This inventory entry still has stock. Subtract the remaining quantity before deleting it.")
    row.hidden = 1
    db.commit()
    return {"message": "Inventory entry removed. Historical stock transactions were preserved."}


@app.get("/api/systems")
def list_systems(db: Session = Depends(get_db)):
    systems = db.scalars(select(models.DoorSystem).where(models.DoorSystem.active == 1).order_by(models.DoorSystem.name)).all()
    return [system_dict(s) for s in systems]


@app.post("/api/systems")
def create_system(payload: schemas.DoorSystemCreate, db: Session = Depends(get_db)):
    if db.scalar(select(models.DoorSystem).where(func.lower(models.DoorSystem.name) == payload.name.strip().lower())):
        raise HTTPException(409, "A door system with this name already exists.")
    for component in payload.components:
        if component.get("product_code"):
            match = db.scalar(select(models.Product).where(
                models.Product.active == 1,
                models.Product.code == component["product_code"],
                models.Product.category == component.get("category", "profile")
            ))
            if not match:
                raise HTTPException(400, "A selected component name does not exist in the active product catalog.")
        elif component.get("product_id") is not None and not db.get(models.Product, component["product_id"]):
            raise HTTPException(400, "A selected component does not exist in the product catalog.")
        else:
            raise HTTPException(400, "Every door-system component must reference a catalog product.")
    s = models.DoorSystem(name=payload.name.strip(), description=payload.description,
                          components_json=json.dumps(payload.components))
    db.add(s)
    db.commit()
    db.refresh(s)
    return system_dict(s)


@app.put("/api/systems/{system_id}")
def update_system(system_id: int, payload: schemas.DoorSystemUpdate, db: Session = Depends(get_db)):
    s = db.get(models.DoorSystem, system_id)
    if not s:
        raise HTTPException(404, "Door system not found.")
    duplicate = db.scalar(select(models.DoorSystem).where(
        func.lower(models.DoorSystem.name) == payload.name.strip().lower(), models.DoorSystem.id != system_id
    ))
    if duplicate:
        raise HTTPException(409, "Another door system already uses this name.")
    for component in payload.components:
        if component.get("product_code"):
            match = db.scalar(select(models.Product).where(
                models.Product.active == 1,
                models.Product.code == component["product_code"],
                models.Product.category == component.get("category", "profile")
            ))
            if not match:
                raise HTTPException(400, "A selected component name does not exist in the active product catalog.")
        elif component.get("product_id") is not None and not db.get(models.Product, component["product_id"]):
            raise HTTPException(400, "A selected component does not exist in the product catalog.")
        else:
            raise HTTPException(400, "Every door-system component must reference a catalog product.")
    s.name, s.description = payload.name.strip(), payload.description
    s.components_json = json.dumps(payload.components)
    s.active = 1 if payload.active else 0
    db.commit()
    db.refresh(s)
    return system_dict(s)


@app.delete("/api/systems/{system_id}")
def delete_system(system_id: int, db: Session = Depends(get_db)):
    s = db.get(models.DoorSystem, system_id)
    if not s:
        raise HTTPException(404, "Door system not found.")
    s.active = 0
    db.commit()
    return {"message": "Door system removed from active use. Existing production orders were preserved."}


@app.get("/api/orders")
def list_orders(db: Session = Depends(get_db)):
    orders = db.scalars(select(models.ProductionOrder).options(
        joinedload(models.ProductionOrder.doors).joinedload(models.OrderDoor.system)
    ).order_by(models.ProductionOrder.created_at.desc())).unique().all()
    return [{
        "id": o.id, "order_number": o.order_number, "customer": o.customer,
        "notes": o.notes, "created_at": o.created_at.isoformat(),
        "doors": [{
            "id": d.id, "system_id": d.system_id, "system_name": d.system.name,
            "label": d.label, "configuration": json.loads(d.configuration_json or "{}")
        } for d in o.doors]
    } for o in orders]


@app.post("/api/orders")
def create_order(payload: schemas.OrderCreate, db: Session = Depends(get_db)):
    if db.scalar(select(models.ProductionOrder).where(models.ProductionOrder.order_number == payload.order_number.strip())):
        raise HTTPException(409, "An order with this number already exists.")
    for door in payload.doors:
        system = db.get(models.DoorSystem, door.system_id)
        if not system or not system.active:
            raise HTTPException(400, "Every door must reference an active door system.")
    order = models.ProductionOrder(order_number=payload.order_number.strip(),
                                   customer=payload.customer, notes=payload.notes)
    db.add(order)
    db.flush()
    for door in payload.doors:
        order.doors.append(models.OrderDoor(
            system_id=door.system_id, label=door.label,
            configuration_json=json.dumps(door.configuration)
        ))
    db.commit()
    return {"message": "Production order created.", "id": order.id}


@app.put("/api/orders/{order_id}")
def update_order(order_id: int, payload: schemas.OrderUpdate, db: Session = Depends(get_db)):
    order = db.get(models.ProductionOrder, order_id)
    if not order:
        raise HTTPException(404, "Production order not found.")

    order_number = payload.order_number.strip()
    duplicate = db.scalar(select(models.ProductionOrder).where(
        models.ProductionOrder.order_number == order_number,
        models.ProductionOrder.id != order_id
    ))
    if duplicate:
        raise HTTPException(409, "Another order already uses this order number.")

    # Existing archived systems may remain on their original doors; newly selected systems must be active.
    existing_system_ids = {door.system_id for door in order.doors}
    for door in payload.doors:
        system = db.get(models.DoorSystem, door.system_id)
        if not system or (not system.active and door.system_id not in existing_system_ids):
            raise HTTPException(400, "Every door must reference an active door system.")

    order.order_number = order_number
    order.customer = payload.customer
    order.notes = payload.notes
    order.doors.clear()
    db.flush()
    for door in payload.doors:
        order.doors.append(models.OrderDoor(
            system_id=door.system_id,
            label=door.label,
            configuration_json=json.dumps(door.configuration)
        ))
    db.commit()
    db.refresh(order)
    return {"message": "Production order updated.", "id": order.id}


@app.delete("/api/orders/{order_id}")
def delete_order(order_id: int, db: Session = Depends(get_db)):
    order = db.get(models.ProductionOrder, order_id)
    if not order:
        raise HTTPException(404, "Production order not found.")
    db.delete(order)
    db.commit()
    return {"message": "Production order deleted."}


@app.get("/api/health")
def health():
    return {"status": "ok"}
