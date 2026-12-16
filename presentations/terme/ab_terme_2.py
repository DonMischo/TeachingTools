# -*- coding: utf-8 -*-
"""Arbeitsblatt »Rechnen mit Termen – Training« (Fortsetzung zu ab_terme.py).

Nur mittlere (★★) und schwere (★★★) Aufgaben, viel Platz zum Rechnen auf Karos,
Lösungen mit Rechenweg als eigene Datei. Die Regeln stehen auf Merkblatt_Terme.pdf.

Term-Parser und Grundgestaltung kommen aus ab_terme.py (der Import baut dessen
HTML neu). Jeder Rechenschritt wird nachgerechnet – ein Fehler bricht den Bau ab.

    python ab_terme_2.py
    chrome --headless=new --no-pdf-header-footer --print-to-pdf=Aufgaben_Terme_2.pdf ab_terme_2.html
    chrome --headless=new --no-pdf-header-footer --print-to-pdf=Loesungen_Terme_2.pdf ab_terme_2_loesungen.html
"""
import pathlib
import re
from math import gcd

from ab_terme import ACC, CSS, FARBE, LINE, MUT, gleich, parse

OUT = pathlib.Path(__file__).with_name("ab_terme_2.html")
OUT_LOESUNG = pathlib.Path(__file__).with_name("ab_terme_2_loesungen.html")
ABC = "abcdefghij"
STERNE = {2: "★★", 3: "★★★"}


