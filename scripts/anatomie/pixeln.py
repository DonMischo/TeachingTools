"""Anatomie, Stufe 2: aus ID-Bild, Lichtbild und Tiefenkarte Pixelkunst machen.

Ausgabe je Ansicht: eine kleine JSON (Lauflängen der Nummern, Tonstufen 0…5) und PNG-Vorschauen.
Gleiche Eingabe gibt byte-gleiche Ausgabe. Aufruf siehe README.md.
"""
import argparse, base64, json
from pathlib import Path

import numpy as np
from PIL import Image

HINTERGRUND = 0.60   # Hintergrund gewinnt eine Zelle erst darüber
KLEIN_ANTEIL = 0.35  # so viel reicht einem kleinen Teil gegen ein großes
KLEIN_PIXEL = 150
PERZENTILE = (3, 97)
GAMMA = 1.35         # > 1 dunkelt die Mitteltöne ab
SCHAERFE_SIGMA = 1.8 # Unscharfmaske, Radius etwa 3,5 Zellen
SCHAERFE = 0.6
RASTER = 0.11        # halbe Breite des Schachbretts zwischen zwei Tönen, in Tonstufen
KANTE_MM = 6.0       # Tiefensprung innerhalb eines Teils
VIER = ((0, 1), (1, 0), (0, -1), (-1, 0))
ACHT = VIER + ((1, 1), (1, -1), (-1, 1), (-1, -1))


def schieb(a, dy, dx, fuell=0):
    """Ergebnis[y, x] = a[y + dy, x + dx], außerhalb = fuell."""
    r = np.full_like(a, fuell)
    h, b = a.shape
    r[max(-dy, 0):h - max(dy, 0), max(-dx, 0):b - max(dx, 0)] = a[max(dy, 0):h - max(-dy, 0), max(dx, 0):b - max(-dx, 0)]
    return r


def zellen(a, h, b, u):
    return a.reshape(h, u, b, u).swapaxes(1, 2).reshape(h, b, u * u)


def lies_ids(pfad, h, b, u, n):
    bild = np.asarray(Image.open(pfad).convert("RGBA"), np.int32)
    assert bild.shape[:2] == (h * u, b * u), f"{pfad}: falsche Größe"
    deckt = bild[..., 3] >= 128
    stufe = (bild[..., :3] + 8) // 17
    daneben = (np.abs(bild[..., :3] - stufe * 17) > 3).any(-1) & deckt
    ids = np.where(deckt, stufe[..., 0] + 16 * stufe[..., 1] + 256 * stufe[..., 2], 0)
    # Workbench setzt an Kanten vereinzelt Mischfarben; bei ueber² Punkten je Pixel zählen sie nicht
    schlecht = daneben | (ids > n)
    assert schlecht.mean() < 1e-4, f"{pfad}: {int(schlecht.sum())} Punkte mit Mischfarbe (Glättung oder Farbraum falsch)"
    return np.where(schlecht, 0, ids)


def abstimmen(sub, n):
    """Nummer je Zelle: Mehrheit, mit Vorrang für kleine Teile, ohne Einzelpixel."""
    h, b, u2 = sub.shape
    flach = sub.reshape(h * b, u2) + (np.arange(h * b) * (n + 1))[:, None]
    anteil = np.bincount(flach.ravel(), minlength=h * b * (n + 1)).reshape(h, b, n + 1).astype(np.float32) / u2
    teil = anteil[..., 1:]
    ids = np.where(anteil[..., 0] > HINTERGRUND, 0, teil.argmax(-1) + 1)
    klein = np.bincount(ids.ravel(), minlength=n + 1) < KLEIN_PIXEL
    klein[0] = False
    vorrang = np.where((teil >= KLEIN_ANTEIL) & klein[1:], teil, 0)
    ids = np.where((vorrang.max(-1) > 0) & (ids > 0) & ~klein[ids], vorrang.argmax(-1) + 1, ids)
    # ein sichtbares Teil darf nicht ganz verschwinden
    for i in range(1, n + 1):
        if not (ids == i).any() and anteil[..., i].max() >= 0.15:
            ids[np.unravel_index(anteil[..., i].argmax(), ids.shape)] = i
    # einzelne Pixel ohne Nachbarn derselben Nummer entfernen
    nachbarn = np.stack([schieb(ids, *d) for d in ACHT])
    allein = (ids > 0) & ~(nachbarn == ids).any(0)
    rest = np.bincount(ids[~allein], minlength=n + 1)
    for y, x in zip(*np.nonzero(allein & (rest[ids] > 0))):
        ids[y, x] = np.bincount(nachbarn[:, y, x], minlength=n + 1).argmax()
    return ids


