/**
 * PDFs der Digitalen Bilder zum Herunterladen: das Funk-Diplom (A4 quer) und das Merkblatt (A4 hoch).
 * jsPDF mit der Standardschrift: Emojis fallen weg (fuerPdf), Sterne werden als Fünfeck-Sterne gezeichnet.
 */
import type { jsPDF as JsPdf } from "jspdf";
import { fuerPdf } from "@/lib/pdfText";
import { pixi } from "@/lib/bilder/bildfunk";
import { skalieren } from "@/lib/bilder/raster";
import { canvasAus } from "./bildLaden";

const pdf = (s: string) => fuerPdf(s.replace(/ⁿ/g, "^n"));
const AKZENT: [number, number, number] = [37, 99, 235], GOLD: [number, number, number] = [234, 179, 8];

/** Fünfzackiger Stern um (x, y) mit Außenradius r; voll = gold, sonst nur hellgrauer Umriss. */
function stern(doc: JsPdf, x: number, y: number, r: number, voll: boolean) {
  const p: [number, number][] = [];
  for (let k = 0; k < 10; k++) {
    const w = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r;
    p.push([x + rr * Math.cos(w), y + rr * Math.sin(w)]);
  }
  const wege = p.slice(1).map((q, i) => [q[0] - p[i][0], q[1] - p[i][1]]);
  doc.setLineWidth(0.3);
  if (voll) doc.setFillColor(...GOLD).setDrawColor(180, 130, 0);
  else doc.setFillColor(240, 240, 240).setDrawColor(200);
  doc.lines(wege, p[0][0], p[0][1], [1, 1], "FD", true);
}

export type DiplomZeile = { titel: string; sterne: number };

export async function diplomPdf(name: string, zeilen: DiplomZeile[]) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "landscape" });
  const B = 297, H = 210, mitte = B / 2;

  // Rahmen: kräftig außen, fein innen, Pixel-Ecken
  doc.setFillColor(248, 250, 255).rect(0, 0, B, H, "F");
  doc.setDrawColor(...AKZENT).setLineWidth(2.2).rect(10, 10, B - 20, H - 20);
  doc.setDrawColor(...GOLD).setLineWidth(0.6).rect(14, 14, B - 28, H - 28);
  for (const [x, y] of [[10, 10], [B - 18, 10], [10, H - 18], [B - 18, H - 18]]) {
    doc.setFillColor(...AKZENT).rect(x, y, 8, 8, "F");
    doc.setFillColor(...GOLD).rect(x + 2, y + 2, 4, 4, "F");
  }

  // Pixi links, pixelgenau vergrößert
  const bild = canvasAus(skalieren(pixi(64), 256, 256)).toDataURL("image/png");
  doc.addImage(bild, "PNG", 26, 52, 62, 62);
  doc.setFont("helvetica", "italic").setFontSize(9).setTextColor(110).text(pdf("Sonde Pixi, Mond Pixelon"), 57, 120, { align: "center" });

  const tx = mitte + 22;
  doc.setFont("helvetica", "bold").setFontSize(13).setTextColor(...AKZENT).text("BODENSTATION ERDE", tx, 36, { align: "center", charSpace: 1.5 });
  doc.setFontSize(40).setTextColor(20, 24, 40).text("Funk-Diplom", tx, 54, { align: "center" });
  doc.setFont("helvetica", "normal").setFontSize(15).setTextColor(70).text(pdf("Profi-Funker·in von Pixelon"), tx, 64, { align: "center" });

  doc.setFontSize(11).setTextColor(90).text("verliehen an", tx, 80, { align: "center" });
  const nm = pdf(name.trim());
  if (nm) doc.setFont("helvetica", "bold").setFontSize(24).setTextColor(20, 24, 40).text(nm, tx, 92, { align: "center" });
  doc.setDrawColor(150).setLineWidth(0.3).line(tx - 60, 95, tx + 60, 95);

  const summe = zeilen.reduce((a, z) => a + z.sterne, 0);
  doc.setFont("helvetica", "normal").setFontSize(11).setTextColor(50);
  doc.text(doc.splitTextToSize(pdf(`für ${summe} von ${zeilen.length * 3} Sternen in allen ${zeilen.length} Bildfunk-Missionen. `
    + "Du weißt, wie Auflösung, Farbtiefe, Lauflänge und JPG zusammenspielen, und funkst jedes Bild so klein wie möglich."), 150), tx, 104, { align: "center" });

  // Missionen in zwei Spalten mit gezeichneten Sternen
  const halb = Math.ceil(zeilen.length / 2);
  zeilen.forEach((z, i) => {
    const x = tx - 72 + (i >= halb ? 76 : 0), y = 128 + (i % halb) * 8;
    doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(40).text(pdf(`${i + 1}. ${z.titel}`), x, y);
    for (let k = 0; k < 3; k++) stern(doc, x + 52 + k * 6, y - 1.3, 2.4, k < z.sterne);
  });

  // Datum und Unterschrift
  const datum = new Date().toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" });
  doc.setDrawColor(150).line(40, 178, 110, 178).line(B - 110, 178, B - 40, 178);
  doc.setFontSize(9).setTextColor(110);
  doc.text(pdf(datum), 75, 176, { align: "center" }).text("Datum", 75, 183, { align: "center" });
  doc.setFont("helvetica", "italic").setFontSize(13).setTextColor(...AKZENT).text("Pixi", B - 75, 176, { align: "center" });
  doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(110).text("Bodenstation Erde", B - 75, 183, { align: "center" });
  doc.text(pdf("TT - Teaching Tools · Digitale Bilder · Bildfunk"), mitte, H - 16, { align: "center" });

  doc.save(`Funk-Diplom${nm ? "_" + nm.replace(/[^\wÄÖÜäöüß-]+/g, "_") : ""}.pdf`);
}

