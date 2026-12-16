"""Was ein TaskCrawler in 2.5D nutzen kann: Ansichten, Stile, Objekte, Werkzeuge.

Eine Quelle für beides: die Prüfung beim Hochladen (routers/exitgame.py) und
die Liste `_katalog` in der interaktiven Vorlage, die eine KI beim Ausfüllen liest.
Muss zum Frontend passen — ein Test dort vergleicht die Schlüssel:
  ansichten  → ANSICHTEN in frontend/src/app/play/taskcrawler/[code]/page.tsx
  stile      → STILE in frontend/src/components/gebaeude/szene.ts
  objekte    → OBJEKTE in frontend/src/lib/gebaeude/objekte.ts
  werkzeuge  → SIM_STATIONEN in frontend/src/components/exitgame/SimStation.tsx
"""

from .module import MODULE

ANSICHTEN = {
    "folien": "Klassisch Folie für Folie.",
    "gebaeude": "Haus: jeder Abschnitt ein Stockwerk, die Tür wird die Treppe hinauf.",
    "verlies": "Verlies: Ebenen gehen hinab, nur die aktuelle ist zu sehen, dunkel mit Fackel; "
               "Monster in den Aufgabenräumen, ein Boss bewacht jede Treppe.",
    "ebene": "Ebene: die Abschnitte liegen nebeneinander, eine verschlossene Tür in der Wand führt weiter.",
    "frei": "3D-Welt: gemalte Landschaft, die Figur läuft frei (Kamera über der Schulter). Der Stil bestimmt die Welt: "
            "'wald' (Standard) ist ein Wald mit Lichtungen, 'winter' ein Winterwald, 'oase' eine Oase mit Palmen, "
            "'pilze' ein Leuchtpilzwald bei Nacht, 'garten' ein Garten mit Hecken, Kieswegen und Beeten, 'dorf' ein "
            "Fachwerkdorf, die Kulturdörfer (savanne, praerie, china, indien, japan, orient, suedsee, reisfeld, steppe) "
            "Dörfer mit Häusern ihrer Kultur an den Pfaden, die "
            "Höhlenstile (hoehle, steinzeit, lava) sind Höhlen, alle anderen ein möbliertes Gebäude in diesem Baustil. "
            "Jede Aufgabe ist ein kleiner Kampf gegen ein Monster (falsche Antwort = Gegenschlag), Türen bewacht ein "
            "Boss; Erklärungen stecken als Info-Splitter im Erz und werden mit drei Hieben abgebaut. Braucht WebGL.",
}