# ── Teil 1–4: Term vereinfachen ───────────────────────────────────────────
# Aufgabe: (Stufe, Term, [Rechenschritte »Term | Hinweis«]) – letzter Schritt = Ergebnis
RECHNEN = [
    {
        "titel": "Klammern auflösen", "zeichen": "±", "farbe": FARBE["minus"],
        "auftrag": "Löse alle Klammern auf und fasse zusammen.",
        "tipp": "Bei <b>Minus vor der Klammer</b> drehen sich alle Vorzeichen. Bei <b>Klammern in Klammern</b> "
                "löst du <b>von innen nach außen</b> auf.",
        "aufgaben": [
            (2, "7a − 4b − (3a − 9b) + 2a", ["7a − 4b − 3a + 9b + 2a", "6a + 5b"]),
            (2, "(5x² − 3x + 2) − (2x² + 4x − 7)", ["5x² − 3x + 2 − 2x² − 4x + 7", "3x² − 7x + 9"]),
            (2, "−(4x − 3y) + (2y − 5x) − (−x + y)", ["−4x + 3y + 2y − 5x + x − y", "−8x + 4y"]),
            (2, "3ab − 5a + (2a − 7ab) − (4a − ab)", ["3ab − 5a + 2a − 7ab − 4a + ab", "−3ab − 7a"]),
            (3, "9x − (4y − (2x + 3y))", ["9x − (4y − 2x − 3y) | innen zuerst", "9x − (y − 2x)", "9x − y + 2x", "11x − y"]),
            (3, "2a − (3b − (a − (2b − 4a)))", ["2a − (3b − (5a − 2b)) | innerste Klammer", "2a − (5b − 5a)", "7a − 5b"]),
            (3, "(x³ − 2x² + x) − (3x² − (4x − x³) + 5x)", ["x³ − 2x² + x − (x³ + 3x² + x) | rechte Klammer zuerst", "x³ − 2x² + x − x³ − 3x² − x", "−5x²"]),
            (3, "−(2a² − ab − (b² − a²)) − (3ab − (2b² − ab) + a²)", ["−(3a² − ab − b²) − (a² + 4ab − 2b²) | innen zusammenfassen", "−3a² + ab + b² − a² − 4ab + 2b²", "−4a² − 3ab + 3b²"]),
        ],
    },
    {
        "titel": "Ausmultiplizieren", "zeichen": "·", "farbe": FARBE["mal"],
        "auftrag": "Multipliziere aus und fasse zusammen.",
        "tipp": "<b>Jedes Glied mal jedes Glied.</b> Steht ein Minus vor einem Produkt, setze das Ergebnis zuerst "
                "<b>in eine Klammer</b> und löse sie dann auf.",
        "aufgaben": [
            (2, "3x · (4x − 2y + 5)", ["12x² − 6xy + 15x"]),
            (2, "−2a² · (5a − 3b)", ["−10a³ + 6a²b"]),
            (2, "(3x − 4) · (2x + 5)", ["6x² + 15x − 8x − 20", "6x² + 7x − 20"]),
            (2, "(4a − 3b) · (2a − 5b)", ["8a² − 20ab − 6ab + 15b²", "8a² − 26ab + 15b²"]),
            (3, "5x · (2x − 3) − 2x · (4x − 7)", ["10x² − 15x − (8x² − 14x)", "10x² − 15x − 8x² + 14x", "2x² − x"]),
            (3, "(x + 4) · (x − 2) − (x + 3) · (x − 5)", ["x² + 2x − 8 − (x² − 2x − 15)", "x² + 2x − 8 − x² + 2x + 15", "4x + 7"]),
            (3, "(x − 2) · (x² + 3x − 4)", ["x³ + 3x² − 4x − 2x² − 6x + 8", "x³ + x² − 10x + 8"]),
            (3, "(a + 2) · (a − 3) · (a + 1)", ["(a² − a − 6) · (a + 1) | erst zwei Klammern", "a³ + a² − a² − a − 6a − 6", "a³ − 7a − 6"]),
        ],
    },
    {
        "titel": "Dividieren und mischen", "zeichen": ":", "farbe": FARBE["durch"],
        "auftrag": "Vereinfache so weit wie möglich. Alle Teiler sind ungleich 0.",
        "tipp": "Eine Summe wird <b>gliedweise</b> geteilt: jedes Glied durch den Teiler. Bleibt von einem Glied "
                "nichts übrig, steht dort <b>1</b> (nicht 0). <b>Punkt vor Strich!</b>",
        "aufgaben": [
            (2, "48a³b² : (−6a²b)", ["−8ab"]),
            (2, "(24x³ − 18x² + 6x) : 6x", ["4x² − 3x + 1"]),
            (2, "(15a²b − 25ab² + 5ab) : (−5ab)", ["−3a + 5b − 1"]),
            (2, "4x · 9xy : 12x²", ["36x²y : 12x² | von links nach rechts", "3y"]),
            (3, "(12x² − 8x) : 4x − (15x − 20) : (−5)", ["3x − 2 − (−3x + 4)", "3x − 2 + 3x − 4", "6x − 6"]),
            (3, "(18a²b − 12ab²) : 6ab + 2 · (a − 3b)", ["3a − 2b + 2a − 6b", "5a − 8b"]),
            (3, "(6x³y − 9x²y² + 3x²y) : (−3x²y)", ["−2x + 3y − 1"]),
            (3, "(20x³ − 15x²) : 5x − x · (4x − 7)", ["4x² − 3x − (4x² − 7x)", "4x² − 3x − 4x² + 7x", "4x"]),
        ],
    },
    {
        "titel": "Binomische Formeln", "zeichen": "²", "farbe": FARBE["quad"],
        "auftrag": "Multipliziere aus und fasse zusammen.",
        "tipp": "(a ± b)² = a² ± 2ab + b² &nbsp;·&nbsp; (a + b)(a − b) = a² − b². Ein Faktor vor dem Quadrat "
                "kommt <b>erst nach dem Quadrieren</b> dran.",
        "aufgaben": [
            (2, "(3x + 4)²", ["9x² + 24x + 16"]),
            (2, "(5a − 2b)²", ["25a² − 20ab + 4b²"]),
            (2, "(7x + 3y) · (7x − 3y)", ["49x² − 9y²"]),
            (2, "−3 · (x − 5)² + 20", ["−3 · (x² − 10x + 25) + 20", "−3x² + 30x − 75 + 20", "−3x² + 30x − 55"]),
            (3, "(x + 6)² − (x − 6)²", ["x² + 12x + 36 − (x² − 12x + 36)", "x² + 12x + 36 − x² + 12x − 36", "24x"]),
            (3, "(2x − 3)² − (2x + 1) · (2x − 1)", ["4x² − 12x + 9 − (4x² − 1)", "4x² − 12x + 9 − 4x² + 1", "−12x + 10"]),
            (3, "2 · (a + 3b)² − (a − 4b)²", ["2 · (a² + 6ab + 9b²) − (a² − 8ab + 16b²)", "2a² + 12ab + 18b² − a² + 8ab − 16b²", "a² + 20ab + 2b²"]),
            (3, "(x + 2)³", ["(x² + 4x + 4) · (x + 2) | (x + 2)² · (x + 2)", "x³ + 2x² + 4x² + 8x + 4x + 8", "x³ + 6x² + 12x + 8"]),
        ],
    },
]

