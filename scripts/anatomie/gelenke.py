"""Anatomie, Blatt »Ellenbogen und Knie«: Knochen als drehbare Einzelbilder und die Mechanik der Gelenke.

Liest die Bilder aus `rendern.py` (ansichten-gelenke.json) und die Knochen selbst und schreibt eine Datei:
  bilder    je Knochengruppe Teilnummer und Helligkeit 0…15 je Bildpunkt (+16 = Schnittfläche), Mitte = Gelenkachse
  tibia     je 10° Beugung: Verschiebung [u, v] nach dem Drehen, damit der Spalt zum Oberschenkelknochen gleich bleibt
  patella   je 10° Beugung: Lage [u, v] der Mitte und Drehung in Grad, gehalten vom Kniescheibenband
Koordinaten in mm ab der Achse: u nach vorn (rechts im Bild), v nach unten. Rechte Körperseite, von rechts gesehen.

  python -I scripts/anatomie/gelenke.py --ein <Ordner von rendern.py> --obj <bp3d-partof> --aus <…/gelenk/bilder.json>
"""
import argparse, base64, json, math, sys, zlib
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from pixeln import abstimmen, helligkeit, leb128, lies_ids, zellen

HIER = Path(__file__).parent
WINKEL = range(0, 141, 10)
HOEHER = 8      # mm: Im Modell sitzt die Kniescheibe tief; so ist ihr Band etwa so lang wie sie selbst, wie es üblich ist
MITDREHEN = 0.65      # So viel dreht sich die Kniescheibe mit, wenn sich das Knie beugt


def netz(ordner, teil, seite="rechts"):
    tabelle = json.loads((HIER / "teile.json").read_text(encoding="utf-8"))
    datei = next(k for k, v in tabelle.items() if v and v["teil"] == teil and v.get("seite") == seite)
    pfad = next(Path(ordner).rglob(f"{datei}.obj"))
    return np.array([[float(x) for x in z.split()[1:4]] for z in pfad.read_text(encoding="latin-1").splitlines() if z.startswith("v ")])


def seitlich(p):
    """Seitenansicht: u = vorn, v = unten."""
    return np.stack([-p[:, 1], -p[:, 2]], 1)


def kreis(p):
    """Kreis durch Punkte (kleinste Quadrate): Mitte und Radius."""
    a = np.c_[2 * p, np.ones(len(p))]
    x, y, c = np.linalg.lstsq(a, (p ** 2).sum(1), rcond=None)[0]
    return np.array([x, y]), math.sqrt(c + x * x + y * y)


def huelle(p):
    """Konvexe Hülle, im Uhrzeigersinn auf dem Bildschirm (v nach unten)."""
    p = sorted(map(tuple, p))
    def halb(q):
        h = []
        for x in q:
            while len(h) > 1 and (h[-1][0] - h[-2][0]) * (x[1] - h[-2][1]) - (h[-1][1] - h[-2][1]) * (x[0] - h[-2][0]) <= 0:
                h.pop()
            h.append(x)
        return h[:-1]
    return np.array(halb(p) + halb(p[::-1]))


def drehen(p, grad):
    """Beugen: Das untere Ende geht nach hinten (−u)."""
    w = math.radians(grad)
    return p @ np.array([[math.cos(w), math.sin(w)], [-math.sin(w), math.cos(w)]])


def scheibe(p, von, bis):
    return seitlich(p[(p[:, 0] >= von) & (p[:, 0] <= bis)])


def abstand(a, b):
    return np.sqrt(((a[:, None] - b[None]) ** 2).sum(-1)).min()


def unterkante(p, tief):
    """Punkte der unteren Randlinie eines Rollhügels."""
    h = huelle(p)
    return h[h[:, 1] > h[:, 1].max() - tief]


