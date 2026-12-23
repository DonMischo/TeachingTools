#!/bin/sh
set -eu

# Create .env from example if missing
if [ ! -f .env ]; then
    echo "Creating .env from .env.example ..."
    cp .env.example .env
    echo "Done. For a random database password run ./install.sh instead."
    echo
fi

# The default SECRET_KEY is public, anyone could forge logins with it: replace it
# (same as install.sh). The old one stays as SECRET_KEY_ALT, so the API can
# re-encrypt stored passwords on its next start.
if grep -q '^SECRET_KEY=change-me-in-production' .env; then
    KEY=$(od -An -tx1 -N48 /dev/urandom | tr -d ' \n')
    sed -i.bak "s|^SECRET_KEY=change-me-in-production.*|SECRET_KEY=$KEY|" .env && rm -f .env.bak
    grep -q '^SECRET_KEY_ALT=' .env || printf '\nSECRET_KEY_ALT=change-me-in-production\n' >> .env
    echo "New random SECRET_KEY written to .env. Everyone logs in once more."
    echo
fi

# Without Docker (install.sh --no-docker): run in the background, log in .native/tt.log
if grep -q '^TT_MODE=native' .env 2>/dev/null; then
    mkdir -p .native
    nohup node desktop/native.js start > .native/tt.log 2>&1 &
    echo "TT - Teaching Tools starts without Docker (first start builds the frontend, several minutes)."
    echo "Follow the log: tail -f .native/tt.log    Stop: ./stop.sh"
    exit 0
fi

# Detect LAN IP — use the interface that routes to the internet (excludes virtual/docker bridges)
HOST_IP=$(ip route get 1.1.1.1 2>/dev/null | awk '{for(i=1;i<=NF;i++) if($i=="src") print $(i+1)}' | head -1)
if [ -z "$HOST_IP" ]; then
    HOST_IP=$(hostname -I 2>/dev/null | tr ' ' '\n' | grep '^192\.168\.' | head -1)
fi
# macOS has neither `ip` nor `hostname -I`: address of the default-route interface
if [ -z "$HOST_IP" ] && [ "$(uname)" = "Darwin" ]; then
    HOST_IP=$(ipconfig getifaddr "$(route -n get default 2>/dev/null | awk '/interface:/{print $2}')" 2>/dev/null || true)
fi
HOST_IP=${HOST_IP:-localhost}

echo "Detected LAN IP: $HOST_IP"
echo

export HOST_IP

# Host ports (chosen during install, stored in .env; defaults match compose)
read_env() { grep -E "^$1=" .env 2>/dev/null | tail -1 | cut -d= -f2 | tr -d '[:space:]'; }
APP_PORT=$(read_env APP_PORT); APP_PORT=${APP_PORT:-1339}
API_PORT=$(read_env API_PORT); API_PORT=${API_PORT:-8000}

# Check if Docker is running; attempt to start it if not
if ! docker info >/dev/null 2>&1; then
    echo "Docker is not running. Attempting to start..."
    # macOS
    if [ "$(uname)" = "Darwin" ]; then
        open -a Docker
    # Linux with systemd
    elif command -v systemctl >/dev/null 2>&1; then
        sudo systemctl start docker
    fi

    echo "Waiting for Docker to become ready..."
    attempts=0
    while ! docker info >/dev/null 2>&1; do
        sleep 5
        attempts=$((attempts + 1))
        [ $((attempts % 6)) -eq 0 ] && echo "Still waiting... (${attempts} checks)"
        if [ $attempts -ge 24 ]; then
            echo
            echo "Docker did not start within 2 minutes. Please start Docker manually."
            exit 1
        fi
    done
    echo "Docker is ready."
    echo
fi

echo "Starting TT - Teaching Tools..."
# Next.js wird erst beim Containerstart gebaut (server-wrapper.js), nicht im Image.
# Ohne Neuerstellung bliebe der alte Container mit dem alten Build laufen.
docker compose up -d --build postgres api
docker compose up -d --build --force-recreate --no-deps frontend

echo
echo "TT - Teaching Tools is running:"
echo "  Frontend  >  http://$HOST_IP:$APP_PORT"
echo "  API docs  >  http://localhost:$API_PORT/docs"
echo
echo "Use ./stop.sh to shut down."
