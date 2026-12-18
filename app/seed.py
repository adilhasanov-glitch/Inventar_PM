"""Initialize the current database schema and seed Inventar's demo catalogue.

Run from the project root with:
    python -m app.seed

Set DATABASE_URL to a PostgreSQL connection string to seed Neon. If DATABASE_URL
is omitted, the existing local SQLite database is used.
"""
from sqlalchemy import select

from .database import Base, SessionLocal, engine
from .models import Product


# (product name, category, color, length in metres)
# Category values intentionally match the existing application enum values.
DEMO_PRODUCTS = [
    # Aluminium profiles: 8 product types x 2 colours x 2 lengths = 32.
    ("DGU 166 Kasa", "profile", "Qara", 3),
    ("DGU 166 Kasa", "profile", "Qızılı", 3),
    ("DGU 166 Kasa", "profile", "Qara", 6),
    ("DGU 166 Kasa", "profile", "Qızılı", 6),
    ("DGU 167 Kanat", "profile", "Qara", 3),
    ("DGU 167 Kanat", "profile", "Qızılı", 3),
    ("DGU 167 Kanat", "profile", "Qara", 6),
    ("DGU 167 Kanat", "profile", "Qızılı", 6),
    ("DGU 300 Kanat", "profile", "Qara", 3),
    ("DGU 300 Kanat", "profile", "Qızılı", 3),
    ("DGU 300 Kanat", "profile", "Qara", 6),
    ("DGU 300 Kanat", "profile", "Qızılı", 6),
    ("M 166 Kasa", "profile", "Qara", 3),
    ("M 166 Kasa", "profile", "Qızılı", 3),
    ("M 166 Kasa", "profile", "Qara", 6),
    ("M 166 Kasa", "profile", "Qızılı", 6),
    ("M 167 Kanat", "profile", "Qara", 3),
    ("M 167 Kanat", "profile", "Qızılı", 3),
    ("M 167 Kanat", "profile", "Qara", 6),
    ("M 167 Kanat", "profile", "Qızılı", 6),
    ("M 300 Kanat", "profile", "Qara", 3),
    ("M 300 Kanat", "profile", "Qızılı", 3),
    ("M 300 Kanat", "profile", "Qara", 6),
    ("M 300 Kanat", "profile", "Qızılı", 6),
    ("M 400 Kasa", "profile", "Qara", 3),
    ("M 400 Kasa", "profile", "Qızılı", 3),
    ("M 400 Kasa", "profile", "Qara", 6),
    ("M 400 Kasa", "profile", "Qızılı", 6),
    ("M 400 Kanat", "profile", "Qara", 3),
    ("M 400 Kanat", "profile", "Qızılı", 3),
    ("M 400 Kanat", "profile", "Qara", 6),
    ("M 400 Kanat", "profile", "Qızılı", 6),

    # Accessories: each colour is a separate catalogue product; no length.
    ("DGU 166 Qarsiliq", "accessory", "Qara", None),
    ("DGU 166 Qarsiliq", "accessory", "Qızılı", None),
    ("DGU 167 Yan Petlə", "accessory", "Qara", None),
    ("DGU 167 Yan Petlə", "accessory", "Qızılı", None),
    ("DGU Zamok", "accessory", "Qara", None),
    ("DGU Zamok", "accessory", "Qızılı", None),
    ("DGU 300 Alt-Üst Petlə", "accessory", "Qara", None),
    ("M 166 Qarsiliq", "accessory", "Qara", None),
    ("M 166 Qarsiliq", "accessory", "Qızılı", None),
    ("M 167 Yan Petlə", "accessory", "Qara", None),
    ("M Zamok", "accessory", "Qara", None),
    ("M Zamok", "accessory", "Qızılı", None),
    ("M 300 Alt-Üst Petlə", "accessory", "Qara", None),
    ("M 400 Yan Petlə", "accessory", "Qara", None),
    ("M 400 Yan Petlə", "accessory", "Qızılı", None),
    ("M 400 Kasa Maqnit", "accessory", "Qara", None),
    ("M 400 Kasa Maqnit", "accessory", "Qızılı", None),
    ("M 400 Kanat Maqnit", "accessory", "Qara", None),
    ("M 400 Kanat Maqnit", "accessory", "Qızılı", None),
]


def _identity(code: str, category: str, color: str, length: float | None):
    return (
        category.strip().casefold(),
        code.strip().casefold(),
        None if length is None else float(length),
        (color or "").strip().casefold(),
    )


def seed_demo_products() -> tuple[int, int]:
    """Insert missing demo products without duplicating existing variants.

    Returns (inserted_count, total_demo_count). No StockItem rows are created.
    """
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        existing = db.scalars(select(Product)).all()
        existing_keys = {
            _identity(p.code, p.category, p.color, p.length)
            for p in existing
        }

        inserted = 0
        for code, category, color, length in DEMO_PRODUCTS:
            key = _identity(code, category, color, length)
            if key in existing_keys:
                continue
            db.add(Product(
                code=code,
                category=category,
                unit="piece",
                description="",
                attributes_json="{}",
                length=length,
                color=color,
                active=1,
            ))
            existing_keys.add(key)
            inserted += 1

        db.commit()
        return inserted, len(DEMO_PRODUCTS)


if __name__ == "__main__":
    added, total = seed_demo_products()
    print(f"Demo catalogue ready: added {added} products; {total} predefined variants checked.")
    print("No warehouse stock was created.")