# ── Teil 5: rückwärts ─────────────────────────────────────────────────────
# Faktorisieren: (Stufe, Summe, [Schritte])
FAKTOR = [
    (2, "12x + 18", ["6 · (2x + 3)"]),
    (2, "15a²b − 20ab²", ["5ab · (3a − 4b)"]),
    (3, "−14x³ − 21x² + 7x", ["−7x · (2x² + 3x − 1) | auch richtig: 7x · (−2x² − 3x + 1)"]),
    (2, "x² + 14x + 49", ["(x + 7)²"]),
    (3, "9a² − 30ab + 25b²", ["(3a − 5b)²"]),
    (3, "50x² − 18", ["2 · (25x² − 9) | erst ausklammern", "2 · (5x + 3) · (5x − 3)"]),
]
# Lücken: (Stufe, Gleichung mit □, [Inhalte der Kästchen von links nach rechts])
LUECKEN = [
    (3, "(x + □)² = x² + □ + 81", ["9", "18x"]),
    (3, "(□ − 4y)² = 25x² − □ + □", ["5x", "40xy", "16y²"]),
]

# ── Teil 6: Fehler finden ─────────────────────────────────────────────────
# (Stufe, Term, [gedruckte Rechnung], Erklärung, richtiges Ergebnis oder None = Rechnung stimmt)
FEHLER = [
    (2, "(x + 5)²", ["x² + 25"], "Mittelglied 2 · x · 5 = 10x fehlt", "x² + 10x + 25"),
    (2, "8a − (3a − 2)", ["8a − 3a − 2", "5a − 2"], "Minusklammer: aus − 2 wird + 2", "5a + 2"),
    (2, "(x − 3) · (x + 7)", ["x² + 7x − 3x − 21", "x² + 4x − 21"], "", None),
    (2, "(12x² + 4x) : 4x", ["3x + 0", "3x"], "4x : 4x = 1, nicht 0", "3x + 1"),
    (3, "5a² − (2a)²", ["5a² − 2a²", "3a²"], "(2a)² = 4a²: die 2 wird mit quadriert", "a²"),
    (3, "−2 · (x − 4)²", ["(−2x + 8)²", "4x² − 32x + 64"], "erst quadrieren, dann mal −2", "−2x² + 16x − 32"),
    (3, "4 · (2x − y) − (x − 4y)", ["8x − 4y − x + 4y", "7x"], "", None),
    (3, "(2x − 1) · (2x + 1) − (x − 2)²", ["4x² − 1 − x² − 4x + 4", "3x² − 4x + 3"],
     "das Minus vor dem Quadrat dreht alle Vorzeichen: − x² + 4x − 4", "3x² + 4x − 5"),
]


# ── Teil 7: Anwenden ──────────────────────────────────────────────────────
def rechteck(x, y, w, h, fill="#fdebd8"):
    return f"<rect x='{x}' y='{y}' width='{w}' height='{h}' fill='{fill}' stroke='#1a3060' stroke-width='1.2'/>"


def marke(x, y, t, anker="middle"):
    return f"<text x='{x}' y='{y}' text-anchor='{anker}' font-family='Cambria, serif' font-size='13' fill='#1a3060'>{t}</text>"


def skizze(inhalt):
    return f"<svg class='skizze' viewBox='0 0 200 130'>{inhalt}</svg>"


BILD_AUSSCHNITT = skizze(rechteck(20, 25, 150, 90) + rechteck(125, 25, 45, 45, "#fff")
                         + marke(95, 127, "3x + 2") + marke(14, 74, "2x", "end")
                         + marke(147, 18, "x") + marke(176, 52, "x", "start"))
BILD_RAHMEN = skizze(rechteck(45, 5, 110, 110) + rechteck(65, 25, 70, 70, "#fff")
                     + marke(100, 38, "x") + marke(100, 127, "x + 6"))
BILD_WEG = skizze(rechteck(20, 10, 160, 100, "#e5dccb") + rechteck(40, 30, 120, 60, "#cfe6fb")
                  + marke(100, 64, "Becken") + marke(100, 84, "2a") + marke(48, 64, "a", "start")
                  + marke(30, 64, "b") + marke(100, 24, "b"))
