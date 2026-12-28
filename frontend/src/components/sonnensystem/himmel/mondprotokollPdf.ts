"use client";
/**
 * Mondprotokoll als PDF: ein leerer Beobachtungsbogen und, als eigene Datei,
 * der Vergleichsbogen mit den gerechneten Werten (Lösungen immer getrennt).
 */
import { julianischerTag } from "@/lib/sonnensystem/bahnen";
import { ERFURT, blick, himmelsrichtung, mond, phase, phasenwinkel, tageslauf, type Ort } from "@/lib/sonnensystem/himmel";
import { fuerPdf } from "@/lib/pdfText";

type Art = "bogen" | "vergleich";

const uhrzeit = (jd: number | null) =>
  jd === null ? "heute nicht" : new Date((jd - 2_440_587.5) * 86_400_000).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });

/** Baut das PDF und gibt es zurück — getrennt vom Speichern, damit es prüfbar ist. */
export async function mondprotokoll(beginn: Date, art: Art, ort: Ort = ERFURT) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const RAND = 18, OBEN = 54, KOPF = 7, ZEILE = 14.5, KREIS = 5.5;
  const bogen = art === "bogen";

  const schrift = (groesse: number, stil: "normal" | "bold" = "normal", farbe = 30) => {
    doc.setFont("helvetica", stil);
    doc.setFontSize(groesse);
    doc.setTextColor(farbe);
  };
  const text = (t: string, x: number, y: number) => doc.text(fuerPdf(t), x, y);

  schrift(20, "bold", 20);
  text(bogen ? "Mondprotokoll" : "Mondprotokoll – Vergleichsbogen", RAND, 20);
  schrift(11);
  if (bogen) {
    text("Name: ______________________    Klasse: ________    Ort: _____________________", RAND, 30);
    schrift(10);
    text("Schau jeden zweiten Abend vom selben Ort zur selben Uhrzeit nach dem Mond.", RAND, 39);
    text("Schreib die Himmelsrichtung auf und miss die Höhe in Fäusten (Arm ausgestreckt).", RAND, 44);
    text("Male in den Kreis, welcher Teil hell ist. Siehst du ihn nicht, notiere den Grund.", RAND, 49);
  } else {
    text(`Gerechnet für ${ort.name}, jeweils 20:00 Uhr.`, RAND, 30);
    schrift(10);
    text("Vergleiche mit deinem Protokoll: Was passt, was weicht ab, und woran kann das liegen?", RAND, 39);
    text("Aufgang und Untergang gelten für den jeweiligen Tag.", RAND, 44);
  }

  const spalten: [string, number][] = bogen
    ? [["Datum", 28], ["Uhrzeit", 20], ["Himmelsrichtung", 34], ["Höhe (Fäuste)", 26], ["Bemerkung/Wolken", 46], ["Mond", 20]]
    : [["Datum", 28], ["Phase", 50], ["Richtung, Höhe", 44], ["Aufgang", 18], ["Untergang", 19], ["Mond", 15]];
  const breite = spalten.reduce((s, [, b]) => s + b, 0);
  const unten = OBEN + KOPF + 14 * ZEILE;

  doc.setDrawColor(150);
  doc.setLineWidth(0.2);
  let x = RAND;
  for (const [name, b] of spalten) {
    schrift(9, "bold", 40);
    text(name, x + 1.5, OBEN + 4.8);
    doc.line(x, OBEN, x, unten);
    x += b;
  }
  doc.line(x, OBEN, x, unten);
  doc.line(RAND, OBEN, x, OBEN);

  for (let i = 0; i <= 14; i++) doc.line(RAND, OBEN + KOPF + i * ZEILE, RAND + breite, OBEN + KOPF + i * ZEILE);

  for (let i = 0; i < 14; i++) {
    // Über den Kalender rechnen, damit die Sommerzeit die Uhrzeit nicht verschiebt.
    const jahr = beginn.getFullYear(), monat = beginn.getMonth(), tag = beginn.getDate() + 2 * i;
    const abend = new Date(jahr, monat, tag, 20);
    const mitte = OBEN + KOPF + i * ZEILE + ZEILE / 2;
    const kx = RAND + breite - spalten[spalten.length - 1][1] / 2;
    const felder = [abend.toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit" })];
    let winkel: number | null = null;
    if (!bogen) {
      const jd = julianischerTag(abend);
      const b = blick(mond(jd), ort, jd);
      const lauf = tageslauf(mond, ort, julianischerTag(new Date(jahr, monat, tag)));
      winkel = phasenwinkel(jd);
      felder.push(
        phase(winkel).name,
        b.hoehe < 0 ? "unter dem Horizont" : `${himmelsrichtung(b.azimut)}, ${Math.round(b.hoehe)}° hoch`,
        uhrzeit(lauf.auf),
        uhrzeit(lauf.unter),
      );
    }
    schrift(9);
    let fx = RAND;
    felder.forEach((f, s) => { text(f, fx + 1.5, mitte + 1.5); fx += spalten[s][1]; });

    if (winkel !== null) {
      // Nachtseite als Vieleck: außen am Rand hinunter, an der Schattengrenze zurück.
      // Zunehmend ist rechts hell, auf der Südhalbkugel links.
      const seite = (winkel <= 180 ? -1 : 1) * (ort.breite < 0 ? -1 : 1);
      const rand = Array.from({ length: 25 }, (_, n) => ((n / 24) * Math.PI) - Math.PI / 2);
      const punkte = [
        ...rand.map(p => [seite * KREIS * Math.cos(p), KREIS * Math.sin(p)]),
        ...[...rand].reverse().map(p => [-seite * Math.cos((winkel * Math.PI) / 180) * KREIS * Math.cos(p), KREIS * Math.sin(p)]),
      ];
      doc.setFillColor(70, 70, 70);
      doc.lines(punkte.slice(1).map((p, n) => [p[0] - punkte[n][0], p[1] - punkte[n][1]]), kx + punkte[0][0], mitte + punkte[0][1], [1, 1], "F", true);
    }
    doc.circle(kx, mitte, KREIS, "S");
  }
  return doc;
}

export async function ladeMondprotokoll(beginn: Date, art: Art, ort?: Ort): Promise<void> {
  const doc = await mondprotokoll(beginn, art, ort);
  doc.save(art === "bogen" ? "mond-beobachtungsbogen.pdf" : "mond-vergleichsbogen.pdf");
}
