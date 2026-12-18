# Inventar v0.4.6 — cloud-preparation build

A locally hosted inventory and production-management prototype, prepared for PostgreSQL and Vercel deployment.

## Technology

- Python 3.12
- FastAPI
- SQLAlchemy 2.0
- SQLite for zero-configuration local development
- PostgreSQL for hosted deployment
- HTML, CSS, and vanilla JavaScript

## Run locally

1. Install Python 3.12.
2. Create and activate a virtual environment.
3. Install dependencies:

   ```bash
   pip install -r requirements.txt
   ```

4. Start the application:

   ```bash
   uvicorn app.main:app --reload
   ```

5. Open http://127.0.0.1:8000.

If `DATABASE_URL` is not set, Inventar uses `sqlite:///./inventar.db` and creates the current tables automatically.

## PostgreSQL setup and demo catalogue

1. Create a PostgreSQL database (for example, on Neon).
2. Copy its connection string. For the running Vercel application, use Neon's pooled connection string.
3. Set `DATABASE_URL` in the environment. A Neon URL beginning with `postgresql://` or `postgres://` is automatically configured to use psycopg 3.
4. Initialize the existing SQLAlchemy schema and insert the demo products:

   ```bash
   python -m app.seed
   ```

The seed script creates the existing six SQLAlchemy model tables if they do not exist, then inserts the 51 predefined catalogue variants if missing. It is safe to run more than once. It does not create any warehouse stock, door systems, or production orders.

The schema is not redesigned: the existing `Product`, `StockItem`, `StockTransaction`, `DoorSystem`, `ProductionOrder`, and `OrderDoor` models remain unchanged.

For Vercel, set `DATABASE_URL` to Neons **pooled** connection string (the hostname normally contains `-pooler`) and set `AUTO_CREATE_TABLES=false` after running the initialization command. The pooled connection is recommended for serverless application traffic; the direct connection is used for the one-time schema setup. This prevents serverless cold starts from attempting database schema creation. For local development, leave `AUTO_CREATE_TABLES` unset or set it to `true`.

## Vercel deployment

Vercel's current Python runtime can detect FastAPI applications. This project exports the FastAPI instance as `app` from `app/main.py`, which is a supported entry point. No custom `vercel.json` is required for the standard layout.

1. Push this project to a Git repository.
2. Import the repository into Vercel.
3. Add these environment variables in Vercel:
   - `DATABASE_URL`: Neon PostgreSQL pooled connection string.
   - `AUTO_CREATE_TABLES`: `false` (after the database has been initialized with `python -m app.seed`).
4. Deploy and test the application.

Do not commit `.env` files or database credentials. The application does not yet include authentication; do not treat the public deployment as protected until the agreed shared-login feature is implemented.

## Current Neon database status

The Neon project `Inventar_PM` is already initialized in AWS Europe Central 1 (Frankfurt):

- Branch: `production`
- Database: `neondb`
- Existing application tables created from the unchanged SQLAlchemy models: `products`, `stock_items`, `stock_transactions`, `door_systems`, `production_orders`, and `order_doors`.
- Demo catalogue already inserted: 51 active products (32 profiles and 19 accessories).
- Warehouse stock and transactions: 0 rows. Door systems and production orders: 0 rows.

The catalogue was inserted directly into Neon and verified. The `python -m app.seed` command remains available and is idempotent, so it can safely be used to initialize another empty database or to check for missing demo variants. No database credentials are included in this archive.

## Database notes

- The database schema is defined by the existing SQLAlchemy models in `app/models.py`.
- The old lightweight schema compatibility alterations are retained only for local SQLite databases.
- A new PostgreSQL database receives the current schema directly from the unchanged models.
- SQLite remains the local default; PostgreSQL is selected by setting `DATABASE_URL`.

## Current scope boundaries

- No automatic material-consumption calculations or automatic deductions from production orders.
- No authentication or user roles yet.
- No dedicated activity-log interface; stock movements are recorded in the database.



## Deployment Testing

This section was added to trigger the initial Vercel Preview Deployment.

