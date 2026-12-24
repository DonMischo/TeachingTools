"""Anatomie, Blatt »Skelett zusammensetzen«: jeder Knochen als eigenes, vollständiges Bild, Punkt auf Punkt zum fertigen Bild.

  ansichten   schreibt für rendern.py je Stück einen passenden Ausschnitt mit der Kamera des fertigen Bildes
  packen      schneidet die Ausgabe von pixeln.py zu und schreibt je Bausatz eine Datei

  python -I scripts/anatomie/puzzle.py ansichten --obj <bp3d-partof> --obj <bp3d-zaehne> --aus <Ordner>
  python -I scripts/anatomie/puzzle.py packen --ein <Bilder von pixeln.py> --brett <…/skelett/bilder> --aus <…/puzzle/bilder>
"""
import argparse, json, math, sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from bildlesen import auspacken, netze
from pixeln import packen

HIER = Path(__file__).parent
SEITEN = ("links", "rechts")
# Kamera -> (rechts im Bild, Bildoben); wie SEITEN in rendern.py
ACHSEN = {"vorn": ((1, 0, 0), (0, 0, 1)), "links": ((0, 1, 0), (0, 0, 1)), "oben": ((-1, 0, 0), (0, -1, 0))}
SCHEIBE = {"discus-hals": "discus-intervertebralis", "discus-brust": "discus-intervertebralis", "discus-lende": "discus-intervertebralis"}

lies = lambda p: json.loads(Path(p).read_text(encoding="utf-8"))
GRUPPEN = lies(HIER / "gruppen.json")
UNTEN = [z for z in GRUPPEN["zaehne"] if z.endswith("inferior")]
OBEN = [z for z in GRUPPEN["zaehne"] if z.endswith("superior")]
wirbel = lambda buchstabe, zahl: [f"vertebra-{buchstabe}{n}" for n in range(1, zahl + 1)]
glieder = lambda wo, n: [f"phalanx-{g}-{wo}-{n}" for g in ("proximalis", "media", "distalis") if not (g == "media" and n == 1)]
HANDWURZEL = ["os-trapezoideum", "os-capitatum", "os-hamatum", "os-lunatum", "os-scaphoideum", "os-triquetrum", "os-trapezium", "os-pisiforme"]
FUSSWURZEL = ["calcaneus", "talus", "os-cuboideum", "os-cuneiforme-laterale", "os-cuneiforme-intermedium", "os-cuneiforme-mediale", "os-naviculare"]
finger = {f"finger-{n}": glieder("manus", n) for n in range(1, 6)}
zehen = {f"zehe-{n}": glieder("pedis", n) for n in range(1, 6)}
hand = HANDWURZEL + [f"os-metacarpale-{n}" for n in range(1, 6)] + sum(finger.values(), [])
fuss = FUSSWURZEL + [f"os-metatarsale-{n}" for n in range(1, 6)] + sum(zehen.values(), [])

# Bausatz -> Stücke von hinten nach vorn; "beide" = links und rechts je ein Stück, sonst feste Seite oder None.
# Das Zungenbein fehlt: Von vorn verdeckt es der Unterkiefer ganz.
BAUSAETZE = {
    "skelett-vorn": {
        "scapula": (["scapula"], "beide"), "costae": ([f"costa-{n}" for n in range(1, 13)] + ["cartilago-costalis"], "beide"),
        "vertebrae-cervicales": (wirbel("c", 7) + ["discus-hals"], None), "vertebrae-thoracicae": (wirbel("t", 12) + ["discus-brust"], None),
        "vertebrae-lumbales": (wirbel("l", 5) + ["discus-lende"], None), "os-sacrum": (["os-sacrum", "os-coccygis"], None),
        "sternum": (["sternum"], None), "clavicula": (["clavicula"], "beide"),
        "cranium": ([t for t in GRUPPEN["schaedel"] if t != "mandibula"] + OBEN, None), "mandibula": (["mandibula"] + UNTEN, None),
        "femur": (["femur"], "beide"), "os-coxae": (["os-coxae"], "beide"), "fibula": (["fibula"], "beide"), "tibia": (["tibia"], "beide"),
        "patella": (["patella"], "beide"), "pes": (fuss, "beide"), "humerus": (["humerus"], "beide"), "ulna": (["ulna"], "beide"),
        "radius": (["radius"], "beide"), "manus": (hand, "beide"),
    },
    "hand-innen": {t: ([t], "links") for t in HANDWURZEL + [f"os-metacarpale-{n}" for n in range(1, 6)]} | {k: (v, "links") for k, v in finger.items()},
    "fuss-oben": {t: ([t], "links") for t in FUSSWURZEL + [f"os-metatarsale-{n}" for n in range(1, 6)]} | {k: (v, "links") for k, v in zehen.items()},
    "schaedel-seite": {
        "os-sphenoidale": (["os-sphenoidale"], None), "os-occipitale": (["os-occipitale"], None), "os-parietale": (["os-parietale"], "links"),
        "os-frontale": (["os-frontale"], None), "os-temporale": (["os-temporale"], "links"), "os-nasale": (["os-nasale"], "links"),
        "maxilla": (["maxilla"] + OBEN, "links"), "os-zygomaticum": (["os-zygomaticum"], "links"), "mandibula": (["mandibula"] + UNTEN, None),
    },
}


