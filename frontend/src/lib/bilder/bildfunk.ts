/**
 * Bildfunk: Die Sonde Pixi funkt Bilder vom Mond Pixelon zur Bodenstation. Jede Mission hat ein
 * Funkbudget in Byte und Merkmale, die die Bodenstation erkennen muss. Wer funkt, wählt Auflösung,
 * Farbtiefe und Packverfahren — alles wird echt gerechnet:
 * - das Bild wird verkleinert, auf die Farbtiefe gebracht oder als JPG nachgebaut,
 * - die Bytes ergeben sich aus der Wahl (roh, Lauflänge, JPG geschätzt),
 * - die Bodenstation misst im empfangenen Bild die mittlere Farbe jedes Merkmals.
 * Die Bestlösung findet `bestloesung` durch Ausprobieren aller erlaubten Kombinationen.
 */
import {
  farbAbstand, farbtiefe, jpgNachbau, lauflaenge, lauflaengeBytes, mittel, naechste, skalieren, speicherBytes,
  type Farbtiefe, type Raster, type Rgb,
} from "./raster";
import { ellipse, linie, neuesRaster, rauschen, rechteck, text, verlauf, vieleck, zufall } from "./malen";

export const SEITE = 128;
export type Packen = "ohne" | "lauf" | "jpg";
export const PACKEN: { id: Packen; name: string; icon: string; kurz: string }[] = [
  { id: "ohne", name: "Ohne Packen", icon: "📦", kurz: "jedes Pixel einzeln" },
  { id: "lauf", name: "Lauflänge", icon: "🧮", kurz: "»5 × Blau« statt fünfmal Blau" },
  { id: "jpg", name: "JPG", icon: "📸", kurz: "Feinheiten weglassen, die kaum auffallen" },
];
export const AUFLOESUNGEN = [16, 32, 64, 128];
export const QUALITAETEN = [10, 25, 50, 75, 90];

export type Wahl = { aufloesung: number; bit: Farbtiefe; packen: Packen; qualitaet: number };
export type Merkmal = { name: string; x: number; y: number; w: number; h: number; soll: string };

export type Mission = {
  id: string;
  titel: string;
  icon: string;
  auftrag: string;          // was die Bodenstation will
  frage: string;            // worauf sie achtet
  szene: () => Raster;
  schluessel: Record<string, Rgb>;
  merkmale: Merkmal[];
  budget: number;
  frei: { aufloesung: number[]; bit: Farbtiefe[]; packen: Packen[] };
  neu?: string;             // was diese Mission freischaltet
  lehre: string;            // Merksatz nach dem Erfolg
};

// ── Szenen ───────────────────────────────────────────────────────────────────

const BODEN: Rgb = [214, 190, 150], STEIN: Rgb = [70, 62, 66];

function landung(): Raster {
  const r = neuesRaster(SEITE, SEITE, BODEN);
  ellipse(r, 64, 70, 42, 34, STEIN);
  ellipse(r, 66, 64, 5, 5, BODEN);
  return r;
}

const HOEHLE: Rgb = [60, 50, 70], ROT: Rgb = [220, 40, 50], GRUEN: Rgb = [30, 210, 60], BLAU: Rgb = [50, 90, 230];
/**
 * Schmal (6 Pixel) und mittig auf einer 8er-Grenze: bei 16 × 16 teilt sich jedes Klötzchen
 * Kristall und Höhlenwand (die Wand gewinnt), bei 32 × 32 bleibt er zu drei Vierteln Kristall.
 */
function kristall(r: Raster, m: number, c: Rgb) {
  vieleck(r, [[m - 3, 100], [m - 3, 62], [m, 26], [m + 3, 62], [m + 3, 100]], c);
}
const KRISTALL_X = [24, 64, 104];
function hoehle(): Raster {
  const r = neuesRaster(SEITE, SEITE, HOEHLE);
  rechteck(r, 0, 100, 128, 28, [40, 32, 46]);
  kristall(r, KRISTALL_X[0], ROT); kristall(r, KRISTALL_X[1], GRUEN); kristall(r, KRISTALL_X[2], BLAU);
  return r;
}