STILE = {
    "klassisch": "Helles Haus mit braunen Wänden (Standard im Haus).",
    "beton": "Grauer Sichtbeton, flache Wände.",
    "neon": "Dunkles Glas, leuchtende Zimmer mit roten Lichtsäulen.",
    "garten": "Gartenpalast: helle Mauern mit Hecken obenauf, am Wasser.",
    "verlies": "Dunkler Stein (Standard im Verlies).",
    "burg": "Burg: hohe Steinmauern mit roten Zinnen, Steinfliesen.",
    "holz": "Holzhütte: Dielenboden, dunkle Balken.",
    "eis": "Eispalast: hellblaues Eis mit Schneekappen.",
    "wueste": "Wüstentempel: Sandstein, blaue Türen, gefliester Boden.",
    "raumstation": "Raumstation: dunkles Metall, türkis leuchtende Zimmer.",
    "lava": "Lavahöhle: schwarzer Fels, glühende Zimmer — passt zum Verlies.",
    # Epochen — gut für "stile" (ein Stil je Abschnitt), z.B. eine Reise durch die Geschichte
    "steinzeit": "Steinzeithöhle: Erdboden, grobe Felswände.",
    "antike": "Antiker Tempel: Marmorfliesen, weiße Säulenwände, Terrakotta.",
    "mittelalter": "Mittelalter: Fachwerk mit weißen Wänden und dunklen Balken.",
    "gotisch": "Gotik: hohe dunkle Steinmauern, Zimmer leuchten violett wie Kirchenfenster.",
    "viktorianisch": "Viktorianisch (19. Jh.): Parkett, grüne Tapete, Goldleisten, Gusseisen.",
    "retro": "Retro (1970er): oranger Teppich, cremefarbene Wände, olivgrüne Türen.",
    # Natur — in der Ansicht "frei" eigene Welten, sonst Hecken bzw. Felswände
    "wald": "Wald: hohe Stämme, Büsche, Lichtungen (Standard der 3D-Welt).",
    "hoehle": "Tropfsteinhöhle: grauer Fels, türkis leuchtende Kristalle.",
    "winter": "Winterwald: Tannen mit Schneekappen, verschneiter Boden.",
    "oase": "Oase: Sand, Palmen, Sandsteinfelsen, grüne Plätze am Wasser.",
    "pilze": "Leuchtpilzwald: Nacht, Riesenpilze mit leuchtenden Hüten.",
    # Dörfer — in der Ansicht "frei" Häuser an den Pfaden einer Lichtung, sonst Wände in der Hausfarbe mit Dach
    "dorf": "Fachwerkdorf: Dorfhäuser mit Fachwerk, Laubbäume, Erdwege.",
    "savanne": "Lehmdorf der Savanne: Rundhütten mit Strohdach, Kornspeicher, Baobabs.",
    "praerie": "Tipi-Lager der Prärie: bemalte Tipis, Langhäuser aus Rinde, Totempfähle.",
    "china": "Dorf am Gelben Fluss: Hofhäuser mit geschwungenen Dächern, Pagode, Ehrentore.",
    "indien": "Tempeldorf in Indien: bunte Flachdachhäuser, Tempelturm, Stufenbrunnen, Palmen.",
    "japan": "Bergdorf in Japan: Minka mit Strohdach, Schreine mit Torii, Steinlaternen, Kirschbäume.",
    "orient": "Wüstendorf im Orient: weiße Flachdachhäuser mit Markisen, Moschee, Palmen.",
    "suedsee": "Inseldorf der Südsee: Stelzenhäuser mit Palmdach, Palmen, Sandwege.",
    "reisfeld": "Dorf am Reisfeld (Südostasien): Stelzenhäuser, Stupa, Kornspeicher.",
    "steppe": "Jurtenlager der Steppe: Jurten mit bunten Bändern, Blockhäuser, weites Grasland.",
}

# Minispiele der 3D-Welt ("frei") — muss zu KAMPF_ARTEN/BOSS_ARTEN in frontend/src/lib/gebaeude/kampf.ts passen
MINISPIELE = {
    "konter": "Konter: im richtigen Moment zuschlagen, wenn der Ring schrumpft.",
    "ausweichen": "Ausweichen: in die Richtung springen, aus der der Angriff nicht kommt.",
    "folge": "Kombo: eine Tastenfolge rechtzeitig nachdrücken.",
    "block": "Schildblock: den Schild laden und im Fenster loslassen.",
    "ziel": "Schwachstelle: leuchtende Stellen am Monster treffen.",
}
BOSS_MINISPIELE = {
    "runen": "Runen: eine Runenfolge merken und nachlegen.",
    "kraft": "Kräftemessen: schnell genug drücken, um den Boss wegzuschieben.",
}

