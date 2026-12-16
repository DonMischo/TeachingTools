# -*- coding: utf-8 -*-
"""Arbeitsblatt »Rechnen mit Termen – Methoden wiederholen und üben«.

Eine Seite je Methode: Musterbeispiel in Schritten → zwei Aufgaben mit Lücken →
sechs Aufgaben allein. Zum Schluss gemischt: erst die Methode wählen, dann rechnen.
Lösungen als eigene Datei.

Parser, Prüfungen und Gestaltung kommen aus ab_terme.py und ab_terme_2.py (der
Import baut deren HTML neu). Jeder Rechenschritt wird nachgerechnet.

    python ab_terme_3.py
    chrome --headless=new --no-pdf-header-footer --print-to-pdf=Aufgaben_Terme_3.pdf ab_terme_3.html
    chrome --headless=new --no-pdf-header-footer --print-to-pdf=Loesungen_Terme_3.pdf ab_terme_3_loesungen.html
"""
import pathlib

import ab_terme as blatt1
import ab_terme_2 as blatt2
from ab_terme import ACC, FARBE, LINE, MUT, gleich
from ab_terme_2 import (ABC, KARO, block, fuellen, nackt, pruefe_ausgeklammert, pruefe_fertig,
                        pruefe_weg, schreiben, weg, zeilen_html)

OUT = pathlib.Path(__file__).with_name("ab_terme_3.html")
OUT_LOESUNG = pathlib.Path(__file__).with_name("ab_terme_3_loesungen.html")