const TAFEL: Rgb = [200, 195, 185], SCHRIFT: Rgb = [40, 35, 30];
function inschrift(): Raster {
  const r = neuesRaster(SEITE, SEITE, TAFEL);
  // zwei Zeilen, 2 Pixel je Zelle, 2 Zellen Abstand; x ≡ 2 (mod 4): bei 32 × 32 halbiert jedes Klötzchen einen Strich
  text(r, "HALLO", 30, 40, 2, SCHRIFT, 7);
  text(r, "ERDE", 38, 70, 2, SCHRIFT, 7);
  return r;
}

const HIMMEL: Rgb = [90, 160, 230], SONNE: Rgb = [250, 220, 60], SAND: Rgb = [230, 150, 70], DUENE: Rgb = [190, 110, 50], FAHNE: Rgb = [220, 40, 40];
function wueste(): Raster {
  const r = neuesRaster(SEITE, SEITE, HIMMEL);
  ellipse(r, 100, 24, 12, 12, SONNE);
  vieleck(r, [[0, 56], [40, 48], [80, 60], [128, 52], [128, 128], [0, 128]], SAND);
  vieleck(r, [[50, 128], [90, 84], [128, 96], [128, 128]], DUENE);
  rechteck(r, 30, 56, 2, 20, [60, 50, 40]);
  rechteck(r, 32, 56, 8, 4, FAHNE);
  return r;
}

const HELL: Rgb = [235, 235, 235], DUNKEL: Rgb = [30, 30, 30], BLAUHIMMEL: Rgb = [40, 90, 200];
function schachbrett(): Raster {
  const r = neuesRaster(SEITE, SEITE, BLAUHIMMEL);
  for (let y = 40; y < 128; y += 4) for (let x = 0; x < 128; x += 4) rechteck(r, x, y, 4, 4, ((x + y) / 4) % 2 ? DUNKEL : HELL);
  return r;
}

const NACHT: Rgb = [20, 26, 60], NORD_GRUEN: Rgb = [60, 220, 140], NORD_LILA: Rgb = [170, 80, 200], BERG: Rgb = [12, 12, 18], STERN: Rgb = [255, 255, 255];
function polarlicht(): Raster {
  const r = neuesRaster(SEITE, SEITE);
  verlauf(r, [8, 12, 36], [34, 44, 86]);
  for (let x = 0; x < 128; x++) {
    const m = 40 + 10 * Math.sin(x / 14);
    for (let y = 0; y < 128; y++) {
      const g = Math.exp(-(((y - m) / 9) ** 2)), l = Math.exp(-(((y - m + 20) / 7) ** 2));
      const i = (y * 128 + x) * 4;
      r.d[i] = r.d[i] * (1 - g - l) + NORD_GRUEN[0] * g + NORD_LILA[0] * l;
      r.d[i + 1] = r.d[i + 1] * (1 - g - l) + NORD_GRUEN[1] * g + NORD_LILA[1] * l;
      r.d[i + 2] = r.d[i + 2] * (1 - g - l) + NORD_GRUEN[2] * g + NORD_LILA[2] * l;
    }
  }
  const z = zufall(3);
  for (let k = 0; k < 14; k++) rechteck(r, Math.floor(z() * 30) * 4, 64 + Math.floor(z() * 5) * 4, 4, 4, STERN);
  rechteck(r, 100, 68, 4, 4, STERN);
  vieleck(r, [[0, 128], [0, 100], [24, 86], [46, 104], [70, 90], [96, 108], [128, 94], [128, 128]], BERG);
  rauschen(r, 14, 11);
  return r;
}

const WEISS: Rgb = [255, 255, 255], ALIEN: Rgb = [120, 210, 90], LINIE: Rgb = [20, 20, 20], ROSA: Rgb = [240, 100, 180];
function alien(): Raster {
  const r = neuesRaster(SEITE, SEITE, WEISS);
  linie(r, 50, 40, 40, 14, 3, LINIE); linie(r, 78, 40, 88, 14, 3, LINIE);
  ellipse(r, 40, 14, 7, 7, LINIE); ellipse(r, 40, 14, 5, 5, ROSA);
  ellipse(r, 88, 14, 7, 7, LINIE); ellipse(r, 88, 14, 5, 5, ROSA);
  ellipse(r, 64, 74, 44, 40, LINIE); ellipse(r, 64, 74, 41, 37, ALIEN);
  for (const x of [48, 80]) { ellipse(r, x, 66, 11, 13, LINIE); ellipse(r, x, 66, 9, 11, WEISS); ellipse(r, x + 2, 68, 4, 4, LINIE); }
  linie(r, 52, 94, 76, 94, 3, LINIE);
  return r;
}