BILD_QUADER = skizze(
    "<g fill='#fdebd8' stroke='#1a3060' stroke-width='1.2' stroke-linejoin='round'>"
    "<polygon points='35,45 135,45 135,110 35,110'/><polygon points='35,45 70,20 170,20 135,45'/>"
    "<polygon points='135,45 170,20 170,85 135,110'/></g>"
    + marke(85, 125, "x + 2") + marke(27, 82, "x − 1", "end") + marke(160, 108, "x"))

# (Stufe, Titel, Bild, Text, [(Frage, Ausgangsterm, [Schritte], Zusatz)])
ANWENDEN = [
    (2, "Ausschnitt", BILD_AUSSCHNITT,
     "Aus einem Rechteck wird an der Ecke ein Quadrat ausgeschnitten (Maße in cm).<br>① Stelle einen Term für die Restfläche auf und vereinfache.<br>② Wie groß ist die Fläche für x = 4 cm?",
     [("Fläche", "2x · (3x + 2) − x · x", ["6x² + 4x − x²", "5x² + 4x"], "x = 4: 5 · 16 + 4 · 4 = 96 cm²")]),
    (2, "Rahmen", BILD_RAHMEN,
     "Ein Quadrat mit der Seite x liegt in einem Quadrat mit der Seite x + 6 (Maße in cm).<br>① Vereinfache den Term für die Rahmenfläche.<br>② Für welches x ist der Rahmen 96 cm² groß?",
     [("Rahmen", "(x + 6)² − x²", ["x² + 12x + 36 − x²", "12x + 36"], "12x + 36 = 96 → x = 5 cm")]),
    (3, "Weg um das Becken", BILD_WEG,
     "Um ein Becken (2a lang, a breit) führt ein Weg, der überall b breit ist.<br>Stelle einen Term für die Fläche des Weges auf und vereinfache.",
     [("Weg", "(2a + 2b) · (a + 2b) − 2a · a", ["2a² + 4ab + 2ab + 4b² − 2a²", "6ab + 4b²"], "")]),
    (3, "Quader", BILD_QUADER,
     "Stelle Terme für das Volumen und für die Oberfläche auf und vereinfache.<br>(x &gt; 1)",
     [("Volumen", "x · (x + 2) · (x − 1)", ["(x² + 2x) · (x − 1)", "x³ + x² − 2x"], ""),
      ("Oberfläche", "2 · (x · (x + 2) + x · (x − 1) + (x + 2) · (x − 1))", ["2 · (3x² + 2x − 2)", "6x² + 4x − 4"], "")]),
    (3, "Zahlentrick", "",
     "Wähle eine natürliche Zahl n. Quadriere n + 3, quadriere n − 3 und ziehe das zweite Ergebnis vom ersten ab.<br>"
     "① Probiere es mit zwei Zahlen aus.<br>② Zeige mit einem Term: Das Ergebnis ist <b>immer durch 12 teilbar</b>.",
     [("Beweis", "(n + 3)² − (n − 3)²", ["n² + 6n + 9 − (n² − 6n + 9)", "12n"], "12n = 12 · n ist immer ein Vielfaches von 12")]),
]


# ── alles nachrechnen ─────────────────────────────────────────────────────
def nackt(schritt):
    return schritt.split(" | ")[0]


def pruefe_weg(term, schritte):
    for s in schritte:
        assert gleich(term, nackt(s)), f"{term} ≠ {nackt(s)}"


def pruefe_fertig(term, ende):
    """Ergebnis ohne Klammern und mit so vielen Gliedern wie der ausgerechnete Term."""
    assert "(" not in ende, f"noch Klammern: {term} → {ende}"
    anzahl = len(re.split(r" [+−] ", ende.lstrip("−")))
    assert anzahl == len(parse(term)), f"nicht fertig zusammengefasst: {term} → {ende}"


def pruefe_ausgeklammert(ende):
    """In keiner Klammer darf noch ein gemeinsamer Faktor stecken."""
    for innen in re.findall(r"\(([^()]+)\)", ende):
        p = parse(innen)
        assert gcd(*(int(c) for c in p.values())) == 1, f"Zahl noch ausklammerbar: {ende}"
        gemeinsam = set.intersection(*({v for v, _ in m} for m in p))
        assert not gemeinsam, f"Variable noch ausklammerbar: {ende}"


