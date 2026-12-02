"""Szene statt Bild: ein Bild, das die Bausteine der Simulationen zeichnen.

Caputh-Fragen (``szene``) und TaskCrawler (``media: {kind: "szene", szene}``
und ``task.szene``) beschreiben damit, was zu sehen ist, statt eine Grafik
hochzuladen. Gezeichnet wird im Browser (frontend/src/lib/szene.ts):

- ``{"art": "skizze", "skizze": {...}}`` — Geometrie-Skizze wie in den Sims
  Geometrie, Dreiecke, Vierecke, Kreis und Körper (lib/geometrie/skizze.ts)
- ``{"art": "graph", "terme": [{"term": "x^2", "id": "f"}], ...}`` — Graphen
  im Koordinatensystem wie in der Sim Funktionen
- ``{"art": "kueste", "kueste": "kreide", "ziele": ["kliff", "kehle"]}`` —
  Querschnitt aus der Sim Küstendynamik; Klickziele sind ihre Fachbegriffe
  (welche es gibt, hängt von der Küste ab und rechnet der Browser aus)

Teile mit ``id`` sind Klickziele: Tragen die Antworten einer Auswahlfrage je
ein ``ziel``, antworten die Lernenden mit einem Klick in die Szene.
"""
import json
import re

ARTEN = ("skizze", "graph", "kueste", "pse", "diagramm", "pc", "vulkan", "bild")
DIAGRAMME = ("saeulen", "balken", "linie", "kreis", "klima")
GERAETE = ("pc", "pc386", "pi", "handy")
VULKANE = ("schicht", "schild")
_ID = re.compile(r"[A-Za-z0-9_]{1,30}")
# Querschnitte aus der Sim Küstendynamik: vier Kliffe, Flachküste, Marsch
KUESTEN = ("kreide", "moen", "mergel", "sand", "flach", "marsch")
SKIZZEN_TEILE = ("flaechen", "strecken", "winkel", "kreise", "boegen", "marken", "zuege")
MAX_ZEICHEN = 20_000


def _zahl(x) -> bool:
    return isinstance(x, (int, float)) and not isinstance(x, bool)


def _punkt(p) -> bool:
    return isinstance(p, dict) and _zahl(p.get("x")) and _zahl(p.get("y"))


def ziel_ids(szene) -> set[str]:
    """Alle Klickziele (``id``) der Szene."""
    ids: set[str] = set()
    if not isinstance(szene, dict):
        return ids
    if szene.get("art") == "skizze":
        sk = szene.get("skizze") or {}
        for teil in SKIZZEN_TEILE:
            for e in sk.get(teil) or []:
                if isinstance(e, dict) and isinstance(e.get("id"), str):
                    ids.add(e["id"])
    elif szene.get("art") in ("kueste", "pse", "pc", "vulkan"):
        ids.update(z for z in szene.get("ziele") or [] if isinstance(z, str))
    elif szene.get("art") == "diagramm":
        ids.update(w["id"] for w in szene.get("werte") or [] if isinstance(w, dict) and isinstance(w.get("id"), str))
    elif szene.get("art") == "bild":
        ids.update(f["id"] for f in szene.get("flaechen") or [] if isinstance(f, dict) and isinstance(f.get("id"), str))
    elif szene.get("art") == "graph":
        for teil in ("terme", "punkte"):
            for e in szene.get(teil) or []:
                if isinstance(e, dict) and isinstance(e.get("id"), str):
                    ids.add(e["id"])
    return ids


