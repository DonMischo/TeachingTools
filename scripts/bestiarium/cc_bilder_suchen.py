"""Sucht auf Wikimedia Commons echte, frei lizenzierte Darstellungen der Wesen (Buchmalerei, Stiche, Museumsstücke).

Lädt KEINE Bilder herunter: Es werden nur Titel, Lizenz, Urheber und die Adresse des Vorschaubilds gesammelt.
  data/bestiarium/cc_bilder.json   je Wesen bis zu vier Kandidaten mit Lizenz und Urheber
  data/bestiarium/cc_bilder.html   Durchsichtsseite (Vorschaubilder kommen beim Öffnen direkt von Commons)

Erlaubt sind gemeinfrei, CC0, CC BY und CC BY-SA; alles mit NC oder ND fällt weg. Jede Darstellung muss ein Mensch
ansehen, bevor sie ins Spiel kommt (falsches Motiv, Nacktheit oder Gewalt in alter Kunst), und Urheber und Lizenz
gehören in den Bildnachweis. Für heilige Wesen aus lebenden Traditionen ist ein Museumsfoto besser als ein erzeugtes Bild.

Aufruf: python scripts/bestiarium/cc_bilder_suchen.py [--alle]     (ohne --alle nur die spielbaren Regionen)
"""
import html
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

WURZEL = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
AUS = os.path.join(WURZEL, "data", "bestiarium")
API = "https://commons.wikimedia.org/w/api.php"
SPIELBAR = ["village", "forest", "mythic_forest", "dark_forest", "castle", "graveyard", "waters"]
FREI = re.compile(r"^(public domain|pd\b|cc0|cc[ -]by(-sa)?[ -]\d)", re.I)


def suche(begriff):
    q = urllib.parse.urlencode({
        "action": "query", "format": "json", "generator": "search", "gsrnamespace": 6, "gsrlimit": 8,
        "gsrsearch": f"{begriff} filetype:bitmap", "prop": "imageinfo", "iiprop": "url|extmetadata|size", "iiurlwidth": 320,
    })
    anfrage = urllib.request.Request(f"{API}?{q}", headers={"User-Agent": "BestiariumBildsuche/1.0 (Unterrichtsprojekt; nur Metadaten)"})
    with urllib.request.urlopen(anfrage, timeout=30) as r:
        daten = json.loads(r.read())
    treffer = []
    for seite in sorted(daten.get("query", {}).get("pages", {}).values(), key=lambda s: s.get("index", 99)):
        info = (seite.get("imageinfo") or [{}])[0]
        meta = info.get("extmetadata", {})
        lizenz = meta.get("LicenseShortName", {}).get("value", "")
        if not FREI.match(lizenz) or info.get("width", 0) < 300:
            continue
        sauber = lambda s: re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", s or ""))).strip()[:160]
        treffer.append({"titel": seite["title"], "seite": info.get("descriptionurl"), "vorschau": info.get("thumburl"),
                        "lizenz": lizenz, "urheber": sauber(meta.get("Artist", {}).get("value")), "datum": sauber(meta.get("DateTimeOriginal", {}).get("value"))})
    return treffer[:4]


def main():
    karten = json.load(open(os.path.join(WURZEL, "frontend", "src", "lib", "bestiarium", "wesen.json"), encoding="utf-8"))["karten"]
    liste = [k for k in karten if "--alle" in sys.argv or k["region"] in SPIELBAR]
    liste.sort(key=lambda k: (k["begegnung"] != "talk", k["region"], k["id"]))   # heilige Wesen zuerst
    ziel = os.path.join(AUS, "cc_bilder.json")
    funde = json.load(open(ziel, encoding="utf-8")) if os.path.exists(ziel) else {}
    for i, k in enumerate(liste):
        if k["id"] in funde:
            continue
        name = k["name"].get("en") or k["id"]
        for versuch in range(6):      # Commons drosselt (429): warten und noch einmal
            try:
                funde[k["id"]] = suche(name)
                break
            except Exception as fehler:
                print("warte nach", k["id"], fehler, flush=True)
                time.sleep(60 * (versuch + 1))
        else:
            print("abgebrochen bei", k["id"])
            break
        if i % 20 == 0:
            json.dump(funde, open(ziel, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
            print(i, "/", len(liste), flush=True)
        time.sleep(4.0)
    json.dump(funde, open(ziel, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    nach_id = {k["id"]: k for k in karten}
    teile = ["<!doctype html><meta charset='utf-8'><title>Freie Darstellungen der Wesen – Durchsicht</title>",
             "<style>body{font:14px system-ui;margin:16px;background:#f6f4ee;color:#222}h2{margin:18px 0 6px}.r{display:flex;flex-wrap:wrap;gap:10px}"
             ".k{width:230px;background:#fff;border:1px solid #ccc;border-radius:8px;padding:6px}.k img{max-width:100%;max-height:200px;display:block;margin:auto}"
             "small{color:#555;display:block;overflow-wrap:anywhere}</style>",
             "<h1>Freie Darstellungen der Wesen</h1><p>Nur Vorschläge von Wikimedia Commons. Bitte jedes Bild ansehen (richtiges Motiv, altersgerecht) "
             "und die gewählten mit Urheber und Lizenz in den Bildnachweis übernehmen. Heilige Wesen stehen zuerst.</p>"]
    for kid, treffer in funde.items():
        k = nach_id.get(kid)
        if not k or not treffer:
            continue
        heilig = " · heilig (Gespräch)" if k["begegnung"] == "talk" else ""
        teile.append(f"<h2>{html.escape(k['name'].get('de') or kid)} <small style='display:inline'>{kid} · {k['region']}{heilig}</small></h2><div class='r'>")
        for t in treffer:
            teile.append(f"<div class='k'><a href='{html.escape(t['seite'] or '')}' target='_blank' rel='noreferrer'><img loading='lazy' src='{html.escape(t['vorschau'] or '')}' alt=''></a>"
                         f"<small><b>{html.escape(t['lizenz'])}</b> · {html.escape(t['urheber'] or 'Urheber unbekannt')}</small><small>{html.escape(t['titel'])}</small></div>")
        teile.append("</div>")
    open(os.path.join(AUS, "cc_bilder.html"), "w", encoding="utf-8").write("\n".join(teile))
    print(sum(1 for t in funde.values() if t), "von", len(funde), "Wesen mit Kandidaten")


if __name__ == "__main__":
    main()
