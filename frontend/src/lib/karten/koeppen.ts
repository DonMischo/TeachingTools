/**
 * Klimazonen nach Köppen-Geiger für den Globus (Reiter »Gradnetz«).
 * Reihenfolge und Farben wie die Atlasebenen (data/karten/ebenen.json); das Bild
 * public/karten/welt-klima-globus.png enthält je Pixel die Nummer des Typs (scripts/gradnetz-klima.mjs).
 */
export type Klima = { id: string; name: string; farbe: string };
export type KlimaStufe = "haupt" | "typen";

export const KLIMA_HAUPT: Klima[] = [
  { id: "A", name: "A – tropisches Klima", farbe: "rgb(36,99,214)" },
  { id: "B", name: "B – Trockenklima", farbe: "rgb(232,131,58)" },
  { id: "C", name: "C – warmgemäßigtes Klima", farbe: "rgb(91,180,70)" },
  { id: "D", name: "D – kaltgemäßigtes (boreales) Klima", farbe: "rgb(122,92,196)" },
  { id: "E", name: "E – Polarklima", farbe: "rgb(170,170,170)" },
];
export const KLIMA_TYPEN: Klima[] = [
  { id: "Af", name: "Af – tropisches Regenwaldklima", farbe: "rgb(0,0,255)" },
  { id: "Am", name: "Am – tropisches Monsunklima", farbe: "rgb(0,120,255)" },
  { id: "Aw", name: "Aw – Savannenklima", farbe: "rgb(70,170,250)" },
  { id: "BWh", name: "BWh – heißes Wüstenklima", farbe: "rgb(255,0,0)" },
  { id: "BWk", name: "BWk – kaltes Wüstenklima", farbe: "rgb(255,150,150)" },
  { id: "BSh", name: "BSh – heißes Steppenklima", farbe: "rgb(245,165,0)" },
  { id: "BSk", name: "BSk – kaltes Steppenklima", farbe: "rgb(255,220,100)" },
  { id: "Csa", name: "Csa – Mittelmeerklima, heißer Sommer", farbe: "rgb(255,255,0)" },
  { id: "Csb", name: "Csb – Mittelmeerklima, warmer Sommer", farbe: "rgb(200,200,0)" },
  { id: "Csc", name: "Csc – Mittelmeerklima, kühler Sommer", farbe: "rgb(150,150,0)" },
  { id: "Cwa", name: "Cwa – wintertrocken, heißer Sommer", farbe: "rgb(150,255,150)" },
  { id: "Cwb", name: "Cwb – wintertrocken, warmer Sommer", farbe: "rgb(100,200,100)" },
  { id: "Cwc", name: "Cwc – wintertrocken, kühler Sommer", farbe: "rgb(50,150,50)" },
  { id: "Cfa", name: "Cfa – feucht, heißer Sommer", farbe: "rgb(200,255,80)" },
  { id: "Cfb", name: "Cfb – feucht, warmer Sommer (Seeklima)", farbe: "rgb(100,255,80)" },
  { id: "Cfc", name: "Cfc – feucht, kühler Sommer", farbe: "rgb(50,200,0)" },
  { id: "Dsa", name: "Dsa – kontinental, sommertrocken, heiß", farbe: "rgb(255,0,255)" },
  { id: "Dsb", name: "Dsb – kontinental, sommertrocken, warm", farbe: "rgb(200,0,200)" },
  { id: "Dsc", name: "Dsc – kontinental, sommertrocken, kühl", farbe: "rgb(150,50,150)" },
  { id: "Dsd", name: "Dsd – kontinental, sommertrocken, sehr kalter Winter", farbe: "rgb(150,100,150)" },
  { id: "Dwa", name: "Dwa – kontinental, wintertrocken, heiß", farbe: "rgb(170,175,255)" },
  { id: "Dwb", name: "Dwb – kontinental, wintertrocken, warm", farbe: "rgb(90,120,220)" },
  { id: "Dwc", name: "Dwc – kontinental, wintertrocken, kühl", farbe: "rgb(75,80,180)" },
  { id: "Dwd", name: "Dwd – kontinental, wintertrocken, sehr kalter Winter", farbe: "rgb(50,0,135)" },
  { id: "Dfa", name: "Dfa – kontinental, feucht, heißer Sommer", farbe: "rgb(0,255,255)" },
  { id: "Dfb", name: "Dfb – kontinental, feucht, warmer Sommer", farbe: "rgb(55,200,255)" },
  { id: "Dfc", name: "Dfc – subarktisch (boreal)", farbe: "rgb(0,125,125)" },
  { id: "Dfd", name: "Dfd – subarktisch, sehr kalter Winter", farbe: "rgb(0,70,95)" },
  { id: "ET", name: "ET – Tundrenklima", farbe: "rgb(178,178,178)" },
  { id: "EF", name: "EF – Eisklima", farbe: "rgb(102,102,102)" },
];

export const KLIMA_BILD = "/karten/welt-klima-globus.png";
export const KLIMA_QUELLE = { name: "Beck et al. (2023), Köppen-Geiger 1991–2020, bearbeitet", lizenz: "CC BY 4.0",
  url: "https://doi.org/10.6084/m9.figshare.21789074" };

/** Nummer im Bild (1–30) → Hauptzone oder Typ; 0 = Wasser */
export function klimaVon(nummer: number, stufe: KlimaStufe): Klima | null {
  const typ = KLIMA_TYPEN[nummer - 1];
  if (!typ) return null;
  return stufe === "typen" ? typ : KLIMA_HAUPT.find((h) => h.id === typ.id[0]) ?? null;
}

/** Pixel einer Plattkarte (Zeile 0 = Nordpol, Spalte 0 = 180° W) */
export function pixelBei(breite: number, laenge: number, b: number, h: number): number {
  const x = Math.min(b - 1, Math.max(0, Math.floor(((laenge + 180) / 360) * b)));
  const y = Math.min(h - 1, Math.max(0, Math.floor(((90 - breite) / 180) * h)));
  return y * b + x;
}
