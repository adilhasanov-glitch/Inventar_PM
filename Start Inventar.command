#!/bin/bash
set -e

# Always run from the folder containing this script.
cd "$(dirname "$0")"

APP_URL="http://127.0.0.1:8000"

echo "======================================"
echo "          INVENTAR v0.4.6"
echo "======================================"
echo

if ! command -v python3 >/dev/null 2>&1; then
  echo "Python 3 was not found."
  echo "Install Python 3.12 or newer from https://www.python.org/downloads/macos/"
  echo "Then run this file again."
  echo
  read -r -p "Press Enter to close..."
  exit 1
fi

PYTHON_VERSION="$(python3 -c 'import sys; print(f"{sys.version_info.major}.{sys.version_info.minor}")')"
echo "Using Python $PYTHON_VERSION"

if [ ! -d ".venv" ]; then
  echo "Creating the virtual environment..."
  python3 -m venv .venv
fi

echo "Checking application dependencies..."
.venv/bin/python -m pip install --upgrade pip
.venv/bin/python -m pip install -r requirements.txt

echo
echo "Starting Inventar..."
echo "Keep this Terminal window open while using the application."
echo "To stop Inventar, press Control + C in this window."
echo

# Open the browser once the server has had time to start.
( sleep 2; open "$APP_URL" ) >/dev/null 2>&1 &

exec .venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