# muster: (Term, [(»Was du tust«, Rechenzeile)])
# luecken: (Gleichungskette mit □, [Inhalte der Kästchen von links nach rechts])
# aufgaben: (Term, [Rechenschritte »Term | Hinweis«]) – letzter Schritt = Ergebnis
METHODEN = [
    {
        "kurz": "A", "titel": "Klammern auflösen", "zeichen": "±", "farbe": FARBE["minus"],
        "merke": "<b>Plus</b> vor der Klammer: Vorzeichen bleiben. <b>Minus</b> vor der Klammer: alle Vorzeichen in der Klammer drehen.",
        "muster": ("6a − (2a − 5b) + (a − 3b)", [
            ("Klammern auflösen", "6a − 2a + 5b + a − 3b"),
            ("Gleichartige Glieder nebeneinander", "6a − 2a + a + 5b − 3b"),
            ("Zusammenfassen", "5a + 2b")]),
        "luecken": [
            ("8x − (3x + 2y) = 8x □ 3x □ 2y = □", ["−", "−", "5x − 2y"]),
            ("4a − (a − 6) + (2a − 1) = 4a − a □ 6 + 2a □ 1 = □", ["+", "−", "5a + 5"]),
        ],
        "aufgaben": [
            ("9x − (4x + 7)", ["9x − 4x − 7", "5x − 7"]),
            ("5a + (3b − 2a) − b", ["5a + 3b − 2a − b", "3a + 2b"]),
            ("(7x − 2y) − (3x − 5y)", ["7x − 2y − 3x + 5y", "4x + 3y"]),
            ("12 − (5a − 8) + 3a", ["12 − 5a + 8 + 3a", "−2a + 20"]),
            ("−(3x² + 2x) + (5x² − x)", ["−3x² − 2x + 5x² − x", "2x² − 3x"]),
            ("4ab − (2a − ab) − (3ab + a)", ["4ab − 2a + ab − 3ab − a", "2ab − 3a"]),
        ],
    },
    {
        "kurz": "B", "titel": "Faktor mal Klammer", "zeichen": "·", "farbe": FARBE["mal"],
        "merke": "Der Faktor wird mit <b>jedem</b> Glied der Klammer malgenommen. Das Vorzeichen gehört zum Glied.",
        "muster": ("−3x · (2x − 4y + 5)", [
            ("Faktor mal jedes Glied", "−3x · 2x − 3x · (−4y) − 3x · 5"),
            ("Vorzeichen: minus mal minus = plus", "−6x² + 12xy − 15x")]),
        "luecken": [
            ("4 · (3a + 5) = 4 · 3a + 4 · □ = □", ["5", "12a + 20"]),
            ("−2 · (x − 7) = −2 · x − 2 · (□) = □", ["−7", "−2x + 14"]),
        ],
        "aufgaben": [
            ("5 · (2x − 3y)", ["10x − 15y"]),
            ("−4 · (3a + 2)", ["−12a − 8"]),
            ("2x · (5x − 7)", ["10x² − 14x"]),
            ("−a · (4a − 3b + 1)", ["−4a² + 3ab − a"]),
            ("3 · (2x + 1) + 4 · (x − 2)", ["6x + 3 + 4x − 8", "10x − 5"]),
            ("6 · (a − 2b) − 2 · (3a − 5b)", ["6a − 12b − 6a + 10b", "−2b"]),
        ],
    },
    {
        "kurz": "C", "titel": "Klammer mal Klammer", "zeichen": "×", "farbe": "#0f766e",
        "merke": "<b>Jedes mal jedes</b>: vorne · vorne, vorne · hinten, hinten · vorne, hinten · hinten – dann zusammenfassen.",
        "muster": ("(2x + 3) · (x − 4)", [
            ("Jedes Glied mal jedes", "2x · x − 2x · 4 + 3 · x − 3 · 4"),
            ("Produkte ausrechnen", "2x² − 8x + 3x − 12"),
            ("Mitte zusammenfassen", "2x² − 5x − 12")]),
        "luecken": [
            ("(x + 5) · (x + 2) = x² + □x + 5x + □ = □", ["2", "10", "x² + 7x + 10"]),
            ("(a − 3) · (a + 8) = a² + 8a − □ − □ = □", ["3a", "24", "a² + 5a − 24"]),
        ],
        "aufgaben": [
            ("(x + 4) · (x + 7)", ["x² + 7x + 4x + 28", "x² + 11x + 28"]),
            ("(a − 5) · (a + 2)", ["a² + 2a − 5a − 10", "a² − 3a − 10"]),
            ("(y − 6) · (y − 4)", ["y² − 4y − 6y + 24", "y² − 10y + 24"]),
            ("(3x + 2) · (x − 5)", ["3x² − 15x + 2x − 10", "3x² − 13x − 10"]),
            ("(2a + b) · (a + 4b)", ["2a² + 8ab + ab + 4b²", "2a² + 9ab + 4b²"]),
            ("(5x − 2) · (2x − 3)", ["10x² − 15x − 4x + 6", "10x² − 19x + 6"]),
        ],
    },
    {
        "kurz": "D", "titel": "Summe dividieren", "zeichen": ":", "farbe": FARBE["durch"],
        "merke": "<b>Jedes Glied</b> der Klammer wird durch den Teiler geteilt: Zahl durch Zahl, Variablen kürzen.",
        "muster": ("(18x² − 12x) : 6x", [
            ("Jedes Glied durch den Teiler", "18x² : 6x − 12x : 6x"),
            ("Zahlen teilen, Variablen kürzen", "3x − 2")]),
        "luecken": [
            ("(20a + 35) : 5 = 20a : 5 + 35 : □ = □", ["5", "4a + 7"]),
            ("(14x² − 21x) : (−7x) = 14x² : (−7x) − 21x : (□) = □", ["−7x", "−2x + 3"]),
        ],
        "aufgaben": [
            ("(24a − 16b) : 8", ["3a − 2b"]),
            ("(15x² + 10x) : 5x", ["3x + 2"]),
            ("(27y² − 9y) : 9y", ["3y − 1"]),
            ("(16a²b − 24ab) : (−8a)", ["−2ab + 3b"]),
            ("(30x³ + 18x²) : 6x²", ["5x + 3"]),
            ("(12xy − 8x + 4x²) : 4x", ["x + 3y − 2"]),
        ],
    },
    {
        "kurz": "E", "titel": "Binomische Formeln", "zeichen": "²", "farbe": FARBE["quad"],
        "merke": "(a + b)² = a² + 2ab + b² &nbsp;·&nbsp; (a − b)² = a² − 2ab + b² &nbsp;·&nbsp; (a + b)(a − b) = a² − b²",
        "muster": ("(3x − 5)²", [
            ("2. Formel mit a = 3x und b = 5", "(3x)² − 2 · 3x · 5 + 5²"),
            ("Ausrechnen – auch die 3 quadrieren", "9x² − 30x + 25")]),
        "luecken": [
            ("(x + 8)² = x² + 2 · x · □ + □² = □", ["8", "8", "x² + 16x + 64"]),
            ("(2a − 3) · (2a + 3) = (□)² − 3² = □", ["2a", "4a² − 9"]),
        ],
        "aufgaben": [
            ("(x + 9)²", ["x² + 18x + 81"]),
            ("(y − 7)²", ["y² − 14y + 49"]),
            ("(a + 10) · (a − 10)", ["a² − 100"]),
            ("(4x + 1)²", ["16x² + 8x + 1"]),
            ("(5a − 3b)²", ["25a² − 30ab + 9b²"]),
            ("(6 + 2x) · (6 − 2x)", ["36 − 4x²"]),
        ],
    },
    {
        "kurz": "F", "titel": "Ausklammern", "zeichen": "( )", "farbe": "#0891b2", "faktor": True,
        "merke": "Suche den <b>größten gemeinsamen Faktor</b> (Zahl und Variable), schreibe ihn vor die Klammer. "
                 "Probe: wieder ausmultiplizieren.",
        "muster": ("12x² − 18x", [
            ("Gemeinsamer Faktor: Zahl 6, Variable x", "6x · 2x − 6x · 3"),
            ("Faktor vor die Klammer", "6x · (2x − 3)")]),
        "luecken": [
            ("10a + 25 = 5 · (□ + □)", ["2a", "5"]),
            ("9x² + 6x = □ · (3x + □)", ["3x", "2"]),
        ],
        "aufgaben": [
            ("14x − 21", ["7 · (2x − 3)"]),
            ("8a² + 12a", ["4a · (2a + 3)"]),
            ("18xy − 24y", ["6y · (3x − 4)"]),
            ("5x³ − 15x²", ["5x² · (x − 3)"]),
            ("16a²b + 40ab²", ["8ab · (2a + 5b)"]),
            ("−9x − 27", ["−9 · (x + 3)"]),
        ],
    },
]