for teil in RECHNEN:
    for _, term, schritte in teil["aufgaben"]:
        pruefe_weg(term, schritte)
        pruefe_fertig(term, nackt(schritte[-1]))
for _, term, schritte in FAKTOR:
    pruefe_weg(term, schritte)
    assert "(" in nackt(schritte[-1]), f"nicht faktorisiert: {term}"
    pruefe_ausgeklammert(nackt(schritte[-1]))


def fuellen(gl, werte, huelle="{}"):
    assert gl.count("□") == len(werte), f"Anzahl Kästchen passt nicht: {gl}"
    for w in werte:
        gl = gl.replace("□", huelle.format(w), 1)
    return gl


for _, gl, werte in LUECKEN:
    assert gleich(*fuellen(gl, werte).split(" = ")), f"Lücke falsch: {gl}"
for _, term, zeilen, grund, richtig in FEHLER:
    if richtig is None:
        pruefe_weg(term, zeilen)
        pruefe_fertig(term, zeilen[-1])
        assert not grund
    else:
        assert not gleich(term, zeilen[-1]), f"kein Fehler: {term}"
        assert grund and gleich(term, richtig), f"Korrektur falsch: {term} ≠ {richtig}"
        pruefe_fertig(term, richtig)
for _, _, _, _, fragen in ANWENDEN:
    for _, term, schritte, _ in fragen:
        pruefe_weg(term, schritte)
# Zahlen in den Zusatzsätzen
assert 5 * 4**2 + 4 * 4 == 96 and 12 * 5 + 36 == 96


# ── HTML ──────────────────────────────────────────────────────────────────
TEILE = len(RECHNEN) + 3
KARO = "<svg class='karo'><rect width='100%' height='100%' fill='url(#karo)'/></svg>"
MUSTER = ("<svg width='0' height='0' style='position:absolute'><pattern id='karo' width='18.9' height='18.9' "
          "patternUnits='userSpaceOnUse'><path d='M18.9 0H0V18.9' fill='none' stroke='#dcdfe6' stroke-width='.8'/></pattern></svg>")


def stern(st, farbe):
    return f"<span class='sterne' style='color:{farbe}'>{STERNE[st]}</span>"


def seite(n, titel, zeichen, farbe, tipp, auftrag, inhalt):
    return f"""<section class="page">
<header><div><div class="kicker" style="color:{farbe}">Rechnen mit Termen · Training · Teil {n} von {TEILE}</div>
<h1><span class="zeichen{' punkt' if zeichen == '·' else ''}" style="background:{farbe}">{zeichen}</span> {titel}</h1></div>
<div class="kopf">Name: ____________________ &nbsp; Klasse: ______ &nbsp; Datum: __________</div></header>
<div class="tipp" style="border-left-color:{farbe}"><b style="color:{farbe}">Tipp:</b> {tipp}</div>
<h2>{auftrag} <span class="be">★★ mittel · ★★★ schwer</span></h2>
<div class="liste">{inhalt}</div>
<footer>TT – Teaching Tools · Rechnen mit Termen · {titel} · Regeln: Merkblatt </footer>
</section>"""


def karte(i, st, farbe, frage, klasse=""):
    return (f"<div class='karte s{st} {klasse}'>{KARO}<div class='frage'><span class='nr'>{ABC[i]})</span>"
            f"{frage}{stern(st, farbe)}</div></div>")


seiten = []
for n, t in enumerate(RECHNEN, 1):
    karten = "".join(karte(i, st, t["farbe"], f"<span class='m'>{term} =</span>")
                     for i, (st, term, _) in enumerate(t["aufgaben"]))
    seiten.append(seite(n, t["titel"], t["zeichen"], t["farbe"], t["tipp"], t["auftrag"], karten))

# Teil 5
C5 = "#0891b2"
karten = "".join(karte(i, st, C5, f"<span class='m'>{term} =</span>") for i, (st, term, _) in enumerate(FAKTOR))
karten += "<h2>Fülle die Kästchen aus.</h2>"
karten += "".join(karte(len(FAKTOR) + i, st, C5, "<span class='m'>" + gl.replace("□", "<span class='box'></span>") + "</span>")
                  for i, (st, gl, _) in enumerate(LUECKEN))
