"""
Canonical catalog of student/teacher-facing tools for the availability system.

This is the single source of truth for:
  - which tools appear on /aktivitaeten, /simulationen and /tools,
  - which capabilities (use/host/create/upload) each tool actually has, and
  - the default allow/deny per audience (teacher | student) when no admin or
    class-teacher override exists.

Availability overrides (see models.ToolAvailability) supersede these defaults.
Keeping defaults here preserves today's behaviour out of the box: e.g. students
may use activities but not host them, and the teacher-only Tools surface stays
teacher-only until an admin opens something up.

To gate a new tool, add one CatalogTool entry — the admin grid, the resolved
`/availability/me` map and the enforcement guards all read from this list.
"""
from dataclasses import dataclass, field

# The four capability kinds. Not every tool has every one; a tool lists only the
# capabilities it really exposes.
CAPABILITIES = ("use", "host", "create", "upload")

CAPABILITY_LABELS = {
    "use": "Öffnen/Beitreten",
    "host": "Hosten",
    "create": "Erstellen",
    "upload": "Hochladen",
}


@dataclass(frozen=True)
class CatalogTool:
    slug: str
    label: str
    icon: str
    surface: str  # "aktivitaeten" | "simulationen" | "tools"
    # capability -> {"teacher": default_allowed, "student": default_allowed}
    capabilities: dict[str, dict[str, bool]] = field(default_factory=dict)


def _cap(teacher: bool, student: bool) -> dict[str, bool]:
    return {"teacher": teacher, "student": student}


# ── the catalog ────────────────────────────────────────────────────────────────
# Defaults mirror current behaviour: activities are student-usable, hosting stays
# teacher-only, and the Tools surface is teacher-only across the board.