OBJEKTE = {
    "pult": "Schreibtisch (Standard)",
    "computer": "Computer",
    "kuckucksuhr": "Kuckucksuhr",
    "globus": "Globus",
    "regal": "Bücherregal (Standard für 'example')",
    "mikroskop": "Mikroskop",
    "tafel": "Tafel (Standard für 'explanation')",
    "laborbank": "Labortisch",
    "tresor": "Tresor",
    "teleskop": "Teleskop",
    "kalender": "Wandkalender (Standard für kind 'timeline')",
    "waage": "Waage",
    "abakus": "Abakus",
    "monster": "Monster — liegt besiegt am Boden, sobald gelöst (Standard für Aufgaben im Verlies)",
    "boss": "Bossmonster (steht im Verlies ohnehin vor jeder Treppe)",
    # Medien durch die Zeit
    "hoehlenwand": "Felswand mit Höhlenmalerei (Tiere in Ocker, Handabdruck)",
    "tontafel": "Tontafel mit Keilschrift auf einem Holzblock",
    "schriftrolle": "Papyrusrolle auf dem Tisch, Rollen im Korb",
    "buch": "Handschrift mit bunter Initiale am Lesepult, Kerze",
    "druckerpresse": "Gutenbergs Druckerpresse",
    "zeitung": "Zeitungsständer mit Stapel und Schlagzeile",
    "telegraph": "Telegraf mit Morsetaste und Papierstreifen",
    "telefon": "Kurbeltelefon aus Holz an der Wand",
    "radio": "Röhrenradio",
    "filmprojektor": "Filmprojektor mit zwei Spulen und Lichtkegel",
    "fernseher": "Röhrenfernseher der 50er mit Zimmerantenne",
    "grossrechner": "Großrechner-Schränke mit Lämpchen (ENIAC-Zeit)",
    "laptop": "Laptop",
    "smartphone": "Smartphone mit App-Kacheln",
    "tablet": "Tablet",
    "kopfhoerer": "Kopfhörer auf einem Ständer (Musik, Streaming)",
    "grafiktablett": "Bildschirm mit Bildbearbeitung, Zeichenbrett und Stift",
    "kikern": "KI-Rechenzentrum: Server mit leuchtendem neuronalen Netz",
    "lagerfeuer": "Lagerfeuer im Steinkreis (Erzählen vor der Schrift)",
    "quipu": "Knotenschnüre der Inka an einem Stab",
    "orakelknochen": "Orakelknochen und Schildkrötenpanzer mit Zeichen (China)",
    "faltbuch": "Maya-Faltbuch (Codex) auf einem Steinsockel",
    "tastenhandy": "Tastenhandy der 2000er mit grünem Display",
    "retropc": "Röhren-PC der 70er/80er mit grüner Schrift",
}

# Jedes Werkzeug: was es ist und welche Schlüssel "config" kennt. Ein "?" am
# Schlüssel heißt optional; "a|b|c" heißt: genau einer dieser Werte.
# Module nennen das unter "station" in ihrer modul.json; hier steht nur, was
# kein Modul ist.
def _station(m: dict) -> dict:
    st = m["station"]
    eintrag = {"name": st.get("vorlagenName", m["titel"]), "config": st["config"]}
    if st.get("hinweis"):
        eintrag["hinweis"] = st["hinweis"]
    return eintrag


WERKZEUGE = {
    "binaerrechner": {"name": "Binär-Rechner", "config": {"zahl": "Startzahl 0-255"}},
    **{slug: _station(m) for slug, m in MODULE.items() if m.get("station")},
}

KATALOG = {
    "_lies_mich": "Nachschlageliste für die 2.5D-Felder. Nur lesen — beim Hochladen wird sie ignoriert.",
    "gebaeude.ansicht": ANSICHTEN,
    "gebaeude.stil": STILE,
    "gebaeude.stile": "Liste mit einem Stil je Abschnitt (Werte wie gebaeude.stil), z.B. [\"steinzeit\", \"gotisch\", \"neon\"]; fehlt ein Eintrag (oder ist er null), gilt gebaeude.stil.",
    "gebaeude.minispiele": "true (Standard) oder false: in der 3D-Welt Kämpfe vor Aufgaben und Bosse an den Türen — "
                           "false schaltet sie ab (Infos sind dann Erz).",
    "slide.minispiel (Aufgabe)": MINISPIELE,
    "slide.minispiel (Erklärung/Beispiel)": "Sammelspiel statt Erz, Werte wie bei der Aufgabe (ohne Gegner); fehlt es, wird Erz abgebaut.",
    "slide.minispiel (Tür)": BOSS_MINISPIELE,
    "slide.station": OBJEKTE,
    "task.sim": WERKZEUGE,
}


def sim_fehler(sim, where: str) -> list[str]:
    """'sim' an einer TaskCrawler-Aufgabe, an Erklärung/Beispiel oder an einer
    Caputh-Frage: ein Werkzeug aus WERKZEUGE, config ein Objekt."""
    if sim is None:
        return []
    if not isinstance(sim, dict) or sim.get("tool") not in WERKZEUGE:
        tool = sim.get("tool") if isinstance(sim, dict) else sim
        return [f"{where}: 'sim.tool' '{tool}' gibt es nicht (erlaubt: {', '.join(sorted(WERKZEUGE))})"]
    if sim.get("config") is not None and not isinstance(sim.get("config"), dict):
        return [f"{where}: 'sim.config' muss ein Objekt sein, z.B. {{\"gleichung\": \"3x + 4 = 19\"}}"]
    return []