/** Pixi, die Sonde, als Pixel-Art (64 × 64), für das Selfie und das Pixel-Art-Beispiel im Formate-Blatt. */
export function pixi(seite = 64): Raster {
  const r = neuesRaster(64, 64);
  verlauf(r, [255, 150, 150], [120, 70, 160], 0, 64);
  for (let k = 0; k < 64; k += 8) rechteck(r, 0, 52 + (k % 16 ? 2 : 0), 64, 1, [90, 50, 120]);
  rechteck(r, 0, 54, 64, 10, [70, 45, 95]);
  rechteck(r, 31, 4, 2, 10, [60, 60, 70]); rechteck(r, 29, 2, 6, 4, [255, 80, 80]);
  rechteck(r, 16, 14, 32, 26, [40, 44, 60]); rechteck(r, 18, 16, 28, 22, [150, 200, 230]);
  rechteck(r, 22, 22, 6, 6, WEISS); rechteck(r, 36, 22, 6, 6, WEISS);
  rechteck(r, 24, 24, 3, 3, [20, 30, 60]); rechteck(r, 38, 24, 3, 3, [20, 30, 60]);
  rechteck(r, 26, 32, 12, 2, [20, 30, 60]);
  rechteck(r, 20, 40, 24, 12, [240, 180, 60]); rechteck(r, 22, 42, 20, 8, [250, 210, 110]);
  rechteck(r, 28, 44, 3, 3, [230, 60, 60]); rechteck(r, 33, 44, 3, 3, [60, 200, 120]);
  rechteck(r, 10, 42, 10, 3, [60, 60, 70]); rechteck(r, 44, 42, 10, 3, [60, 60, 70]);
  rechteck(r, 6, 38, 6, 10, [80, 140, 230]); rechteck(r, 52, 38, 6, 10, [80, 140, 230]);
  rechteck(r, 20, 52, 6, 6, [40, 44, 60]); rechteck(r, 38, 52, 6, 6, [40, 44, 60]);
  return seite === 64 ? r : skalieren(r, seite, seite);
}

function selfie(): Raster { return pixi(128); }

// ── Missionen ────────────────────────────────────────────────────────────────

const ALLE_BIT: Farbtiefe[] = [1, 2, 4, 8, 24];

