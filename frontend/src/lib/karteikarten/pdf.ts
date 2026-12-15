/**
 * Karteikarten als PDF: sechs Karten je A4-Seite (2 × 3), gestaltet wie die
 * TT-Zusammenfassungen und das Funk-Diplom der Digitalen Bilder (bilderPdf.ts):
 * sandfarbene Seite, weiße Karten mit Rahmen, Kopfband in der Themenfarbe,
 * Fakten mit Punkten, Fußzeile. Emojis kommen über ein Canvas als Bild.
 */
import { BG, MUT, RAHMEN, TXT, emoji, fuss, logo, pdf, type Rgb } from "@/components/bilder/bilderPdf";
import { PRO_SEITE, dateiname, farbe, seiten, themenFarben, type Karte, type Kartensatz } from "./satz";

export const SEITE = { b: 210, h: 297, rand: 10, luecke: 5, kopf: 13, fuss: 12 };
export const KARTE = {
  b: (SEITE.b - 2 * SEITE.rand - SEITE.luecke) / 2,
  h: (SEITE.h - SEITE.kopf - SEITE.fuss - 2 * SEITE.luecke) / 3,
};

type Doc = import("jspdf").jsPDF;

/** Schrift so groß wie möglich (12 → 6 pt), bis alle Fakten in die Höhe passen. */
export function passendeSchrift(doc: Doc, fakten: string[], breite: number, hoehe: number): { pt: number; zeilen: string[][]; z: number } {
  let pt = 12;
  for (;;) {
    doc.setFont("helvetica", "normal").setFontSize(pt);
    const z = pt * 0.3528 * 1.28; // Zeilenabstand in mm
    const zeilen = fakten.map(f => doc.splitTextToSize(pdf(f), breite) as string[]);
    const h = zeilen.reduce((s, l) => s + l.length * z + 1.6, 0);
    if (h <= hoehe || pt <= 6) return { pt, zeilen, z };
    pt -= 0.5;
  }
}

function karte(doc: Doc, k: Karte, x: number, y: number, c: Rgb, nr: number, gesamt: number, satzTitel: string) {
  const { b, h } = KARTE;
  doc.setFillColor(255, 255, 255).setDrawColor(...RAHMEN).setLineWidth(0.3).roundedRect(x, y, b, h, 3.5, 3.5, "FD");
  // Kopfband in der Themenfarbe
  const KB = 12.5;
  doc.setFillColor(...c).roundedRect(x, y, b, KB, 3.5, 3.5, "F").rect(x, y + KB / 2, b, KB / 2, "F");
  doc.setFillColor(255, 255, 255).roundedRect(x + 3, y + 2.2, 8.2, 8.2, 2.2, 2.2, "F");
  emoji(doc, k.icon, x + 3.7, y + 2.9, 6.8);
  doc.setFont("helvetica", "bold").setFontSize(8.5).setTextColor(255, 255, 255)
    .text(pdf(k.thema.toUpperCase()), x + 14, y + 7.6, { charSpace: 0.35, maxWidth: b - 18 });

  let yy = y + KB + 8;
  if (k.titel) {
    doc.setFont("helvetica", "bold").setFontSize(13).setTextColor(...TXT);
    const t = doc.splitTextToSize(pdf(k.titel), b - 10) as string[];
    doc.text(t.slice(0, 2), x + 5, yy);
    yy += Math.min(t.length, 2) * 5.4;
    doc.setFillColor(...c).rect(x + 5, yy - 3, 12, 0.8, "F");
    yy += 3;
  }
  const unten = y + h - 9;
  const { pt, zeilen, z } = passendeSchrift(doc, k.fakten, b - 16, unten - yy);
  doc.setFont("helvetica", "normal").setFontSize(pt).setTextColor(...TXT);
  for (const l of zeilen) {
    if (yy > unten) break; // Notbremse: nichts über den Kartenrand hinaus
    doc.setFillColor(...c).circle(x + 6.4, yy - pt * 0.3528 * 0.32, 0.8, "F");
    doc.text(l, x + 10, yy);
    yy += l.length * z + 1.6;
  }
  doc.setFont("helvetica", "normal").setFontSize(6.5).setTextColor(...MUT);
  doc.text(pdf(satzTitel), x + 5, y + h - 4, { maxWidth: b - 24 });
  doc.text(`${nr} / ${gesamt}`, x + b - 5, y + h - 4, { align: "right" });
}

