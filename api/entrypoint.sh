#!/bin/sh
# No production deployment yet, so schema management is intentionally simple:
# Base.metadata.create_all() (in main.py's startup handler) creates any
# missing tables/columns for a fresh DB, and the raw-SQL list in
# _run_migrations() (also main.py) covers additive columns on tables that
# already exist from an older run. Invoked via `sh ./api/entrypoint.sh` so it
# works even when the bind-mounted ./api volume (dev mode) doesn't preserve
# the executable bit.
set -e
cd /workspace

# Die API laeuft nicht als root: wer eine Luecke in ihr findet, bekommt so keine
# Verwalterrechte im Container. Sie laeuft als Besitzer von data/ (unter Linux das
# Konto, dem der Projektordner gehoert) oder, wenn der root ist, als Nummer 1000.
# Vorher bekommt sie, was fruehere Starts dort als root angelegt haben.
if [ "$(id -u)" = 0 ]; then
    mkdir -p data
    NUTZER=$(stat -c %u data)
    [ "$NUTZER" != 0 ] || NUTZER=1000
    find data ! -uid "$NUTZER" ! -perm -o+w -exec chown -h "$NUTZER:$NUTZER" {} + \
        || echo "WARNUNG: data/ gehoert nicht ganz der API, Uploads koennen scheitern."
    # LibreOffice (PDF-Export) startet nur fuer einen eingetragenen Nutzer mit
    # beschreibbarem Zuhause; Python braucht einen Ort fuer .pyc-Dateien.
    export HOME=/tmp/tt-home PYTHONPYCACHEPREFIX=/tmp/tt-pyc
    mkdir -p "$HOME" "$PYTHONPYCACHEPREFIX"
    chown "$NUTZER:$NUTZER" "$HOME" "$PYTHONPYCACHEPREFIX"
    getent passwd "$NUTZER" >/dev/null || echo "tt:x:$NUTZER:$NUTZER::$HOME:/bin/sh" >> /etc/passwd
    exec setpriv --reuid="$NUTZER" --regid="$NUTZER" --clear-groups \
        --no-new-privs --inh-caps=-all --bounding-set=-all "$@"
fi
exec "$@"
