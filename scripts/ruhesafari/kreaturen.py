"""Fabelwesen-Tilesheets -> gesäuberte Schlüsselbilder für Pixel-Studio (Reiter »Kreaturen«) und Ruhe-Safari.

Jedes Sheet (1024 × 1024, 4 × 4 Zellen, Kunstpixel 4 px, je Zeile eine Aktion) wird
mit sprite_aufbereiten.aufbereiten gesäubert (Hintergrund weg, feste Palette,
Kunstraster, Fußlinie). Ausgabe:

- scripts/ruhesafari/quellen/<id>.png        256 × 256, 4 × 4 Schlüsselbilder à 64 × 64, durchsichtig
- frontend/src/lib/pixel/kreaturen.json      Liste: id, name, gruppe, seltenheit, info, fuss, fliegt

Daraus baut kreaturen_ablauf.py die Bögen der App (acht Bilder je Ablauf) – dort steht je
Wesen, welche Schlüsselbilder Ruhe, Bewegung, Aktion und Ausruhen ergeben, denn die vier
Zeilen der Sheets zeigen nicht bei allen dasselbe. Danach kreaturen_zeichnen.py und
kreaturen_masse.py aufrufen.
Ausgelassen (nicht in TABELLE): Blut (Aswang, Strigoi, Chupacabra, Vampir), freizügige
Fassungen (Succubus, Incubus, Lilith, Nymphen, Gorgone, Sirene, Belial, Alraune ohne Ranken),
fremde Marken (Diablo, Dementor, Hauself, Meerjungfrau im Arielle-Look), religiös heikle
Figuren (Iblis, Kachina, Bhuta-Kola), Dubletten und Nicht-Wesen (Bratpfanne, Biergeist).

Aufruf: python scripts/ruhesafari/kreaturen.py <sheet-ordner> [vorschau.png]
"""
import json
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
from sprite_aufbereiten import ZEILEN, aufbereiten, N  # noqa: E402

WURZEL = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
PNG_ORDNER = os.path.join(os.path.dirname(__file__), "quellen")
JSON_DATEI = os.path.join(WURZEL, "frontend", "src", "lib", "pixel", "kreaturen.json")

# Gruppen = Ruhe-Safari-Szenen der Sagenwelt
GRUPPEN = {
    "sagenwald": "Sagenwald",
    "wolkenreich": "Wolkenreich",
    "drachenberge": "Drachenberge",
    "nebelsee": "Nebelsee",
    "nordland": "Nordland",
    "geisterburg": "Geisterburg",
    "oase": "Wüstenoase",
}

H, U, S, E = "haeufig", "ungewoehnlich", "selten", "episch"