def szene_fehler(szene, where: str) -> list[str]:
    if szene is None:
        return []
    if not isinstance(szene, dict):
        return [f"{where}: 'szene' muss ein Objekt sein, z.B. {{\"art\": \"skizze\", \"skizze\": {{...}}}}"]
    if len(json.dumps(szene)) > MAX_ZEICHEN:
        return [f"{where}: 'szene' ist zu groß (höchstens {MAX_ZEICHEN} Zeichen)"]
    art = szene.get("art")
    if art not in ARTEN:
        return [f"{where}: 'szene.art' '{art}' gibt es nicht (erlaubt: {', '.join(ARTEN)})"]
    fehler: list[str] = []
    if art in ("pse", "pc", "vulkan"):
        for feld in ("ziele", "markiert"):
            liste = szene.get(feld)
            if liste is not None and not (isinstance(liste, list) and all(isinstance(z, str) and _ID.fullmatch(z) for z in liste)):
                fehler.append(f"{where}: 'szene.{feld}' ist eine Liste von Kennungen, z.B. [\"Cl\", \"Na\"]")
        if art == "pse" and szene.get("ausschnitt") not in (None, "haupt", "ganz"):
            fehler.append(f"{where}: 'szene.ausschnitt' muss haupt oder ganz sein")
        if art == "pc" and szene.get("geraet") not in GERAETE:
            fehler.append(f"{where}: 'szene.geraet' muss eines von {', '.join(GERAETE)} sein")
        if art == "vulkan" and szene.get("typ") not in VULKANE:
            fehler.append(f"{where}: 'szene.typ' muss schicht oder schild sein")
        return fehler
    if art == "diagramm":
        if szene.get("typ") not in DIAGRAMME:
            fehler.append(f"{where}: 'szene.typ' muss eines von {', '.join(DIAGRAMME)} sein")
        werte = szene.get("werte")
        if not isinstance(werte, list) or not werte or len(werte) > 40:
            fehler.append(f"{where}: 'szene.werte' braucht 1 bis 40 Einträge [{{name, wert, id?}}]")
        else:
            for i, w in enumerate(werte):
                if not (isinstance(w, dict) and isinstance(w.get("name"), str) and _zahl(w.get("wert"))):
                    fehler.append(f"{where}: szene.werte[{i}] braucht name (Text) und wert (Zahl)")
                elif w.get("id") is not None and not (isinstance(w["id"], str) and _ID.fullmatch(w["id"])):
                    fehler.append(f"{where}: szene.werte[{i}].id ist eine Kennung ohne Leerzeichen")
        return fehler
    if art == "bild":
        src = szene.get("src")
        if not (isinstance(src, str) and (src.startswith("/uploads/") or src.startswith("https://"))):
            fehler.append(f"{where}: 'szene.src' muss ein hochgeladenes Bild (/uploads/…) oder eine https-Adresse sein")
        for i, f in enumerate(szene.get("flaechen") or []):
            ok = isinstance(f, dict) and isinstance(f.get("id"), str) and _ID.fullmatch(f["id"])
            if ok and f.get("form") == "rechteck":
                ok = all(_zahl(f.get(k)) for k in ("x", "y", "w", "h"))
            elif ok and f.get("form") == "vieleck":
                pts = f.get("pts")
                ok = isinstance(pts, list) and len(pts) >= 3 and all(
                    isinstance(p, list) and len(p) == 2 and all(_zahl(v) for v in p) for p in pts)
            else:
                ok = False
            if not ok:
                fehler.append(f"{where}: szene.flaechen[{i}] braucht id und form rechteck (x, y, w, h) oder vieleck (pts), Angaben in Prozent")
        return fehler
    if art == "kueste":
        if szene.get("kueste") not in KUESTEN:
            fehler.append(f"{where}: 'szene.kueste' muss eines von {', '.join(KUESTEN)} sein")
        ziele = szene.get("ziele")
        if ziele is not None and not (isinstance(ziele, list) and all(
                isinstance(z, str) and re.fullmatch(r"[a-z0-9_]{1,30}", z) for z in ziele)):
            fehler.append(f"{where}: 'szene.ziele' ist eine Liste von Fachbegriffen, z.B. [\"kliff\", \"kehle\"]")
        return fehler
    if art == "skizze":
        sk = szene.get("skizze")
        if not isinstance(sk, dict):
            return [f"{where}: 'szene.skizze' muss ein Objekt sein"]
        for teil in SKIZZEN_TEILE:
            liste = sk.get(teil)
            if liste is not None and not isinstance(liste, list):
                fehler.append(f"{where}: 'szene.skizze.{teil}' muss eine Liste sein")
        for i, st in enumerate(sk.get("strecken") or []):
            if not (isinstance(st, dict) and _punkt(st.get("a")) and _punkt(st.get("b"))):
                fehler.append(f"{where}: szene.skizze.strecken[{i}] braucht a und b als {{x, y}}")
            elif st.get("ende") not in (None, "strecke", "strahl", "gerade"):
                fehler.append(f"{where}: szene.skizze.strecken[{i}].ende muss strecke, strahl oder gerade sein")
        for i, m in enumerate(sk.get("marken") or []):
            if not (isinstance(m, dict) and _punkt(m.get("p")) and isinstance(m.get("text"), str)):
                fehler.append(f"{where}: szene.skizze.marken[{i}] braucht p als {{x, y}} und text")
        for i, k in enumerate(sk.get("kreise") or []):
            if not (isinstance(k, dict) and _punkt(k.get("m")) and _zahl(k.get("r"))):
                fehler.append(f"{where}: szene.skizze.kreise[{i}] braucht m als {{x, y}} und r")
        for i, f in enumerate(sk.get("flaechen") or []):
            if not (isinstance(f, dict) and isinstance(f.get("pts"), list) and len(f["pts"]) >= 3
                    and all(_punkt(p) for p in f["pts"])):
                fehler.append(f"{where}: szene.skizze.flaechen[{i}] braucht pts mit mindestens 3 Punkten")
        for i, w in enumerate(sk.get("winkel") or []):
            if not (isinstance(w, dict) and all(_punkt(w.get(k)) for k in ("p", "von", "bis"))):
                fehler.append(f"{where}: szene.skizze.winkel[{i}] braucht p, von und bis als {{x, y}}")
    else:
        terme = szene.get("terme")
        if not isinstance(terme, list) or not terme:
            fehler.append(f"{where}: 'szene.terme' braucht mindestens einen Term, z.B. [{{\"term\": \"x^2\"}}]")
        else:
            for i, t in enumerate(terme):
                if not (isinstance(t, dict) and isinstance(t.get("term"), str) and t["term"].strip()):
                    fehler.append(f"{where}: szene.terme[{i}] braucht 'term' als Text")
        for i, p in enumerate(szene.get("punkte") or []):
            if not _punkt(p):
                fehler.append(f"{where}: szene.punkte[{i}] braucht x und y")
        for achse in ("x", "y"):
            b = szene.get(achse)
            if b is not None and not (isinstance(b, list) and len(b) == 2 and all(_zahl(v) for v in b) and b[0] < b[1]):
                fehler.append(f"{where}: 'szene.{achse}' muss [von, bis] mit von < bis sein")
    return fehler


