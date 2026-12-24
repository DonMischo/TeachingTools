"""Anatomie, Reise eines Blutkörperchens und Reaktionsrennen: Wege durch die fertigen Bilder.

Sucht zwischen Wegmarken den kürzesten Weg, der möglichst auf den Bildpunkten der genannten Adern oder Nerven bleibt,
und schreibt ihn als vereinfachten Linienzug: {Name: [[x, y], …]} in Bildpunkten der Ansicht.

  python -I scripts/anatomie/wege.py --bilder frontend/src/lib/anatomie/adern/bilder --aus frontend/src/lib/anatomie/reise/wege.json
"""
import argparse, base64, heapq, json, zlib
from pathlib import Path

BLUT, NERV = "adern-koerper-vorn", "nerven-koerper-vorn"
# Name: (Bild, Schicht, Teile, Seite, Wegmarken). Seite des Menschen: »links« liegt rechts im Bild.
WEGE = {
    # Schlagadern (Schicht 3)
    "aorta-ascendens": (BLUT, 2, ["aorta-ascendens", "cor"], None, [(156, 163), (150, 157), (146, 151)]),
    "herzkranz": (BLUT, 2, ["cor"], None, [(146, 151), (153, 150), (157, 153), (163, 162)]),
    "aortenbogen": (BLUT, 2, ["aorta-ascendens", "arcus-aortae"], None, [(146, 151), (141, 141), (142, 131)]),
    "truncus-brachiocephalicus": (BLUT, 2, ["truncus-brachiocephalicus", "arteria-subclavia", "arteria-axillaris", "arteria-brachialis"], "rechts",
                                  [(142, 131), (143, 126), (134, 117), (124, 112), (103, 120), (89, 131), (86, 142), (75, 175)]),
    "carotis-communis": (BLUT, 2, ["arteria-carotis-communis"], "links", [(142, 131), (145, 126), (147, 122), (147, 110), (151, 84)]),
    "carotis-interna": (BLUT, 2, ["arteria-carotis-interna", "arteria-cerebri-posterior"], "links", [(151, 84), (149, 66), (146, 47), (148, 34)]),
    "carotis-externa": (BLUT, 2, ["arteria-carotis-externa", "arteria-facialis"], "links", [(151, 84), (156, 72), (159, 62)]),
    "subclavia": (BLUT, 2, ["arteria-subclavia", "arteria-axillaris", "arteria-brachialis"], "links",
                  [(142, 131), (145, 126), (149, 125), (150, 115), (155, 111), (168, 117), (186, 124), (193, 141), (204, 170)]),
    "bizeps-aeste": (BLUT, 2, ["arteria-brachialis"], "links", [(204, 170), (211, 178)]),
    "unterarm": (BLUT, 2, ["arteria-brachialis", "arteria-radialis"], "links", [(204, 170), (209, 200), (217, 231), (230, 265), (238, 300)]),
    "aorta-abwaerts": (BLUT, 2, ["aorta-thoracica", "aorta-abdominalis"], None, [(142, 131), (145, 126), (149, 129), (147, 150), (146, 180), (143, 205)]),
    "truncus-coeliacus": (BLUT, 2, ["truncus-coeliacus", "arteria-hepatica-communis"], None, [(143, 205), (141, 210), (130, 210), (118, 200)]),
    "mesenterica": (BLUT, 2, ["arteria-mesenterica-superior"], None, [(143, 205), (143, 219), (139, 236), (128, 247)]),
    "renalis": (BLUT, 2, ["arteria-renalis"], "links", [(143, 205), (145, 225), (156, 227), (166, 223)]),
    "aorta-bauch": (BLUT, 2, ["aorta-abdominalis"], None, [(143, 205), (143, 240), (143, 259)]),
    "bein-rechts": (BLUT, 2, ["arteria-iliaca-communis", "arteria-iliaca-externa", "arteria-femoralis"], "rechts", [(143, 259), (128, 276), (118, 300), (120, 330), (122, 400)]),
    "iliaca-communis": (BLUT, 2, ["arteria-iliaca-communis"], "links", [(143, 259), (151, 276)]),
    "iliaca-interna": (BLUT, 2, ["arteria-iliaca-interna"], "links", [(151, 276), (149, 295)]),
    "iliaca-externa": (BLUT, 2, ["arteria-iliaca-externa", "arteria-femoralis"], "links", [(151, 276), (158, 295), (159, 314)]),
    "profunda-femoris": (BLUT, 2, ["arteria-profunda-femoris"], "links", [(159, 314), (170, 340), (172, 375)]),
    "femoralis": (BLUT, 2, ["arteria-femoralis", "arteria-poplitea"], "links", [(159, 314), (157, 370), (161, 437), (166, 470), (166, 498)]),
    "tibialis-anterior": (BLUT, 2, ["arteria-tibialis-anterior"], "links", [(166, 498), (177, 512), (176, 545)]),
    "tibialis-posterior": (BLUT, 2, ["arteria-tibialis-posterior"], "links", [(166, 498), (161, 526), (161, 548)]),
    # Venen (Schicht 2)
    "v-herzkranz": (BLUT, 1, ["cor"], None, [(163, 162), (150, 168), (138, 163), (132, 150)]),
    "v-arm-rechts": (BLUT, 1, ["venae-brachiales", "vena-axillaris", "vena-subclavia", "vena-brachiocephalica"], "rechts",
                     [(75, 175), (84, 145), (98, 122), (120, 113), (130, 118), (135, 130)]),
    "v-jugularis": (BLUT, 1, ["vena-jugularis-interna"], "links", [(148, 34), (152, 66), (155, 85), (150, 108)]),
    "v-gesicht": (BLUT, 1, ["vena-jugularis-interna", "vena-facialis"], "links", [(159, 62), (157, 74), (155, 85), (150, 108)]),
    "v-brachiocephalica": (BLUT, 1, ["vena-brachiocephalica", "vena-cava-superior"], "links", [(150, 108), (149, 114), (136, 128), (135, 138), (132, 150)]),
    "v-arm": (BLUT, 1, ["venae-brachiales", "vena-axillaris", "vena-subclavia"], "links", [(211, 178), (204, 170), (195, 145), (190, 130), (175, 119), (152, 111), (150, 108)]),
    "v-unterarm": (BLUT, 1, ["venae-antebrachii", "venae-brachiales"], "links", [(238, 300), (228, 260), (216, 230), (211, 200), (204, 170)]),
    "v-cava-superior": (BLUT, 1, ["vena-cava-superior", "cor"], None, [(135, 130), (134, 138), (132, 150)]),
    "v-leber": (BLUT, 1, ["venae-hepaticae", "vena-cava-inferior"], None, [(118, 200), (124, 190), (134, 183)]),
    "v-pfortader": (BLUT, 1, ["vena-mesenterica-superior", "vena-portae-hepatis"], None, [(128, 247), (134, 236), (133, 215), (127, 203), (118, 200)]),
    "v-renalis": (BLUT, 1, ["vena-renalis"], "links", [(166, 223), (150, 230), (136, 232)]),
    "v-cava-inferior": (BLUT, 1, ["vena-cava-inferior", "cor"], None, [(136, 262), (135, 240), (134, 205), (135, 183), (133, 165), (132, 150)]),
    "v-bein-rechts": (BLUT, 1, ["vena-femoralis", "vena-iliaca-externa", "vena-iliaca-communis"], "rechts", [(122, 400), (126, 330), (127, 290), (131, 275), (136, 262)]),
    "v-becken": (BLUT, 1, ["vena-iliaca-interna", "vena-iliaca-communis"], "links", [(149, 295), (147, 282), (136, 262)]),
    "v-oberschenkel": (BLUT, 1, ["vena-femoralis", "vena-iliaca-externa", "vena-iliaca-communis"], "links", [(172, 375), (161, 350), (154, 320), (153, 290), (147, 277), (136, 262)]),
    "v-unterschenkel": (BLUT, 1, ["vena-poplitea", "vena-femoralis"], "links", [(161, 548), (163, 520), (163, 490), (163, 440), (162, 400), (161, 350)]),
    "v-oberschenkel-oben": (BLUT, 1, ["vena-femoralis", "vena-iliaca-externa", "vena-iliaca-communis"], "links", [(161, 350), (154, 320), (153, 290), (147, 277), (136, 262)]),
    # vom rechten Vorhof durch die Lunge in die linke Kammer
    "rechtes-herz": (BLUT, 2, ["cor", "truncus-pulmonalis"], None, [(132, 150), (136, 160), (146, 160), (148, 142)]),
    "a-pulmonalis": (BLUT, 2, ["truncus-pulmonalis", "arteria-pulmonalis"], "links", [(148, 142), (152, 135), (160, 141), (168, 156)]),
    "v-pulmonalis": (BLUT, 2, ["venae-pulmonales", "cor"], "links", [(168, 156), (163, 151), (152, 148), (156, 163)]),
    # Reaktion: vom Halsmark zum rechten Unterarm
    "mark": (NERV, 1, ["medulla-spinalis"], None, [(139, 58), (140, 80), (140, 101)]),
    "armnerv": (NERV, 1, ["plexus-brachialis", "nervus-medianus"], "rechts", [(140, 101), (128, 108), (112, 121), (96, 121), (85, 130), (84, 145), (72, 175), (68, 205), (66, 228), (55, 250)]),
}