export const MISSIONEN: Mission[] = [
  {
    id: "landung", titel: "Die Landung", icon: "🪨",
    auftrag: "Pixi ist gelandet! Vor ihr liegt ein Felsen. Funk uns ein Schwarz-Weiß-Bild — die Batterie ist schwach.",
    frage: "Hat der Felsen ein Loch?",
    szene: landung, schluessel: { Boden: BODEN, Felsen: STEIN },
    merkmale: [
      { name: "Loch im Felsen", x: 64, y: 60, w: 4, h: 4, soll: "Boden" },
      { name: "Felsen links", x: 30, y: 66, w: 10, h: 10, soll: "Felsen" },
      { name: "Felsen rechts", x: 88, y: 66, w: 10, h: 10, soll: "Felsen" },
      { name: "Boden", x: 4, y: 4, w: 20, h: 20, soll: "Boden" },
    ],
    budget: 600, frei: { aufloesung: AUFLOESUNGEN, bit: [1], packen: ["ohne"] },
    neu: "Auflösung: Wie viele Pixel hat das Bild?",
    lehre: "Weniger Pixel = weniger Daten. Aber zu wenige Pixel verschlucken kleine Dinge wie das Loch.",
  },
  {
    id: "kristalle", titel: "Die Kristallhöhle", icon: "💎",
    auftrag: "In einer Höhle leuchten drei Kristalle. Unsere Forscher wollen wissen, welche Farben sie haben!",
    frage: "Rot, Grün oder Blau — welcher Kristall ist welcher?",
    szene: hoehle, schluessel: { Höhle: HOEHLE, Rot: ROT, Grün: GRUEN, Blau: BLAU },
    merkmale: [
      { name: "linker Kristall", x: 22, y: 62, w: 4, h: 30, soll: "Rot" },
      { name: "mittlerer Kristall", x: 62, y: 62, w: 4, h: 30, soll: "Grün" },
      { name: "rechter Kristall", x: 102, y: 62, w: 4, h: 30, soll: "Blau" },
      { name: "Höhlenwand", x: 40, y: 8, w: 48, h: 20, soll: "Höhle" },
    ],
    budget: 1100, frei: { aufloesung: AUFLOESUNGEN, bit: ALLE_BIT, packen: ["ohne"] },
    neu: "Farbtiefe: Wie viele Bit hat ein Pixel?",
    lehre: "Mehr Bit je Pixel = mehr Farben. Mit 2 Bit gibt es nur Grau — Rot und Blau sehen dann gleich aus.",
  },
  {
    id: "inschrift", titel: "Die Inschrift", icon: "🪧",
    auftrag: "Auf einer Steintafel steht etwas geschrieben! Die Schrift ist klein. Farbe brauchen wir nicht.",
    frage: "Kann man die Buchstaben lesen?",
    szene: inschrift, schluessel: { Tafel: TAFEL, Schrift: SCHRIFT },
    merkmale: [
      { name: "H: linker Strich", x: 30, y: 40, w: 2, h: 14, soll: "Schrift" },
      { name: "H: Lücke", x: 32, y: 40, w: 6, h: 6, soll: "Tafel" },
      { name: "O: Rand", x: 86, y: 42, w: 2, h: 10, soll: "Schrift" },
      { name: "O: Loch", x: 88, y: 42, w: 6, h: 10, soll: "Tafel" },
      { name: "E: Lücke", x: 40, y: 72, w: 8, h: 4, soll: "Tafel" },
      { name: "E: Balken", x: 38, y: 70, w: 10, h: 2, soll: "Schrift" },
      { name: "freie Tafel", x: 40, y: 96, w: 20, h: 20, soll: "Tafel" },
    ],
    budget: 1100, frei: { aufloesung: AUFLOESUNGEN, bit: ALLE_BIT, packen: ["ohne"] },
    lehre: "Schrift braucht genug Pixel, aber keine Farben: 2 Farben reichen. Auflösung vor Farbtiefe!",
  },
  {
    id: "wueste", titel: "Das Dünenmeer", icon: "🏜️",
    auftrag: "Pixi hat unsere Fahne gefunden! Wir wollen ein Farbbild — aber die Antenne schafft nur wenig.",
    frage: "Sieht man Himmel, Sonne, Sand, Düne und die rote Fahne?",
    szene: wueste, schluessel: { Himmel: HIMMEL, Sonne: SONNE, Sand: SAND, Düne: DUENE, Fahne: FAHNE },
    merkmale: [
      { name: "Himmel", x: 10, y: 10, w: 20, h: 20, soll: "Himmel" },
      { name: "Sonne", x: 96, y: 20, w: 8, h: 8, soll: "Sonne" },
      { name: "Sand", x: 10, y: 90, w: 20, h: 20, soll: "Sand" },
      { name: "Düne", x: 104, y: 108, w: 16, h: 16, soll: "Düne" },
      { name: "Fahne", x: 33, y: 56, w: 6, h: 4, soll: "Fahne" },
    ],
    budget: 600, frei: { aufloesung: AUFLOESUNGEN, bit: ALLE_BIT, packen: ["ohne", "lauf"] },
    neu: "Lauflänge: »17 × Blau« statt siebzehnmal Blau",
    lehre: "Große gleichfarbige Flächen lassen sich prima zählen statt einzeln aufschreiben. Das macht PNG und GIF klein.",
  },
  {
    id: "schachbrett", titel: "Die Schachbrett-Ebene", icon: "🏁",
    auftrag: "Ein seltsames Feld aus hellen und dunklen Platten unter blauem Himmel! Wir brauchen jede einzelne Platte.",
    frage: "Sind die Platten einzeln zu sehen — und ist der Himmel blau?",
    szene: schachbrett, schluessel: { Hell: HELL, Dunkel: DUNKEL, Himmel: BLAUHIMMEL },
    merkmale: [
      { name: "Platte 1", x: 40, y: 60, w: 4, h: 4, soll: "Dunkel" },
      { name: "Platte 2", x: 44, y: 60, w: 4, h: 4, soll: "Hell" },
      { name: "Platte 3", x: 80, y: 100, w: 4, h: 4, soll: "Dunkel" },
      { name: "Platte 4", x: 80, y: 104, w: 4, h: 4, soll: "Hell" },
      { name: "blauer Himmel", x: 20, y: 8, w: 30, h: 20, soll: "Himmel" },
    ],
    budget: 1100, frei: { aufloesung: AUFLOESUNGEN, bit: ALLE_BIT, packen: ["ohne", "lauf"] },
    lehre: "Lauflänge hilft nicht immer: Wechselt die Farbe ständig, wird die Datei sogar größer! Und der blaue Himmel braucht Farbe — in Grau wird er so dunkel wie die Platten.",
  },
  {
    id: "polarlicht", titel: "Das Polarlicht", icon: "🌌",
    auftrag: "Über den Bergen tanzt ein Polarlicht! So ein weiches Licht mit Sternen — das wollen alle sehen.",
    frage: "Grünes und lila Licht, Sterne, Nachthimmel und Berge?",
    szene: polarlicht, schluessel: { Nacht: NACHT, Grün: NORD_GRUEN, Lila: NORD_LILA, Berg: BERG, Stern: STERN },
    merkmale: [
      { name: "grünes Licht", x: 30, y: 36, w: 8, h: 6, soll: "Grün" },
      { name: "lila Licht", x: 90, y: 16, w: 8, h: 6, soll: "Lila" },
      { name: "Stern", x: 100, y: 68, w: 4, h: 4, soll: "Stern" },
      { name: "Nachthimmel", x: 50, y: 70, w: 8, h: 6, soll: "Nacht" },
      { name: "Berge", x: 30, y: 116, w: 30, h: 10, soll: "Berg" },
    ],
    budget: 900, frei: { aufloesung: AUFLOESUNGEN, bit: ALLE_BIT, packen: ["ohne", "lauf", "jpg"] },
    neu: "JPG: Kacheln, die Feinheiten weglassen",
    lehre: "Für Fotos und weiche Verläufe ist JPG unschlagbar: Das Auge merkt kaum, was weggelassen wurde.",
  },
  {
    id: "alien", titel: "Der Comic-Bewohner", icon: "👽",
    auftrag: "Ein Bewohner von Pixelon winkt! Er sieht aus wie gezeichnet: klare Linien, glatte Farben.",
    frage: "Sind Umriss, Augen, Haut und rosa Fühler sauber zu sehen?",
    szene: alien, schluessel: { Weiß: WEISS, Haut: ALIEN, Linie: LINIE, Rosa: ROSA },
    merkmale: [
      { name: "Umriss links", x: 21, y: 72, w: 2, h: 6, soll: "Linie" },
      { name: "Haut", x: 58, y: 100, w: 12, h: 6, soll: "Haut" },
      { name: "Auge", x: 42, y: 58, w: 4, h: 4, soll: "Weiß" },
      { name: "Pupille", x: 49, y: 67, w: 2, h: 2, soll: "Linie" },
      { name: "Fühler", x: 38, y: 12, w: 4, h: 4, soll: "Rosa" },
      { name: "Hintergrund", x: 4, y: 110, w: 14, h: 14, soll: "Weiß" },
    ],
    budget: 1100, frei: { aufloesung: AUFLOESUNGEN, bit: ALLE_BIT, packen: ["ohne", "lauf", "jpg"] },
    lehre: "Bei Zeichnungen mit scharfen Linien macht JPG Schlieren. Hier gewinnt Lauflänge — so wie PNG.",
  },
  {
    id: "selfie", titel: "Das Selfie", icon: "🤳",
    auftrag: "Zum Abschied: ein Selfie von Pixi für die Schulwand! Du hast alle Werkzeuge — finde den besten Weg.",
    frage: "Sind Antenne, Augen, Knöpfe und Abendhimmel zu sehen?",
    szene: selfie,
    schluessel: { Himmel: [250, 148, 150], Antenne: [255, 80, 80], Gesicht: [150, 200, 230], Auge: WEISS, Bauch: [250, 210, 110], Knopf: [60, 200, 120] },
    merkmale: [
      { name: "Antenne", x: 58, y: 4, w: 12, h: 6, soll: "Antenne" },
      { name: "Gesicht", x: 52, y: 60, w: 24, h: 4, soll: "Gesicht" },
      { name: "Auge", x: 44, y: 44, w: 4, h: 4, soll: "Auge" },
      { name: "Bauch", x: 46, y: 95, w: 8, h: 4, soll: "Bauch" },
      { name: "grüner Knopf", x: 66, y: 88, w: 6, h: 6, soll: "Knopf" },
      { name: "Himmel", x: 4, y: 4, w: 16, h: 8, soll: "Himmel" },
    ],
    budget: 1200, frei: { aufloesung: AUFLOESUNGEN, bit: ALLE_BIT, packen: ["ohne", "lauf", "jpg"] },
    lehre: "Du weißt jetzt, was ein Bildformat ausmacht: Auflösung, Farbtiefe und Packen — je nach Bild anders.",
  },
];

