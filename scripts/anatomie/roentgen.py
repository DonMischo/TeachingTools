"""Anatomie, Blatt »Röntgen-Detektiv«: Schattenbilder einzelner Knochen und Organe aus dem 3D-Modell, ohne Blender.

Für jeden Bildpunkt zählt, wie viel Gewebe der Strahl durchquert (Austritt minus Eintritt an der Oberfläche). Knochen
sind außen dicht (`rinde` mm) und innen schwammig (`KERN` so dicht), deshalb leuchten ihre Ränder wie auf echten
Röntgenbildern. Knorpel und Bandscheiben fehlen: Sie lassen Röntgenstrahlen fast ungehindert durch.
Ausgabe: je Fall und Blickrichtung 16 Stufen je Punkt (0 = nichts im Weg, 15 = am hellsten), base64 über zlib.

  python -I scripts/anatomie/roentgen.py --obj <bp3d-partof> --obj <bp3d-zaehne> --obj <bp3d-organe-isa> --obj <nachbau-organe> `
    --aus frontend/src/lib/anatomie/roentgen/bilder.json --vorschau <Ordner>
"""
import argparse, base64, json, sys, zlib
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from bildlesen import netze

HIER = Path(__file__).parent
BREIT, HOCH, RAND = 132, 156, 6
FEIN = 3            # Strahlen je Bildpunkt und Richtung
KERN = 0.3          # Dichte des Schwammknochens gegenüber der Rinde
STUFEN = 15
# Blick -> (rechts im Bild, oben im Bild, vom Betrachter weg); wie SEITEN in rendern.py
BLICKE = {"vorn": ((1, 0, 0), (0, 0, 1), (0, 1, 0)), "seite": ((0, 1, 0), (0, 0, 1), (-1, 0, 0)), "oben": ((-1, 0, 0), (0, -1, 0), (0, 0, -1))}

lies = lambda p: json.loads(Path(p).read_text(encoding="utf-8"))
G = lies(HIER / "gruppen.json")
wirbel = lambda b, von, bis: [f"vertebra-{b}{n}" for n in range(von, bis + 1)]
RIPPEN = [f"costa-{n}" for n in range(1, 13)]
HAND = [t for t in G["knochen"] if "manus" in t or "metacarpale" in t] + ["os-trapezoideum", "os-capitatum", "os-hamatum", "os-lunatum", "os-scaphoideum", "os-triquetrum", "os-trapezium", "os-pisiforme"]
FUSS = [t for t in G["knochen"] if "pedis" in t or "metatarsale" in t or "cuneiforme" in t] + ["calcaneus", "talus", "os-cuboideum", "os-naviculare"]

# Fall -> (Teile, Seite, Rindendicke in mm oder None für Organe, Blickrichtungen)
FAELLE = {
    "schaedel": (sorted({*G["schaedel"], "mandibula"}) + G["zaehne"], None, 1.2, "vorn seite oben"),
    "unterkiefer": (["mandibula"] + [z for z in G["zaehne"] if z.endswith("inferior")], None, 2, "vorn seite oben"),
    "atlas": (["vertebra-c1"], None, 1, "vorn seite oben"),
    "brustwirbel": (["vertebra-t6"], None, 1, "vorn seite oben"),
    "lendenwirbel": (["vertebra-l3"], None, 1, "vorn seite oben"),
    "wirbelsaeule": (wirbel("c", 1, 7) + wirbel("t", 1, 12) + wirbel("l", 1, 5) + ["os-sacrum", "os-coccygis"], None, 1, "vorn seite"),
    "kreuzbein": (["os-sacrum", "os-coccygis"], None, 1.2, "vorn seite"),
    "brustbein": (["sternum"], None, 1, "vorn seite"),
    "brustkorb": (RIPPEN + ["sternum"] + wirbel("t", 1, 12), None, 1, "vorn seite oben"),
    "rippe": (["costa-6"], "links", 1, "oben"),
    "schluesselbein": (["clavicula"], "links", 2, "vorn oben"),
    "schulterblatt": (["scapula"], "links", 1, "vorn seite"),
    "oberarmknochen": (["humerus"], "links", 3.5, "vorn"),
    "elle": (["ulna"], "links", 2.5, "seite"),
    "speiche": (["radius"], "links", 2.5, "vorn"),
    "hand": (HAND, "links", 1.2, "vorn"),
    "becken": (["os-coxae", "os-sacrum", "os-coccygis"], None, 1.5, "vorn seite oben"),
    "oberschenkelknochen": (["femur"], "links", 5, "vorn seite"),
    "kniescheibe": (["patella"], "links", 1.5, "vorn seite"),
    "schienbein": (["tibia"], "links", 4, "vorn"),
    "wadenbein": (["fibula"], "links", 2.5, "vorn"),
    "fuss": (FUSS, "links", 1.2, "seite oben"),
    "fersenbein": (["calcaneus"], "links", 1.2, "seite"),
    "zungenbein": (["os-hyoideum"], None, 1, "oben vorn"),
    "gehirn": (G["hirnlappen"] + G["hirnstamm"] + ["cerebellum"], None, None, "vorn seite oben"),
    "schilddruese": (["glandula-thyroidea"], None, None, "vorn"),
    "luftroehre": (["trachea", "bronchus-principalis", "arbor-bronchialis"], None, None, "vorn"),
    "lunge": (["lobus-superior-pulmonis", "lobus-medius-pulmonis", "lobus-inferior-pulmonis"], None, None, "vorn seite oben"),
    "herz": (G["herz"], None, None, "vorn seite"),
    "leber": (G["leber"], None, None, "vorn oben"),
    "magen": (["gaster"], None, None, "vorn"),
    "milz": (["splen"], None, None, "seite"),
    "bauchspeicheldruese": (["pancreas"], None, None, "vorn"),
    "niere": (["ren"], "links", None, "vorn"),
    "duenndarm": (["duodenum", "jejunum", "ileum"], None, None, "vorn"),
    "dickdarm": (G["dickdarm"] + ["colon-transversum"], None, None, "vorn seite"),
}