def lies(pfad):
    aus = []
    for s in json.loads(Path(pfad).read_text(encoding="utf-8")):
        roh, p = zlib.decompress(base64.b64decode(s["daten"])), 0
        ids = []
        while len(ids) < s["breite"] * s["hoehe"]:
            zahl = []
            for _ in range(2):
                n = k = 0
                while True:
                    b = roh[p]; p += 1; n |= (b & 127) << k; k += 7
                    if b < 128:
                        break
                zahl.append(n)
            ids += [zahl[0]] * zahl[1]
        aus.append((s["breite"], s["hoehe"], s["teile"], ids))
    return aus


def suche(b, h, billig, von, nach):
    """Dijkstra auf acht Nachbarn; neben den genannten Teilen kostet jeder Schritt das Sechsfache."""
    offen, weit, vor = [(0, von)], {von: 0}, {}
    while offen:
        d, (x, y) = heapq.heappop(offen)
        if (x, y) == nach:
            break
        if d > weit[x, y]:
            continue
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                n = (x + dx, y + dy)
                if (dx or dy) and 0 <= n[0] < b and 0 <= n[1] < h:
                    neu = d + (1.414 if dx and dy else 1) * (1 if billig[n[1] * b + n[0]] else 6)
                    if neu < weit.get(n, 1e9):
                        weit[n], vor[n] = neu, (x, y)
                        heapq.heappush(offen, (neu, n))
    weg = [nach]
    while weg[-1] != von:
        weg.append(vor[weg[-1]])
    return weg[::-1]