# Gemischt: (Term, passende Methode, [Rechenschritte], als Produkt?)
GEMISCHT = [
    ("(4x − 3)²", "E (auch C)", ["16x² − 24x + 9"], False),
    ("7a − (2a − 9)", "A", ["7a − 2a + 9", "5a + 9"], False),
    ("−5x · (x − 2y)", "B", ["−5x² + 10xy"], False),
    ("(x − 9) · (x + 3)", "C", ["x² + 3x − 9x − 27", "x² − 6x − 27"], False),
    ("(42a² − 28a) : 14a", "D", ["3a − 2"], False),
    ("20x² − 30x", "F", ["10x · (2x − 3)"], True),
    ("(7 − a) · (7 + a)", "E (auch C)", ["49 − a²"], False),
    ("3 · (x + 4) − (x − 2) · (x + 5)", "B, C und A", ["3x + 12 − (x² + 3x − 10)", "3x + 12 − x² − 3x + 10", "−x² + 22"], False),
]


# ── alles nachrechnen ─────────────────────────────────────────────────────
for m in METHODEN:
    term, schritte = m["muster"]
    pruefe_weg(term, [z for _, z in schritte])
    ergebnis = schritte[-1][1]
    for gl, werte in m["luecken"]:
        teile = fuellen(gl, werte).split(" = ")
        assert all(gleich(teile[0], t) for t in teile[1:]), f"Lücke falsch: {gl}"
        (pruefe_ausgeklammert if m.get("faktor") else lambda e: pruefe_fertig(teile[0], e))(teile[-1])
    for term_, s in m["aufgaben"] + [(term, [ergebnis])]:
        pruefe_weg(term_, s)
        if m.get("faktor"):
            assert "(" in nackt(s[-1]), f"nicht ausgeklammert: {term_}"
            pruefe_ausgeklammert(nackt(s[-1]))
        else:
            pruefe_fertig(term_, nackt(s[-1]))
for term, _, schritte, produkt in GEMISCHT:
    pruefe_weg(term, schritte)
    (pruefe_ausgeklammert if produkt else lambda e: pruefe_fertig(term, e))(nackt(schritte[-1]))


def schluessel(term):
    return term.replace(" ", "").replace("·", "")