# (id, #Nummer des Sheets in alphabetischer Reihenfolge, Name, Gruppe, Seltenheit, fliegt, Info)
# fliegt = schwebt am Himmel der Szene. Geflügelte, die stehen oder sitzen (Pegasus, Drache, Vogel
# Roch), leben am Boden und fliegen nur als Bewegung (kreaturen_ablauf.py: zweit bzw. flug).
TABELLE = [
    # ── Sagenwald ──
    ("wichtel", "#62", "Wichtel", "sagenwald", H, False,
     "Wichtel sind kleine Hausgeister aus Sagen im ganzen deutschsprachigen Raum."),
    ("keimling", "#105", "Keimling", "sagenwald", H, False,
     "Ausgedacht: Ein Keimling wächst nur dort, wo es lange still ist."),
    ("irrlicht", "#145", "Irrlicht", "sagenwald", H, True,
     "Irrlichter tanzen über Mooren; man erklärt sie heute mit brennendem Sumpfgas."),
    ("fee", "#54", "Fee", "sagenwald", H, True,
     "Feen kommen in Märchen aus ganz Europa vor – mal hilfsbereit, mal frech."),
    ("pixie", "#121", "Pixie", "sagenwald", H, True,
     "Pixies sind Kobolde aus Cornwall in England, berühmt für ihre Streiche."),
    ("heinzelmaennchen", "#67", "Heinzelmännchen", "sagenwald", H, False,
     "Die Kölner Heinzelmännchen erledigten nachts heimlich die Arbeit der Leute."),
    ("brownie", "#28", "Brownie", "sagenwald", H, False,
     "Ein schottischer Hausgeist, der nachts putzt – Lohn: eine Schale Milch."),
    ("leprechaun", "#90", "Leprechaun", "sagenwald", H, False,
     "Der irische Schuster-Kobold versteckt seinen Goldtopf am Ende des Regenbogens."),
    ("blaetterwicht", "#119", "Blätterwicht", "sagenwald", H, False,
     "Ausgedacht: Er sieht aus wie ein Laubhaufen, bis er sich bewegt."),
    ("dryade", "#46", "Dryade", "sagenwald", U, False,
     "In griechischen Sagen lebt in jedem Baum eine Dryade."),
    ("hirschdryade", "#4", "Hirschdryade", "sagenwald", U, False,
     "Ausgedacht: halb Reh, halb Baumgeist, mit Blüten im Geweih."),
    ("elf", "#51", "Elf", "sagenwald", U, False,
     "Elfen stammen aus nordischen und englischen Sagen; heute kennt man sie aus Fantasy-Büchern."),
    ("dunkelelf", "#37", "Dunkelelf", "sagenwald", U, False,
     "Die nordische Sage kennt Licht- und Dunkelelfen, die unter der Erde wohnen."),
    ("goblin", "#65", "Goblin", "sagenwald", U, False,
     "Goblins sind freche Unholde aus englischen Volksmärchen."),
    ("faun", "#125", "Faun", "sagenwald", U, False,
     "Der Faun mit Bocksbeinen ist ein Waldgeist aus der römischen Sage."),
    ("eulenbaer", "#113", "Eulenbär", "sagenwald", U, False,
     "Halb Eule, halb Bär: ein Wesen aus Fantasy-Rollenspielen."),
    ("menehune", "#95", "Menehune", "sagenwald", U, False,
     "Menehune sind kleine Baumeister aus Sagen von Hawaii, die nur nachts arbeiten."),
    ("alraune", "#1", "Alraune", "sagenwald", U, False,
     "Die Alraune ist eine echte Pflanze; ihre Wurzel sieht aus wie ein kleiner Mensch."),
    ("zentaur", "#30", "Zentaur", "sagenwald", S, False,
     "Halb Mensch, halb Pferd: Der Zentaur Chiron war in der griechischen Sage ein weiser Lehrer."),
    ("waldhirsch", "#106", "Waldhirsch", "sagenwald", S, False,
     "Ausgedacht: Auf seinem Geweih wachsen Moos und Zweige."),
    ("baumriese", "#136", "Baumriese", "sagenwald", S, False,
     "Wandelnde Bäume gibt es in vielen Sagen – sie bewegen sich nur ganz langsam."),
    ("hobgoblin", "#69", "Hobgoblin", "sagenwald", S, False,
     "Der Hobgoblin ist der größere, meist gutmütige Vetter des Goblins."),
    ("kitsune", "#89", "Kitsune", "sagenwald", S, False,
     "In Japan bekommt ein Fuchs alle hundert Jahre einen weiteren Schwanz – bis zu neun."),
    ("einhorn", "#139", "Einhorn", "sagenwald", E, False,
     "Das Einhorn ist das Wappentier Schottlands."),
    ("erlkoenig", "#53", "Erlkönig", "sagenwald", E, False,
     "Goethes Ballade »Erlkönig« erzählt von einem unheimlichen Herrscher des Waldes."),
    # ── Wolkenreich ──
    ("flauschling", "#115", "Flauschling", "wolkenreich", H, True,
     "Ausgedacht: so leicht wie eine Wolke und am liebsten im Halbschlaf."),
    ("mondhase", "#5", "Mondhase", "wolkenreich", H, False,
     "In Ostasien erzählt man, im Mondgesicht sei ein Hase zu sehen, der Reiskuchen stampft."),
    ("sylphe", "#134", "Sylphe", "wolkenreich", H, True,
     "Sylphen sind Luftgeister, die sich der Arzt Paracelsus vor 500 Jahren ausgedacht hat."),
    ("windgeist", "#144", "Windgeist", "wolkenreich", H, True,
     "Ein Luftelementar: Die Antike zählte Luft zu den vier Elementen."),
    ("engel", "#15", "Engel", "wolkenreich", U, True,
     "Engel sind in vielen Religionen Boten zwischen Himmel und Erde."),
    ("pegasus", "#117", "Pegasus", "wolkenreich", U, False,
     "Das geflügelte Pferd Pegasus ist auch ein Sternbild am Herbsthimmel."),
    ("hippogreif", "#68", "Hippogreif", "wolkenreich", U, False,
     "Vorne Adler, hinten Pferd – erfunden vom italienischen Dichter Ariosto."),
    ("roc", "#123", "Vogel Roch", "wolkenreich", S, False,
     "In »Tausendundeine Nacht« trägt der Riesenvogel Roch Elefanten durch die Luft."),
    ("donnervogel", "#135", "Donnervogel", "wolkenreich", S, False,
     "Bei vielen indigenen Völkern Nordamerikas macht der Donnervogel mit seinen Flügeln das Gewitter."),
    ("qilin", "#122", "Qilin", "wolkenreich", S, False,
     "Das chinesische Glückstier zeigt sich nur in friedlichen Zeiten."),
    ("phoenix", "#120", "Phönix", "wolkenreich", E, False,
     "Der Phönix verbrennt am Ende seines Lebens und steigt aus der Asche neu empor."),
    ("fenghuang", "#55", "Fenghuang", "wolkenreich", E, False,
     "Der chinesische Glücksvogel steht für Harmonie – oft zusammen mit dem Drachen."),
    ("wolkendrache", "#33", "Wolkendrache", "wolkenreich", E, True,
     "Ostasiatische Drachen haben keine Flügel und bringen den Regen."),
    # ── Drachenberge ──
    ("zwerg", "#49", "Zwerg", "drachenberge", H, False,
     "Zwerge schmieden in nordischen Sagen Schätze tief im Berg."),
    ("erdgeist", "#50", "Erdgeist", "drachenberge", H, False,
     "Ein Erdelementar aus Fels und Moos."),
    ("feuergeist", "#57", "Feuergeist", "drachenberge", H, False,
     "Ein Feuerelementar; Paracelsus nannte Feuergeister »Salamander«."),
    ("wasserspeier", "#58", "Wasserspeier", "drachenberge", H, False,
     "Wasserspeier an Kirchen leiten Regenwasser ab – und sollen böse Geister fernhalten."),
    ("ork", "#112", "Ork", "drachenberge", H, False,
     "Orks wurden durch die Bücher von J. R. R. Tolkien bekannt."),
    ("zyklop", "#36", "Zyklop", "drachenberge", U, False,
     "Der einäugige Riese Polyphem sperrte in der Odyssee Odysseus in seine Höhle."),
    ("oger", "#110", "Oger", "drachenberge", U, False,
     "Oger sind Menschenfresser-Riesen aus französischen Märchen – meist ziemlich dumm."),
    ("kokatrix", "#34", "Kokatrix", "drachenberge", U, False,
     "Halb Hahn, halb Drache: Nach mittelalterlichen Sagen schlüpft sie aus einem Hahnenei."),
    ("milchdrache", "#99", "Milchdrache", "drachenberge", U, False,
     "Ausgedacht: ein Drachenjunges, das noch Milch statt Feuer spuckt."),
    ("minotaurus", "#102", "Minotaurus", "drachenberge", S, False,
     "Der Stiermensch lebte im Labyrinth von Kreta, bis Theseus ihn besiegte."),
    ("mantikor", "#93", "Mantikor", "drachenberge", S, False,
     "Löwenleib, Flügel, Stachelschwanz: ein persisches Fabelwesen."),
    ("kerberos", "#29", "Kerberos", "drachenberge", S, False,
     "Der dreiköpfige Hund bewachte in der griechischen Sage den Eingang zur Unterwelt."),
    ("drache", "#43", "Roter Drache", "drachenberge", E, False,
     "Ein roter Drache ist das Wappentier von Wales."),
    ("feuerdrache", "#56", "Feuerdrache", "drachenberge", E, False,
     "Europäische Drachen speien Feuer und hüten Schätze."),
    ("jabberwock", "#78", "Jabberwock", "drachenberge", E, False,
     "Ein Ungeheuer aus einem Unsinnsgedicht von Lewis Carroll (»Alice hinter den Spiegeln«)."),
    # ── Nebelsee ──
    ("kappa", "#84", "Kappa", "nebelsee", H, False,
     "Japanischer Wassergeist mit einer Wasserschale auf dem Kopf – verbeugt er sich, verliert er seine Kraft."),
    ("shellycoat", "#129", "Shellycoat", "nebelsee", H, False,
     "Ein schottischer Bachgeist, dessen Muschelmantel bei jedem Schritt klappert."),
    ("asrai", "#16", "Asrai", "nebelsee", H, False,
     "Englische Wasserfeen, die im Sonnenlicht zu Wasser zerfließen."),
    ("wassergeist", "#141", "Wassergeist", "nebelsee", H, False,
     "Ein Wasserelementar; Paracelsus nannte Wassergeister »Undinen«."),
    ("selkie", "#126", "Selkie", "nebelsee", U, False,
     "Selkies sind Robben, die an Land ihr Fell ablegen – eine Sage von den schottischen Inseln."),
    ("jiaoren", "#80", "Jiaoren", "nebelsee", U, False,
     "Chinesische Meerleute, deren Tränen zu Perlen werden."),
    ("blaue_maenner", "#27", "Blauer Mann von Minch", "nebelsee", U, False,
     "Sturmgeister vor Schottland, die Seeleute mit Reimrätseln prüfen."),
    ("kelpie", "#86", "Kelpie", "nebelsee", S, False,
     "Das schottische Wasserpferd lockt Reiter ins Wasser."),
    ("nessie", "#107", "Nessie", "nebelsee", E, False,
     "Das Ungeheuer von Loch Ness: oft gesucht, nie gefunden."),
    ("seeschlange", "#127", "Seeschlange", "nebelsee", E, False,
     "Seeschlangen stehen auf alten Seekarten in den unbekannten Meeren."),
    # ── Nordland ──
    ("eisgeist", "#73", "Eisgeist", "nordland", H, False,
     "Ein Eiselementar aus Splittern und Schneeflocken."),
    ("draugr", "#45", "Draugr", "nordland", H, False,
     "Ein Wiedergänger aus isländischen Sagas, der Grabhügel bewacht."),
    ("bigfoot", "#26", "Bigfoot", "nordland", H, False,
     "Der Waldmensch Nordamerikas – angebliche Fußspuren gibt es viele, Beweise keine."),
    ("troll", "#137", "Troll", "nordland", U, False,
     "Norwegische Trolle werden im Sonnenlicht zu Stein."),
    ("yeti", "#0", "Yeti", "nordland", U, False,
     "Der »Schneemensch« des Himalaya; vermutete Spuren stammten meist von Bären."),
    ("werwolf", "#143", "Werwolf", "nordland", U, False,
     "Mensch bei Tag, Wolf bei Vollmond – eine Sage aus ganz Europa."),
    ("wendigo", "#142", "Wendigo", "nordland", U, False,
     "Ein Wintergeist aus Sagen der Algonkin-Völker Nordamerikas, Sinnbild für Hunger und Kälte."),
    ("yuki_onna", "#149", "Yuki-onna", "nordland", S, False,
     "Die japanische Schneefrau erscheint in Schneestürmen."),
    ("joetunn", "#82", "Jötunn", "nordland", S, False,
     "Die Riesen der nordischen Sage wohnen in Jötunheim."),
    ("eisdrache", "#72", "Eisdrache", "nordland", E, False,
     "Ausgedacht nach alten Drachensagen: Sein Atem friert alles ein."),
    # ── Geisterburg ──
    ("teufelchen", "#40", "Teufelchen", "geisterburg", H, False,
     "Kleine Teufel sind Spaßfiguren im Kasperltheater."),
    ("imp", "#75", "Imp", "geisterburg", H, False,
     "Imps sind kleine, lästige Kobolde aus englischen Sagen."),
    ("rauchgeist", "#52", "Rauchgeist", "geisterburg", H, True,
     "Der japanische Enenra besteht aus Rauch und zeigt sich nur reinen Herzen."),
    ("schemen", "#147", "Schemen", "geisterburg", H, True,
     "Ein Schemen ist ein Schattenbild – man sieht ihn nur aus dem Augenwinkel."),
    ("ghul", "#61", "Ghul", "geisterburg", H, False,
     "Ghule stammen aus arabischen Sagen und treiben sich auf Friedhöfen herum."),
    ("banshee", "#20", "Banshee", "geisterburg", U, True,
     "Die irische Banshee klagt laut – eine Ruhe-Safari ist nichts für sie."),
    ("kirke", "#88", "Kirke", "geisterburg", U, False,
     "Die Zauberin Kirke verwandelte in der Odyssee die Gefährten des Odysseus in Schweine."),
    ("oni", "#111", "Oni", "geisterburg", U, False,
     "Japanische Oger mit Hörnern und Keule; beim Fest Setsubun vertreibt man sie mit Bohnen."),
    ("dullahan", "#48", "Dullahan", "geisterburg", S, False,
     "Der irische kopflose Reiter trägt seinen Kopf unter dem Arm."),
    ("lich", "#91", "Lich", "geisterburg", S, False,
     "Ein untoter Zauberer aus Fantasy-Spielen."),
    ("yaksha", "#148", "Yaksha", "geisterburg", S, False,
     "Yakshas sind Naturgeister aus Indien, die Schätze unter der Erde hüten."),
    ("mephisto", "#97", "Mephisto", "geisterburg", S, False,
     "Der Teufel aus Goethes »Faust« – der Gelehrte Faust schließt mit ihm eine Wette ab."),
    ("abaddon", "#7", "Abaddon", "geisterburg", E, False,
     "Abaddon ist in alten Schriften der Name eines Engels des Abgrunds."),
    ("baal", "#19", "Baal", "geisterburg", E, False,
     "Baal war ein Gott im alten Syrien; spätere Sagen machten einen Dämonenfürsten daraus."),
    # ── Wüstenoase ──
    ("aziza", "#18", "Aziza", "oase", H, False,
     "Aziza sind hilfreiche Waldgeister aus Westafrika, die Jägern Wissen schenken."),
    ("mumie", "#103", "Mumie", "oase", H, False,
     "Im alten Ägypten wurden Tote einbalsamiert und in Leinenbinden gewickelt."),
    ("kaffeegeist", "#35", "Kaffeegeist", "oase", H, True,
     "Ausgedacht: Er duftet nach Kardamom – Kaffee kam einst über Arabien in die Welt."),
    ("basilisk", "#21", "Basilisk", "oase", H, False,
     "Der Basilisk, »kleiner König« der Schlangen, sollte mit seinem Blick versteinern."),
    ("dschinn", "#81", "Dschinn", "oase", U, True,
     "Dschinn sind Geister aus arabischen Sagen – der Flaschengeist aus Aladin ist einer."),
    ("naga", "#104", "Naga", "oase", U, False,
     "Nagas sind Schlangenwesen aus Indien und Südostasien, oft Hüter von Wasser."),
    ("ifrit", "#74", "Ifrit", "oase", S, False,
     "Ein besonders mächtiger Feuer-Dschinn aus »Tausendundeine Nacht«."),
    ("marid", "#94", "Marid", "oase", S, True,
     "Marids sind die stolzesten Dschinn und wohnen im Meer."),
    ("airavata", "#8", "Airavata", "oase", S, False,
     "Der weiße Elefant trägt in indischen Sagen den Gewittergott Indra."),
    ("sphinx", "#131", "Sphinx", "oase", E, False,
     "Die Sphinx von Gizeh ist über 4500 Jahre alt; die griechische Sphinx stellte Rätsel."),
    # ── nur Bibliothek (in der Ruhe-Safari schon in der Fantasie-Szene) ──
    ("wolpertinger", "#146", "Wolpertinger", None, U, False,
     "Ein bayerisches Fabeltier aus Hase, Ente und Reh – mit Geweih und Flügeln."),
]


