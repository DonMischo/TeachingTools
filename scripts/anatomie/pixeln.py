"""Anatomie, Stufe 2: aus ID-Bild, Lichtbild und Tiefenkarte Pixelkunst machen.

Ausgabe je Ansicht: eine kleine JSON (Lauflängen der Nummern, Tonstufen 0…5) und PNG-Vorschauen.
Gleiche Eingabe gibt byte-gleiche Ausgabe. Aufruf siehe README.md.
"""
import argparse, base64, contextlib, io, json, zlib
from multiprocessing import Pool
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
DURCHSTICH = 130     # bis zu so viele Pixel eines Muskels, der durch einen anderen sticht, zählen zu diesem
DURCHSTICH_HART = 12 # dasselbe für Knochen und Knorpel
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
    assert schlecht.mean() < 3e-3, f"{pfad}: {int(schlecht.sum())} Punkte mit Mischfarbe (Glättung oder Farbraum falsch)"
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


def helligkeit(ids, sub, licht, art, arten, gamma=GAMMA):
    passt = sub == ids[..., None]
    anzahl = passt.sum(-1)
    belegt = sub > 0
    ersatz = (licht * belegt).sum(-1) / np.maximum(belegt.sum(-1), 1)
    roh = np.where(anzahl > 0, (licht * passt).sum(-1) / np.maximum(anzahl, 1), ersatz)
    v = np.zeros(ids.shape)
    for g in arten:
        m = art == g
        if m.any():
            lo, hi = np.percentile(roh[m], PERZENTILE)
            v[m] = np.clip((roh[m] - lo) / max(hi - lo, 1e-6), 0, 1) ** gamma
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


def durchstiche(ids, z, weichteil):
    """Netze durchdringen sich manchmal ein wenig: Ein kleiner Fleck, ganz von einem Muskel umgeben und nicht
    tiefer als dieser, gehört zum umgebenden. Liefert die neue Nummer je Pixel, sonst 0."""
    neu, gesehen = np.zeros_like(ids), ids == 0
    for start in zip(*np.nonzero(ids)):
        if gesehen[start]:
            continue
        nr, stapel, fleck, rand = ids[start], [start], [], []
        gesehen[start] = True
        while stapel:
            y, x = stapel.pop()
            fleck.append((y, x))
            for dy, dx in VIER:
                n = (y + dy, x + dx)
                if not (0 <= n[0] < ids.shape[0] and 0 <= n[1] < ids.shape[1]):
                    rand.append((y, x))
                elif ids[n] != nr:
                    rand.append(n)
                elif not gesehen[n]:
                    gesehen[n] = True
                    stapel.append(n)
        um = np.bincount([ids[n] for n in rand])
        if len(fleck) <= (DURCHSTICH if weichteil[nr] else DURCHSTICH_HART) and um.argmax() != nr and weichteil[um.argmax()] and um.max() >= 0.9 * len(rand):
            innen, aussen = (np.mean([z[n] for n in punkte if np.isfinite(z[n])] or [np.inf]) for punkte in (fleck, rand))
            if innen <= aussen + 1.5:
                neu[tuple(zip(*fleck))] = um.argmax()
    return neu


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


def packen(ids, ton, sehne, teile):
    sichtbar = [int(i) for i in np.unique(ids) if i]
    neu = np.zeros(len(teile) + 1, np.int64)
    neu[sichtbar] = np.arange(1, len(sichtbar) + 1)
    flach = neu[ids].ravel()
    start = np.flatnonzero(np.r_[True, flach[1:] != flach[:-1]])
    laeufe = bytearray()
    for s, laenge in zip(start, np.diff(np.r_[start, flach.size])):
        laeufe += leb128(int(flach[s])) + leb128(int(laenge))
    toene = (ton + 6 * sehne).ravel()[flach > 0].astype(np.uint8).tobytes()
    liste = [teile[i - 1] for i in sichtbar]
    return {"breite": ids.shape[1], "hoehe": ids.shape[0],
            "teile": [{k: t[k] for k in ("teil", "seite") if t[k]} for t in liste],
            "gewebe": [t["gewebe"] for t in liste],
            "daten": base64.b64encode(zlib.compress(bytes(laeufe) + toene, 9)).decode()}