# keine Aufgabe doppelt – weder hier noch auf Blatt 1 und 2
alt = {schluessel(a[1]) for s in blatt1.SEITEN + [blatt1.QUAD] for a in s["aufgaben"]}
alt |= {schluessel(a[1].split(" = ")[0]) for a in blatt1.GLEICHUNG["aufgaben"]}
alt |= {schluessel(a[1]) for t in blatt2.RECHNEN for a in t["aufgaben"]}
alt |= {schluessel(a[1]) for a in blatt2.FAKTOR + blatt2.FEHLER}
neu = [schluessel(a[0]) for m in METHODEN for a in m["aufgaben"] + [m["muster"]]] + [schluessel(g[0]) for g in GEMISCHT]
doppelt = sorted({t for t in neu if t in alt or neu.count(t) > 1})
assert not doppelt, f"Aufgaben doppelt: {doppelt}"


# ── HTML ──────────────────────────────────────────────────────────────────
TEILE = len(METHODEN) + 1
STYLE = f"""<style>
.muster {{ border: 1px solid {LINE}; border-left: 6px solid; border-radius: 10px; background: #faf8f4; padding: 6px 11px 8px; }}
.muster table {{ border-collapse: collapse; width: 100%; margin-top: 4px; }}
.muster td {{ padding: 2px 0; border-top: 1px dotted #d8d0bc; vertical-align: baseline; }}
.muster td.was {{ width: 45%; font-size: 10.5px; color: {MUT}; }}
.muster td.was b {{ color: #1a3060; margin-right: 4px; }}
.muster .m {{ font-size: 15.5px; }}
.luecke {{ border: 1px solid {LINE}; border-radius: 8px; padding: 8px 10px; margin-bottom: 6px; }}
.luecke .m {{ font-size: 16px; }}
.fach {{ display: inline-block; height: 21px; border: 1.3px solid {ACC}; border-radius: 4px; vertical-align: -5px; margin: 0 2px; }}
.ueben {{ flex: 1; min-height: 0; display: grid; grid-template-columns: 1fr 1fr; grid-auto-rows: 1fr; gap: 6px; margin-bottom: 6px; }}
.check {{ font-size: 10.5px; margin-bottom: 5px; }}
.wahl {{ position: absolute; right: 8px; bottom: 5px; white-space: nowrap; font-size: 10px; color: {MUT}; background: #fff; padding: 0 4px; }}
.produkt {{ margin-left: auto; font-size: 10.5px; font-weight: 800; background: #fff; padding: 0 4px; }}
.legende {{ display: grid; grid-template-columns: repeat(3, 1fr); gap: 2px 12px; }}
</style>"""


def kasten(wert):
    breite = max(34, 9 * len(wert) + 16)
    return f"<span class='fach' style='width:{breite}px'></span>"


def luecke_leer(gl, werte):
    for w in werte:
        gl = gl.replace("□", kasten(w), 1)
    return gl


def karte(i, term, produkt=False, wahl=False):
    frage = f"<span class='m'>{term} =</span>"
    unten = ""
    if wahl:
        unten = "<span class='wahl'>Methode: ______</span>"
    if produkt:
        frage += "<span class='produkt'>als Produkt!</span>"
    return f"<div class='karte'>{KARO}<div class='frage'><span class='nr'>{ABC[i]})</span>{frage}</div>{unten}</div>"


def seite(n, titel, zeichen, farbe, inhalt):
    klein = " style='font-size:15px'" if len(zeichen) > 1 else ""
    return f"""<section class="page">
<header><div><div class="kicker" style="color:{farbe}">Terme · Wiederholen und üben · Teil {n} von {TEILE}</div>
<h1><span class="zeichen{' punkt' if zeichen == '·' else ''}" style="background:{farbe}"><span{klein}>{zeichen}</span></span> {titel}</h1></div>
<div class="kopf">Name: ____________________ &nbsp; Klasse: ______ &nbsp; Datum: __________</div></header>
{inhalt}
<footer>TT – Teaching Tools · Terme wiederholen und üben · {titel}</footer>
</section>"""


