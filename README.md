# Inventar v0.4.6 — macOS and Windows

A locally hosted inventory and production-management prototype.

## Run on macOS

### First-time requirements
- macOS 12 or newer recommended.
- Python 3.12 or newer.
- An internet connection for the first launch, so Python packages can be installed.

Install Python from https://www.python.org/downloads/macos/ if `python3` is not already available.

### Start the application
1. Extract the ZIP file to a normal folder (for example, Documents/Inventar).
2. Open the extracted folder in Finder.
3. Double-click `Start Inventar.command`.
4. If macOS blocks it the first time, Control-click the file, choose **Open**, and confirm.
5. A Terminal window will open, install the required packages, and start the server. The browser should open at http://127.0.0.1:8000.

Keep the Terminal window open while using Inventar. To stop the application, click the Terminal window and press **Control + C**.

The first launch may take a few minutes while dependencies are installed. Later launches are faster.

## Database and data
- Inventar uses SQLite. It creates `inventar.db` automatically in this folder when first started.
- The database starts empty.
- All products, inventory, door systems, orders, and stock movements are saved locally on this Mac.
- Closing Inventar does not delete the database. Future launches use the same database.
- To reset the application, stop it and delete `inventar.db`; a fresh empty database will be created on the next launch.
- Keep a backup of `inventar.db` if the data matters.

## Run on Windows
Double-click `launch.bat`. The Windows launcher creates a virtual environment, installs dependencies, starts the server, and opens the browser.

## Access
Open http://127.0.0.1:8000 on the same computer. This is a local application; it is not published to the internet.

API documentation: http://127.0.0.1:8000/docs

## Technology
- Python 3.12+
- FastAPI
- SQLAlchemy
- SQLite
- HTML, CSS, and vanilla JavaScript

## Current scope boundaries
- No automatic material-consumption calculations or automatic deductions from production orders.
- No authentication or user roles.
- No dedicated activity-log interface; stock movements are recorded in the database.