def figur_bogen(bilder, palette):
    """16 Bilder (64 × 64) als 4 × 4-Bogen, RGBA."""
    pal = np.array([[0, 0, 0, 0]] + [list(c) + [255] for c in palette], dtype=np.uint8)
    bogen = np.zeros((N * 4, N * 4, 4), np.uint8)
    for r, zeile in enumerate(ZEILEN):
        for c in range(4):
            bogen[r * N:(r + 1) * N, c * N:(c + 1) * N] = pal[bilder[f"{zeile}{c + 1}"]]
    # als Indexbild speichern (Index 0 durchsichtig): ein Bruchteil der Größe
    idx = np.zeros((N * 4, N * 4), np.uint8)
    for r, zeile in enumerate(ZEILEN):
        for c in range(4):
            idx[r * N:(r + 1) * N, c * N:(c + 1) * N] = bilder[f"{zeile}{c + 1}"]
    p = Image.fromarray(idx, "P")
    p.putpalette([0, 0, 0] + [int(v) for c in palette for v in c])
    p.info["transparency"] = 0
    return p, Image.fromarray(bogen, "RGBA")


if __name__ == "__main__":
    ordner = sys.argv[1]
    # gleiche Reihenfolge wie die Kontaktbögen: alphabetisch sortierte Sheets
    alle = sorted(f for f in os.listdir(ordner) if f.lower().endswith((".png", ".jpg", ".jpeg", ".webp")))
    os.makedirs(PNG_ORDNER, exist_ok=True)
    eintraege = []
    vorschau = []
    for kid, schl, name, gruppe, selt, fliegt, info in TABELLE:
        datei = os.path.join(ordner, alle[int(schl[1:])])
        daten, bilder, palette = aufbereiten(datei)
        index_bild, bogen = figur_bogen(bilder, palette)
        index_bild.save(os.path.join(PNG_ORDNER, f"{kid}.png"), optimize=True, transparency=0)
        vorschau.append((kid, bogen))
        e = {"id": kid, "name": name, "gruppe": gruppe, "seltenheit": selt, "info": info, "fuss": daten["fuss"]}
        if fliegt:
            e["fliegt"] = True
        eintraege.append(e)
        print(kid, os.path.basename(datei)[:60], len(palette), "Farben")
    # selbst gezeichnete Wesen (kreaturen_zeichnen.py) und Maße (kreaturen_masse.py) behalten
    gruppen = dict(GRUPPEN)
    if os.path.exists(JSON_DATEI):
        with open(JSON_DATEI, encoding="utf-8") as f:
            bisher = json.load(f)
        gruppen = {**bisher.get("gruppen", {}), **GRUPPEN}
        alt_je_id = {e["id"]: e for e in bisher["kreaturen"]}
        for e in eintraege:
            for feld in ("mass", "groesse", "ruht", "zweit", "flug", "wasser"):
                if feld in alt_je_id.get(e["id"], {}):
                    e[feld] = alt_je_id[e["id"]][feld]
        ids = {e["id"] for e in eintraege}
        eintraege += [e for e in bisher["kreaturen"] if e["id"] not in ids]
    with open(JSON_DATEI, "w", encoding="utf-8") as f:
        json.dump({"gruppen": gruppen, "zeilen": ["ruhig", "bewegen", "aktion", "ausruhen", "bewegen2"], "spalten": 8,
                   "kreaturen": eintraege}, f, ensure_ascii=False, indent=1)
    if len(sys.argv) > 2:
        sp = 8
        zeilen = (len(vorschau) + sp - 1) // sp
        g = Image.new("RGBA", (sp * 256, zeilen * 256), (232, 240, 224, 255))
        for i, (_, b) in enumerate(vorschau):
            g.alpha_composite(b, ((i % sp) * 256, (i // sp) * 256))
        g.save(sys.argv[2])
    print(len(eintraege), "Kreaturen")