def geschrumpft(p, d, um):
    """Die Oberfläche um `um` mm nach innen geschoben (entlang der gemittelten Flächennormalen)."""
    _, erste, nr = np.unique(p.round(4), axis=0, return_index=True, return_inverse=True)    # doppelte Eckpunkte rissen sonst auf
    p, d = p[erste], nr.reshape(-1)[d]
    a, b, c = p[d[:, 0]], p[d[:, 1]], p[d[:, 2]]
    flaeche = np.cross(b - a, c - a)
    n = np.zeros_like(p)
    for k in range(3):
        np.add.at(n, d[:, k], flaeche)
    aussen = np.sign((a * flaeche).sum())       # Vorzeichen des Rauminhalts: zeigen die Normalen nach außen?
    return p - aussen * um * n / np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None], d


def schnitte(p, d, achsen, ecke, mm, b, h):
    """Alle Schnittpunkte der Strahlen mit dem Netz: Strahl, Tiefe in mm, Vorzeichen (Eintritt oder Austritt)."""
    q = p @ achsen.T
    q[:, 0], q[:, 1] = (q[:, 0] - ecke[0]) / mm * FEIN, (ecke[1] - q[:, 1]) / mm * FEIN
    t = q[d]
    lo = np.ceil(t[:, :, :2].min(1) - 0.5001).astype(int)
    hi = np.floor(t[:, :, :2].max(1) - 0.4999).astype(int)
    n = np.maximum(hi - lo + 1, 0)
    je = n[:, 0] * n[:, 1]
    aus = []
    grenzen = np.searchsorted(np.cumsum(je), np.arange(0, je.sum() + 4_000_000, 4_000_000))
    for von, bis in zip(grenzen[:-1], np.maximum(grenzen[1:], grenzen[:-1] + 1)):
        w = np.arange(von, min(bis, len(je)))
        wer = np.repeat(w, je[w])
        lauf = np.arange(len(wer)) - np.repeat(np.cumsum(je[w]) - je[w], je[w])
        x, y = lo[wer, 0] + lauf % n[wer, 0], lo[wer, 1] + lauf // n[wer, 0]
        px, py = x + 0.500123, y + 0.500077       # nie genau auf einer Kante
        a, e, c = t[wer, 0], t[wer, 1], t[wer, 2]
        quer = lambda u, v: (v[:, 0] - u[:, 0]) * (py - u[:, 1]) - (v[:, 1] - u[:, 1]) * (px - u[:, 0])
        w0, w1, w2 = quer(e, c), quer(c, a), quer(a, e)
        gesamt = w0 + w1 + w2
        drin = ((w0 > 0) & (w1 > 0) & (w2 > 0)) | ((w0 < 0) & (w1 < 0) & (w2 < 0))
        drin &= (x >= 0) & (y >= 0) & (x < b * FEIN) & (y < h * FEIN)
        z = (w0 * a[:, 2] + w1 * e[:, 2] + w2 * c[:, 2])[drin] / gesamt[drin]
        aus.append(((y * b * FEIN + x)[drin], z, np.sign(gesamt[drin])))
    return [np.concatenate(s) for s in zip(*aus)]


