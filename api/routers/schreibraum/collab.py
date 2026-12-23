"""
Yjs CRDT WebSocket handler for Schreibraum.
Adapted from EtherStud4Kids — uses Hauspokal's AsyncSessionLocal.
"""
import logging
import time
from collections import defaultdict
from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
from pycrdt import Doc
from sqlalchemy import select, delete

from ...database import AsyncSessionLocal
from ...models import SchreibraumParticipant, SchreibraumActionLog, SchreibraumRoom, SchreibraumDocument

log = logging.getLogger(__name__)
router = APIRouter()

# In-memory Yjs state per room (room_code → Doc)
_docs: dict[str, Doc] = {}
# Active WebSocket connections per room
_clients: dict[str, set[WebSocket]] = defaultdict(set)
# participant_id → WebSocket (for kick)
_participant_ws: dict[str, WebSocket] = {}
# track whether startup purge has run
_purge_done = False

# Hoechstens so oft (Sekunden) schreibt das Tippen einer Person ins Protokoll.
EDIT_LOG_TAKT = 30

MSG_SYNC = 0
MSG_AWARENESS = 1
SYNC_STEP1 = 0
SYNC_STEP2 = 1
SYNC_UPDATE = 2


# ---------------------------------------------------------------------------
# Binary protocol helpers (Yjs variable-length encoding)
# ---------------------------------------------------------------------------

def _enc_varint(n: int) -> bytes:
    buf = bytearray()
    while True:
        b = n & 0x7F
        n >>= 7
        if n:
            b |= 0x80
        buf.append(b)
        if not n:
            break
    return bytes(buf)


def _dec_varint(data: bytes, pos: int) -> tuple[int, int]:
    result = shift = 0
    while True:
        b = data[pos]; pos += 1
        result |= (b & 0x7F) << shift
        if not (b & 0x80):
            return result, pos
        shift += 7


def _enc_varbytes(data: bytes) -> bytes:
    return _enc_varint(len(data)) + data


def _dec_varbytes(data: bytes, pos: int) -> tuple[bytes, int]:
    length, pos = _dec_varint(data, pos)
    return data[pos: pos + length], pos + length


def _sync1(sv: bytes) -> bytes:
    return bytes([MSG_SYNC, SYNC_STEP1]) + _enc_varbytes(sv)


def _sync2(update: bytes) -> bytes:
    return bytes([MSG_SYNC, SYNC_STEP2]) + _enc_varbytes(update)


def _update_msg(update: bytes) -> bytes:
    return bytes([MSG_SYNC, SYNC_UPDATE]) + _enc_varbytes(update)


# ---------------------------------------------------------------------------
# Broadcast + logging helpers
# ---------------------------------------------------------------------------

async def _broadcast(room_code: str, data: bytes, exclude: WebSocket | None = None) -> None:
    dead: set[WebSocket] = set()
    for client in list(_clients.get(room_code, set())):
        if client is exclude:
            continue
        try:
            await client.send_bytes(data)
        except Exception:
            dead.add(client)
    _clients[room_code] -= dead


async def _write_log(room_id: str, name: str, action: str, detail: str | None = None) -> None:
    try:
        async with AsyncSessionLocal() as db:
            db.add(SchreibraumActionLog(room_id=room_id, participant_name=name, action=action, detail=detail))
            await db.commit()
    except Exception as e:
        log.warning("Failed to write action log: %s", e)


async def _purge_old_logs() -> None:
    """Delete action log entries older than 7 days."""
    cutoff = datetime.now(timezone.utc) - timedelta(days=7)
    try:
        async with AsyncSessionLocal() as db:
            result = await db.execute(
                delete(SchreibraumActionLog).where(SchreibraumActionLog.ts < cutoff)
            )
            await db.commit()
            if result.rowcount:
                log.info("Purged %d action log entries older than 7 days", result.rowcount)
    except Exception as e:
        log.warning("Log purge failed: %s", e)


async def kick_ws(participant_id: str) -> None:
    """Called by the REST kick endpoint to close the participant's WS."""
    ws = _participant_ws.get(participant_id)
    if ws:
        try:
            await ws.close(code=4003)
        except Exception:
            pass


# ---------------------------------------------------------------------------
# WebSocket endpoint
# ---------------------------------------------------------------------------

