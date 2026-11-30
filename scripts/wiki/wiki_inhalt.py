"""Wiki-Inhalt erzeugen: eine Seite je Feature aus features.yml + GitHub-Wiki-Abschnitt,
Vorlagen-Abschnitt je Werkzeug mit Vorlagen, Querverweise. Läuft im API-Container (yaml).
Aufruf: python wiki_inhalt.py <features.yml> <ghwiki-ordner>  > ausgabe.json
"""
import json
import re
import sys
import unicodedata
from pathlib import Path

import yaml

FEATURES, GH = Path(sys.argv[1]), Path(sys.argv[2])
y = yaml.safe_load(FEATURES.read_text(encoding="utf-8"))

_UML = str.maketrans({"ä": "ae", "ö": "oe", "ü": "ue", "ß": "ss", "Ä": "ae", "Ö": "oe", "Ü": "ue"})


def slugify(t):  # wie api/routers/wiki.py
    s = unicodedata.normalize("NFKD", t.translate(_UML)).encode("ascii", "ignore").decode()
    s = re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")
    return s[:120] or "seite"


def norm(t):
    t = re.split(r"\s[–-]\s|\(", t)[0].replace("&", "und")
    return re.sub(r"[^a-z0-9]", "", t.translate(_UML).lower())


def zeile(k):
    return "; ".join(f"{a}: {b}" for a, b in k.items()) if isinstance(k, dict) else str(k)


ABSCHNITTE = [("kern", "Kern"), ("aktivitaeten", "Aktivitäten"), ("simulationen", "Simulationen"),
              ("tools", "Werkzeuge"), ("sport", "Sport"), ("verwaltung", "Schulorganisation"), ("admin", "Verwaltung und Admin")]
FACH = {"Sim-Mathematik": "Mathematik", "Sim-Informatik": "Informatik", "Sim-Naturwissenschaften": "Naturwissenschaften",
        "Sim-Geografie": "Geografie", "Sim-Medien-und-Gesellschaft": "Medien und Gesellschaft"}
GANZE_SEITE = {"exitgame": "TaskCrawler", "challenge": "Challenge", "karten": "Karten",
               "playhub": "Mitmachen-per-Code", "hauspokal": "Hauspokal-und-Punkte"}
ALLGEMEIN = {"Home": "TT – Überblick", "Setup": "Setup", "Rollen-und-Datenschutz": "Rollen und Datenschutz"}

# ── Vorlagen je Feature ────────────────────────────────────────────────────
SCHRITTE = ("**So geht's:**\n\n"
            "1. Auf der Startseite des Werkzeugs die Vorlage herunterladen (JSON mit einem Beispiel für jeden Baustein).\n"
            "2. Inhalt anpassen: von Hand oder mit einer externen KI. Vorlage und Thema in den Chat geben; die KI soll nur das fertige JSON zurückschicken.\n"
            "3. Die Datei wieder hochladen bzw. importieren.\n"
            "4. Danach im Formular weiterbearbeiten (Bearbeiten-Modus); Roh-JSON nur im Expertenmodus.\n")
