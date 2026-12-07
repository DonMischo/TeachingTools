#!/bin/sh
set -eu

echo "Stopping TT - Teaching Tools..."
if grep -q '^TT_MODE=native' .env 2>/dev/null; then
    node desktop/native.js stop
    exit 0
fi
docker compose down
echo "Done."
