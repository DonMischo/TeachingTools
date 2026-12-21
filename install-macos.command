#!/bin/sh
# TT - Teaching Tools installer for macOS. Double-click in Finder (opens Terminal)
# or run `sh install-macos.command [--docker|--no-docker|--beamer]`.
#
# Installs what the chosen mode needs via Homebrew (installing Homebrew itself if
# missing), then hands over to install.sh, which writes .env with random keys
# and builds & starts TT:
#   Docker mode:    Docker Desktop (brew cask), waits until its engine is up.
#   Without Docker: Node.js 20+ and Python 3.11+ (brew), LibreOffice on request.
#   Beamer only:    like without Docker, but only on this Mac and without login.
set -eu

log()  { printf '\n\033[1;36m==>\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33mWARN:\033[0m %s\n' "$*"; }
err()  { printf '\033[1;31mERROR:\033[0m %s\n' "$*" >&2; }
ask()  { printf '%s ' "$1" > /dev/tty; read -r REPLY < /dev/tty || REPLY=""; }

cd "$(dirname "$0")"

if [ "$(uname -s)" != "Darwin" ]; then
  err "This script is for macOS. On Linux run: sh install.sh"
  exit 1
fi
if [ "$(id -u)" -eq 0 ]; then
  err "Run this as your normal user, not with sudo (Homebrew and PostgreSQL refuse root)."
  exit 1
fi

MODE=""
BEAMER=""
for arg in "$@"; do
  case "$arg" in
    --docker) MODE=docker ;;
    --no-docker) MODE=native ;;
    --beamer) MODE=native; BEAMER=1 ;;
    *) err "Unknown option: $arg (--docker, --no-docker or --beamer)"; exit 1 ;;
  esac
done

# Personal install for the projector/smartboard: no login, not reachable from
# other devices. Implies the install without Docker.
if [ -z "$MODE" ]; then
  echo
  echo "Use TT only on this Mac, for the projector or smartboard?"
  echo "  No login, students cannot join from their own devices."
  ask "Beamer only? [y/N]"
  case "$REPLY" in [yYjJ]*) MODE=native; BEAMER=1 ;; esac
fi

# Homebrew lives in /opt/homebrew (Apple Silicon) or /usr/local (Intel). A
# double-clicked .command gets a login shell, but brew may not be on its PATH yet.
load_brew() {
  for b in /opt/homebrew/bin/brew /usr/local/bin/brew; do
    [ -x "$b" ] && { eval "$("$b" shellenv)"; return 0; }
  done
  command -v brew >/dev/null 2>&1
}

ensure_brew() {
  load_brew && return 0
  log "Homebrew not found. It installs the tools TT needs (https://brew.sh)."
  ask "Install Homebrew now? It asks for your Mac password. [Y/n]"
  case "$REPLY" in [nN]*) err "Without Homebrew, install the tools by hand and run: sh install.sh"; exit 1 ;; esac
  /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
  load_brew || { err "Homebrew not found after install. Open a new Terminal and re-run."; exit 1; }
}

# major.minor of a version string >= $2.$3 ?
version_ge() {
  maj=$(echo "$1" | sed -n 's/^[^0-9]*\([0-9]*\)\.\([0-9]*\).*/\1/p')
  min=$(echo "$1" | sed -n 's/^[^0-9]*\([0-9]*\)\.\([0-9]*\).*/\2/p')
  [ -n "$maj" ] && { [ "$maj" -gt "$2" ] || { [ "$maj" -eq "$2" ] && [ "$min" -ge "$3" ]; }; }
}

# --- Docker or not? Docker already installed means Docker mode. ---
if [ -z "$MODE" ]; then
  if command -v docker >/dev/null 2>&1 || [ -d /Applications/Docker.app ]; then
    MODE=docker
  else
    echo
    echo "Docker is not installed. How should TT - Teaching Tools run?"
    echo "  [1] With Docker Desktop (like the school server; ~2 GB, Docker's license applies)"
    echo "  [2] Without Docker (Node.js + Python + bundled PostgreSQL, lighter)"
    ask "Choice [2]:"
    [ "$REPLY" = "1" ] && MODE=docker || MODE=native
  fi
fi

if [ "$MODE" = "docker" ]; then
  if ! command -v docker >/dev/null 2>&1 && [ ! -d /Applications/Docker.app ]; then
    ensure_brew
    log "Installing Docker Desktop (downloads ~600 MB)..."
    brew install --cask docker-desktop || brew install --cask docker
  fi
  # Docker Desktop puts its CLI here; not on PATH until a new shell
  [ -x /usr/local/bin/docker ] || PATH="$PATH:/Applications/Docker.app/Contents/Resources/bin"
  export PATH
  if ! docker info >/dev/null 2>&1; then
    log "Starting Docker Desktop. On first start, accept its terms in the Docker window."
    open -a Docker
    tries=0
    until docker info >/dev/null 2>&1; do
      sleep 5; tries=$((tries + 1))
      [ $((tries % 12)) -eq 0 ] && echo "  Still waiting for Docker... ($((tries / 12)) min)"
      if [ $tries -ge 120 ]; then
        err "Docker did not start within 10 minutes. Start Docker Desktop, then re-run this script."
        exit 1
      fi
    done
  fi
  log "Docker is ready: $(docker --version)"
  exec sh ./install.sh
fi

# --- Without Docker ---
if ! command -v node >/dev/null 2>&1 || ! version_ge "$(node --version)" 20 0 \
   || ! command -v python3 >/dev/null 2>&1 || ! version_ge "$(python3 --version 2>&1)" 3 11; then
  ensure_brew
fi
if ! command -v node >/dev/null 2>&1 || ! version_ge "$(node --version)" 20 0; then
  log "Installing Node.js..."
  brew install node
fi
# macOS ships python3 3.9 (Command Line Tools); brew's python3 comes first on PATH
if ! command -v python3 >/dev/null 2>&1 || ! version_ge "$(python3 --version 2>&1)" 3 11; then
  log "Installing Python..."
  brew install python
  hash -r 2>/dev/null || true
fi
# LibreOffice turns exports into PDF/ODT; desktop/stack.js finds it in /Applications
if [ ! -d /Applications/LibreOffice.app ] && ! command -v soffice >/dev/null 2>&1; then
  ask "LibreOffice not found - PDF/ODT exports need it. Install it now (~300 MB)? [y/N]"
  case "$REPLY" in
    [yYjJ]*) load_brew || ensure_brew; brew install --cask libreoffice ;;
    *) warn "Without LibreOffice, PDF/ODT exports are missing. Later: brew install --cask libreoffice" ;;
  esac
fi
if [ -n "$BEAMER" ]; then exec sh ./install.sh --beamer; fi
exec sh ./install.sh --no-docker