@router.websocket("/api/schreibraum/ws/{room_code}")
async def collab_ws(ws: WebSocket, room_code: str, token: str = Query(...)):
    global _purge_done
    if not _purge_done:
        _purge_done = True
        await _purge_old_logs()

    log.info("WS connect: room=%s token=%.8s", room_code, token)
    await ws.accept()

    # Authenticate via session_token
    try:
        async with AsyncSessionLocal() as db:
            participant = (await db.execute(
                select(SchreibraumParticipant).join(SchreibraumRoom).where(
                    SchreibraumParticipant.session_token == token,
                    SchreibraumParticipant.is_kicked == False,
                    SchreibraumRoom.code == room_code,  # das Token gilt nur fuer seinen Raum
                )
            )).scalar_one_or_none()
    except Exception as e:
        log.error("DB auth error: %s", e)
        await ws.close(code=1011)
        return

    if not participant:
        log.warning("WS auth failed for token %.8s", token)
        await ws.close(code=4001)
        return

    room_id = participant.room_id
    participant_id = participant.id
    name = participant.name

    # Load or seed the in-memory Yjs doc
    if room_code not in _docs:
        doc = Doc()
        try:
            async with AsyncSessionLocal() as db:
                saved = (await db.execute(
                    select(SchreibraumDocument).where(SchreibraumDocument.room_id == room_id)
                )).scalar_one_or_none()
                if saved and saved.ydoc_state:
                    doc.apply_update(bytes(saved.ydoc_state))
                    log.info("Seeded doc from DB for room=%s", room_code)
        except Exception as e:
            # Nicht mit einem leeren Dokument weitermachen: es wuerde spaeter
            # ueber den gespeicherten Text geschrieben. Der Browser versucht es neu.
            log.error("Could not seed doc for room=%s: %s", room_code, e)
            await ws.close(code=1011)
            return
        # Waehrend des Ladens kann jemand anderes schneller gewesen sein.
        doc = _docs.setdefault(room_code, doc)
    else:
        doc = _docs[room_code]

    # Register connection
    _clients[room_code].add(ws)
    old_ws = _participant_ws.get(participant_id)
    if old_ws and old_ws is not ws:
        _clients[room_code].discard(old_ws)
        try:
            await old_ws.close(code=1001)
        except Exception:
            pass
    _participant_ws[participant_id] = ws
    await _write_log(room_id, name, "connect")

    # Send initial sync step 1
    try:
        await ws.send_bytes(_sync1(bytes(doc.get_state())))
    except Exception as e:
        log.error("Failed to send sync1: %s", e)
        await ws.close(code=1011)
        _clients[room_code].discard(ws)
        _participant_ws.pop(participant_id, None)
        return

    getippt, letzter_eintrag = 0, float("-inf")
    try:
        while True:
            data = await ws.receive_bytes()
            if not data:
                continue
            try:
                msg_type, pos = _dec_varint(data, 0)

                if msg_type == MSG_SYNC:
                    sync_type, pos = _dec_varint(data, pos)
                    payload, _ = _dec_varbytes(data, pos)

                    if sync_type == SYNC_STEP1:
                        update = bytes(doc.get_update(payload))
                        await ws.send_bytes(_sync2(update))

                    elif sync_type in (SYNC_STEP2, SYNC_UPDATE):
                        if payload:
                            doc.apply_update(payload)
                            # Log student edits; payload size gives rough edit magnitude
                            if not participant.is_teacher and sync_type == SYNC_UPDATE:
                                getippt += len(payload)
                                if time.monotonic() - letzter_eintrag >= EDIT_LOG_TAKT:
                                    await _write_log(room_id, name, "edit", f"{getippt}B")
                                    getippt, letzter_eintrag = 0, time.monotonic()
                        await _broadcast(room_code, _update_msg(payload), exclude=ws)

                elif msg_type == MSG_AWARENESS:
                    await _broadcast(room_code, data, exclude=ws)

            except Exception as e:
                log.error("Error processing message from %s: %s", name, e, exc_info=True)

    except WebSocketDisconnect:
        pass
    except Exception as e:
        log.error("Unexpected WS error for %s: %s", name, e, exc_info=True)
    finally:
        _clients[room_code].discard(ws)
        if _participant_ws.get(participant_id) is ws:  # nicht die neue Verbindung nach einem Neuladen
            del _participant_ws[participant_id]
        if getippt:
            await _write_log(room_id, name, "edit", f"{getippt}B")
        await _write_log(room_id, name, "disconnect")

        # When the last user leaves: delete temporary rooms, save permanent ones
        # and drop their document from memory
        if not _clients.get(room_code):
            try:
                async with AsyncSessionLocal() as db:
                    room = (await db.execute(
                        select(SchreibraumRoom).where(SchreibraumRoom.code == room_code)
                    )).scalar_one_or_none()
                    if room and not room.is_permanent:
                        await db.delete(room)
                        await db.commit()
                        _docs.pop(room_code, None)
                        log.info("Cleaned up temp room %s", room_code)
                    elif room:
                        saved = (await db.execute(
                            select(SchreibraumDocument).where(SchreibraumDocument.room_id == room_id)
                        )).scalar_one_or_none()
                        if saved:
                            if saved.ydoc_state:  # was per Knopf gespeichert wurde, bleibt drin
                                doc.apply_update(bytes(saved.ydoc_state))
                            saved.ydoc_state = bytes(doc.get_update())
                            await db.commit()
                            if not _clients.get(room_code):
                                _docs.pop(room_code, None)
            except Exception as e:
                log.warning("Could not clean up room %s: %s", room_code, e)


