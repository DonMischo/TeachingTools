#!/bin/sh
# POSIX sh — runs under bash, dash, and BusyBox ash alike (no bashisms), so
# `sh install.sh`, `./install.sh`, and `bash install.sh` all behave the same.
set -eu

# TT - Teaching Tools one-command installer (Linux / macOS)
# Installs Docker (Engine + Compose plugin) if missing, then builds & starts the
# whole stack. All app packages (pip / npm / apt) install inside the containers,
# so Docker is the only host prerequisite this script bootstraps.
#
# Without Docker (--no-docker): needs Node.js 20+ and Python 3.11+ (with venv),
# sets up .venv/ for the API and runs PostgreSQL from the embedded-postgres npm
# package (desktop/native.js). Run as a normal user, PostgreSQL refuses root.

log()  { printf '\n\033[1;36m==>\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33mWARN:\033[0m %s\n' "$*"; }
err()  { printf '\033[1;31mERROR:\033[0m %s\n' "$*" >&2; }

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

OS="$(uname -s)"
SUDO=""
NEEDS_RELOGIN=0
NATIVE=0
BEAMER=0
for arg in "$@"; do
  case "$arg" in
    --no-docker) NATIVE=1 ;;
    # Beamer only: this machine, no login, not reachable from the network (implies --no-docker)
    --beamer) NATIVE=1; BEAMER=1 ;;
    *) err "Unknown option: $arg (--no-docker or --beamer)"; exit 1 ;;
  esac
done

resolve_sudo() {
  if [ "$(id -u)" -eq 0 ]; then
    SUDO=""
  elif command -v sudo >/dev/null 2>&1; then
    SUDO="sudo"
  else
    err "This installer needs root privileges (or sudo) to install Docker."
    exit 1
  fi
}

install_docker_linux() {
  log "Docker not found. Installing Docker Engine + Compose plugin..."
  resolve_sudo
  if command -v curl >/dev/null 2>&1; then
    curl -fsSL https://get.docker.com | $SUDO sh
  elif command -v wget >/dev/null 2>&1; then
    wget -qO- https://get.docker.com | $SUDO sh
  else
    err "Need curl or wget to download the Docker installer. Install one and re-run."
    exit 1
  fi

  # Enable + start the daemon (systemd hosts)
  if command -v systemctl >/dev/null 2>&1; then
    $SUDO systemctl enable --now docker || true
  fi

  # Let the current user run docker without sudo (takes effect after re-login)
  if [ "$(id -u)" -ne 0 ]; then
    $SUDO usermod -aG docker "$USER" || true
    NEEDS_RELOGIN=1
  fi
}

# Write KEY=VALUE into .env, replacing an existing line or appending a new one.
# The sed -i.bak form works on both GNU (Linux) and BSD (macOS) sed.
set_env_var() {
  local key="$1" val="$2"
  if grep -q "^${key}=" .env 2>/dev/null; then
    sed -i.bak "s|^${key}=.*|${key}=${val}|" .env && rm -f .env.bak
  else
    printf '%s=%s\n' "$key" "$val" >> .env
  fi
}

# Return 0 if a host port is already bound (by any process or Docker container).
# Several Hauspokal-style apps can share one host, so every published port
# (frontend, postgres, API) must be checked before we map it.
port_in_use() {
  local port=$1
  if command -v ss >/dev/null 2>&1; then
    ss -tlnH 2>/dev/null | grep -qE "[[:space:]]:${port}[[:space:]]" && return 0
  fi
  if command -v netstat >/dev/null 2>&1; then
    netstat -tln 2>/dev/null | grep -qE "[[:space:]]:${port}[[:space:]]" && return 0
  fi
  if command -v lsof >/dev/null 2>&1; then
    lsof -iTCP:"${port}" -sTCP:LISTEN >/dev/null 2>&1 && return 0
  fi
  if docker info >/dev/null 2>&1; then
    docker ps --format '{{.Ports}}' 2>/dev/null \
      | grep -qE "(0\.0\.0\.0|127\.0\.0\.1|\[::\]):${port}->" && return 0
  fi
  return 1
}