VORLAGEN = {
    "caputh": "Quiz als `.json` oder `.zip` (mit Bildern). Die Vorlage zeigt alle Fragetypen und Modi (Klassisch, TÜ, Test, Aufgabe, Wettbewerb). Lückentexte und Zeitstrahlen lassen sich einbetten. Nachträglich per Formular bearbeitbar, Bilder direkt hochladen.\n\n" + SCHRITTE,
    "bingo": "Bingo-Sets als JSON mit Caller/Antwort-Paaren. Neben der Vorlage gibt es einen fertigen Prompt für eine externe KI (in TT selbst läuft keine KI). Sets lassen sich nachträglich bearbeiten.\n\n" + SCHRITTE,
    "lueckentext": "Lückentexte als JSON: Lücken mit Wortbank, Freitext oder Multiple Choice. Fertige Lückentexte lassen sich in Caputh und im TaskCrawler einbetten.\n\n" + SCHRITTE,
    "zeitstrahl": "Zeitleisten als JSON mit parallelen Spuren und Ereignissen. Mitgeliefert sind Beispiele (u. a. Erdgeschichte, Antike, Entdeckungen der Geowissenschaften), die man als Ausgangspunkt nehmen kann.\n\n" + SCHRITTE,
    "exitgame": ("Zwei Vorlagen: **schlank** (Folien-Bausteine) und **interaktiv** (spielbares Verlies mit Stationen, Monstern, Bossen und Werkzeugen). "
                 "Die Vorlage enthält eine Nachschlageliste `_katalog` mit Ansichten, Stilen, Objekten, Werkzeugen und ihren Parametern. "
                 "Beim Herunterladen lässt sich der Katalog nach Fach kürzen, damit der Prompt auch für kostenlose KI-Modelle kurz bleibt; die KI soll Anleitung und Katalog nicht zurückschicken. "
                 "Import als `.json` oder `.zip`.\n\n" + SCHRITTE),
    "challenge": "Ein Fakten-/Challenge-JSON speist alle Spielarten und den Bosskampf. Die Vorlage zeigt den Aufbau mit Beispielen.\n\n" + SCHRITTE,
    "karten": ("Eigene Ebenen als GeoJSON, KML, KMZ oder GPX (nur Lehrkräfte). Dazu gibt es eine JSON-Vorlage mit `aktiv` je Objekt, "
               "um Objekte für Quiz und Anzeige zu filtern, auch per KI befüllbar.\n\n" + SCHRITTE),
    "barometer": "Umfragen als JSON: Vorlage herunterladen, Fragen anlegen (alle Fragetypen, Folien, Folgefragen), hochladen. Umfragen lassen sich für Kolleginnen und Kollegen freigeben und als JSON exportieren.\n\n" + SCHRITTE,
    "stundenplaner": "Verlaufsplanungen als JSON-Vorlage: Phasen, Material und Links einer Stunde. Fertige Planungen gehen als DOCX/PDF mit Materialien hinaus.\n\n" + SCHRITTE,
    "tippen": "Eigene Übungstexte für den 10-Finger-Trainer als JSON-Vorlage (Tipptexte) hochladen und im Formular bearbeiten.\n\n" + SCHRITTE,
    "pixel": ("Lehrkräfte teilen eigene Projekte als **Vorlagen**. In einer Sitzung sehen die Lernenden diese Vorlagen und starten davon eine eigene Kopie. "
              "Eine Datei-Vorlage zum Herunterladen gibt es hier nicht; Vorlage ist ein geteiltes Projekt."),
    "curriculum": ("Pläne als JSON im Format `tt-curriculum/1` (Aufbau in `data/curriculum/SCHEMA.md`). "
                   "Startvorlagen liegen bei: Thüringer Mathe-Lehrpläne (RS 2011, GY 2018 und Erprobungsfassungen 2026), Physik (RS + GY 2026, Kl. 7–10), "
                   "Medienbildung und Informatik (RS + GY 2026, Kl. 5–10). Ein KI-Prompt hilft beim Lehrplanvergleich.\n\n" + SCHRITTE),
    "snap": "Programme einer Lehrkraft mit Klasse werden zu **Vorlagen**: Die Klasse sieht sie und speichert jeweils eine eigene Kopie.",
    "wiki": ("Seiten als `.md` (Titel aus der ersten Überschrift) oder als JSON nach der Vorlage "
             "`{\"seiten\": [{\"titel\", \"kategorie\", \"inhalt\", \"feature\"}]}`. `inhalt` ist Markdown, `feature` verknüpft die Seite mit einem Werkzeug "
             "(dann öffnet sie das ☰-Menü dort). Gleicher Titel überschreibt.\n\n" + SCHRITTE),
}

# ── GitHub-Wiki einlesen ───────────────────────────────────────────────────
gh_seiten = {p.stem: p.read_text(encoding="utf-8") for p in GH.glob("*.md") if not p.stem.startswith("_")}
abschnitte = []  # (datei, überschrift, text)
for datei, text in gh_seiten.items():
    teile = re.split(r"^## (.+)$", text, flags=re.M)
    for i in range(1, len(teile), 2):
        abschnitte.append((datei, teile[i].strip(), teile[i + 1].strip()))

eintraege = []
for key, ab_name in ABSCHNITTE:
    for e in y.get(key, []):
        eintraege.append({"id": e["id"], "name": e["name"], "abschnitt": ab_name, "kann": [zeile(k) for k in e.get("kann", [])]})


def finde(e):
    n = norm(e["name"])
    for datei, ueber, text in abschnitte:
        m = norm(ueber)
        if m == n or (len(m) > 4 and len(n) > 4 and (m.startswith(n) or n.startswith(m))):
            return datei, ueber, text
    return None


titel_von = {e["id"]: e["name"] for e in eintraege}
for e in eintraege:
    e["gh"] = None if e["id"] in GANZE_SEITE else finde(e)
    if e["id"] in GANZE_SEITE:
        e["datei"] = GANZE_SEITE[e["id"]]
    else:
        e["datei"] = e["gh"][0] if e["gh"] else None
    fach = FACH.get(e["datei"] or "")
    e["kategorie"] = f"Simulationen · {fach}" if e["abschnitt"] == "Simulationen" and fach else e["abschnitt"]

# Linkziele: GH-Seite -> Wiki-Titel, GH-Anker -> Feature-Titel
seite_ziel = {**ALLGEMEIN, **{v: titel_von[k] for k, v in GANZE_SEITE.items()}}
anker_ziel = {}
for e in eintraege:
    anker_ziel[slugify(e["name"])] = e["name"]
    if e["gh"]:
        anker_ziel[slugify(e["gh"][1])] = e["name"]


def link(titel):
    return f"/wiki/{slugify(titel)}"