# ---------------------------------------------------------------------------
# Wortstaffel — turn management WebSocket
# ---------------------------------------------------------------------------

# room_code → current participant_id (or None)
_turn_state: dict[str, str | None] = {}
# room_code → {participant_id: ws}
_turn_clients: dict[str, dict[str, WebSocket]] = defaultdict(dict)
# room_code → [participant_id, ...] in join order (for "next" cycling)
_turn_order: dict[str, list[str]] = defaultdict(list)
# room_code → teacher ws
_turn_teacher: dict[str, WebSocket | None] = {}


async def _broadcast_turn(room_code: str, msg: dict) -> None:
    dead = []
    for pid, ws in list(_turn_clients.get(room_code, {}).items()):
        try:
            await ws.send_json(msg)
        except Exception:
            dead.append(pid)
    for pid in dead:
        _turn_clients[room_code].pop(pid, None)
    t = _turn_teacher.get(room_code)
    if t:
        try:
            await t.send_json(msg)
        except Exception:
            _turn_teacher[room_code] = None


@router.websocket("/api/schreibraum/ws/{room_code}/turns")
async def turns_ws(ws: WebSocket, room_code: str, token: str = Query(...)):
    await ws.accept()

    # Authenticate
    try:
        async with AsyncSessionLocal() as db:
            participant = (await db.execute(
                select(SchreibraumParticipant).join(SchreibraumRoom).where(
                    SchreibraumParticipant.session_token == token,
                    SchreibraumParticipant.is_kicked == False,
                    SchreibraumRoom.code == room_code,  # das Token gilt nur fuer seinen Raum
                )
            )).scalar_one_or_none()
    except Exception:
        await ws.close(code=1011)
        return

    if not participant:
        await ws.close(code=4001)
        return

    pid = participant.id
    is_teacher = participant.is_teacher
    name = participant.name

    if is_teacher:
        _turn_teacher[room_code] = ws
    else:
        _turn_clients[room_code][pid] = ws
        if pid not in _turn_order[room_code]:
            _turn_order[room_code].append(pid)

    # Send current state on connect
    current = _turn_state.get(room_code)
    await ws.send_json({
        "event": "state",
        "current_participant_id": current,
        "order": _turn_order.get(room_code, []),
    })

    try:
        while True:
            data = await ws.receive_json()
            action = data.get("action")

            if is_teacher:
                if action == "set_turn":
                    target_pid = data.get("participant_id")
                    _turn_state[room_code] = target_pid
                    await _broadcast_turn(room_code, {
                        "event": "turn_changed",
                        "participant_id": target_pid,
                    })

                elif action == "next_turn":
                    order = _turn_order.get(room_code, [])
                    if not order:
                        continue
                    current = _turn_state.get(room_code)
                    try:
                        idx = order.index(current) if current in order else -1
                    except ValueError:
                        idx = -1
                    next_pid = order[(idx + 1) % len(order)]
                    _turn_state[room_code] = next_pid
                    await _broadcast_turn(room_code, {
                        "event": "turn_changed",
                        "participant_id": next_pid,
                    })

                elif action == "clear_turn":
                    _turn_state[room_code] = None
                    await _broadcast_turn(room_code, {
                        "event": "turn_changed",
                        "participant_id": None,
                    })

    except WebSocketDisconnect:
        pass
    finally:
        if is_teacher:
            if _turn_teacher.get(room_code) is ws:
                _turn_teacher[room_code] = None
        elif _turn_clients.get(room_code, {}).get(pid) is ws:  # nicht nach einem Neuladen
            _turn_clients[room_code].pop(pid)
            order = _turn_order.get(room_code, [])
            if pid in order:
                order.remove(pid)
            # If it was their turn, clear it
            if _turn_state.get(room_code) == pid:
                _turn_state[room_code] = None
                await _broadcast_turn(room_code, {"event": "turn_changed", "participant_id": None})
