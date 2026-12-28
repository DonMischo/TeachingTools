"""Gemeinsame Bausteine für Live-Räume im Speicher (Beitritt, Person, Verbindungen).

Ein Live-Raum lebt nur, solange jemand verbunden ist. Dieser Baustein nimmt den
Beitritt ab (Sitzung suchen, Person bestimmen, bei Fehler mit eigenem Code
schließen) und führt die Verbindungen je Person. Mehrere Tabs derselben Person
zählen als eine Person.
"""
import asyncio
import time
from collections import deque
from dataclasses import dataclass, field

from fastapi import WebSocket
from sqlalchemy.orm import Session

from .display_names import short_name
from .freigabe import darf_sitzung
from .models import Student, Teacher, ToolSession
from .ws_auth import ws_guest, ws_identity
from .ws_manager import SENDE_FRIST, reject


@dataclass
class Person:
    key: str  # "l<id>" Lehrkraft, "s<id>" Schüler·in, "g<id>" Gast
    name: str
    lehrkraft: bool


async def beitreten(websocket: WebSocket, code: str, tool_slug: str, db: Session) -> tuple[ToolSession, Person] | None:
    """Sitzung und Person bestimmen und die Verbindung annehmen.

    Bei Fehler wird mit 4004 (Sitzung unbekannt), 4001 (keine Anmeldung, kein
    gültiger Gast-Token) oder 4003 (Sitzung beendet) geschlossen; dann kommt None.
    """
    code = code.upper()
    sitzung = db.query(ToolSession).filter_by(code=code, tool_slug=tool_slug).first()
    if not sitzung:
        await reject(websocket, 4004)
        return None
    identity = ws_identity(websocket, db)
    guest = ws_guest(websocket, code, db) if not identity else None
    if not identity and not guest:
        await reject(websocket, 4001)
        return None
    if sitzung.status == "closed" and not identity:
        await reject(websocket, 4003)
        return None

    lehrkraft = False
    if identity and identity[0] == "teacher":
        teacher = db.get(Teacher, identity[1])
        lehrkraft = bool(teacher and (
            sitzung.created_by == teacher.id or teacher.role == "admin" or darf_sitzung(db, teacher, sitzung)
        ))
        key = f"l{identity[1]}"
        name = (" ".join(x for x in [f"{teacher.first_name[:1]}." if teacher.first_name else "", teacher.last_name] if x)
                if teacher else "Lehrkraft")
    elif identity:
        student = db.get(Student, identity[1])
        key, name = f"s{identity[1]}", short_name(student) if student else "?"
    else:
        key, name = f"g{guest.id}", guest.name

    await websocket.accept()
    return sitzung, Person(key, name, lehrkraft)


@dataclass
class Verbindungen:
    """key -> Sockets. Mehrere Tabs einer Person zählen als eine Person."""
    _sockets: dict = field(default_factory=dict)

    def dazu(self, key: str, ws: WebSocket) -> None:
        self._sockets.setdefault(key, []).append(ws)

    def weg(self, key: str, ws: WebSocket) -> bool:
        """True, wenn die Person danach keine Verbindung mehr hat."""
        sockets = self._sockets.get(key, [])
        if ws in sockets:
            sockets.remove(ws)
        if not sockets:
            self._sockets.pop(key, None)
            return True
        return False

    def keys(self) -> list[str]:
        return list(self._sockets)

    def leer(self) -> bool:
        return not self._sockets

    async def an(self, key: str, msg: dict) -> None:
        for ws in list(self._sockets.get(key, [])):
            try:
                await ws.send_json(msg)
            except Exception:
                pass

    async def an_alle(self, msg: dict) -> None:
        for key in self.keys():
            await self.an(key, msg)


def schicke_neues(raum, key: str, msg: dict) -> None:
    """Nur Neues, und je Person und Art höchstens eine Nachricht unterwegs: Ein hängendes Handy hält den Takt nicht auf.

    `raum` führt `verb`, `zuletzt` und `unterwegs`, beide mit (key, Art) als Schlüssel.
    """
    slot = (key, msg["typ"])
    if slot in raum.unterwegs or raum.zuletzt.get(slot) == msg:
        return
    raum.zuletzt[slot] = msg

    async def senden():
        try:
            await asyncio.wait_for(raum.verb.an(key, msg), SENDE_FRIST)
        except asyncio.TimeoutError:
            raum.zuletzt.pop(slot, None)
        finally:
            raum.unterwegs.pop(slot, None)

    raum.unterwegs[slot] = asyncio.create_task(senden())


def zu_schnell(takte: dict, key: str, hoechstens: int = 15, fenster: float = 1.0) -> bool:
    """Bremse je Person: mehr als `hoechstens` Nachrichten je Fenster werden übergangen."""
    jetzt, t = time.monotonic(), takte.setdefault(key, deque())
    while t and jetzt - t[0] >= fenster:
        t.popleft()
    if len(t) >= hoechstens:
        return True
    t.append(jetzt)
    return False
