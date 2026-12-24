"""Anatomie: gemeinsames Lesen für puzzle.py und roentgen.py (Netze des Modells, fertige Bilder von pixeln.py)."""
import base64, zlib
from pathlib import Path

import numpy as np


def obj(pfad):
    """Punkte und Dreiecke einer OBJ-Datei; Vielecke werden als Fächer zerlegt, alles andere wird übergangen."""
    punkte, dreiecke = [], []
    for z in pfad.read_text(encoding="latin-1").splitlines():
        if z.startswith("v "):
            punkte.append([float(x) for x in z.split()[1:4]])
        elif z.startswith("f "):
            e = [int(x.split("/")[0]) for x in z.split()[1:]]
            dreiecke += [(e[0], e[i], e[i + 1]) for i in range(1, len(e) - 1)]
    d = np.array(dreiecke)
    return np.array(punkte), np.where(d < 0, d + len(punkte), d - 1)


def netze(ordner, tabelle):
    """Datei -> (Teil, Seite, Punkte, Dreiecke) für jede Datei der Tabelle; der erste Ordner gewinnt."""
    dateien = {d.stem: d for o in reversed(ordner) for d in Path(o).glob("*.obj")}
    return {k: (e["teil"], e.get("seite"), *obj(dateien[k])) for k, e in tabelle.items() if k in dateien}


def auspacken(bild):
    """Nummern und Tonstufen (+6 = Sehne) eines Bildes, wie `entpacke` in frontend/src/lib/anatomie/bild.ts."""
    roh = zlib.decompress(base64.b64decode(bild["daten"]))
    p = 0

    def zahl():
        nonlocal p
        n = stelle = 0
        while True:
            b = roh[p]
            p += 1
            n |= (b & 127) << stelle
            stelle += 7
            if not b & 128:
                return n

    ids = np.zeros(bild["breite"] * bild["hoehe"], np.int64)
    i = 0
    while i < ids.size:
        nr, laenge = zahl(), zahl()
        ids[i:i + laenge] = nr
        i += laenge
    ton = np.zeros(ids.size, np.int64)
    ton[ids > 0] = np.frombuffer(roh, np.uint8, offset=p)
    form = (bild["hoehe"], bild["breite"])
    return ids.reshape(form), ton.reshape(form)