// ── Funken und Auswerten ─────────────────────────────────────────────────────

export type Pruefung = { merkmal: Merkmal; erkannt: string; ok: boolean; verwechselt?: string };
export type Funkspruch = {
  klein: Raster;        // so viele Pixel werden gefunkt
  empfangen: Raster;    // so sieht es die Bodenstation (auf 128 vergrößert)
  bytes: number;
  roh: number;          // ohne Packen bei gleicher Auflösung und Farbtiefe
  werte: number[] | null; // Palettennummern bzw. Farbwerte (für den Bitstrom)
  pruefungen: Pruefung[];
  erkannt: boolean;
};

const szenenCache = new Map<string, Raster>();
export function szene(m: Mission): Raster {
  let r = szenenCache.get(m.id);
  if (!r) { r = m.szene(); szenenCache.set(m.id, r); }
  return r;
}

export function funken(m: Mission, w: Wahl): Funkspruch {
  const a = w.aufloesung;
  const klein0 = skalieren(szene(m), a, a);
  let klein: Raster, bytes: number, werte: number[] | null = null;
  const bit = w.packen === "jpg" ? 24 : w.bit;
  const roh = speicherBytes(a, a, bit);
  if (w.packen === "jpg") {
    const j = jpgNachbau(klein0, w.qualitaet);
    klein = j.bild; bytes = j.bytes;
  } else {
    const ft = farbtiefe(klein0, w.bit);
    klein = ft.bild;
    werte = ft.index ? Array.from(ft.index) : Array.from({ length: a * a }, (_, i) => (klein.d[i * 4] << 16) | (klein.d[i * 4 + 1] << 8) | klein.d[i * 4 + 2]);
    bytes = w.packen === "lauf" ? lauflaengeBytes(lauflaenge(werte), w.bit) : roh;
  }
  const empfangen = skalieren(klein, SEITE, SEITE);
  const namen = Object.keys(m.schluessel), farben = namen.map(n => m.schluessel[n]);
  const mittelwerte = m.merkmale.map(mm => mittel(empfangen, mm.x, mm.y, mm.w, mm.h));
  const pruefungen: Pruefung[] = m.merkmale.map((mm, i) => {
    const erkannt = namen[naechste(farben, mittelwerte[i])];
    // Zwei Merkmale, die verschieden sein sollen, aber fast gleich aussehen: beide gelten als nicht erkannt.
    const j = m.merkmale.findIndex((o, k) => o.soll !== mm.soll && farbAbstand(mittelwerte[k], mittelwerte[i]) < 45);
    const verwechselt = j >= 0 ? m.merkmale[j].name : undefined;
    return { merkmal: mm, erkannt, ok: erkannt === mm.soll && !verwechselt, verwechselt };
  });
  return { klein, empfangen, bytes, roh, werte, pruefungen, erkannt: pruefungen.every(p => p.ok) };
}