# Echo the next free port at or above $1.
find_free_port() {
  local port=$1
  while port_in_use "$port"; do port=$((port + 1)); done
  echo "$port"
}

# Return 0 if $1 is an integer in the valid TCP port range (POSIX, no [[ =~ ]]).
valid_port() {
  case "$1" in
    ''|*[!0-9]*) return 1 ;;
  esac
  [ "$1" -ge 1 ] && [ "$1" -le 65535 ]
}

# choose_port LABEL DEFAULT ALWAYS_PROMPT
# Picks a conflict-free host port. When DEFAULT is free and ALWAYS_PROMPT != 1 it
# is used silently; otherwise the user is prompted with the next free port as the
# suggested default. Non-interactive runs auto-take the suggested free port.
choose_port() {
  local label=$1 default=$2 always=$3 suggested port
  suggested=$(find_free_port "$default")
  if [ "$always" != "1" ] && [ "$suggested" = "$default" ]; then
    echo "$default"; return
  fi
  if [ ! -t 0 ]; then
    [ "$suggested" != "$default" ] && warn "$label port $default in use — using $suggested." >&2
    echo "$suggested"; return
  fi
  [ "$suggested" != "$default" ] && \
    printf '  \033[1;33m[!]\033[0m %s port %s is already in use.\n' "$label" "$default" > /dev/tty
  while true; do
    printf '  %s port [%s]: ' "$label" "$suggested" > /dev/tty
    read -r port < /dev/tty || { echo "$suggested"; return; }
    port="${port:-$suggested}"
    if ! valid_port "$port"; then
      printf '  Enter a number between 1 and 65535.\n' > /dev/tty; continue
    fi
    if [ "$port" != "$default" ] && port_in_use "$port"; then
      printf '  Port %s is also in use — pick another.\n' "$port" > /dev/tty; continue
    fi
    echo "$port"; return
  done
}

install_docker_macos() {
  log "Docker not found. Installing Docker Desktop for Mac..."
  if command -v brew >/dev/null 2>&1; then
    brew install --cask docker-desktop || brew install --cask docker
    open -a Docker || true
    warn "Docker Desktop installed. Finish its first-run setup, then re-run ./install.sh."
    exit 0
  fi
  err "Homebrew not found. Install Docker Desktop manually: https://www.docker.com/products/docker-desktop/"
  exit 1
}

# Without Docker: check Node.js + Python instead of Docker
version_ge() {  # version_ge "3.12.1" 3 11
  maj=$(echo "$1" | sed -n 's/^[^0-9]*\([0-9]*\)\.\([0-9]*\).*/\1/p')
  min=$(echo "$1" | sed -n 's/^[^0-9]*\([0-9]*\)\.\([0-9]*\).*/\2/p')
  [ -n "$maj" ] && { [ "$maj" -gt "$2" ] || { [ "$maj" -eq "$2" ] && [ "$min" -ge "$3" ]; }; }
}
check_native_prereqs() {
  if [ "$(id -u)" -eq 0 ]; then
    err "Without Docker, run the installer as a normal user (PostgreSQL refuses to run as root)."
    exit 1
  fi
  if ! command -v node >/dev/null 2>&1 || ! version_ge "$(node --version)" 20 0; then
    err "Node.js 20+ is required. Install it (e.g. https://nodejs.org or 'brew install node') and re-run."
    exit 1
  fi
  if ! command -v python3 >/dev/null 2>&1 || ! version_ge "$(python3 --version 2>&1)" 3 11; then
    err "Python 3.11+ is required (Debian/Ubuntu: sudo apt install python3 python3-venv; macOS: brew install python)."
    exit 1
  fi
  log "Using Node.js $(node --version) and $(python3 --version 2>&1)"
  command -v soffice >/dev/null 2>&1 || command -v libreoffice >/dev/null 2>&1 ||     warn "LibreOffice not found: PDF/ODT exports need it (e.g. sudo apt install libreoffice-writer)."
}