def weich(a, maske, sigma):
    """Gaußfilter nur über Punkte der Maske (normierte Faltung)."""
    r = int(3 * sigma + 0.5)
    kern = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    def falten(x):
        for achse in (0, 1):
            x = np.apply_along_axis(lambda z: np.convolve(np.pad(z, r), kern, "valid"), achse, x)
        return x
    return falten(a * maske) / np.maximum(falten(maske.astype(float)), 1e-9)


def helligkeit(ids, sub, licht, gewebe):
    passt = sub == ids[..., None]
    anzahl = passt.sum(-1)
    belegt = sub > 0
    ersatz = (licht * belegt).sum(-1) / np.maximum(belegt.sum(-1), 1)
    roh = np.where(anzahl > 0, (licht * passt).sum(-1) / np.maximum(anzahl, 1), ersatz)
    v = np.zeros(ids.shape)
    art = np.array([""] + gewebe)[ids]
    for g in sorted(set(gewebe)):
        m = art == g
        if m.any():
            lo, hi = np.percentile(roh[m], PERZENTILE)
            v[m] = np.clip((roh[m] - lo) / max(hi - lo, 1e-6), 0, 1) ** GAMMA
    sil = ids > 0
    return np.clip(v + SCHAERFE * (v - weich(v, sil, SCHAERFE_SIGMA)), 0, 1) * sil


def tonen(v, ids):
    h, b = ids.shape
    raster = np.where(np.indices((h, b)).sum(0) % 2, RASTER, -RASTER)   # Streifen entlang der Tongrenze
    ton = np.where(ids > 0, np.clip(np.floor(1 + v * 5 + raster), 1, 5), 0).astype(np.int32)
    # Schachbrett ab 3 × 3 ist gewollte Rasterung und bleibt stehen
    brett = np.zeros(ids.shape, bool)
    for y in range(h - 2):
        for x in range(b - 2):
            f = ton[y:y + 3, x:x + 3]
            p, q = f[0, 0], f[0, 1]
            if p != q and p and q and (f == np.where(np.indices((3, 3)).sum(0) % 2, q, p)).all():
                brett[y:y + 3, x:x + 3] = True
    for _ in range(2):
        gleich = np.stack([schieb(ids, *d) == ids for d in VIER])
        werte = np.stack([schieb(ton, *d) for d in VIER])
        einzeln = (ids > 0) & ~brett & (gleich.sum(0) >= 2) & ~((werte == ton) & gleich).any(0)
        if not einzeln.any():
            break
        median = np.nanmedian(np.where(gleich, werte, np.nan)[:, einzeln], axis=0)
        ton[einzeln] = np.floor(median + 0.5).astype(np.int32)
    return ton


def im_block(ids, k):
    """Punkte, die in einem k × k Block derselben Nummer liegen (also auch schräg mindestens k breit)."""
    ecke = ids > 0
    for y in range(k):
        for x in range(k):
            ecke &= schieb(ids, y, x) == ids
    r = np.zeros_like(ecke)
    for y in range(k):
        for x in range(k):
            r |= schieb(ecke, -y, -x, False)
    return r


def tiefe_je_zelle(ids, d, treffer):
    """Mittlere Tiefe der Treffer des eigenen Teils, ersatzweise aller Treffer der Zelle."""
    h, b = ids.shape
    d, treffer = zellen(d, h, b, 2), zellen(treffer, h, b, 2)
    mittel = lambda m: np.where(m.any(-1), np.where(m, d, 0).sum(-1) / np.maximum(m.sum(-1), 1), np.inf)
    eigen = mittel(treffer == ids[..., None])
    return np.where(np.isfinite(eigen), eigen, mittel(treffer > 0))


