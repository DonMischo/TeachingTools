/** Arbeitsblatt und Lösungsblatt als PDF. Beide haben dieselbe Aufteilung und dieselben Nummern. */
import type { jsPDF as JsPdf } from "jspdf";
import { fuerPdf } from "@/lib/pdfText";
import { FUSS, NUMMER, RAND, WORT_PT, WORT_ZEILE, layout, type Zeile } from "./layout";

type Blatt = {
  titel: string;
  /** Quellenangabe, wenn das Bild aus dem 3D-Modell stammt */
  quelle?: string;
  /** Fertiges PNG (Data-URL) und die Größe seines Ausschnitts in Bildpunkten */
  png: string; breite: number; hoehe: number;
  /** Anker in Bildpunkten des Ausschnitts */
  marken: { x: number; y: number; name: string }[];
  umriss: boolean;
  wortkasten: boolean;
  loesung: boolean;
};

const SCHWARZ = 20, GRAU = 110;

export const dateiname = (titel: string, loesung: boolean) =>
  `${loesung ? "Loesungen" : "Aufgaben"}_${titel.replace(/[^\p{L}\p{N}.]+/gu, "-").replace(/^-|-$/g, "")}.pdf`;

export async function blattPdf({ titel, quelle, png, breite, hoehe, marken, umriss, wortkasten, loesung }: Blatt): Promise<JsPdf> {
  const { jsPDF } = await import("jspdf");
  const messen = new jsPDF({ unit: "mm" });
  const plan = layout(breite, hoehe, marken.map(m => ({ ...m, name: fuerPdf(m.name) })), wortkasten,
    (text, pt) => messen.setFont("helvetica", "normal").setFontSize(pt).getTextWidth(text));
  const format = { format: "a4", orientation: plan.quer ? "landscape" as const : "portrait" as const };
  const doc = new jsPDF({ unit: "mm", compress: true, ...format });
  const { breite: W, hoehe: H, bild, zeilen, kasten } = plan;

  const kopf = () => {
    // Zwei Doppelpunkte hintereinander liest man schlecht.
    const text = fuerPdf(loesung ? `Lösung: ${titel.replaceAll(":", ",")}` : titel);
    doc.setTextColor(SCHWARZ).setFont("helvetica", "bold").setFontSize(16);
    // Lange Titel werden kleiner, statt über den Rand zu laufen.
    doc.setFontSize(Math.min(16, (16 * (W - 2 * RAND)) / doc.getTextWidth(text))).text(text, RAND, RAND + 6);
    doc.setFont("helvetica", "normal").setFontSize(10)
      .text("Name: ______________________________   Klasse: ________   Datum: ______________", RAND, RAND + 14);
    doc.setFontSize(7).setTextColor(GRAU);
    doc.text("TT – Teaching Tools · Anatomie · Vereinfachtes Pixelbild", RAND, H - FUSS + 7);
    if (quelle) doc.text(doc.splitTextToSize(fuerPdf(quelle), W - 2 * RAND) as string[], RAND, H - FUSS + 10.5);
    doc.setTextColor(SCHWARZ);
  };
  kopf();
  doc.addImage(png, "PNG", bild.x, bild.y, bild.b, bild.h);

  const zug = ({ linie: [a, b, c] }: Zeile) => doc.lines([[b.x - a.x, 0], [c.x - b.x, c.y - b.y]], a.x, a.y);
  // Auf dem farbigen Bild erst alle Linien weiß unterlegen, dann verdeckt keine Unterlage eine dunkle Linie.
  if (!umriss) {
    doc.setDrawColor(255).setLineWidth(0.7);
    zeilen.forEach(zug);
  }
  doc.setDrawColor(SCHWARZ).setLineWidth(0.2);
  zeilen.forEach(zug);
  for (const z of zeilen) {
    const ziel = z.linie[2];
    doc.setFillColor(255, 255, 255).circle(ziel.x, ziel.y, 0.85, "F");
    doc.setFillColor(SCHWARZ, SCHWARZ, SCHWARZ).circle(ziel.x, ziel.y, 0.55, "F");
    doc.setFont("helvetica", "bold").setFontSize(10).text(`${z.nr}`, z.x0, z.y);
    doc.line(z.x0 + NUMMER, z.y, z.x1, z.y);
    if (loesung) doc.setFont("helvetica", "normal").setFontSize(z.pt).text(z.name, z.x0 + NUMMER + 0.5, z.y - 0.9);
  }

  // Auf dem Lösungsblatt steht jedes Wort schon an seiner Linie.
  if (kasten && !loesung) {
    if (kasten.extra) {
      doc.addPage(format.format, format.orientation);
      kopf();
    }
    doc.setDrawColor(GRAU).setLineWidth(0.25).roundedRect(RAND, kasten.y, W - 2 * RAND, kasten.zeilen.length * WORT_ZEILE + 7, 2, 2);
    doc.setFont("helvetica", "bold").setFontSize(WORT_PT).text("Wortkasten", RAND + 3, kasten.y + 4.5);
    doc.setFont("helvetica", "normal");
    kasten.zeilen.forEach((z, i) => doc.text(z, RAND + 3, kasten.y + 9.5 + i * WORT_ZEILE));
  }
  return doc;
}