seiten.append(seite(len(seiten) + 1, "Rückwärts denken", "↩", C5,
                    "<b>Ausklammern</b> ist Ausmultiplizieren rückwärts: Nimm den <b>größten</b> gemeinsamen Faktor. "
                    "Passt eine <b>binomische Formel</b>? Prüfe auch das Mittelglied. Probe durch Ausmultiplizieren!",
                    "Schreibe als Produkt (so weit wie möglich).", karten))

# Teil 6
C6 = "#dc2626"
karten = ""
for i, (st, term, zeilen, _, _) in enumerate(FEHLER):
    rechnung = f"<div>{term}</div>" + "".join(f"<div>= {z}</div>" for z in zeilen)
    karten += (f"<div class='karte fehler'><div class='gedruckt'><div class='frage'><span class='nr'>{ABC[i]})</span>"
               f"{stern(st, C6)}<span class='ank'>☐ richtig &nbsp;☐ falsch</span></div><div class='m'>{rechnung}</div></div>"
               f"<div class='platz'>{KARO}</div></div>")
richtige = sum(1 for f in FEHLER if f[4] is None)
seiten.append(seite(len(seiten) + 1, "Finde den Fehler", "!", C6,
                    f"Rechne Zeile für Zeile nach. <b>{richtige} Rechnungen sind richtig</b>, die anderen enthalten einen Fehler. "
                    "Kreuze an, markiere die falsche Stelle und rechne rechts richtig.",
                    "Stimmt das?", karten))

# Teil 7
C7 = "#16a34a"
karten = ""
for i, (st, titel, bild, text_, _) in enumerate(ANWENDEN):
    karten += (f"<div class='karte sach'><div class='gedruckt'><div class='frage'><span class='nr'>{ABC[i]})</span>"
               f"<b>{titel}</b>{stern(st, C7)}</div><div class='text'>{text_}</div>{bild}</div><div class='platz'>{KARO}</div></div>")
seiten.append(seite(len(seiten) + 1, "Terme anwenden", "▦", C7,
                    "Schreibe zuerst den Term <b>so auf, wie die Figur gebaut ist</b> (ganze Fläche minus Loch, "
                    "Länge · Breite · Höhe), erst dann vereinfachen.",
                    "Stelle Terme auf.", karten))


# ── Lösungen ──────────────────────────────────────────────────────────────
def zeilen_html(schritte):
    out = []
    for k, s in enumerate(schritte):
        z, *h = s.split(" | ")
        zz = f"<b>{z}</b>" if k == len(schritte) - 1 else z
        out.append(f"<div>= {zz}" + (f" <span class='g'>| {h[0]}</span>" if h else "") + "</div>")
    return "".join(out)


def weg(i, farbe, kopf, rumpf):
    return f"<div class='weg'><span class='nr' style='color:{farbe}'>{ABC[i]})</span><span class='m'>{kopf}</span>{rumpf}</div>"


def block(titel, farbe, karten):
    return f"<h2 style='color:{farbe}'>{titel}</h2><div class='raster2'>{''.join(karten)}</div>"


bloecke = [block(f"Teil {n} · {t['titel']}", t["farbe"],
                 [weg(i, t["farbe"], term, zeilen_html(s)) for i, (_, term, s) in enumerate(t["aufgaben"])])
           for n, t in enumerate(RECHNEN, 1)]

karten = [weg(i, C5, term, zeilen_html(s)) for i, (_, term, s) in enumerate(FAKTOR)]
karten += [weg(len(FAKTOR) + i, C5, fuellen(gl, w, "<b class='voll'>{}</b>"), "") for i, (_, gl, w) in enumerate(LUECKEN)]
bloecke.append(block("Teil 5 · Rückwärts denken", C5, karten))

karten = []
for i, (_, term, zeilen, grund, richtig) in enumerate(FEHLER):
    if richtig is None:
        rumpf = f"<div>= <b>{zeilen[-1]}</b></div><span class='badge w'>✓ richtig</span>"
    else:
        rumpf = f"<div>= <b>{richtig}</b></div><span class='badge f'>✗ falsch</span> <span class='g'>{grund}</span>"
    karten.append(weg(i, C6, term, rumpf))
bloecke.append(block("Teil 6 · Finde den Fehler", C6, karten))

karten = []
for i, (_, titel, _, _, fragen) in enumerate(ANWENDEN):
    rumpf = ""
    for frage, term, schritte, zusatz in fragen:
        rumpf += f"<div class='g'>{frage}:</div><div>{term}</div>{zeilen_html(schritte)}"
        if zusatz:
            rumpf += f"<div class='g'>{zusatz}</div>"
    karten.append(weg(i, C7, titel, rumpf))