CATALOG: list[CatalogTool] = [
    # ── Aktivitäten ──
    # Caputh & TaskCrawler author via file upload (no separate builder endpoint),
    # so their authoring capability is "upload", not "create".
    CatalogTool("caputh", "🎲 Caputh", "🎲", "aktivitaeten", {
        "use": _cap(True, True),
        "host": _cap(True, False),
        "upload": _cap(True, True),
    }),
    # Wissenswand: Caputh als Wand aus Kategorien × Werten (api/wissenswand.py).
    # Läuft über die Caputh-Endpunkte; sperrt man Caputh, ist auch die Wand gesperrt.
    CatalogTool("wissenswand", "🧱 Wissenswand", "🧱", "aktivitaeten", {
        "use": _cap(True, True),
        "host": _cap(True, False),
        "upload": _cap(True, False),
    }),
    # Karten: Atlas mit Themenebenen, Kartensätze, Arbeitsblätter, Kartenquiz per Code.
    # Erscheint auch auf der Tools-Übersicht (Karte dort von Hand eingetragen).
    CatalogTool("karten", "🗺️ Karten", "🗺️", "aktivitaeten", {
        "use": _cap(True, True),
        "host": _cap(True, False),
        "create": _cap(True, False),
        "upload": _cap(True, False),
    }),
    CatalogTool("bingo", "🎰 Bingo", "🎰", "aktivitaeten", {
        "use": _cap(True, True),
        "host": _cap(True, False),
        "create": _cap(True, True),
    }),
    CatalogTool("exitgame", "🗝️ TaskCrawler", "🗝️", "aktivitaeten", {
        "use": _cap(True, True),
        "host": _cap(True, False),
        "upload": _cap(True, True),
    }),
    CatalogTool("challenge", "⚔️ Challenge", "⚔️", "aktivitaeten", {
        "use": _cap(True, True),
        "host": _cap(True, False),
        "upload": _cap(True, True),
    }),
    CatalogTool("lueckentext", "🧩 Lückentext", "🧩", "aktivitaeten", {
        "use": _cap(True, True),
        "host": _cap(True, False),
        "create": _cap(True, True),
        "upload": _cap(True, True),
    }),
    CatalogTool("zeitstrahl", "📏 Zeitstrahl", "📏", "aktivitaeten", {
        "use": _cap(True, True),
        "create": _cap(True, True),
        "upload": _cap(True, True),
    }),
    # Übung ist ein Aufgabenformat, kein Modell zum Ausprobieren: eigenes
    # Tempo, eigener QR, kein Host.
    CatalogTool("uebung", "📚 Übung", "📚", "aktivitaeten", {
        "use": _cap(True, True),
    }),
    # Minen-Quiz: Minesweeper, Minen werden mit Fragen entschärft (DDA wählt
    # die Frage). Fragen und Feldgröße stehen in den Sitzungs-Einstellungen.
    CatalogTool("minenquiz", "💣 Minen-Quiz", "💣", "aktivitaeten", {
        "use": _cap(True, True),
    }),
    # ── Simulationen (Modelle zum Ausprobieren — wie die Aktivitäten für alle offen) ──
    # Tippen rechnet im Browser: kein Hosten, kein Erstellen — die Sitzung ist
    # nur der Beitritts-Code (siehe routers/tool_sessions.py).
    CatalogTool("tippen", "⌨️ Tippen", "⌨️", "simulationen", {
        "use": _cap(True, True),
        "host": _cap(True, False),
        "upload": _cap(True, False),
    }),
    # Maus-Führerschein rechnet im Browser: kein Hosten, kein Erstellen — die
    # Sitzung ist nur der Beitritts-Code (siehe routers/tool_sessions.py).
    CatalogTool("maus", "🐭 Maus-Führerschein", "🐭", "simulationen", {"use": _cap(True, True)}),
    # KI-Kompass: Raster-Selbsteinschätzung + KI-Führerschein; der Stand liegt am Konto,
    # die Sitzung spiegelt ihn für die Lehrkraft (routers/kikompass.py).
    CatalogTool("kikompass", "🧭 KI-Kompass", "🧭", "simulationen", {"use": _cap(True, True)}),
    CatalogTool("markieren", "🖍️ Markieren & Bearbeiten", "🖍️", "simulationen", {"use": _cap(True, True)}),
    CatalogTool("pcbau", "🪛 PC-Werkstatt", "🪛", "simulationen", {"use": _cap(True, True)}),
    CatalogTool("klikk", "📱 Klikk", "📱", "simulationen", {"use": _cap(True, True)}),
    CatalogTool("medien", "📜 Geschichte der Medien", "📜", "simulationen", {"use": _cap(True, True)}),
    CatalogTool("elemon", "🐾 Elemon", "🐾", "aktivitaeten", {"use": _cap(True, True)}),
    CatalogTool("bestiarium", "📖 Das zerstreute Bestiarium", "📖", "aktivitaeten", {"use": _cap(True, True)}),
    CatalogTool("groessen", "🪜 Größen & Einheiten", "🪜", "simulationen", {
        "use": _cap(True, True),
    }),
    CatalogTool("rechenzeichen", "➗ Rechenzeichen", "➗", "simulationen", {
        "use": _cap(True, True),
    }),
    CatalogTool("prozent", "💯 Prozent- und Zinsrechnung", "💯", "simulationen", {
        "use": _cap(True, True),
    }),
    CatalogTool("dreiecke", "△ Dreiecke", "△", "simulationen", {
        "use": _cap(True, True),
    }),
    CatalogTool("trigonometrie", "🔺 Trigonometrie", "🔺", "simulationen", {
        "use": _cap(True, True),
    }),
    CatalogTool("stochastik", "🎲 Daten und Stochastik", "🎲", "simulationen", {
        "use": _cap(True, True),
    }),
    CatalogTool("quadratisch", "⛲ Quadratische Funktionen", "⛲", "simulationen", {
        "use": _cap(True, True),
    }),
    CatalogTool("kreis", "⭕ Kreis", "⭕", "simulationen", {
        "use": _cap(True, True),
    }),
    CatalogTool("koerper", "🧊 Körper", "🧊", "simulationen", {
        "use": _cap(True, True),
    }),
    CatalogTool("stellenwert", "🔢 Stellenwerttafeln", "🔢", "simulationen", {
        "use": _cap(True, True),
    }),
    CatalogTool("zahlenbereiche", "🪆 Zahlenbereiche", "🪆", "simulationen", {
        "use": _cap(True, True),
    }),
    CatalogTool("brueche", "🍕 Brüche", "🍕", "simulationen", {
        "use": _cap(True, True),
    }),
    CatalogTool("lgs", "🔀 Lineare Gleichungssysteme", "🔀", "simulationen", {
        "use": _cap(True, True),
    }),
    CatalogTool("aehnlichkeit", "🔍 Ähnlichkeit und Maßstab", "🔍", "simulationen", {
        "use": _cap(True, True),
    }),
    CatalogTool("strahlensaetze", "📏 Strahlensätze", "📏", "simulationen", {
        "use": _cap(True, True),
    }),
    CatalogTool("schriftlich", "✏️ Schriftliche Rechenverfahren", "✏️", "simulationen", {
        "use": _cap(True, True),
    }),
    CatalogTool("farbmodelle", "🎨 Farbmodelle (jetzt Blatt in Digitale Bilder)", "🎨", "simulationen", {
        "use": _cap(True, True),
    }),
    # Rechenregeln: eigenes Tempo, eigener QR, kein Host.
    CatalogTool("rechenregeln", "🍎 Rechenregeln", "🍎", "simulationen", {
        "use": _cap(True, True),
    }),
    CatalogTool("gleichungswaage", "⚖️ Gleichungswaage", "⚖️", "simulationen", {
        "use": _cap(True, True),
    }),
    CatalogTool("abacus", "🧮 Abakus", "🧮", "simulationen", {
        "use": _cap(True, True),
    }),
    CatalogTool("bildformate", "🖼️ Digitale Bilder", "🖼️", "simulationen", {
        "use": _cap(True, True),
    }),
    CatalogTool("vierecke", "📐 Vierecke", "📐", "simulationen", {
        "use": _cap(True, True),
    }),
    CatalogTool("geometrie", "📏 Geometrie", "📏", "simulationen", {
        "use": _cap(True, True),
    }),
    CatalogTool("funktionen", "📈 Funktionen und Koordinatensystem", "📈", "simulationen", {
        "use": _cap(True, True),
    }),
    # Ein Werkzeug mit zwei Reitern (Sprachmodell + Bilder): beide erklaeren
    # dieselbe Sache — dass eine Maschine wuerfelt statt zu denken — und teilen
    # deshalb einen Code, eine Sitzung und den Zufallswert dazwischen.
    CatalogTool("ki", "🤖 KI-Werkstatt", "🤖", "simulationen", {
        "use": _cap(True, True),
    }),
    # 3D-Übersicht, Größen, Entfernungen, Galerie und Flugmodus mit
    # Forschungsaufträgen — rechnet ganz im Browser, Fortschritt bleibt dort.
    CatalogTool("sonnensystem", "🪐 Sonnensystem", "🪐", "simulationen", {
        "use": _cap(True, True),
    }),
    # Verkehrssicherheit zu Fuß auf der echten Karte um die Schule
    # (OpenStreetMap), GTA-artige Draufsicht — rechnet im Browser.
    CatalogTool("verkehr", "🚦 GTA – Ganztagsaufmerksamkeit im Verkehr", "🚦", "simulationen", {
        "use": _cap(True, True),
    }),
    # Lebenssimulation: fünf Jahre nach der 10. Klasse — Job, Wohnung, Geld,
    # Steuern, Anträge. Rechnet im Browser; die Lehrkraft sieht Stand + Protokoll.
    CatalogTool("leben", "🎸 Rock your Life", "🎸", "simulationen", {
        "use": _cap(True, True),
    }),
    # Klassenmusizieren: Lehrkraft startet ein Arrangement, jede·r sieht die
    # eigene Stimme im selben Takt (Server-Uhr), nur der Beamer macht Ton.
    CatalogTool("playalong", "🥁 Play-Along", "🥁", "simulationen", {
        "use": _cap(True, True),
        "host": _cap(True, False),
    }),
    # Duell zu zweit auf dem Raster: Knaller legen, Kisten sprengen; alle 20 s
    # eine Frage der Lehrkraft, wer zuerst richtig antwortet, bekommt ein
    # Power-up. Der Server führt jedes Duell (routers/knallduell.py).
    CatalogTool("knallduell", "💥 Knall-Duell", "💥", "aktivitaeten", {
        "use": _cap(True, True),
        "host": _cap(True, False),
    }),
    # Ball aus Fragen: Die Lehrkraft wickelt eine Frage aus, wer die passende
    # Antwort hat, meldet sich und liest vor, die Klasse flaggt Falsches
    # (routers/zettelbombe.py, Regeln in zettelbombe_spiel.py).
    CatalogTool("zettelbombe", "💣 Zettelbombe", "💣", "aktivitaeten", {
        "use": _cap(True, True),
        "host": _cap(True, False),
    }),
    # Vokabeltrainer: Lehrwerke und Kapitel, Zeitplan im Browser, Lernstand je Person
    # (routers/vokabeln.py, Plan: docs/plan-vokabeltrainer.md).
    CatalogTool("vokabeln", "🔤 Vokabeltrainer", "🔤", "aktivitaeten", {
        "use": _cap(True, True),
        "host": _cap(True, False),
    }),
    # Karteikarten-Builder: Werkzeug ohne Sitzung, alles im Browser (JSON, PDF, Word).
    CatalogTool("karteikarten", "🗂️ Karteikarten-Builder", "🗂️", "aktivitaeten", {
        "use": _cap(True, True),
    }),
    CatalogTool("algo", "🔀 Algorithmen-Werkstatt", "🔀", "simulationen", {
        "use": _cap(True, True),
    }),
    CatalogTool("pixel", "👾 Pixel-Studio", "👾", "simulationen", {"use": _cap(True, True)}),
    # Küstendynamik: Querschnitt mit Erosion und Küstenschutz, Längsstrom
    # in der Draufsicht, Gezeiten — rechnet ganz im Browser.
    CatalogTool("kueste", "🌊 Küstendynamik", "🌊", "simulationen", {
        "use": _cap(True, True),
    }),
    # Aufbau der Erde: Keilschnitt, Tiefenprofil, Erdbebenwellen und
    # Mantelkonvektion — rechnet ganz im Browser.
    CatalogTool("erdaufbau", "🌍 Aufbau der Erde", "🌍", "simulationen", {
        "use": _cap(True, True),
    }),
    # Wilson-Zyklus: ein Ozean öffnet und schließt sich im Querschnitt.
    CatalogTool("wilson", "🌋 Wilson-Zyklus", "🌋", "simulationen", {
        "use": _cap(True, True),
    }),
    # Regel-Labor: Ersetzungsregeln lassen Labyrinthe und Grundrisse wachsen.
    CatalogTool("regeln", "🧬 Regel-Labor", "🧬", "simulationen", {
        "use": _cap(True, True),
    }),
    # Wellenfunktionskollaps (Wave Function Collapse): Kacheln und Vorlagen mit Randbedingungen.
    CatalogTool("wfc", "🧩 Wellenfunktionskollaps", "🧩", "simulationen", {
        "use": _cap(True, True),
    }),
    # Spielalgorithmen: prozedurale Spielwelten (Labyrinthe, BSP, Hoehlen, Poisson, Rauschen, A*, Dormans-Zyklen).
    CatalogTool("spielalgo", "🎲 Spielalgorithmen", "🎲", "simulationen", {
        "use": _cap(True, True),
    }),
    # Fraktales Wachstum: diffusionsbegrenzte Aggregation in 2D und 3D.
    CatalogTool("dla", "🪸 Fraktales Wachstum", "🪸", "simulationen", {
        "use": _cap(True, True),
    }),
    # Cyberspace: sechzehn Hacking-Minispiele im isometrischen Neon-Netz.
    CatalogTool("hacking", "🕶️ Cyberspace – Hacking-Spiele", "🕶️", "simulationen", {
        "use": _cap(True, True),
    }),
    # Stadtentwicklung: roemische, europaeische und amerikanische Staedte auf
    # Zufallsgelaende wachsen lassen, selbst planen und pruefen.
    CatalogTool("stadt", "🏘️ Stadtentwicklung", "🏘️", "simulationen", {
        "use": _cap(True, True),
    }),
    # Diagramm-Werkstatt: Ablaufdiagramme und Mindmaps in D2 (Bausteine oder Code).
    CatalogTool("diagramme", "🔀 Diagramm-Werkstatt", "🔀", "simulationen", {
        "use": _cap(True, True),
    }),
    # Erosion: Regen formt Zufallsgelaende (Wassererosion + Rutschungen).
    CatalogTool("erosion", "🌧️ Erosion", "🌧️", "simulationen", {
        "use": _cap(True, True),
    }),
    # Vulkane: Schild- und Schichtvulkan wachsen aus dem Magma (SiO2, Gas).
    CatalogTool("vulkan", "🌋 Vulkane", "🌋", "simulationen", {
        "use": _cap(True, True),
    }),
    # Stromkreise: Schaltungen bauen, Strom fliessen sehen (Gleich- und Wechselstrom).
    CatalogTool("stromkreis", "💡 Stromkreise", "💡", "simulationen", {
        "use": _cap(True, True),
    }),
    # Druck & Strömung: Wasser und Luft in Rohren, Behältern, Zylindern (rechnet wie ein Stromkreis).
    CatalogTool("stroemung", "💧 Druck & Strömung", "💧", "simulationen", {
        "use": _cap(True, True),
    }),
    # Baumleben: Lebenslauf eines Baumes, Stoffströme, Fotosynthese, Bäume bestimmen, Spiel.
    CatalogTool("baum", "🌳 Baumleben", "🌳", "simulationen", {
        "use": _cap(True, True),
    }),
    # Periodensystem: Elemente nachschlagen, typische Reaktionen fuehren in die
    # Gleichungswaage.
    CatalogTool("pse", "🧪 Periodensystem", "🧪", "simulationen", {
        "use": _cap(True, True),
    }),
    # Atommodelle: vom Teilchen- zum Orbitalmodell, dazu das Bindungslabor.
    CatalogTool("atommodelle", "⚛️ Atommodelle", "⚛️", "simulationen", {
        "use": _cap(True, True),
    }),
    # Strukturformeln: IUPAC-Name eintippen, Strukturformel sehen.
    CatalogTool("strukturformeln", "⬡ Strukturformeln", "⬡", "simulationen", {
        "use": _cap(True, True),
    }),
    # Schichtenmodell: ein Foto reist durch OSI/TCP-IP von Erfurt nach Tokio,
    # dazu Mission (ASCII, DNS, Routing) und Fehlersuche.
    CatalogTool("schichten", "📶 Schichtenmodell", "📶", "simulationen", {
        "use": _cap(True, True),
    }),
    # Leviathan – Kunst des Regierens: vernetzte Regierungssimulation (inspiriert
    # von Vesters Vernetztem Denken). Rechnet im Browser; die Lehrkraft legt
    # Krisenstufe, Drehbuch und heikle Ereignisse an der Sitzung fest.
    CatalogTool("leviathan", "🐋 Leviathan", "🐋", "simulationen", {
        "use": _cap(True, True),
    }),
    # ── Tools (teacher surface — students default off) ──
    CatalogTool("schreibraum", "📝 Schreibraum", "📝", "tools", {
        "use": _cap(True, False),
        "create": _cap(True, False),
    }),
    # Barometer / Exit Ticket / Auktion: a session is the artifact — creating it
    # is the host act, so a single "host" capability covers authoring+hosting.
    CatalogTool("barometer", "🧭 Umfrage", "🧭", "tools", {
        "use": _cap(True, False),
        "host": _cap(True, False),
    }),
    CatalogTool("exit-ticket", "🎫 Exit Ticket", "🎫", "tools", {
        "use": _cap(True, False),
        "host": _cap(True, False),
    }),
    CatalogTool("auktion", "🏷️ Auktion", "🏷️", "tools", {
        "use": _cap(True, False),
        "host": _cap(True, False),
    }),
    CatalogTool("classroom", "🖥️ Tafelorganizer", "🖥️", "tools", {
        "use": _cap(True, False),
    }),
    CatalogTool("stundenplaner", "📋 Stundenplaner", "📋", "tools", {
        "use": _cap(True, False),
        "create": _cap(True, False),
    }),
    CatalogTool("wettkampf", "🏆 Wettkämpfe", "🏆", "tools", {
        "use": _cap(True, False),
        "create": _cap(True, False),
    }),
    CatalogTool("sportfest", "🏃 Sportfest", "🏃", "tools", {
        "use": _cap(True, False),
        "create": _cap(True, False),
    }),
    # Nachschlagewerk (nur lesen): Methoden aus Didaktik, Pädagogik, Psychologie.
    CatalogTool("kompendium", "📚 Methoden-Kompendium", "📚", "tools", {
        "use": _cap(True, False),
    }),
    # »Was kann TT?«: die Feature-Liste zum Durchsuchen (nur lesen).
    CatalogTool("ueberblick", "🧾 Was kann TT?", "🧾", "tools", {
        "use": _cap(True, False),
    }),
    # Curriculum-Abgleich der Fachschaft (nur Lehrkräfte).
    CatalogTool("curriculum", "🧭 Curriculinator", "🧭", "tools", {
        "use": _cap(True, False),
    }),
    # Fragmente: students may USE boards shared with their class (default on);
    # creating a collection is teacher-only. Per-collection access is further
    # governed by the collection's own ACL grants.
    CatalogTool("fragmente", "🗂️ Fragmente", "🗂️", "tools", {
        "use": _cap(True, True),
        "create": _cap(True, False),
    }),
    # Snap!: der Editor läuft lokal (frontend/public/snap), "create" deckt das
    # Speichern eigener Programme in der Hauspokal-Bibliothek ab.
    # Main Character: Lebenssimulation bis zum Abschluss (Fragebogen,
    # Charakterbogen, Zeugnis). Liegt unter Tools, Schüler·innen dürfen mitmachen;
    # die Sitzung sammelt nur anonyme Werte (routers/main_character.py).
    CatalogTool("main-character", "👑 Main Character", "👑", "tools", {
        "use": _cap(True, True),
    }),
    # Ruhe-Safari: Lautstärke-Begleiter für den Beamer. Misst nur im Browser,
    # die Sitzung (je Klasse, freiwillig) hält nur den Verlauf der Zusammenfassungen.
    CatalogTool("ruhe-safari", "🦒 Ruhe-Safari", "🦒", "tools", {
        "use": _cap(True, False),
    }),
    CatalogTool("snap", "🧱 Snap!", "🧱", "tools", {
        "use": _cap(True, False),
        "create": _cap(True, False),
    }),
]

BY_SLUG: dict[str, CatalogTool] = {t.slug: t for t in CATALOG}


def default_allowed(slug: str, capability: str, audience: str) -> bool:
    """Catalog default for a (tool, capability, audience) with no override.

    Returns False if the tool doesn't exist or doesn't expose the capability.
    """
    tool = BY_SLUG.get(slug)
    if not tool or capability not in tool.capabilities:
        return False
    return tool.capabilities[capability].get(audience, False)
