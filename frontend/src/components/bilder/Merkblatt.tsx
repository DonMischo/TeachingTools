"use client";
/** Blatt »Merkblatt«: das Wichtigste zu digitalen Bildern auf einer Seite, mit Sprung ins passende Blatt und PDF zum Herunterladen. */
import { useState } from "react";
import type { Blatt } from "./DigitaleBilder";
import { merkblattPdf } from "./bilderPdf";

export const ABSCHNITTE: { titel: string; blatt: Blatt; punkte: string[] }[] = [
  { titel: "🔲 Pixel und Bits", blatt: "pixel", punkte: [
    "Eine Rastergrafik ist ein Gitter aus Pixeln. Jedes Pixel hat genau eine Farbe.",
    "Der Computer speichert jede Farbe als Zahl — und jede Zahl als Bits (0 und 1).",
    "Daten (die Bits) werden erst mit der Vorschrift (Breite, Bit je Pixel, Farbtabelle) zu Information (dem Bild).",
  ] },
  { titel: "🎨 Farben", blatt: "farben", punkte: [
    "RGB: Bildschirme mischen Licht aus Rot, Grün und Blau, je 0 bis 255 (8 Bit). Alles voll = Weiß.",
    "Farbcode #RRGGBB: je zwei Hex-Ziffern für Rot, Grün, Blau, z. B. #FF8000 = Orange.",
    "CMYK: Drucker mischen Tinte (Cyan, Magenta, Gelb, Schwarz) — mehr Tinte = dunkler.",
  ] },
  { titel: "📐 Auflösung, Farbtiefe, Speicher", blatt: "aufloesung", punkte: [
    "Auflösung = Anzahl der Pixel (Breite × Höhe). Farbtiefe = Bit je Pixel; n Bit ergeben 2ⁿ Farben.",
    "Speicherbedarf = Breite × Höhe × Farbtiefe ÷ 8 Byte. Beispiel: 512 × 512 × 24 ÷ 8 = 786 432 Byte = 768 KB.",
    "Doppelte Breite und Höhe → 4-facher Speicher. Doppelte Farbtiefe → doppelter Speicher.",
  ] },
  { titel: "🔢 Codieren", blatt: "codieren", punkte: [
    "Codieren: Bild → Bitfolge nach einer Vorschrift. Decodieren: Bitfolge → Bild nach derselben Vorschrift.",
    "1 Bit je Pixel: 2 Farben. 2 Bit je Pixel: 4 Farben (00, 01, 10, 11).",
  ] },
  { titel: "💾 Formate und Packen", blatt: "formate", punkte: [
    "Die Dateiendung (.jpg, .png, .mp3, .docx …) verrät den Dateityp und das passende Programm.",
    "Verlustfrei packen (PNG, GIF): Beim Auspacken kommt genau das Original heraus — gut für Zeichnungen, Schrift, Logos.",
    "Verlustbehaftet packen (JPG): Unauffällige Feinheiten fallen weg — sehr klein, gut für Fotos; Klötzchen bei zu wenig Qualität.",
    "Lauflänge: »5 × Blau« statt fünfmal Blau. Palette: Farbliste + Nummern. JPG: 8×8-Kacheln, feine Muster weglassen.",
    "BMP = ungepackt (riesig). SVG = Vektorgrafik: Formen statt Pixel, beliebig vergrößerbar.",
  ] },
  { titel: "🛠️ Bearbeiten und prüfen", blatt: "bearbeiten", punkte: [
    "IrfanView: I = Informationen, S = Speichern unter, R/L = drehen, H/V = spiegeln, Strg+R = Größe, Strg+Y = Freistellen, Strg+Z = Rückgängig.",
    "Immer »Speichern unter« mit neuem Namen — das Original bleibt erhalten.",
    "Bearbeitete Bilder sind oft kaum zu erkennen. Prüfen: Wer hat es veröffentlicht? Gibt es das Original (Bildrückwärtssuche)?",
  ] },
];

export const BEGRIFFE: [string, string][] = [
  ["Pixel", "kleinster Bildpunkt mit genau einer Farbe"], ["Bit / Byte", "0 oder 1 / 8 Bit"], ["Auflösung", "Breite × Höhe in Pixeln"],
  ["Farbtiefe", "Bit je Pixel"], ["Codierung", "Vorschrift, wie aus Daten Information wird"], ["Kompression", "Daten packen, damit die Datei kleiner wird"],
  ["Rastergrafik", "Bild aus Pixeln (BMP, PNG, JPG, GIF)"], ["Vektorgrafik", "Bild aus Formen (SVG)"],
];

export default function Merkblatt({ geheZu }: { geheZu: (b: Blatt) => void }) {
  const [laedt, setLaedt] = useState(false);
  return (
    <div className="flex flex-col gap-4 merkblatt">
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <p className="text-sm text-muted flex-1">Das Wichtigste auf einen Blick. Ein Klick auf eine Überschrift öffnet das passende Blatt.</p>
        <button className="btn-secondary" disabled={laedt}
          onClick={async () => { setLaedt(true); try { await merkblattPdf(ABSCHNITTE, BEGRIFFE); } finally { setLaedt(false); } }}>
          {laedt ? "…" : "📄 Als PDF herunterladen"}
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {ABSCHNITTE.map(a => (
          <section key={a.titel} className="card p-4 flex flex-col gap-2 break-inside-avoid">
            <button className="text-left font-black text-lg hover:text-accent" onClick={() => geheZu(a.blatt)}>{a.titel}</button>
            <ul className="list-disc pl-5 text-sm flex flex-col gap-1">{a.punkte.map(p => <li key={p}>{p}</li>)}</ul>
          </section>
        ))}
      </div>
      <section className="card p-4 break-inside-avoid">
        <div className="font-black text-lg mb-2">📖 Fachbegriffe</div>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-sm">
          {BEGRIFFE.map(([b, e]) => <div key={b} className="flex gap-2"><dt className="font-bold shrink-0">{b}:</dt><dd>{e}</dd></div>)}
        </dl>
      </section>
      <p className="text-sm text-muted print:hidden">🛰️ Bereit? Im Spiel <button className="underline" onClick={() => geheZu("bildfunk")}>Bildfunk</button> brauchst du alles davon auf einmal.</p>
    </div>
  );
}