def einfach(p, grenze=0.9):
    """Douglas-Peucker."""
    if len(p) < 3:
        return p
    (ax, ay), (bx, by) = p[0], p[-1]
    l = ((bx - ax) ** 2 + (by - ay) ** 2) ** 0.5 or 1
    d = [abs((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / l for x, y in p]
    i = max(range(len(p)), key=d.__getitem__)
    return einfach(p[:i + 1], grenze)[:-1] + einfach(p[i:], grenze) if d[i] > grenze else [p[0], p[-1]]


def haupt():
    a = argparse.ArgumentParser()
    a.add_argument("--bilder", required=True)
    a.add_argument("--aus", required=True)
    arg = a.parse_args()
    bilder = {n: lies(Path(arg.bilder) / f"{n}.json") for n in (BLUT, NERV)}
    aus = {}
    for name, (bild, schicht, teile, seite, marken) in WEGE.items():
        b, h, liste, ids = bilder[bild][schicht]
        nr = {i + 1 for i, t in enumerate(liste) if t["teil"] in teile and t.get("seite", seite) in (seite, None)}
        assert nr, f"{name}: keines der Teile ist im Bild"
        billig = [i in nr for i in ids]
        weg = [marken[0]]
        for m in marken[1:]:
            weg += suche(b, h, billig, weg[-1], m)[1:]
        auf = sum(billig[y * b + x] for x, y in weg) / len(weg)
        aus[name] = einfach(weg)
        print(f"{name:26} {len(weg):4} Schritte, {auf:4.0%} auf der Ader, {len(aus[name])} Punkte")
    text = "{\n" + ",\n".join(f'  "{n}": {json.dumps(p, separators=(",", ":"))}' for n, p in aus.items()) + "\n}\n"
    Path(arg.aus).parent.mkdir(parents=True, exist_ok=True)
    Path(arg.aus).write_bytes(text.encode())


if __name__ == "__main__":
    haupt()