def umrisse(ids, ton, z, kante):
    # Berühren sich zwei Teile fast, entscheidet ihre mittlere Tiefe: so bleibt die Fuge auf einer Seite
    rang = np.zeros(ids.max() + 1)
    for i in np.unique(ids[ids > 0]):
        werte = z[(ids == i) & np.isfinite(z)]
        rang[i] = werte.mean() if werte.size else 0
    mittel = rang[ids]
    duenn = (ids > 0) & ~im_block(ids, 3)          # schmaler als 3 px: kein Umriss
    for i in np.unique(ids[duenn]):
        if duenn[ids == i].mean() > 0.5:           # überwiegend dünn: das ganze Teil bleibt ohne
            duenn |= ids == i
    schmal = (ids > 0) & ~im_block(ids, 4)         # 3 px: Umriss nur auf der Schattenseite (unten, rechts)
    aussen = np.zeros(ids.shape, bool)
    innen = np.zeros(ids.shape, bool)
    links_oben = np.zeros(ids.shape, bool)
    for dy, dx in VIER:
        andere = schieb(ids, dy, dx)
        zn = schieb(z, dy, dx, np.inf)
        fremd = (ids > 0) & (andere != ids)
        mn = schieb(mittel, dy, dx)
        with np.errstate(invalid="ignore"):
            nah = np.abs(z - zn) <= kante
        weiter = np.where(nah, (mittel > mn) | ((mittel == mn) & (ids > andere)), z > zn)
        hinten = fremd & ((andere == 0) | weiter)
        if (dy, dx) in ((-1, 0), (0, -1)):
            hinten &= ~schmal
        aussen |= hinten
        with np.errstate(invalid="ignore"):
            innen |= (ids > 0) & (andere == ids) & (z - zn > kante)
        if (dy, dx) in ((-1, 0), (0, -1)):
            links_oben |= hinten
    aussen &= ~duenn
    ton = np.where(innen & ~duenn, np.minimum(ton, 1), ton)
    ton[aussen] = 0
    # Lichtkante rechts unterhalb eines nach links oben gerichteten Umrisses
    licht = schieb(aussen & links_oben, -1, -1, False) & (schieb(ids, -1, -1) == ids) & (ton > 0) & ~(innen & ~duenn)
    return np.where(licht, np.minimum(ton + 1, 5), ton)


def korrigieren(ids, ton, teile, liste):
    """Handkorrekturen: Punkte oder Rechtecke, in Reihenfolge der Liste."""
    for k in liste:
        f = (slice(k["y"], k["y"] + k.get("h", 1)), slice(k["x"], k["x"] + k.get("b", 1)))
        if "teil" in k:
            if k["teil"] is None:
                ids[f], ton[f] = 0, 0
                continue
            passt = [n for n, t in enumerate(teile, 1) if t["teil"] == k["teil"] and t["seite"] == k.get("seite")]
            if not passt:
                gewebe = k.get("gewebe", "knochen")
                teile.append({"teil": k["teil"], "seite": k.get("seite"), "gewebe": gewebe})
                passt = [len(teile)]
            leer = ids[f] == 0
            ids[f] = passt[0]
            ton[f] = np.where(leer, 3, ton[f])
        if "ton" in k:
            ton[f] = np.where(ids[f] > 0, k["ton"], 0)


def leb128(n):
    r = bytearray()
    while True:
        r.append(n & 127 | (128 if n > 127 else 0))
        n >>= 7
        if not n:
            return r


def packen(ids, ton, teile):
    sichtbar = [int(i) for i in np.unique(ids) if i]
    neu = np.zeros(len(teile) + 1, np.int64)
    neu[sichtbar] = np.arange(1, len(sichtbar) + 1)
    flach = neu[ids].ravel()
    start = np.flatnonzero(np.r_[True, flach[1:] != flach[:-1]])
    laeufe = bytearray()
    for s, laenge in zip(start, np.diff(np.r_[start, flach.size])):
        laeufe += leb128(int(flach[s])) + leb128(int(laenge))
    t = np.where(flach > 0, ton.ravel(), 0).astype(np.uint8)
    t = np.r_[t, np.zeros(t.size % 2, np.uint8)]
    toene = (t[0::2] << 4 | t[1::2]).tobytes()
    liste = [teile[i - 1] for i in sichtbar]
    b64 = lambda x: base64.b64encode(bytes(x)).decode()
    return {"breite": ids.shape[1], "hoehe": ids.shape[0],
            "teile": [{k: t[k] for k in ("teil", "seite") if t[k]} for t in liste],
            "gewebe": [t["gewebe"] for t in liste], "laeufe": b64(laeufe), "toene": b64(toene)}


