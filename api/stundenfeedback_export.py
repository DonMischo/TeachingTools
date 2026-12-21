"""Stundenfeedback als Dokument (PDF oder DOCX).

Der Bogen folgt dem »Bogen zur Unterrichtsbeobachtung« aus der Handreichung
»Kriteriengeleitete Unterrichtsbeobachtung« der Erfurt School of Education
(Universität Erfurt) und der Staatlichen Studienseminare in Thüringen
(Arbeitsstand Mai 2017). Die Kompetenztitel sind gekürzt und in eigenen Worten
nach den KMK-Standards für die Lehrerbildung (Bildungswissenschaften); die
Liste muss zu KOMPETENZEN in frontend/src/lib/stundenfeedback.ts passen.

Umwandlung wie beim Stundenplan-Export: HTML → pandoc → DOCX → LibreOffice → PDF.
"""
import html
import tempfile
from pathlib import Path

from .doc_convert import convert_to_pdf
from .models import LessonObservation
from .stundenplan_export import _a4, _datum, _meta_args, _t, _tabelle

FORMATE = {
    "pdf": ("application/pdf", ".pdf"),
    "docx": ("application/vnd.openxmlformats-officedocument.wordprocessingml.document", ".docx"),
}

BEREICHE = {"unterrichten": "Unterrichten", "erziehen": "Erziehen", "beurteilen": "Beurteilen", "innovieren": "Innovieren"}

# Nummer → (Bereich, Kurztitel)
KOMPETENZEN = {
    1: ("unterrichten", "Unterricht fach- und sachgerecht planen und fachlich korrekt durchführen"),
    2: ("unterrichten", "Lernsituationen gestalten, motivieren, Zusammenhänge herstellen und Gelerntes nutzen lassen"),
    3: ("unterrichten", "Selbstbestimmtes Lernen und Arbeiten fördern"),
    4: ("erziehen", "Soziale und kulturelle Lebensbedingungen kennen und die individuelle Entwicklung begleiten"),
    5: ("erziehen", "Werte und Normen vermitteln, selbstbestimmtes Urteilen und Handeln unterstützen"),
    6: ("erziehen", "Lösungen für Schwierigkeiten und Konflikte in Schule und Unterricht finden"),
    7: ("beurteilen", "Lernvoraussetzungen und Lernprozesse diagnostizieren, gezielt fördern und beraten"),
    8: ("beurteilen", "Leistungen nach transparenten Maßstäben erfassen"),
    9: ("innovieren", "Den besonderen Anforderungen des Berufs als öffentliches Amt gerecht werden"),
    10: ("innovieren", "Den Beruf als ständige Lernaufgabe verstehen"),
    11: ("innovieren", "Schulische Projekte und Vorhaben mitplanen und umsetzen"),
}

QUELLE = ("Grundlage: »Kriteriengeleitete Unterrichtsbeobachtung. Eine gemeinsame Handreichung für die erste und "
          "zweite Phase der Lehrerinnen- und Lehrerbildung in Thüringen«, Erfurt School of Education (Universität "
          "Erfurt) und Staatliche Studienseminare in Thüringen, Arbeitsstand Mai 2017.")


def _kreuz(an: bool, text: str) -> str:
    return f"{'☒' if an else '☐'} {text}"


def build_html(b: LessonObservation) -> str:
    teile = [
        "<p>" + " &nbsp; ".join([_kreuz(b.art == "fremd", "Fremdeinschätzung"),
                                 _kreuz(b.art == "selbst", "Selbsteinschätzung")]) + "</p>",
        _tabelle(["Angabe", "Eintrag"], [[k, html.escape(v)] for k, v in [
            ("unterrichtende Lehrperson", b.lehrperson), ("Beobachter/in", b.beobachter), ("Klasse", b.klasse),
            ("Datum", _datum(b.datum)), ("Fach", b.fach), ("Stundenthema", b.thema),
        ]], [35, 65]),
        "<p>" + _kreuz(b.ziele_liegen_vor, "Stundenziele liegen vor") + "</p>",
        "<p><strong>KMK-Bereich:</strong> " + " &nbsp; ".join(
            _kreuz(b.bereich == k, name) for k, name in BEREICHE.items()) + "</p>",
    ]
    if b.kompetenz in KOMPETENZEN:
        teile.append(f"<p><strong>KMK-Kompetenz {b.kompetenz}:</strong> {html.escape(KOMPETENZEN[b.kompetenz][1])}</p>")
    zeilen = [[_t(s.get("text", "")), _t(s.get("notiz", ""))] for s in b.schwerpunkte or [] if isinstance(s, dict)]
    teile.append(_tabelle(["Beobachtungsschwerpunkte", "Beobachtungen/Notizen"], zeilen or [["", ""]], [40, 60]))
    teile.append("<h2>weitere Beobachtungen/Notizen</h2><p>" + _t(b.weitere) + "</p>")
    teile.append("<h2>Schlussfolgerungen/Vereinbarungen/Vorsätze</h2><p>" + _t(b.schlussfolgerungen) + "</p>")
    teile.append(f"<p><em>{html.escape(QUELLE)}</em></p>")
    return "".join(teile)


def export(b: LessonObservation, fmt: str) -> bytes | None:
    """Datei im Format fmt (pdf/docx); None, wenn pandoc oder LibreOffice scheitert."""
    import pypandoc

    args = ["--standalone", *_meta_args({"title": "Bogen zur Unterrichtsbeobachtung"})]
    with tempfile.TemporaryDirectory() as tmp:
        ziel = Path(tmp) / "stundenfeedback.docx"
        pypandoc.convert_text(build_html(b), "docx", format="html", outputfile=str(ziel), extra_args=args)
        _a4(ziel)
        if fmt == "docx":
            return ziel.read_bytes()
        pdf = convert_to_pdf(ziel, Path(tmp))
        return pdf.read_bytes() if pdf else None