/** Alle erlaubten Kombinationen; Qualität zählt nur bei JPG, Farbtiefe nicht bei JPG. */
export function kombinationen(m: Mission): Wahl[] {
  const out: Wahl[] = [];
  for (const aufloesung of m.frei.aufloesung) for (const packen of m.frei.packen) {
    if (packen === "jpg") for (const qualitaet of QUALITAETEN) out.push({ aufloesung, bit: 24, packen, qualitaet });
    else for (const bit of m.frei.bit) out.push({ aufloesung, bit, packen, qualitaet: 50 });
  }
  return out;
}

const bestCache = new Map<string, { wahl: Wahl; bytes: number } | null>();
export function bestloesung(m: Mission): { wahl: Wahl; bytes: number } | null {
  if (bestCache.has(m.id)) return bestCache.get(m.id)!;
  let best: { wahl: Wahl; bytes: number } | null = null;
  for (const w of kombinationen(m)) {
    const f = funken(m, w);
    if (f.erkannt && (!best || f.bytes < best.bytes)) best = { wahl: w, bytes: f.bytes };
  }
  bestCache.set(m.id, best);
  return best;
}

/**
 * Schritte zwischen zwei Einstellungen am Funkpult: je Stufe Auflösung, Farbtiefe und JPG-Qualität einer,
 * anderes Packverfahren einer. Ein Schritt bei der Auflösung vervierfacht die Bytes — darum zählt für ⭐⭐
 * die Wahl und nicht nur die Größe.
 */