def ellenbogen(obj):
    h = netz(obj, "humerus")
    unten = h[h[:, 2] < h[:, 2].min() + 30]
    x0, x1 = unten[:, 0].min(), unten[:, 0].max()
    # Rolle und Köpfchen liegen zwischen den Knorren; die Scheiben dort sind fast Kreise
    mitten = [kreis(unterkante(scheibe(unten, x, x + 4), 11)) for x in np.arange(x0 + 0.3 * (x1 - x0), x0 + 0.75 * (x1 - x0), 4)]
    return np.median([m for m, _ in mitten], 0), float(np.median([r for _, r in mitten]))


def knie(obj):
    femur, tibia, patella = (netz(obj, n) for n in ("femur", "tibia", "patella"))
    nah = femur[femur[:, 2] < femur[:, 2].min() + 70]
    # Achse: Mitte der hinteren Rundung beider Rollhügel
    achsen = []
    for von, bis in ((-104, -92), (-54, -42)):
        h = huelle(scheibe(nah, von, bis))
        grob = kreis(h[h[:, 1] > h[:, 1].max() - 25])[0]
        achsen.append(kreis(h[(h[:, 0] < grob[0]) & (h[:, 1] > grob[1] - 12)]))
    achse = np.mean([a for a, _ in achsen], 0)

    paare = []
    for von, bis in ((-100, -90), (-56, -46)):
        f, t = scheibe(nah, von, bis) - achse, scheibe(tibia[tibia[:, 2] > tibia[:, 2].max() - 25], von, bis) - achse
        paare.append((f, t, abstand(f, t)))
    versatz = []
    for w in WINKEL:
        laengs = drehen(np.array([[0.0, 1.0]]), w)[0]
        a, b = -15.0, 15.0
        for _ in range(24):       # Halbieren: so weit zurück, bis der engste Spalt wieder stimmt
            m = (a + b) / 2
            eng = min(abstand(f, drehen(t, w) + laengs * m) - s for f, t, s in paare)
            a, b = (m, b) if eng < 0 else (a, m)
        versatz.append((laengs * b).round(2).tolist())

    # Kniescheibe: berührt den Oberschenkelknochen und hängt am Band fester Länge am Schienbeinhöcker
    patella = patella + [0, 0, HOEHER]
    p = seitlich(patella) - achse
    mitte, pol = p.mean(0), p[p[:, 1].argmax()]
    vorn = tibia[np.abs(tibia[:, 2] - (tibia[:, 2].max() - 46)) < 3]
    hoecker = seitlich(vorn[[vorn[:, 1].argmin()]])[0] - achse
    band = float(np.linalg.norm(pol - hoecker))
    schritt = max(1, len(patella) // 300)
    px, pp = patella[::schritt, 0], p[::schritt] - mitte
    vor = nah[(nah[:, 0] > -112) & (nah[:, 0] < -50)]
    vor = vor[::max(1, len(vor) // 1500)]
    vx, vp = vor[:, 0], seitlich(vor) - achse

    def drehung(grad):
        c, s = math.cos(math.radians(grad)), math.sin(math.radians(grad))
        return np.array([[c, s], [-s, c]])

    def spalt(m, d):
        q = pp @ d + m
        return math.sqrt((((q[:, None] - vp[None]) ** 2).sum(-1) + (px[:, None] - vx[None]) ** 2).min())

    def halbiere(a, b, zu_klein, n):
        for _ in range(n):
            m = (a + b) / 2
            a, b = (m, b) if zu_klein(m) else (a, m)
        return b

    ruhe = spalt(mitte, np.eye(2))
    start = math.atan2(mitte[1], mitte[0])
    lagen = []
    for n, w in enumerate(WINKEL):
        d, ziel = drehung(MITDREHEN * w), drehen(hoecker[None], w)[0] + versatz[n]

        def lage(phi):
            strahl = np.array([math.cos(phi), math.sin(phi)])
            return strahl * halbiere(10, 60, lambda r: spalt(strahl * r, d) < ruhe, 9)
        phi = halbiere(start, start + 2.6, lambda f: np.linalg.norm((pol - mitte) @ d + lage(f) - ziel) > band, 9)
        lagen.append([*(lage(phi) if w else mitte), MITDREHEN * w])
    lagen = np.array(lagen)
    for _ in range(2):          # die Stützpunkte liegen grob, die Bahn ist glatt
        lagen[1:-1] = (lagen[:-2] + 2 * lagen[1:-1] + lagen[2:]) / 4
    lagen = np.round(lagen, 1).tolist()
    return achse, versatz, lagen, {"hoecker": hoecker.round(1).tolist(), "pol": pol.round(1).tolist(), "band": round(band, 1),
                                   "spalt": [round(float(s), 1) for *_, s in paare], "radius": [round(r, 1) for _, r in achsen]}


def bild(ein, name, a, achse):
    info = json.loads((ein / f"{name}.json").read_text(encoding="utf-8"))
    b, h, u, teile = info["breite"], info["hoehe"], info["ueber"], info["teile"]
    sub = zellen(lies_ids(ein / f"{name}.id.png", h, b, u, len(teile)), h, b, u)
    licht = zellen(np.asarray(Image.open(ein / f"{name}.licht.png"), np.float32) / 65535, h, b, u)
    ids = abstimmen(sub, len(teile))
    hell = helligkeit(ids, sub, licht, np.where(ids > 0, "knochen", ""), ["knochen"])
    flach = np.zeros(ids.shape, bool)
    if "schnitt" in a:      # genau in der Schnittebene: 100 mm vor der Kamera (rendern.py, `nah`)
        z = np.load(ein / f"{name}.tiefe.npy")
        k = z.shape[0] // h
        flach = (zellen(z, h, b, k) < 100.05).mean(-1) > 0.5
        if flach.sum() < 0.05 * (ids > 0).sum():      # Kniescheibe: ihr Netz ist offen, der Schnitt bekommt keine Fläche
            flach = ids > 0
    wert = np.round(hell * 15).astype(int) + 16 * flach
    f = ids.ravel()
    start = np.flatnonzero(np.r_[True, f[1:] != f[:-1]])
    laeufe = bytearray()
    for s, l in zip(start, np.diff(np.r_[start, f.size])):
        laeufe += leb128(int(f[s])) + leb128(int(l))
    mm, m = a["mmProPixel"], a["mitte"]
    return {"breite": b, "hoehe": h, "mm": mm,
            "ax": round(b / 2 + (achse[0] + m[1]) / mm, 2), "ay": round(h / 2 + (achse[1] + m[2]) / mm, 2),
            "teile": [t["teil"] for t in teile],
            "daten": base64.b64encode(zlib.compress(bytes(laeufe) + wert.ravel()[f > 0].astype(np.uint8).tobytes(), 9)).decode()}


def haupt():
    p = argparse.ArgumentParser()
    for n in ("ein", "obj", "aus"):
        p.add_argument("--" + n, required=True)
    arg = p.parse_args()
    achse_e, radius = ellenbogen(arg.obj)
    achse_k, tibia, patella, masse = knie(arg.obj)
    print("Ellenbogen", achse_e.round(1), "Radius", round(radius, 1), "\nKnie", achse_k.round(1), masse, "\nTibia", tibia, "\nPatella", patella)
    ansichten = json.loads((HIER / "ansichten-gelenke.json").read_text(encoding="utf-8"))
    bilder = {a["id"]: bild(Path(arg.ein), a["id"], a, achse_e if a["id"].startswith("arm") else achse_k) for a in ansichten}
    text = json.dumps({"bilder": bilder, "tibia": tibia, "patella": patella}, ensure_ascii=False, separators=(",", ":")) + "\n"
    Path(arg.aus).parent.mkdir(parents=True, exist_ok=True)
    Path(arg.aus).write_bytes(text.encode())
    print(f"{arg.aus}: {len(text)} Bytes")


if __name__ == "__main__":
    haupt()