export type MerkAbschnitt = { titel: string; punkte: string[] };

/** Merkblatt: Abschnitte in zwei Spalten, darunter die Fachbegriffe als Tabelle. */
export async function merkblattPdf(abschnitte: MerkAbschnitt[], begriffe: [string, string][]) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const RAND = 14, LUECKE = 7, SPALTE = (210 - 2 * RAND - LUECKE) / 2, Z = 4.1;
  const ohneEmoji = (s: string) => pdf(s).replace(/^\W+(?=[A-ZÄÖÜa-z])/u, "");

  doc.setFillColor(...AKZENT).rect(0, 0, 210, 26, "F");
  doc.setFont("helvetica", "bold").setFontSize(20).setTextColor(255).text("Merkblatt: Digitale Bilder", RAND, 15);
  doc.setFont("helvetica", "normal").setFontSize(9).text(pdf("Pixel, Farben, Auflösung, Speicher, Formate · TT - Teaching Tools"), RAND, 21);

  /** Höhe eines Abschnitts bei Spaltenbreite (ohne zu zeichnen). */
  const hoehe = (a: MerkAbschnitt) => {
    doc.setFont("helvetica", "normal").setFontSize(9);
    return 9 + a.punkte.reduce((s, p) => s + (doc.splitTextToSize(pdf(p), SPALTE - 8) as string[]).length * Z + 1.6, 0) + 3;
  };
  const ys = [34, 34];
  for (const a of abschnitte) {
    const s = ys[0] <= ys[1] ? 0 : 1, x = RAND + s * (SPALTE + LUECKE), h = hoehe(a);
    let y = ys[s];
    doc.setFillColor(243, 246, 255).setDrawColor(210, 220, 245).setLineWidth(0.3).roundedRect(x, y, SPALTE, h, 2, 2, "FD");
    doc.setFont("helvetica", "bold").setFontSize(11.5).setTextColor(...AKZENT).text(ohneEmoji(a.titel), x + 3, y + 6.5);
    y += 11;
    doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(25);
    for (const p of a.punkte) {
      const zl: string[] = doc.splitTextToSize(pdf(p), SPALTE - 8);
      doc.setFillColor(...AKZENT).circle(x + 4, y - 1.1, 0.7, "F");
      doc.text(zl, x + 6.5, y);
      y += zl.length * Z + 1.6;
    }
    ys[s] += h + 5;
  }

  let y = Math.max(...ys) + 2;
  doc.setFont("helvetica", "bold").setFontSize(12).setTextColor(...AKZENT).text("Fachbegriffe", RAND, y);
  doc.setDrawColor(200).line(RAND, y + 1.5, 210 - RAND, y + 1.5);
  y += 7;
  const halb = Math.ceil(begriffe.length / 2);
  begriffe.forEach(([b, e], i) => {
    const x = RAND + (i >= halb ? SPALTE + LUECKE : 0), yy = y + (i % halb) * 6;
    doc.setFont("helvetica", "bold").setFontSize(9).setTextColor(25).text(pdf(b), x, yy);
    doc.setFont("helvetica", "normal").text(doc.splitTextToSize(pdf(e), SPALTE - 28), x + 26, yy);
  });
  doc.save("Merkblatt_Digitale_Bilder.pdf");
}