def stuecke(bausatz):
    for name, (teile, seite) in BAUSAETZE[bausatz].items():
        for s in SEITEN if seite == "beide" else (seite,):
            yield f"{name}-{s}" if seite == "beide" else name, teile, s


def drehung(grad):
    x, y, z = (math.radians(w) for w in grad)
    rx = np.array([[1, 0, 0], [0, math.cos(x), -math.sin(x)], [0, math.sin(x), math.cos(x)]])
    ry = np.array([[math.cos(y), 0, math.sin(y)], [0, 1, 0], [-math.sin(y), 0, math.cos(y)]])
    rz = np.array([[math.cos(z), -math.sin(z), 0], [math.sin(z), math.cos(z), 0], [0, 0, 1]])
    return rz @ ry @ rx


def ansichten(a):
    tabelle = {k: v for k, v in lies(HIER / "teile.json").items() if v}
    netz = netze(a.obj, tabelle)
    # Bandscheiben nach Abschnitt: rendern.py bekommt eine zweite Tabelle, die nur ihre Namen ändert
    mitte_z = lambda teil: next(p[:, 2].mean() for t, _, p, _ in netz.values() if t == teil)
    hals, brust = (mitte_z("vertebra-c7") + mitte_z("vertebra-t1")) / 2 - 3, (mitte_z("vertebra-t12") + mitte_z("vertebra-l1")) / 2 - 3
    scheiben = {}
    for datei, (teil, seite, p, _) in netz.items():
        if teil == "discus-intervertebralis":
            z = p[:, 2].mean()
            scheiben[datei] = {**tabelle[datei], "teil": "discus-hals" if z > hals else "discus-brust" if z > brust else "discus-lende"}
            netz[datei] = (scheiben[datei]["teil"], seite, p, None)
    bretter = {b["id"]: b for b in lies(HIER / "ansichten.json")}
    aus = []
    for name in BAUSAETZE:
        b = bretter[name]
        rechts, oben = (np.array(v, float) for v in ACHSEN[b["richtung"]])
        blick = np.cross(oben, rechts)
        achsen = np.array([rechts, oben, blick])
        dreh = drehung(b.get("drehung", (0, 0, 0)))
        im_bild = lambda t, s, auswahl, seite: (auswahl == "alle" or t in auswahl) and (not seite or s in (seite, None))
        roh = np.concatenate([p for t, s, p, _ in netz.values() if b["teile"] == "alle" or im_bild(t, s, b["teile"], b["seite"])])
        # dieselbe Rechnung wie in rendern.py: um die eigene Mitte drehen, dann die Hülle einpassen
        m0 = (roh.min(0) + roh.max(0)) / 2
        proj = (roh - m0) @ dreh.T @ achsen.T
        lo, hi = proj.min(0), proj.max(0)
        mm = max((hi[0] - lo[0]) / (b["breite"] - 2 * b["rand"]), (hi[1] - lo[1]) / (b["hoehe"] - 2 * b["rand"]))
        null = achsen @ dreh @ m0 + (lo + hi) / 2
        for stueck, teile, seite in stuecke(name):
            p = np.concatenate([p for t, s, p, _ in netz.values() if im_bild(t, s, teile, seite)])
            q = (p @ dreh.T @ achsen.T - null)[:, :2] / mm
            von, bis = np.floor(q.min(0)).astype(int) - 3, np.ceil(q.max(0)).astype(int) + 3
            bis += (bis - von) % 2                     # gerade Maße: die Bildmitte liegt auf dem Pixelraster des Bretts
            halb = (bis - von) // 2
            ziel = null + np.array([*((von + halb) * mm), 0])
            aus.append({
                "id": f"{name}.{stueck}", "richtung": b["richtung"], "teile": teile, "seite": seite,
                "mitte": ((achsen @ dreh).T @ ziel).tolist(), "mmProPixel": mm,
                "breite": int(2 * halb[0]), "hoehe": int(2 * halb[1]), **({"drehung": b["drehung"]} if "drehung" in b else {}),
                "platz": [int(b["breite"] // 2 + von[0]), int(b["hoehe"] // 2 - bis[1])],
            })
    a.aus.mkdir(parents=True, exist_ok=True)
    (a.aus / "ansichten-puzzle.json").write_text(json.dumps(aus, ensure_ascii=False), encoding="utf-8")
    (a.aus / "teile-puzzle.json").write_text(json.dumps(scheiben, ensure_ascii=False), encoding="utf-8")
    print(len(aus), "Stücke,", len(scheiben), "Bandscheiben")


def zusammen(a):
    plan = {x["id"]: x for x in lies(a.ein / "ansichten-puzzle.json")}
    a.aus.mkdir(parents=True, exist_ok=True)
    for name in BAUSAETZE:
        brett = lies(a.brett / f"{name}.json")
        b_ids, b_ton = auspacken(brett)
        fertig, belegt = [], np.zeros(b_ids.shape, bool)
        for stueck, teile, seite in stuecke(name):
            eigene = [SCHEIBE.get(t, t) for t in teile]
            bild = lies(a.ein / f"{name}.{stueck}.json")
            ids, ton = auspacken(bild)
            liste = [{**t, "teil": SCHEIBE.get(t["teil"], t["teil"]), "seite": t.get("seite"), "gewebe": g} for t, g in zip(bild["teile"], bild["gewebe"])]
            x, y = plan[f"{name}.{stueck}"]["platz"]
            h, b = ids.shape
            # Was im fertigen Bild vom Stück zu sehen ist, gehört auch zum Stück (Randpunkte können um 1 abweichen)
            aussen = np.zeros(b_ids.shape, bool)
            aussen[y:y + h, x:x + b] = True
            fehlt = 0
            for n, t in enumerate(brett["teile"], 1):
                if t["teil"] not in eigene or (seite and t.get("seite") not in (seite, None)):
                    continue
                ort = [i for i, e in enumerate(liste, 1) if e["teil"] == t["teil"] and e["seite"] == t.get("seite")]
                da = (b_ids == n) & aussen
                neu = da[y:y + h, x:x + b] & (ids == 0)
                if not neu.any():
                    continue
                if t["teil"] == "discus-intervertebralis" and not ort:
                    continue
                if t["teil"] == "discus-intervertebralis":    # nur Scheiben neben den eigenen Wirbeln
                    zeilen = np.flatnonzero((ids > 0).any(1))
                    neu[:zeilen[0]] = neu[zeilen[-1] + 1:] = False
                if not ort:
                    liste.append({"teil": t["teil"], "seite": t.get("seite"), "gewebe": brett["gewebe"][n - 1]})
                    ort = [len(liste)]
                ids[neu], ton[neu] = ort[0], b_ton[y:y + h, x:x + b][neu]
                fehlt += int(neu.sum())
            zeilen, spalten = np.flatnonzero((ids > 0).any(1)), np.flatnonzero((ids > 0).any(0))
            s = (slice(zeilen[0], zeilen[-1] + 1), slice(spalten[0], spalten[-1] + 1))
            ids, ton = ids[s], ton[s]
            x, y = x + int(spalten[0]), y + int(zeilen[0])
            belegt[y:y + ids.shape[0], x:x + ids.shape[1]] |= ids > 0
            fertig.append({"id": stueck, "x": x, "y": y, **packen(ids, ton % 6, ton >= 6, liste)})
            print(f"{name}.{stueck}: {ids.shape[1]} × {ids.shape[0]} bei {x}, {y}, {int((ids > 0).sum())} Punkte, {fehlt} vom Brett ergänzt")
        offen = {brett["teile"][n - 1]["teil"] for n in np.unique(b_ids[(b_ids > 0) & ~belegt])}
        ziel = a.aus / f"{name}.json"
        ziel.write_bytes((json.dumps(fertig, ensure_ascii=False, separators=(",", ":")) + "\n").encode())
        print(f"== {name}: {len(fertig)} Stücke, {ziel.stat().st_size} Bytes, unbedeckt: {int(((b_ids > 0) & ~belegt).sum())} {sorted(offen)}")


p = argparse.ArgumentParser()
p.add_argument("was", choices=("ansichten", "packen"))
p.add_argument("--obj", action="append", type=Path)
for n in ("ein", "brett", "aus"):
    p.add_argument("--" + n, type=Path)
arg = p.parse_args()
(ansichten if arg.was == "ansichten" else zusammen)(arg)