bloecke.append(block("Teil 7 · Terme anwenden", C7, karten))

# Blöcke auf Lösungsseiten verteilen (Indizes in »bloecke«)
loesungen = []
for auswahl in ((0, 1), (2, 3), (4, 5), (6,)):
    loesungen.append(f"""<section class="page loesung">
<header><div><div class="kicker">Lösungen mit Rechenweg</div><h1>Rechnen mit Termen · Training</h1></div></header>
{''.join(bloecke[i] for i in auswahl)}
<footer>TT – Teaching Tools · Rechnen mit Termen · Lösungen</footer>
</section>""")

EXTRA_CSS = f"""
.tipp {{ background: #faf8f4; border: 1px solid {LINE}; border-left: 6px solid; border-radius: 10px; padding: 6px 11px; }}
.liste {{ flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 6px; margin-bottom: 6px; }}
.liste h2 {{ margin: 4px 0 0; }}
.karte {{ flex: 1; min-height: 0; position: relative; border: 1px solid {LINE}; border-radius: 8px; overflow: hidden; }}
.karte.s3 {{ flex-grow: 1.45; }}
.karo {{ position: absolute; inset: 0; width: 100%; height: 100%; }}
.frage {{ position: relative; display: flex; align-items: baseline; gap: 7px; padding: 4px 9px; }}
.karte > .frage > .m {{ background: #fff; padding: 0 5px; border-radius: 4px; font-size: 16px; }}
.sterne {{ margin-left: auto; font-size: 11px; background: #fff; padding: 0 4px; border-radius: 4px; }}
.box {{ display: inline-block; width: 46px; height: 20px; border: 1.3px solid {ACC}; border-radius: 4px; vertical-align: -5px; background: #fff; }}
.fehler, .sach {{ display: flex; }}
.gedruckt {{ width: 43%; border-right: 1px solid {LINE}; background: #faf8f4; display: flex; flex-direction: column; min-height: 0; }}
.gedruckt .sterne {{ background: transparent; margin-left: 0; }}
.gedruckt > .m {{ padding: 0 9px 3px 26px; line-height: 1.3; }}
.platz {{ flex: 1; position: relative; }}
.ank {{ font-size: 10px; color: {MUT}; }}
.sach .gedruckt {{ width: 52%; }}
.sach .text {{ padding: 0 9px; font-size: 10.5px; }}
.skizze {{ flex: 1; min-height: 0; width: 100%; padding: 3px 0; }}
.raster2 {{ display: grid; grid-template-columns: 1fr 1fr; gap: 5px 8px; align-items: start; }}
.loesung .weg {{ align-self: stretch; }}
.loesung .weg b {{ font-family: Cambria, serif; }}  /* Cambria Math hat keinen Fettschnitt */
.voll {{ border: 1px solid {ACC}; border-radius: 4px; padding: 0 3px; }}
.nr {{ font-family: system-ui, sans-serif; }}
"""

def schreiben(datei, titel, inhalt):
    datei.write_text(f"""<!doctype html><html lang="de"><head><meta charset="utf-8"><title>{titel}</title><style>{CSS}{EXTRA_CSS}</style></head><body>
{MUSTER}{''.join(inhalt)}
<script>const zu=(e)=>e.scrollHeight>e.clientHeight+1||e.scrollWidth>e.clientWidth+1;
const bad=[...document.querySelectorAll('.page')].flatMap((p,i)=>[p,...p.querySelectorAll('.liste,.karte,.gedruckt,.weg')]
.filter(zu).map(e=>[i+1,e.className,e.textContent.slice(0,30)]));
document.body.setAttribute('data-overflow', JSON.stringify(bad));</script></body></html>""", encoding="utf-8")


schreiben(OUT, "Rechnen mit Termen – Training", seiten)
schreiben(OUT_LOESUNG, "Rechnen mit Termen – Training: Lösungen", loesungen)
anzahl = sum(len(t["aufgaben"]) for t in RECHNEN) + len(FAKTOR) + len(LUECKEN) + len(FEHLER) + len(ANWENDEN)
print("ok", OUT.name, f"{len(seiten)} Seiten,", OUT_LOESUNG.name, f"{len(loesungen)} Seiten, {anzahl} Aufgaben geprüft")