export function schritte(a: Wahl, b: Wahl): number {
  const stufe = <T,>(liste: readonly T[], x: T, y: T) => Math.abs(liste.indexOf(x) - liste.indexOf(y));
  let n = stufe(AUFLOESUNGEN, a.aufloesung, b.aufloesung) + (a.packen === b.packen ? 0 : 1);
  if (a.packen === "jpg" && b.packen === "jpg") n += stufe(QUALITAETEN, a.qualitaet, b.qualitaet);
  else if (a.packen !== "jpg" && b.packen !== "jpg") n += stufe(ALLE_BIT, a.bit, b.bit);
  return n;
}

/** Alle erkannten Einstellungen, die höchstens 1,1 × so groß sind wie die Bestlösung (die ⭐⭐⭐-Lösungen). */
const spitzeCache = new Map<string, Wahl[]>();
export function spitzenloesungen(m: Mission): Wahl[] {
  let s = spitzeCache.get(m.id);
  if (!s) {
    const b = bestloesung(m)?.bytes ?? 0;
    s = kombinationen(m).filter(w => { const f = funken(m, w); return f.erkannt && f.bytes <= b * 1.1; });
    spitzeCache.set(m.id, s);
  }
  return s;
}

/**
 * 0 = nicht geschafft (nicht erkannt oder über dem Budget), 3 = höchstens 1,1 × Bestlösung,
 * 2 = höchstens 1,5 × Bestlösung oder nur einen Schritt neben einer ⭐⭐⭐-Lösung, sonst 1.
 */
export function sterne(m: Mission, w: Wahl, f: Funkspruch): number {
  if (!f.erkannt || f.bytes > m.budget) return 0;
  const b = bestloesung(m)?.bytes ?? f.bytes;
  if (f.bytes <= b * 1.1) return 3;
  if (f.bytes <= b * 1.5 || spitzenloesungen(m).some(s => schritte(s, w) <= 1)) return 2;
  return 1;
}

/** Was die Bodenstation sagt — mit echter Ursache: Wir probieren aus, was geholfen hätte. */
export function funkantwort(m: Mission, w: Wahl, f: Funkspruch): string[] {
  const s: string[] = [];
  if (f.bytes > m.budget) s.push(`Zu groß! ${f.bytes} Byte passen nicht durch die Antenne — erlaubt sind ${m.budget} Byte.`);
  const falsch = f.pruefungen.filter(p => !p.ok);
  if (!falsch.length) return s;
  const hilft = (neu: Partial<Wahl>) => funken(m, { ...w, ...neu }).erkannt;
  if (w.packen === "jpg" && w.qualitaet < 90 && hilft({ qualitaet: 90 })) s.push("Das Bild ist voller Kachel-Matsch. Weniger weglassen (höhere JPG-Qualität) würde helfen.");
  else if (w.packen !== "jpg" && w.bit < 24 && hilft({ bit: 24 })) {
    const v = falsch.find(p => p.verwechselt);
    s.push(v ? `»${v.merkmal.name}« und »${v.verwechselt}« sehen gleich aus. Mit mehr Farben könnten wir sie unterscheiden.`
      : `»${falsch[0].merkmal.name}« hat die falsche Farbe. Mit mehr Farben ginge es.`);
  } else if (w.aufloesung < 128 && hilft({ aufloesung: 128 })) s.push(`»${falsch[0].merkmal.name}« ist im Klötzchen-Brei verschwunden. Mit mehr Pixeln wäre es zu sehen.`);
  else s.push(`»${falsch[0].merkmal.name}« können wir nicht erkennen. Probier eine andere Kombination!`);
  return s;
}