# 1. Ensure Docker is present
if [ "$NATIVE" -eq 1 ]; then
  check_native_prereqs
elif ! command -v docker >/dev/null 2>&1; then
  case "$OS" in
    Linux)  install_docker_linux ;;
    Darwin) install_docker_macos ;;
    *) err "Unsupported OS: $OS. Install Docker manually."; exit 1 ;;
  esac
else
  log "Docker already installed: $(docker --version)"
fi

# 2. Ensure the Compose v2 plugin is available
if [ "$NATIVE" -eq 0 ] && ! docker compose version >/dev/null 2>&1 && ! $SUDO docker compose version >/dev/null 2>&1; then
  err "Docker Compose v2 plugin not found. Update Docker to a recent version and re-run."
  exit 1
fi

# 3. Make sure the daemon is reachable; pick the right docker invocation
DOCKER="docker"
if [ "$NATIVE" -eq 0 ] && ! docker info >/dev/null 2>&1; then
  if [ "$NEEDS_RELOGIN" -eq 1 ] && [ -n "$SUDO" ] && $SUDO docker info >/dev/null 2>&1; then
    warn "Using sudo for this first run. Log out/in (or run 'newgrp docker') to use Docker without sudo later."
    DOCKER="$SUDO docker"
  else
    log "Starting the Docker daemon..."
    if command -v systemctl >/dev/null 2>&1; then
      ${SUDO:-sudo} systemctl start docker || true
    elif [ "$OS" = "Darwin" ]; then
      open -a Docker || true
    fi
    log "Waiting for the Docker daemon to become ready..."
    tries=0
    until docker info >/dev/null 2>&1; do
      sleep 3; tries=$((tries + 1))
      if [ $tries -ge 40 ]; then
        err "Docker daemon did not become ready. Start Docker and re-run ./install.sh."
        exit 1
      fi
    done
  fi
fi

# 4. Create .env from example if missing
if [ ! -f .env ]; then
  log "Creating .env from .env.example"
  cp .env.example .env
fi

# 4b. Choose conflict-free host ports and persist them to .env.
# Frontend is always prompted (it's the user-facing URL); postgres and the API
# are only prompted when their default host port is already taken.
log "Selecting host ports (avoiding conflicts with other apps)..."
APP_PORT=$(choose_port "Frontend (web app)" 1339 1)
set_env_var APP_PORT "$APP_PORT"
DB_PORT=$(choose_port "PostgreSQL" 5435 0)
set_env_var DB_PORT "$DB_PORT"
API_PORT=$(choose_port "Backend API" 8000 0)
set_env_var API_PORT "$API_PORT"
log "Ports — frontend: $APP_PORT · postgres: $DB_PORT · api: $API_PORT"

# 5. Detect LAN IP (same logic as start.sh)
HOST_IP=$(ip route get 1.1.1.1 2>/dev/null | awk '{for(i=1;i<=NF;i++) if($i=="src") print $(i+1)}' | head -1)
[ -z "${HOST_IP:-}" ] && HOST_IP=$(hostname -I 2>/dev/null | tr ' ' '\n' | grep '^192\.168\.' | head -1)
# macOS has neither `ip` nor `hostname -I`: address of the default-route interface
[ -z "${HOST_IP:-}" ] && [ "$OS" = "Darwin" ] && \
  HOST_IP=$(ipconfig getifaddr "$(route -n get default 2>/dev/null | awk '/interface:/{print $2}')" 2>/dev/null || true)
HOST_IP=${HOST_IP:-localhost}
export HOST_IP
log "Detected LAN IP: $HOST_IP"