def links_umbauen(md, tiefer=False):
    def ersetze(m):
        text, ziel = m.group(1), m.group(2)
        if re.match(r"https?://", ziel):
            return m.group(0)
        seite, _, anker = ziel.partition("#")
        t = anker_ziel.get(slugify(anker)) if anker else None
        t = t or seite_ziel.get(seite)
        return f"[{text}]({link(t)})" if t else text
    md = re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)", ersetze, md)
    if not tiefer:
        return md
    return re.sub(r"^(#{2,5}) ", lambda m: "#" + m.group(1) + " ", md, flags=re.M)  # ganze Seite: eine Ebene tiefer


seiten = []
for e in eintraege:
    teile = []
    if e["id"] in GANZE_SEITE:
        roh = gh_seiten.get(e["datei"], "")
        einleitung = roh.split("\n## ")[0].strip()
        rest = roh[len(einleitung):].strip()
        if einleitung:
            teile.append(links_umbauen(einleitung))
        teile.append("## Was es kann\n\n" + "\n".join(f"- {k}" for k in e["kann"]))
        if rest:
            teile.append("## Im Detail\n\n" + links_umbauen(rest, tiefer=True))
    else:
        if e["gh"] and e["gh"][2]:
            body = e["gh"][2]
            erster = body.split("\n\n")[0]
            if not erster.lstrip().startswith(("-", "#", "|")):
                teile.append(links_umbauen(erster))
                body = body[len(erster):].strip()
            teile.append("## Was es kann\n\n" + "\n".join(f"- {k}" for k in e["kann"]))
            if body:
                teile.append("## Im Detail\n\n" + links_umbauen(body))
        else:
            teile.append("## Was es kann\n\n" + "\n".join(f"- {k}" for k in e["kann"]))
    if e["id"] in VORLAGEN:
        teile.append("## Vorlagen\n\n" + VORLAGEN[e["id"]] + f"\n\nÜberblick über alle Vorlagen: [Vorlagen]({link('Vorlagen')})")
    if e["abschnitt"] in ("Aktivitäten", "Simulationen"):
        teile.append("## Sitzung\n\nÜber »📱 Zum Mitmachen« bekommt die Klasse Code und QR; im ☰-Menü stehen Dashboard, Auswertung, "
                     "dieser Wiki-Eintrag und »Ticket melden«. Mehr dazu: "
                     f"[Mitmachen per Code]({link('Mitmachen per Code')}).")
    geschwister = [x["name"] for x in eintraege if x is not e and x["datei"] and x["datei"] == e["datei"]][:8]
    if geschwister:
        teile.append("## Siehe auch\n\n" + "\n".join(f"- [{g}]({link(g)})" for g in geschwister))
    seiten.append({"titel": e["name"], "kategorie": e["kategorie"], "feature": e["id"], "inhalt": "\n\n".join(teile).strip() + "\n"})

# ── Allgemeine Seiten ──────────────────────────────────────────────────────
for datei, titel in ALLGEMEIN.items():
    if datei in gh_seiten:
        seiten.append({"titel": titel, "kategorie": "Grundlagen", "feature": "",
                       "inhalt": links_umbauen(gh_seiten[datei]).strip() + "\n"})
mit = [e for e in eintraege if e["id"] in VORLAGEN]
seiten.append({"titel": "Vorlagen", "kategorie": "Grundlagen", "feature": "", "inhalt": (
    "Viele Werkzeuge lassen sich mit eigenem Inhalt füllen. Dafür gibt es **Vorlagen**: eine Beispieldatei (meist JSON), "
    "die zeigt, wie der Inhalt aufgebaut ist. Man lädt sie herunter, passt sie an und lädt sie wieder hoch.\n\n"
    + SCHRITTE +
    "\n**Mit einer externen KI:** In TT selbst läuft keine KI. Die Vorlagen sind aber so gebaut, dass eine KI sie füllen kann: "
    "Vorlage plus Thema, Klassenstufe und Umfang in den Chat geben, das zurückgegebene JSON hochladen und im Formular prüfen.\n\n"
    "**Geteilte Vorlagen:** Pixel-Studio und Snap! nutzen statt Dateien geteilte Projekte der Lehrkraft als Vorlage.\n\n"
    "## Werkzeuge mit Vorlagen\n\n" + "\n".join(f"- [{e['name']}]({link(e['name'])})" for e in mit) + "\n")})

json.dump({"seiten": seiten}, sys.stdout, ensure_ascii=False, indent=1)
print(f"{len(seiten)} Seiten, {sum(1 for e in eintraege if e['gh'] or e['id'] in GANZE_SEITE)} mit GitHub-Text, "
      f"{len(mit)} mit Vorlagen", file=sys.stderr)
for e in eintraege:
    if e["gh"]:
        print(f"  {e['id']:18} -> {e['gh'][0]} / {e['gh'][1]}", file=sys.stderr)
ohne = [e["name"] for e in eintraege if not e["gh"] and e["id"] not in GANZE_SEITE]
print("ohne GitHub-Text:", ", ".join(ohne), file=sys.stderr)
