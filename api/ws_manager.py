"""
Shared in-memory WebSocket room manager for live-session tools
(Caputh, Bingo, Barometer, Exit Ticket, Auktion, ...).

A room is keyed by join code and holds any number of teacher sockets plus
students keyed by an arbitrary hashable id (student_id, participant_id,
card_id, house_id, ...). Optional per-student info dicts (name, avatar)
support player lobbies.

All send helpers swallow socket errors — a dead socket is cleaned up by the
router's disconnect handler, not mid-broadcast.

The module-level helpers at the bottom are the other half every tool handler
shares: `reject` to refuse a connection, `receive_json` / `release_db` to wait
on the socket without pinning a database connection.
"""
import asyncio
import json
import math

from fastapi import WebSocket
from sqlalchemy.orm import Session
from starlette.websockets import WebSocketState

from .code_bremse import merke_falschen_code


# So lange (Sekunden) wartet eine Nachricht an den Raum hoechstens auf Browser,
# die nichts mehr annehmen (zugeklapptes Tablet).
SENDE_FRIST = 3


class RoomManager:
    def __init__(self):
        self._teachers: dict[str, list[WebSocket]] = {}
        self._students: dict[str, dict] = {}   # code → {key: ws}
        self._info: dict[str, dict] = {}       # code → {key: info dict}
        self._schliesst: set[asyncio.Task] = set()

    # ── membership ──────────────────────────────────────────────────────
    def add_teacher(self, code: str, ws: WebSocket):
        self._teachers.setdefault(code, []).append(ws)

    def remove_teacher(self, code: str, ws: WebSocket):
        self._teachers[code] = [w for w in self._teachers.get(code, []) if w is not ws]

    def add_student(self, code: str, key, ws: WebSocket, info: dict | None = None):
        self._students.setdefault(code, {})[key] = ws
        if info is not None:
            self._info.setdefault(code, {})[key] = info

    def remove_student(self, code: str, key, ws: WebSocket | None):
        """Remove only while `ws` is still the socket registered under `key`.

        A reconnect registers the new socket under the same key. When the old
        socket's disconnect handler runs afterwards, it must not take the new
        one with it — the player would silently stop receiving broadcasts.
        `ws` is required on purpose, so no handler can forget it."""
        if self._students.get(code, {}).get(key) is not ws:
            return
        self._students.get(code, {}).pop(key, None)
        self._info.get(code, {}).pop(key, None)

    # ── queries ─────────────────────────────────────────────────────────
    def student_count(self, code: str) -> int:
        return len(self._students.get(code, {}))

    def student_keys(self, code: str) -> set:
        return set(self._students.get(code, {}).keys())

    def infos(self, code: str) -> list[dict]:
        return list(self._info.get(code, {}).values())

    def is_empty(self, code: str) -> bool:
        return not self._teachers.get(code) and not self._students.get(code)

    def drop_room(self, code: str):
        self._teachers.pop(code, None)
        self._students.pop(code, None)
        self._info.pop(code, None)

    def clear(self):
        """Drop all rooms (used by tests)."""
        self._teachers.clear()
        self._students.clear()
        self._info.clear()

    # ── sending ─────────────────────────────────────────────────────────
    async def _send(self, ws: WebSocket, msg: dict):
        await self._send_all([ws], msg)

    async def _send_all(self, sockets, msg: dict):
        """Der Reihe nach, mit einer gemeinsamen Frist. Wer bis dahin nichts
        annimmt, wird getrennt (der Browser verbindet sich selbst neu) und haelt
        die Klasse so hoechstens einmal auf.

        Mit Absicht kein gather(): an gesunde Verbindungen geht alles ohne
        Unterbrechung hinaus. Mit Tasks koennte mitten im Versand die naechste
        Nachricht eines Spielers bearbeitet werden, und damit rechnen die
        Werkzeuge nicht."""
        ende = asyncio.get_running_loop().time() + SENDE_FRIST
        for ws in list(sockets):
            try:
                async with asyncio.timeout_at(ende):
                    await ws.send_json(msg)
            except TimeoutError:
                task = asyncio.create_task(self._trenne(ws))
                self._schliesst.add(task)  # sonst raeumt Python die Task weg
                task.add_done_callback(self._schliesst.discard)
            except Exception:
                pass

    async def _trenne(self, ws: WebSocket):
        try:
            await ws.close(code=1013)
        except Exception:
            pass

    async def send_teachers(self, code: str, msg: dict):
        await self._send_all(self._teachers.get(code, []), msg)

    async def send_student(self, code: str, key, msg: dict):
        ws = self._students.get(code, {}).get(key)
        if ws:
            await self._send(ws, msg)

    async def broadcast_students(self, code: str, msg: dict):
        await self._send_all(self._students.get(code, {}).values(), msg)

    async def broadcast(self, code: str, msg: dict):
        """Send to all teachers and all students in the room."""
        await self._send_all([*self._teachers.get(code, []), *self._students.get(code, {}).values()], msg)

    async def close_student(self, code: str, key, close_code: int = 4000):
        """Close a student's socket and remove them from the room."""
        ws = self._students.get(code, {}).get(key)
        if ws:
            try:
                await ws.close(code=close_code)
            except Exception:
                pass
        self.remove_student(code, key, ws)


# ── shared handler helpers ──────────────────────────────────────────────

async def reject(ws: WebSocket, code: int) -> None:
    """Refuse a connection so that the browser really sees `code`.

    close() before accept() becomes an HTTP 403 on the handshake: the browser
    then reports 1006 and cannot tell "not found" (4004), "not allowed" (4003)
    or "guest token expired" (4001) from a dropped network — the page would
    keep reconnecting instead of saying why."""
    if code == 4004:
        merke_falschen_code(ws)
    if ws.client_state == WebSocketState.CONNECTING:
        await ws.accept()
    await ws.close(code=code)


def release_db(db: Session) -> None:
    """End the handler's transaction before it waits on the socket.

    A Session keeps its pooled connection checked out until the transaction
    ends, and each handler holds one Session for the socket's whole lifetime.
    Without this every connected player pins a connection (pool: 5 + 10
    overflow); the next DB call then blocks the event loop for the 30 s pool
    timeout, and the whole app hangs until it is restarted."""
    db.commit()


def _endliche_zahl(text: str) -> float | None:
    zahl = float(text)
    return zahl if math.isfinite(zahl) else None


async def receive_json(ws: WebSocket, db: Session):
    """`ws.receive_json()` without holding a database connection meanwhile.

    NaN and Infinity arrive as None: Python reads and writes them, browsers do
    not — passed on to the room, one such number would break it for everyone."""
    release_db(db)
    return json.loads(await ws.receive_text(), parse_float=_endliche_zahl, parse_constant=lambda _: None)