export async function kartenPdf(satz: Kartensatz, opt: { hintergrund?: boolean } = {}) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const farben = themenFarben(satz.karten);
  const bogen = seiten(satz.karten);
  const l = await logo();
  let nr = 0;
  bogen.forEach((karten, s) => {
    if (s) doc.addPage();
    if (opt.hintergrund !== false) doc.setFillColor(...BG).rect(0, 0, SEITE.b, SEITE.h, "F");
    if (l) { try { doc.addImage(l, "PNG", SEITE.rand, 3.2, 6, 6, "logo", "FAST"); } catch { /* ohne Logo */ } }
    doc.setFont("helvetica", "bold").setFontSize(8).setTextColor(...MUT)
      .text(pdf(`TT – Teaching Tools · Karteikarten${satz.fach ? ` · ${satz.fach}` : ""}`), SEITE.rand + (l ? 8 : 0), 7.2);
    karten.forEach((k, i) => {
      const x = SEITE.rand + (i % 2) * (KARTE.b + SEITE.luecke), y = SEITE.kopf + Math.floor(i / 2) * (KARTE.h + SEITE.luecke);
      karte(doc, k, x, y, farbe(farben, k), ++nr, satz.karten.length, satz.titel);
    });
    fuss(doc, SEITE.b, SEITE.h, `TT – Teaching Tools · ${satz.titel}`, `Seite ${s + 1} von ${bogen.length}`);
  });
  doc.save(dateiname(satz, "pdf"));
}

/** Vorderseite: Kopfband mit Thema, groß Symbol und Überschrift (bei fehlender Überschrift das Thema). */
function vorderseite(doc: Doc, k: Karte, x: number, y: number, c: Rgb, nr: number, gesamt: number, satzTitel: string) {
  const { b, h } = KARTE;
  doc.setFillColor(255, 255, 255).setDrawColor(...RAHMEN).setLineWidth(0.3).roundedRect(x, y, b, h, 3.5, 3.5, "FD");
  const KB = 12.5;
  doc.setFillColor(...c).roundedRect(x, y, b, KB, 3.5, 3.5, "F").rect(x, y + KB / 2, b, KB / 2, "F");
  doc.setFont("helvetica", "bold").setFontSize(8.5).setTextColor(255, 255, 255)
    .text(pdf(k.thema.toUpperCase()), x + b / 2, y + 7.6, { charSpace: 0.35, maxWidth: b - 10, align: "center" });
  let yy = y + KB + (h - KB) / 2;
  if (k.icon) { emoji(doc, k.icon, x + b / 2 - 8, yy - 24, 16); }
  doc.setFont("helvetica", "bold").setFontSize(18).setTextColor(...TXT);
  const t = (doc.splitTextToSize(pdf(k.titel || k.thema), b - 14) as string[]).slice(0, 4);
  doc.text(t, x + b / 2, yy + (k.icon ? 4 : -t.length * 3), { align: "center" });
  yy = y + KB + (h - KB) / 2;
  doc.setFillColor(...c).rect(x + b / 2 - 6, y + h - 14, 12, 0.8, "F");
  doc.setFont("helvetica", "normal").setFontSize(6.5).setTextColor(...MUT);
  doc.text(pdf(satzTitel), x + 5, y + h - 4, { maxWidth: b - 24 });
  doc.text(`${nr} / ${gesamt}`, x + b - 5, y + h - 4, { align: "right" });
}

/**
 * Zum doppelseitigen Drucken (Wenden an der langen Kante): Seite 1 Vorderseiten,
 * Seite 2 die Rückseiten mit vertauschten Spalten, damit jede Rückseite genau
 * hinter ihrer Vorderseite liegt. Danach ausschneiden.
 */
export async function kartenPdfDoppelseitig(satz: Kartensatz, opt: { hintergrund?: boolean } = {}) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const farben = themenFarben(satz.karten);
  const bogen = seiten(satz.karten);
  const l = await logo();
  let start = 0;
  bogen.forEach((karten, s) => {
    for (const rueck of [false, true]) {
      if (s || rueck) doc.addPage();
      if (opt.hintergrund !== false) doc.setFillColor(...BG).rect(0, 0, SEITE.b, SEITE.h, "F");
      if (l) { try { doc.addImage(l, "PNG", SEITE.rand, 3.2, 6, 6, "logo", "FAST"); } catch { /* ohne Logo */ } }
      doc.setFont("helvetica", "bold").setFontSize(8).setTextColor(...MUT)
        .text(pdf(`TT – Teaching Tools · Karteikarten${satz.fach ? ` · ${satz.fach}` : ""} · ${rueck ? "Rückseiten" : "Vorderseiten"}`), SEITE.rand + (l ? 8 : 0), 7.2);
      karten.forEach((k, i) => {
        const sp = rueck ? 1 - (i % 2) : i % 2;
        const x = SEITE.rand + sp * (KARTE.b + SEITE.luecke), y = SEITE.kopf + Math.floor(i / 2) * (KARTE.h + SEITE.luecke);
        (rueck ? karte : vorderseite)(doc, k, x, y, farbe(farben, k), start + i + 1, satz.karten.length, satz.titel);
      });
      fuss(doc, SEITE.b, SEITE.h, `TT – Teaching Tools · ${satz.titel}`,
        `${rueck ? "Rückseite" : "Vorderseite"} · Bogen ${s + 1} von ${bogen.length} · beidseitig drucken, an der langen Kante wenden`);
    }
    start += karten.length;
  });
  doc.save(dateiname(satz, "pdf").replace(/\.pdf$/, "_vor-rueck.pdf"));
}

export { PRO_SEITE };