# 5b. Per-install secrets instead of the public defaults.
# SECRET_KEY signs logins and encrypts stored passwords: a missing, default or
# too short key is replaced by a random one. On an existing install the old key
# goes to SECRET_KEY_ALT, so the API re-encrypts stored passwords on its next start.
# POSTGRES_PASSWORD is only chosen for a fresh install: Postgres sets the password
# when its data volume is created, so an existing install keeps the old default
# (docker-compose.yml falls back to it) or the API could no longer connect.
get_env_var() { grep -E "^$1=" .env 2>/dev/null | tail -1 | cut -d= -f2- | tr -d '\r'; }
random_hex() { od -An -tx1 -N"$1" /dev/urandom | tr -d ' \n'; }
DB_EXISTS=0
if [ "$NATIVE" -eq 1 ]; then
  [ -f .native/pgdata/PG_VERSION ] && DB_EXISTS=1
else
  PROJECT=$($DOCKER compose config 2>/dev/null | sed -n 's/^name: *//p' | head -1)
  PROJECT=${PROJECT:-$(basename "$(pwd)" | tr '[:upper:]' '[:lower:]')}
  $DOCKER volume inspect "${PROJECT}_hauspokal-pg-data" >/dev/null 2>&1 && DB_EXISTS=1
fi
DEFAULT_KEY="change-me-in-production"
OLD_KEY=$(get_env_var SECRET_KEY)
if [ -z "$OLD_KEY" ] || [ "$OLD_KEY" = "$DEFAULT_KEY" ] || [ "${#OLD_KEY}" -lt 32 ]; then
  set_env_var SECRET_KEY "$(random_hex 48)"
  if [ "$DB_EXISTS" -eq 1 ] && [ -z "$(get_env_var SECRET_KEY_ALT)" ]; then
    set_env_var SECRET_KEY_ALT "${OLD_KEY:-$DEFAULT_KEY}"
    log "New random SECRET_KEY in .env (old one kept as SECRET_KEY_ALT, stored passwords get re-encrypted; everyone logs in once more)."
  else
    log "Random SECRET_KEY written to .env."
  fi
fi
if [ -z "$(get_env_var POSTGRES_PASSWORD)" ] && [ "$DB_EXISTS" -eq 0 ]; then
  set_env_var POSTGRES_PASSWORD "$(random_hex 24)"
  log "Random database password written to .env (POSTGRES_PASSWORD)."
fi

# 6a. Without Docker: Python venv + launcher packages, then start in the background
if [ "$NATIVE" -eq 1 ]; then
  set_env_var TT_MODE native
  set_env_var TT_BEAMER "$BEAMER"
  if [ ! -x .venv/bin/python ]; then
    log "Creating Python environment (.venv)..."
    python3 -m venv .venv
  fi
  log "Installing API packages (pip)..."
  # pypandoc_binary brings its own pandoc (DOCX exports), no system install needed
  .venv/bin/python -m pip install --disable-pip-version-check -r api/requirements.txt pypandoc_binary
  log "Installing launcher packages (bundled PostgreSQL)..."
  npm install --prefix desktop --omit=dev --no-audit --no-fund
  log "Installing frontend packages (npm)..."
  # server-wrapper.js needs http-proxy before its own sync-deps step runs,
  # so a fresh checkout must have frontend/node_modules (same flags as the Dockerfile)
  npm install --prefix frontend --legacy-peer-deps --no-audit --no-fund
  log "Starting TT - Teaching Tools (first start builds the frontend, several minutes)..."
  sh ./start.sh
  exit 0
fi
set_env_var TT_MODE docker

# 6. Build & start the stack (first build downloads images / installs packages)
log "Building and starting TT - Teaching Tools (first run may take several minutes)..."
$DOCKER compose up -d --build

log "TT - Teaching Tools is running:"
echo "  Frontend  >  http://$HOST_IP:$APP_PORT"
echo "  API docs  >  http://localhost:$API_PORT/docs"
echo "  Postgres  >  127.0.0.1:$DB_PORT"
echo
echo "Stop with ./stop.sh"
[ "$NEEDS_RELOGIN" -eq 1 ] && warn "Log out and back in once so you can run docker / ./stop.sh without sudo."
exit 0