def vorschau(ids, ton, sehne, teile, rampen, ordner, name):
    farben = np.array([[[0, 0, 0]] * 6] + [[list(bytes.fromhex(f[1:])) for f in rampen[t["gewebe"]]] for t in teile], np.uint8)
    rgb = farben[ids, ton]
    rgb[sehne] = np.array([list(bytes.fromhex(f[1:])) for f in rampen["sehne"]], np.uint8)[ton[sehne]]
    rgb[ids == 0] = (150, 164, 184)   # mittelhell: Umrisse und helle Töne bleiben sichtbar
    bild = Image.fromarray(rgb, "RGB")
    bild.save(ordner / f"{name}.png")
    bild.resize((bild.width * 4, bild.height * 4), Image.NEAREST).save(ordner / f"{name}@4x.png")


def ansicht(info, ein, rampen, korrekturen, aus, schau):
    name, b, h, u, roh = info["id"], info["breite"], info["hoehe"], info["ueber"], info["teile"]
    # Muskelbauch und Sehne kommen mit zwei Nummern, sind im Bild aber ein Teil mit zwei Geweben
    teile, zu = [], [0]
    for t in roh:
        da = [n for n, x in enumerate(teile, 1) if (x["teil"], x["seite"]) == (t["teil"], t["seite"])]
        if not da:
            teile.append(dict(t))
        elif teile[da[0] - 1]["gewebe"] == "sehne":
            teile[da[0] - 1]["gewebe"] = t["gewebe"]
        zu.append(da[0] if da else len(teile))
    zu = np.array(zu)
    fein = zellen(lies_ids(ein / f"{name}.id.png", h, b, u, len(roh)), h, b, u)
    sub = zu[fein]
    licht = zellen(np.asarray(Image.open(ein / f"{name}.licht.png"), np.float32) / 65535, h, b, u)
    ids = abstimmen(sub, len(teile))
    tiefe, wer = np.load(ein / f"{name}.tiefe.npy"), zu[np.load(ein / f"{name}.treffer.npy")]
    fleck = durchstiche(ids, tiefe_je_zelle(ids, tiefe, wer), np.array([False] + [t["gewebe"] in ("muskel", "sehne") for t in teile]))
    for n in np.unique(ids[fleck > 0]):
        print(f"{name}: {(ids[fleck > 0] == n).sum()} Pixel {teile[n - 1]['teil']} stechen durch und entfallen")
    ids = np.where(fleck, fleck, ids)
    ist_sehne = np.array([False] + [t["gewebe"] == "sehne" for t in roh])[fein] & (sub == ids[..., None])
    haupt = np.array([""] + [t["gewebe"] for t in teile])
    sehne = (haupt[ids] != "sehne") & (ist_sehne.sum(-1) * 2 > (sub == ids[..., None]).sum(-1))
    for y, x in zip(*np.nonzero(fleck)):      # sehnig wie der nächste Pixel links, der schon dazugehörte
        sehne[y, x] = sehne[y, x - 1]
    art = np.where(sehne, "sehne", haupt[ids])
    ton = tonen(helligkeit(ids, sub, licht, art, sorted({t["gewebe"] for t in roh}), info.get("gamma", GAMMA)), ids)
    z = tiefe_je_zelle(ids, tiefe, wer)
    kante = info.get("kante", KANTE_MM)        # eine Zahl für alles oder je Teil
    je_teil = [KANTE_MM] + [kante.get(t["teil"], KANTE_MM) if isinstance(kante, dict) else kante for t in teile]
    ton = umrisse(ids, ton, z, np.maximum(je_teil, 2 * info["mmProPixel"])[ids])
    korrigieren(ids, ton, teile, korrekturen)

    text = json.dumps(packen(ids, ton, sehne, teile), ensure_ascii=False, separators=(",", ":")) + "\n"
    ziel = aus / f"{name}.json"
    ziel.write_bytes(text.encode())
    vorschau(ids, ton, sehne, teile, rampen, schau, name)

    print(f"\n{name}: {b} × {h}, {info['mmProPixel']:.2f} mm je Pixel, {ziel.stat().st_size} Bytes")
    zahl = np.bincount(ids.ravel(), minlength=len(teile) + 1)
    for n, t in sorted(enumerate(teile, 1), key=lambda e: (zahl[e[0]], e[0])):
        warnung = "  nicht sichtbar" if not zahl[n] else "  WARNUNG: unter 12 Pixel" if zahl[n] < 12 else ""
        print(f"  {t['teil']:32} {t['seite'] or '-':7} {zahl[n]:6}{warnung}")
    return ziel.stat().st_size, {t["teil"]: sum(int(zahl[n]) for n, s in enumerate(teile, 1) if s["teil"] == t["teil"]) for t in teile}