def klick_fehler(szene, answers, where: str) -> list[str]:
    """Antworten mit ``ziel``: entweder alle oder keine, und jedes Ziel gibt es in der Szene."""
    ziele = [a.get("ziel") for a in answers or [] if isinstance(a, dict)]
    gesetzt = [z for z in ziele if z]
    if not gesetzt:
        return []
    if szene is None:
        return [f"{where}: Antworten mit 'ziel' brauchen eine 'szene'"]
    if len(gesetzt) != len(ziele):
        return [f"{where}: entweder alle Antworten bekommen ein 'ziel' oder keine"]
    ids = ziel_ids(szene)
    fehlen = [z for z in gesetzt if z not in ids]
    if fehlen:
        return [f"{where}: 'ziel' {', '.join(map(repr, fehlen))} gibt es in der Szene nicht "
                f"(Klickziele sind Teile mit 'id': {', '.join(sorted(ids)) or 'keine'})"]
    if len(set(gesetzt)) != len(gesetzt):
        return [f"{where}: jedes 'ziel' nur einmal vergeben"]
    return []


# Für die KI-Anleitungen der Vorlagen (Caputh und TaskCrawler)
ANLEITUNG = {
    "wozu": "Statt eines Bildes zeichnet TT die Szene selbst, mit den Bausteinen der Simulationen. "
            "Teile mit 'id' können Klickziele sein: Bekommt jede Antwort einer Auswahlfrage ein 'ziel' "
            "(die id eines Teils), antworten die Lernenden mit einem Klick in die Szene.",
    "skizze": {
        "form": "{art: 'skizze', skizze: {...}} — Koordinaten in Einheiten, y zeigt nach UNTEN",
        "strecken": "[{a: {x, y}, b: {x, y}, text?, id?, ende?: 'strecke'|'strahl'|'gerade', art?: 'seite'|'hilfe'|'gesucht'}] — "
                    "strahl: Pfeil über b hinaus, gerade: Pfeile an beiden Enden",
        "marken": "[{p: {x, y}, text, id?}] — ein Großbuchstabe (A, B′) wird ein Punkt mit Namen",
        "flaechen": "[{pts: [{x, y}, …], id?, farbe?}]",
        "kreise": "[{m: {x, y}, r, id?}]",
        "winkel": "[{p, von, bis, text?, recht?: true, id?}] — Winkel bei p zwischen den Richtungen nach von und bis",
        "boegen": "[{m, r, von, bis (Grad, 0 = rechts, gegen den Uhrzeigersinn), flaeche?: 'sektor'|'segment', id?}]",
        "raster": "true = Kästchenraster",
    },
    "graph": {
        "form": "{art: 'graph', terme: [{term: 'x^2 - 1', id?, text?}], punkte?: [{x, y, text?, id?}], x?: [-5, 5], y?: [-5, 5]}",
        "term": "Schreibweise wie in der Sim Funktionen: x^2, 2*x+1, sqrt(x), sin(x), abs(x)",
    },
    "kueste": {
        "form": "{art: 'kueste', kueste: 'kreide'|'moen'|'mergel'|'sand'|'flach'|'marsch', ziele: [Fachbegriffe], beschriften?: false}",
        "steilkueste": "kreide/moen/mergel/sand: kliff, kehle (Brandungshohlkehle), halde (Kliffhalde), plattform (Abrasionsplattform), kante, block",
        "flachkueste": "flach: strand, duene, riff, priel, brecher, roller, vorstrand, spuel",
        "marsch": "marsch: watt, wattpriel, vorland, aussen (Außenböschung), kronen (Deichkrone), binnen, koog",
        "hinweis": "beschriften: true zeigt die Fachbegriffe als Schilder — bei Klickfragen weglassen",
        "ganz": "Steilküste: Standard ist der Kliffuß (Hohlkehle, Halde, Plattform groß); ganz: true zeigt das ganze Kliff mit Abbruchkante und Schichten",
    },
    "pse": "{art: 'pse', ausschnitt: 'haupt'|'ganz', ziele: ['Cl', 'Na', …], markiert?: [...], ohneSymbole?: false} — Klickziele sind Elementsymbole",
    "diagramm": "{art: 'diagramm', typ: 'saeulen'|'balken'|'linie'|'kreis'|'klima', titel?, einheit?, werte: [{name, wert, id?}]} — "
                "beim Klimadiagramm wert = Temperatur (°C), wert2 = Niederschlag (mm), 12 Monate",
    "pc": "{art: 'pc', geraet: 'pc'|'pc386'|'pi'|'handy', ziele: [Teile-ids]} — PC: cpu, ram, gpu, psu, m2, hdd, mainboard, kuehler, chipsatz, cmos",
    "vulkan": "{art: 'vulkan', typ: 'schicht'|'schild', ziele: [...]} — schicht: magmakammer, schlot, krater, nebenkrater, lavaschicht, "
              "ascheschicht, aschewolke, grundgebirge; schild: magmakammer, schlot, krater, lavastrom, spalte, lavadecken, grundgebirge",
    "bild": "{art: 'bild', src: '/uploads/…', flaechen: [{id, form: 'rechteck', x, y, w, h} | {id, form: 'vieleck', pts: [[x, y], …]}]} — "
            "Angaben in Prozent des Bildes; besser im Formular zeichnen",
    "beispiel_klick": {
        "question": "Klicke die Gerade an, die zu g parallel ist.",
        "szene": {"art": "skizze", "skizze": {"strecken": [
            {"a": {"x": 0, "y": 0}, "b": {"x": 8, "y": 0}, "ende": "gerade", "text": "g"},
            {"a": {"x": 0, "y": 2}, "b": {"x": 8, "y": 2}, "ende": "gerade", "id": "h"},
            {"a": {"x": 0, "y": 4}, "b": {"x": 8, "y": 2.5}, "ende": "gerade", "id": "k"}]}},
        "answers": [{"text": "h", "correct": True, "ziel": "h"}, {"text": "k", "correct": False, "ziel": "k"}],
    },
    "regeln": ["Szene und 'image' nicht beide an einer Frage.",
               "Jede id nur einmal; jedes 'ziel' muss eine id der Szene sein.",
               "Ziele nicht beschriften, wenn der Name die Lösung verrät."],
}