def weg(koerper, *rahmen):
    """Weglänge in mm je Strahl; wo Körper sich überlappen, zählt das Stück einmal."""
    b, h = rahmen[-2:]
    teile = []
    for p, d in koerper:
        ort, z, v = schnitte(p, d, *rahmen)
        teile.append((ort, z, v if (v * z).sum() > 0 else -v))    # Austritt = +1, gleich wie das Netz gewickelt ist
    ort, z, v = (np.concatenate(s) for s in zip(*teile))
    folge = np.lexsort((z, ort))
    ort, z, v = ort[folge], z[folge], v[folge]
    start = np.unique(ort, return_index=True)[1]
    lauf = np.cumsum(v)
    tiefe = lauf - np.repeat(np.concatenate([[0], lauf])[start], np.diff([*start, len(ort)]))
    stueck = np.where((tiefe[:-1] < 0) & (ort[1:] == ort[:-1]), z[1:] - z[:-1], 0)
    assert not tiefe[np.append(start[1:], len(ort)) - 1].any(), "offenes Netz"
    return np.bincount(ort[:-1], stueck, b * h * FEIN * FEIN).reshape(h * FEIN, b * FEIN)


def bild(teile, rinde, blick):
    achsen = np.array(BLICKE[blick], float)
    alle = np.concatenate([p for p, _ in teile]) @ achsen.T
    lo, hi = alle.min(0), alle.max(0)
    mm = max((hi[0] - lo[0]) / (BREIT - 2 * RAND), (hi[1] - lo[1]) / (HOCH - 2 * RAND))
    b, h = (int(np.ceil((hi[k] - lo[k]) / mm)) + 2 * RAND for k in (0, 1))
    ecke = ((lo[0] + hi[0]) / 2 - b * mm / 2, (lo[1] + hi[1]) / 2 + h * mm / 2)
    dicht = np.zeros((h * FEIN, b * FEIN))
    for koerper in [[t] for t in teile] if rinde else [teile]:
        ganz = weg(koerper, achsen, ecke, mm, b, h)
        if rinde:
            innen = np.minimum(weg([geschrumpft(p, d, rinde) for p, d in koerper], achsen, ecke, mm, b, h), ganz)
            ganz = ganz - (1 - KERN) * innen
        dicht += ganz
    dicht = dicht.reshape(h, FEIN, b, FEIN).mean((1, 3))
    voll = np.percentile(dicht[dicht > 0.05], 97)
    hell = (1 - np.exp(-2.2 * dicht / voll)) / (1 - np.exp(-2.2))
    stufe = np.where(dicht > 0.05, np.clip(np.round(hell * STUFEN), 1, STUFEN), 0).astype(np.uint8)
    return {"breite": b, "hoehe": h, "mm": round(float(mm), 3), "daten": base64.b64encode(zlib.compress(stufe.tobytes(), 9)).decode()}, stufe


def haupt():
    a = argparse.ArgumentParser()
    a.add_argument("--obj", action="append", type=Path, required=True)
    a.add_argument("--aus", type=Path, required=True)
    a.add_argument("--vorschau", type=Path, required=True)
    a.add_argument("--nur", action="append")
    arg = a.parse_args()
    tabelle = {k: v for t in ("teile", "organe", "organe-nachbau") for k, v in lies(HIER / f"{t}.json").items() if v}
    noetig = {t for f, (teile, *_) in FAELLE.items() if not arg.nur or f in arg.nur for t in teile}
    netz = netze(arg.obj, {k: v for k, v in tabelle.items() if v["teil"] in noetig})
    arg.vorschau.mkdir(parents=True, exist_ok=True)
    aus = {}
    for fall, (teile, seite, rinde, blicke) in FAELLE.items():
        if arg.nur and fall not in arg.nur:
            continue
        wahl = [(p, d) for t, s, p, d in netz.values() if t in teile and (not seite or s in (seite, None))]
        assert wahl, fall
        aus[fall] = {}
        for blick in blicke.split():
            aus[fall][blick], stufe = bild(wahl, rinde, blick)
            Image.fromarray(stufe * 17).resize((stufe.shape[1] * 3, stufe.shape[0] * 3), 0).save(arg.vorschau / f"{fall}-{blick}.png")
            print(f"{fall}-{blick}: {stufe.shape[1]} × {stufe.shape[0]}, {aus[fall][blick]['mm']} mm je Punkt, {len(aus[fall][blick]['daten'])} Bytes")
    arg.aus.parent.mkdir(parents=True, exist_ok=True)
    arg.aus.write_bytes((json.dumps(aus, separators=(",", ":")) + "\n").encode())
    print(sum(len(v) for v in aus.values()), "Bilder,", arg.aus.stat().st_size, "Bytes")


haupt()