def mit_ausgabe(auftrag):
    with contextlib.redirect_stdout(io.StringIO()) as text:
        ergebnis = ansicht(*auftrag)
    return text.getvalue(), *ergebnis


def haupt():
    p = argparse.ArgumentParser()
    for n in ("ein", "rampen", "korrekturen", "aus", "vorschau"):
        p.add_argument("--" + n, required=True, type=Path)
    p.add_argument("--buendel", action="store_true", help="alle Schichten einer Ansicht (<id>-<schicht>) in eine Datei <id>.json")
    p.add_argument("--wo", type=Path, help="JSON: Teil -> Ansichten, die größte zuerst (nur sinnvoll mit allen Ansichten)")
    a = p.parse_args()
    lies = lambda f: json.loads(f.read_text(encoding="utf-8"))
    rampen, korrekturen = lies(a.rampen), lies(a.korrekturen)
    a.aus.mkdir(parents=True, exist_ok=True)
    a.vorschau.mkdir(parents=True, exist_ok=True)
    summe, groesse = 0, {}
    namen = [t.name.removesuffix(".tiefe.npy") for t in sorted(a.ein.glob("*.tiefe.npy"))]
    auftraege = [(lies(a.ein / f"{n}.json"), a.ein, rampen, korrekturen.get(n, []), a.aus, a.vorschau) for n in namen]
    with Pool(4) as pool:
        ergebnisse = pool.map(mit_ausgabe, auftraege, chunksize=1)
    for name, (text, bytes_, punkte) in zip(namen, ergebnisse):
        print(text, end="")
        summe += bytes_
        for teil, n in punkte.items():
            if n >= 12:                            # weniger ist im Bild kaum zu finden
                groesse.setdefault(teil, []).append((-n, name))
    if a.buendel:
        buendel = {}
        for ansicht_, schicht in sorted((n.rsplit("-", 1) for n in namen), key=lambda t: (t[0], float(t[1]) or 99)):
            datei = a.aus / f"{ansicht_}-{schicht}.json"
            buendel.setdefault(ansicht_, []).append({"schicht": schicht, **lies(datei)})
            datei.unlink()
        for name, schichten in buendel.items():
            (a.aus / f"{name}.json").write_bytes((json.dumps(schichten, ensure_ascii=False, separators=(",", ":")) + "\n").encode())
    if a.wo:
        if a.buendel:                              # je Ansicht nur die Schicht, in der das Teil am größten ist
            for t, liste in groesse.items():
                beste = {}
                for n, name in sorted(liste, key=lambda e: (e[0], float(e[1].rsplit("-", 1)[1]) or 99)):
                    beste.setdefault(name.rsplit("-", 1)[0], (n, name))
                groesse[t] = list(beste.values())
        wo = {t: [name for _, name in sorted(groesse[t])] for t in sorted(groesse)}
        a.wo.write_bytes((json.dumps(wo, ensure_ascii=False, indent=1) + "\n").encode())
    print(f"\nZusammen: {summe} Bytes")


if __name__ == "__main__":
    haupt()