def vorschau(ids, ton, teile, rampen, ordner, name):
    farben = np.array([[[0, 0, 0]] * 6] + [[list(bytes.fromhex(f[1:])) for f in rampen[t["gewebe"]]] for t in teile], np.uint8)
    rgb = farben[ids, ton]
    rgb[ids == 0] = (150, 164, 184)   # mittelhell: Umrisse und helle Töne bleiben sichtbar
    bild = Image.fromarray(rgb, "RGB")
    bild.save(ordner / f"{name}.png")
    bild.resize((bild.width * 4, bild.height * 4), Image.NEAREST).save(ordner / f"{name}@4x.png")


def ansicht(info, ein, rampen, korrekturen, aus, schau):
    name, b, h, u, teile = info["id"], info["breite"], info["hoehe"], info["ueber"], info["teile"]
    sub = zellen(lies_ids(ein / f"{name}.id.png", h, b, u, len(teile)), h, b, u)
    licht = zellen(np.asarray(Image.open(ein / f"{name}.licht.png"), np.float32) / 65535, h, b, u)
    ids = abstimmen(sub, len(teile))
    ton = tonen(helligkeit(ids, sub, licht, [t["gewebe"] for t in teile]), ids)
    z = tiefe_je_zelle(ids, np.load(ein / f"{name}.tiefe.npy"), np.load(ein / f"{name}.treffer.npy"))
    ton = umrisse(ids, ton, z, max(info.get("kante", KANTE_MM), 2 * info["mmProPixel"]))
    korrigieren(ids, ton, teile, korrekturen)

    text = json.dumps(packen(ids, ton, teile), ensure_ascii=False, separators=(",", ":")) + "\n"
    ziel = aus / f"{name}.json"
    ziel.write_bytes(text.encode())
    vorschau(ids, ton, teile, rampen, schau, name)

    print(f"\n{name}: {b} × {h}, {info['mmProPixel']:.2f} mm je Pixel, {ziel.stat().st_size} Bytes")
    zahl = np.bincount(ids.ravel(), minlength=len(teile) + 1)
    for n, t in sorted(enumerate(teile, 1), key=lambda e: (zahl[e[0]], e[0])):
        warnung = "  nicht sichtbar" if not zahl[n] else "  WARNUNG: unter 12 Pixel" if zahl[n] < 12 else ""
        print(f"  {t['teil']:32} {t['seite'] or '-':7} {zahl[n]:6}{warnung}")
    return ziel.stat().st_size, {t["teil"]: sum(int(zahl[n]) for n, s in enumerate(teile, 1) if s["teil"] == t["teil"]) for t in teile}


def haupt():
    p = argparse.ArgumentParser()
    for n in ("ein", "rampen", "korrekturen", "aus", "vorschau"):
        p.add_argument("--" + n, required=True, type=Path)
    p.add_argument("--wo", type=Path, help="JSON: Teil -> Ansichten, die größte zuerst (nur sinnvoll mit allen Ansichten)")
    a = p.parse_args()
    lies = lambda f: json.loads(f.read_text(encoding="utf-8"))
    rampen, korrekturen = lies(a.rampen), lies(a.korrekturen)
    a.aus.mkdir(parents=True, exist_ok=True)
    a.vorschau.mkdir(parents=True, exist_ok=True)
    summe, groesse = 0, {}
    for tiefe in sorted(a.ein.glob("*.tiefe.npy")):
        name = tiefe.name.removesuffix(".tiefe.npy")
        bytes_, punkte = ansicht(lies(a.ein / f"{name}.json"), a.ein, rampen, korrekturen.get(name, []), a.aus, a.vorschau)
        summe += bytes_
        for teil, n in punkte.items():
            if n >= 12:                            # weniger ist im Bild kaum zu finden
                groesse.setdefault(teil, []).append((-n, name))
    if a.wo:
        wo = {t: [name for _, name in sorted(groesse[t])] for t in sorted(groesse)}
        a.wo.write_bytes((json.dumps(wo, ensure_ascii=False, indent=1) + "\n").encode())
    print(f"\nZusammen: {summe} Bytes")


if __name__ == "__main__":
    haupt()
