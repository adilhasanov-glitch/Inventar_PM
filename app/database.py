import os
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

# Keep SQLite as the zero-configuration local-development default. In production,
# set DATABASE_URL to the PostgreSQL connection string supplied by Neon.
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./inventar.db").strip()

# Neon commonly supplies postgresql:// URLs. Explicitly select psycopg 3 so the
# project does not depend on psycopg2 being installed.
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = "postgresql+psycopg://" + DATABASE_URL[len("postgres://"):]
elif DATABASE_URL.startswith("postgresql://"):
    DATABASE_URL = "postgresql+psycopg://" + DATABASE_URL[len("postgresql://"):]

engine_options = {"pool_pre_ping": True}
if DATABASE_URL.startswith("sqlite"):
    engine_options["connect_args"] = {"check_same_thread": False}
else:
    # Small per-instance pool is appropriate for serverless application instances.
    engine_options.update({"pool_size": 1, "max_overflow": 0, "pool_recycle": 300})

engine = create_engine(DATABASE_URL, **engine_options)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