seiten = [STYLE]
for n, m in enumerate(METHODEN, 1):
    c = m["farbe"]
    term, schritte = m["muster"]
    zeilen = f"<tr><td class='was'>Aufgabe</td><td><span class='m'>{term}</span></td></tr>"
    zeilen += "".join(f"<tr><td class='was'><b>{'①②③④'[k]}</b>{was}</td><td><span class='m'>= {z}</span></td></tr>"
                      for k, (was, z) in enumerate(schritte))
    luecken = "".join(f"<div class='luecke'><span class='m'>{luecke_leer(gl, werte)}</span></div>" for gl, werte in m["luecken"])
    karten = "".join(karte(i, t) for i, (t, _) in enumerate(m["aufgaben"]))
    auftrag = "Klammere so viel wie möglich aus." if m.get("faktor") else "Rechne in Schritten wie im Muster."
    seiten.append(seite(n, f"{m['kurz']} · {m['titel']}", m["zeichen"], c, f"""
<div class="muster" style="border-left-color:{c}"><b style="color:{c}">So geht's:</b> {m['merke']}<table>{zeilen}</table></div>
<h2>1. Mit Hilfe <span class="be">Fülle die Kästchen aus.</span></h2>{luecken}
<h2>2. Jetzt du <span class="be">{auftrag}</span></h2>
<div class="ueben">{karten}</div>
<div class="check"><b>Diese Methode kann ich:</b> &nbsp; ☐ sicher &nbsp; ☐ fast &nbsp; ☐ noch üben</div>"""))

C7 = "#dc2626"
legende = "".join(f"<div><b style='color:{m['farbe']}'>{m['kurz']}</b> {m['titel']}</div>" for m in METHODEN)
karten = "".join(karte(i, t, produkt, wahl=True) for i, (t, _, _, produkt) in enumerate(GEMISCHT))
seiten.append(seite(TEILE, "Gemischt: Welche Methode?", "?", C7, f"""
<div class="muster" style="border-left-color:{C7}"><b style="color:{C7}">So gehst du vor:</b> Schau dir die Aufgabe an, entscheide dich
<b>vor dem Rechnen</b> für die Methode (manchmal sind es mehrere) und trage die Buchstaben ein.<div class="legende" style="margin-top:5px">{legende}</div></div>
<h2>Aufgaben <span class="be">Vereinfache – oder schreibe als Produkt, wenn es dabeisteht.</span></h2>
<div class="ueben">{karten}</div>"""))


# ── Lösungen (eigene Datei) ───────────────────────────────────────────────
def voll(wert):
    return f"<b class='voll'>{wert}</b>"


bloecke = []
for m in METHODEN:
    karten = [weg(i, m["farbe"], t, zeilen_html(s)) for i, (t, s) in enumerate(m["aufgaben"])]
    luecken = "".join(f"<div class='weg' style='margin-bottom:4px'><span class='m'>"
                      f"{fuellen(gl, werte, '<b class=voll>{}</b>')}</span></div>" for gl, werte in m["luecken"])
    html = block(f"{m['kurz']} · {m['titel']}", m["farbe"], karten)
    bloecke.append(html.replace("<div class='raster2'>", luecken + "<div class='raster2'>", 1))
karten = [weg(i, C7, t, zeilen_html(s) + f"<span class='g'>Methode {meth}</span>")
          for i, (t, meth, s, _) in enumerate(GEMISCHT)]
bloecke.append(block("Gemischt: Welche Methode?", C7, karten))

loesungen = [STYLE]
for auswahl in ((0, 1, 2), (3, 4, 5), (6,)):
    loesungen.append(f"""<section class="page loesung">
<header><div><div class="kicker">Lösungen mit Rechenweg</div><h1>Terme wiederholen und üben</h1></div></header>
{''.join(bloecke[i] for i in auswahl)}
<footer>TT – Teaching Tools · Terme wiederholen und üben · Lösungen</footer>
</section>""")

schreiben(OUT, "Terme – Methoden wiederholen und üben", seiten)
schreiben(OUT_LOESUNG, "Terme – Methoden wiederholen und üben: Lösungen", loesungen)
anzahl = sum(len(m["aufgaben"]) + len(m["luecken"]) for m in METHODEN) + len(GEMISCHT)
print("ok", OUT.name, f"{len(seiten) - 1} Seiten,", OUT_LOESUNG.name, f"{len(loesungen) - 1} Seiten, {anzahl} Aufgaben geprüft")
