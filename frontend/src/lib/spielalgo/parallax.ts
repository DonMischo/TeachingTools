/**
 * Parallax-Scrolling: vier Beispielszenen aus kachelbaren Ebenen, alle aus
 * Zufall und Regeln gemalt (Häuser, Bäume, Berge, Sterne …), dazu die Rechnung,
 * wie weit sich jede Ebene verschiebt.
 *
 * Kernidee: Eine Ebene im Abstand `tiefe` verschiebt sich um kameraX / tiefe.
 * Die Ebene der Spielfigur hat tiefe 1 (läuft mit), der Himmel ist unendlich
 * weit weg (steht), der Vordergrund ist näher als 1 (läuft schneller).
 */
import {
  blende, dach, ganz, hex, linie, mische, mitDunst, neuesBild, rechteck, scheibe, setze, toene, wellen, wellenOktaven, zufall,
  type Bild, type Farbe,
} from "./pixelbild";

/** Bildausschnitt der Kamera in Spielpixeln */
export const SICHT_B = 320;
export const SICHT_H = 180;

export type SzenenId = "dorf" | "wald" | "nacht" | "all";

export interface Ebene {
  id: string;
  name: string;
  /** Abstand: Figur = 1, Vordergrund < 1, Himmel = Infinity */
  tiefe: number;
  bild: Bild;
  /** eigene Bewegung in Pixeln je Sekunde (ziehende Wolken) */
  drift?: number;
  /** Himmel bekommt keinen Dunst */
  himmel?: boolean;
}

export interface Szene {
  id: SzenenId;
  name: string;
  icon: string;
  /** Farbe der Luft für die Luftperspektive */
  dunst: Farbe;
  ebenen: Ebene[];
  figur: "laeufer" | "schiff";
  /** y der Füße (Läufer) bzw. Mitte (Schiff) */
  figurY: number;
}

export const SZENEN: { id: SzenenId; name: string; icon: string }[] = [
  { id: "dorf", name: "Fachwerkdorf", icon: "🏘️" },
  { id: "wald", name: "Wald am Morgen", icon: "🌲" },
  { id: "nacht", name: "Stadt bei Nacht", icon: "🌃" },
  { id: "all", name: "Weltall", icon: "🚀" },
];

// ───────────────────────── Rechnung ─────────────────────────

export type FaktorRegel = "perspektive" | "gleich" | "kulisse" | "verkehrt";

export const FAKTOR_REGELN: [FaktorRegel, string][] = [
  ["perspektive", "1 ÷ Abstand (wie echt)"],
  ["gleich", "alle gleich schnell (kein Parallax)"],
  ["kulisse", "Hintergrund steht still (alte Spiele)"],
  ["verkehrt", "verkehrt herum (fern = schnell)"],
];

/** Wie schnell sich eine Ebene im Verhältnis zur Kamera bewegt. */
export function faktor(tiefe: number, regel: FaktorRegel = "perspektive"): number {
  if (regel === "gleich") return 1;
  if (regel === "kulisse") return tiefe > 1 ? 0 : 1;
  const nah = Number.isFinite(tiefe) ? 1 / tiefe : 0;
  return regel === "verkehrt" ? 2 - nah : nah;
}

/** Verschiebung einer Ebene in Pixeln, immer 0 … breite (die Ebene wiederholt sich) */
export function versatz(kameraX: number, f: number, breite: number, eigen = 0): number {
  const v = (kameraX * f + eigen) % breite;
  return v < 0 ? v + breite : v;
}

/** x-Stellen, an denen eine Ebene gezeichnet wird, damit sie die Sicht lückenlos füllt */
export function kachelStellen(kameraX: number, f: number, breite: number, sicht = SICHT_B, eigen = 0): number[] {
  const xs: number[] = [];
  for (let x = -versatz(kameraX, f, breite, eigen); x < sicht; x += breite) xs.push(x);
  return xs;
}

/** Luftperspektive: Anteil der Dunstfarbe, je weiter weg desto mehr */
export function dunstAnteil(e: Pick<Ebene, "tiefe" | "himmel">, staerke: number): number {
  if (e.himmel || e.tiefe <= 1) return 0;
  return staerke * (1 - 1 / e.tiefe);
}

export function mitLuft(e: Ebene, dunst: Farbe, staerke: number): Bild {
  return mitDunst(e.bild, dunst, dunstAnteil(e, staerke));
}

// ───────────────────────── Bausteine zum Malen ─────────────────────────

/** Himmelsverlauf in Bändern mit Schachbrett-Übergang, wie in Pixelkunst üblich */
function verlauf(bild: Bild, oben: Farbe, unten: Farbe, bis = bild.h, baender = 9) {
  for (let y = 0; y < bis; y++) {
    for (let x = 0; x < bild.b; x++) {
      const t = (y / (bis - 1)) * (baender - 1) + ((x + y) & 1 ? 0.25 : -0.25);
      setze(bild, x, y, mische(oben, unten, Math.round(Math.max(0, Math.min(baender - 1, t))) / (baender - 1)));
    }
  }
}

function sonne(bild: Bild, x: number, y: number, r: number, f: Farbe) {
  scheibe(bild, x, y, r + 6, [f[0], f[1], f[2], 50]);
  scheibe(bild, x, y, r + 3, [f[0], f[1], f[2], 80]);
  scheibe(bild, x, y, r, f);
}

function wolken(bild: Bild, r: () => number, anzahl: number, weiss: Farbe, schatten: Farbe, yVon = 16, yBis = 62) {
  for (let k = 0; k < anzahl; k++) {
    const cx = (k + r() * 0.7) * (bild.b / anzahl), cy = yVon + r() * (yBis - yVon);
    const n = ganz(r, 3, 6), unten = cy + 5;
    for (let i = 0; i < n; i++) {
      const mitte = 1 - Math.abs(i - (n - 1) / 2) / n;
      const rad = 4 + mitte * 7 + r() * 3;
      const px = cx + (i - (n - 1) / 2) * 8 + r() * 3;
      scheibe(bild, px, unten - rad * 0.6, rad, (_dx, dy) => {
        const y = Math.round(unten - rad * 0.6) + dy;
        if (y > unten) return null;
        return y >= unten - 2 ? schatten : weiss;
      });
    }
  }
}

/** Bergkette; Licht von rechts oben: nach rechts abfallende Hänge hell, ansteigende dunkel */
function berge(bild: Bild, seed: number, farbe: Farbe, schnee: Farbe | null, fuss: number, hoehe: number, zacken = 5) {
  const w = wellenOktaven(seed, bild.b, zacken, 3);
  const top = (x: number) => Math.round(fuss - hoehe * (0.2 + 0.8 * w(x)));
  const hell = toene(farbe, 0.14), dunkel = toene(farbe, -0.12);
  for (let x = 0; x < bild.b; x++) {
    const t = top(x), steigung = top(x + 2) - top(x - 2);
    const schneeGrenze = fuss - hoehe * 0.72;
    for (let y = t; y < bild.h; y++) {
      let f = farbe;
      if (y - t < 26) f = steigung > 0 ? hell : steigung < 0 ? dunkel : farbe;
      if (schnee && t < schneeGrenze && y - t < 3 + ((x * 7) % 3) + (schneeGrenze - t) * 0.25) f = schnee;
      setze(bild, x, y, f);
    }
  }
}

/** Reihe von Hausumrissen mit Dächern und ab und zu einem Kirchturm */
function silhouette(bild: Bild, r: () => number, farbe: Farbe, fuss: number, fenster?: Farbe) {
  rechteck(bild, 0, fuss, bild.b, bild.h - fuss, farbe);
  let x = 0;
  while (x < bild.b - 6) {
    const turm = r() < 0.1;
    const w = turm ? 8 : ganz(r, 10, 24), h = turm ? ganz(r, 40, 52) : ganz(r, 12, 30);
    rechteck(bild, x, fuss - h, w, h, farbe);
    if (turm) dach(bild, x - 1, fuss - h, w + 2, 16, () => farbe);
    else if (r() < 0.75) dach(bild, x - 1, fuss - h, w + 2, Math.round(w * 0.5), () => farbe);
    if (fenster) for (let j = fuss - h + 4; j < fuss - 3; j += 6) for (let i = x + 2; i < x + w - 2; i += 4) if (r() < 0.3) setze(bild, i, j, fenster);
    x += w + ganz(r, -3, 2);
  }
}

const PUTZ = ["#EFE3C4", "#E9D6AF", "#F3E9D6", "#DCC9A6", "#E7D0C0"].map(c => hex(c));
const DAECHER = ["#A4442F", "#8C3B2B", "#7A4A3A", "#5D6B7A", "#9A5A2E"].map(c => hex(c));
const BALKEN = hex("#5B3A24"), GLAS = hex("#8FBAD3"), GLANZ = hex("#D9EEF7"), RAHMEN = hex("#4A3020");

/** Fachwerkhaus mit Gefachen, Streben, Fenstern, Tür, Dach und Schornstein; gibt die Breite zurück */
export function fachwerkhaus(bild: Bild, x: number, fuss: number, r: () => number, nacht = false): number {
  const w = ganz(r, 17, 26) * 2, stockwerke = ganz(r, 2, 3), stockH = 15;
  const wandH = stockwerke * stockH + 4, oben = fuss - wandH;
  const putz = PUTZ[ganz(r, 0, PUTZ.length - 1)], dachF = DAECHER[ganz(r, 0, DAECHER.length - 1)];
  const stein = hex("#8E8A84"), fuge = hex("#6F6B66");
  // Sockel aus Stein
  for (let j = fuss - 4; j < fuss; j++) for (let i = x; i < x + w; i++) setze(bild, i, j, (i + (j % 2) * 3) % 6 === 0 || j === fuss - 4 ? fuge : stein);
  rechteck(bild, x, oben, w, wandH - 4, putz);
  // Gefache: senkrechte Ständer, waagrechte Riegel je Stockwerk
  const felder = Math.max(2, Math.round(w / 11));
  const staender = Array.from({ length: felder + 1 }, (_, i) => x + Math.min(w - 2, Math.round((i * w) / felder)));
  for (const s of staender) rechteck(bild, s, oben, 2, wandH - 4, BALKEN);
  for (let k = 0; k <= stockwerke; k++) rechteck(bild, x, oben + k * stockH - (k === stockwerke ? 2 : 0), w, 2, BALKEN);
  const tuerFeld = ganz(r, 0, felder - 1);
  const markise = !nacht && r() < 0.35;
  for (let k = 0; k < stockwerke; k++) {
    const y0 = oben + k * stockH + 2, y1 = oben + (k + 1) * stockH;
    for (let f = 0; f < felder; f++) {
      const a = staender[f] + 2, b = staender[f + 1];
      const unten = k === stockwerke - 1;
      if (unten && f === tuerFeld) {
        // Tür mit rundem Bogen
        const tx = Math.round((a + b) / 2) - 3, ty = fuss - 4 - 11;
        rechteck(bild, tx, ty + 2, 6, 11, hex("#6E4428"));
        rechteck(bild, tx + 1, ty + 1, 4, 1, hex("#6E4428"));
        linie(bild, tx + 3, ty + 3, tx + 3, ty + 12, hex("#5A361F"));
        setze(bild, tx + 4, ty + 8, hex("#E8C35A"));
        continue;
      }
      if (r() < 0.72 && b - a >= 6) {
        const fx = Math.round((a + b) / 2) - 2, fy = y0 + 3;
        rechteck(bild, fx - 1, fy - 1, 6, 8, RAHMEN);
        const licht = nacht && r() < 0.6;
        rechteck(bild, fx, fy, 4, 6, licht ? hex("#FFD37A") : GLAS);
        if (!licht) { setze(bild, fx, fy, GLANZ); setze(bild, fx + 1, fy, GLANZ); setze(bild, fx, fy + 1, GLANZ); }
        rechteck(bild, fx + 2, fy, 1, 6, RAHMEN);
        if (!nacht && r() < 0.45) {
          rechteck(bild, fx - 1, fy + 7, 6, 1, hex("#4E8A3A"));
          for (let i = 0; i < 6; i += 2) setze(bild, fx - 1 + i + (k % 2), fy + 6, r() < 0.5 ? hex("#E0475A") : hex("#F2A93B"));
        }
      } else if (b - a >= 6) {
        // Strebe quer durchs Gefach
        if (r() < 0.5) linie(bild, a, y1 - 1, b - 1, y0, BALKEN);
        else { linie(bild, a, y0, b - 1, y1 - 1, BALKEN); }
      }
      void y1;
    }
  }
  if (markise) {
    const my = fuss - 4 - 13;
    for (let i = -3; i < w + 3; i++) {
      const streifen = Math.floor((i + 3) / 3) % 2 === 0 ? hex("#D9483B") : hex("#F4EDE2");
      for (let j = 0; j < 4; j++) setze(bild, x + i, my + j, streifen);
      if ((i + 3) % 3 !== 2) setze(bild, x + i, my + 4, streifen);
    }
    // Stand mit Kisten
    rechteck(bild, x + 3, fuss - 9, w - 6, 2, hex("#7A5232"));
    for (let i = x + 4; i < x + w - 4; i += 5) {
      rechteck(bild, i, fuss - 7, 4, 3, hex("#9A6A3E"));
      const obst = [hex("#D94A3B"), hex("#F2C14E"), hex("#6DBE45"), hex("#E9853A")][ganz(r, 0, 3)];
      setze(bild, i, fuss - 8, obst); setze(bild, i + 2, fuss - 8, obst); setze(bild, i + 1, fuss - 9, obst);
    }
  }
  // Dach mit Ziegelreihen, Kanten etwas dunkler
  const dachH = Math.round(w * 0.55);
  const reihe = toene(dachF, -0.18), kante = toene(dachF, -0.3), licht = toene(dachF, 0.15);
  dach(bild, x - 3, oben, w + 6, dachH, (z, s) => {
    if (z === dachH - 1) return kante;
    if (z % 3 === 2) return reihe;
    return s < (w + 6) / 2 ? licht : dachF;
  });
  // Giebelfenster
  if (dachH > 14 && r() < 0.6) {
    const gx = x + w / 2 - 2, gy = oben - Math.round(dachH * 0.45);
    rechteck(bild, gx - 1, gy - 1, 5, 6, RAHMEN);
    rechteck(bild, gx, gy, 3, 4, nacht ? hex("#FFD37A") : GLAS);
  }
  // Schornstein
  if (r() < 0.7) {
    const sx = x + Math.round(w * (r() < 0.5 ? 0.25 : 0.68));
    const anDach = oben - Math.round(dachH * (1 - Math.abs(sx + 2 - (x + w / 2)) / ((w + 6) / 2)));
    rechteck(bild, sx, anDach - 7, 4, 9, hex("#8A4A3A"));
    rechteck(bild, sx - 1, anDach - 8, 6, 2, hex("#5E2F25"));
  }
  return w;
}

function laubbaum(bild: Bild, x: number, fuss: number, r: () => number, hoehe = ganz(r, 26, 36), farben = ["#2F6B35", "#4C8F3F", "#7BBF4F"]) {
  const [dunkel, mittel, hell] = farben.map(c => hex(c));
  const stamm = hex("#6B4A2F");
  rechteck(bild, x - 1, fuss - hoehe * 0.55, 3, hoehe * 0.55, stamm);
  setze(bild, x - 2, fuss - 1, stamm); setze(bild, x + 2, fuss - 1, stamm);
  const kronenY = fuss - hoehe * 0.62, rad = hoehe * 0.3;
  const blaetter = Array.from({ length: 5 }, () => [x + (r() - 0.5) * rad * 1.4, kronenY + (r() - 0.6) * rad, rad * (0.55 + r() * 0.35)]);
  for (const [bx, by, br] of blaetter) scheibe(bild, bx + 1, by + 1, br, dunkel);
  for (const [bx, by, br] of blaetter) scheibe(bild, bx, by, br * 0.85, mittel);
  for (const [bx, by, br] of blaetter) scheibe(bild, bx - br * 0.3, by - br * 0.35, br * 0.35, hell);
}

/** Tanne aus Stufen; rechte Seite im Schatten */
function tanne(bild: Bild, x: number, fuss: number, hoehe: number, hellF: Farbe, dunkelF: Farbe, stamm: Farbe | null = hex("#4E3524")) {
  if (stamm) rechteck(bild, x - 1, fuss - 4, 2, 4, stamm);
  const stufen = Math.max(3, Math.round(hoehe / 9));
  const breiteUnten = hoehe * 0.55;
  for (let j = 0; j < hoehe - 3; j++) {
    const y = fuss - 4 - j;
    const inStufe = (j % Math.ceil((hoehe - 3) / stufen)) / Math.ceil((hoehe - 3) / stufen);
    const grund = (1 - j / (hoehe - 3)) * breiteUnten / 2;
    const halb = Math.max(0.5, grund * (0.6 + 0.4 * (1 - inStufe)));
    for (let i = Math.round(x - halb); i <= Math.round(x + halb); i++) setze(bild, i, y, i > x ? dunkelF : hellF);
  }
}

function busch(bild: Bild, x: number, fuss: number, r: () => number, dunkel: Farbe, hell: Farbe) {
  const n = ganz(r, 2, 4);
  for (let i = 0; i < n; i++) {
    const rad = 4 + r() * 5;
    const bx = x + (i - n / 2) * 6;
    scheibe(bild, bx, fuss - rad * 0.7, rad, (_dx, dy) => (dy < -rad * 0.3 ? hell : dunkel));
  }
}

function grashalme(bild: Bild, x: number, fuss: number, r: () => number, anzahl: number, farben: Farbe[]) {
  for (let i = 0; i < anzahl; i++) {
    const hx = x + ganz(r, -10, 10), h = ganz(r, 3, 11), f = farben[ganz(r, 0, farben.length - 1)];
    const neigung = r() < 0.5 ? -1 : 1;
    for (let j = 0; j < h; j++) setze(bild, hx + (j > h * 0.6 ? neigung : 0), fuss - j, f);
  }
}

/** Kopfsteinpflaster ab y bis zum Bildrand */
function pflaster(bild: Bild, y: number, r: () => number) {
  const stein = [hex("#9A9088"), hex("#A39A91"), hex("#8F857D")], fuge = hex("#6F665F"), licht = hex("#BDB4AA");
  rechteck(bild, 0, y, bild.b, 4, hex("#B8B0A6"));
  rechteck(bild, 0, y + 4, bild.b, 1, hex("#5F5750"));
  for (let j = y + 5; j < bild.h; j += 5) {
    let i = ((j / 5) % 2) * 3;
    while (i < bild.b + 8) {
      const w = ganz(r, 5, 8), f = stein[ganz(r, 0, 2)];
      rechteck(bild, i, j, w - 1, 4, f);
      rechteck(bild, i, j, w - 1, 1, licht);
      rechteck(bild, i + w - 1, j, 1, 5, fuge);
      rechteck(bild, i, j + 4, w, 1, fuge);
      i += w;
    }
  }
}

function laterneTag(bild: Bild, x: number, fuss: number) {
  const eisen = hex("#2E2A33");
  rechteck(bild, x, fuss - 30, 2, 30, eisen);
  rechteck(bild, x - 2, fuss - 2, 6, 2, eisen);
  rechteck(bild, x - 2, fuss - 36, 6, 6, eisen);
  rechteck(bild, x - 1, fuss - 35, 4, 4, hex("#F3E2A6"));
  rechteck(bild, x - 3, fuss - 37, 8, 1, eisen);
}

// ───────────────────────── Szenen ─────────────────────────

function dorf(breite: number, seed: number): Szene {
  const r = zufall(seed);
  const himmel = neuesBild(breite, SICHT_H, true);
  verlauf(himmel, hex("#4F95DB"), hex("#CDE6F5"));
  sonne(himmel, breite * 0.78, 34, 9, hex("#FFF6CF"));

  const wolkenB = neuesBild(breite, SICHT_H, true);
  wolken(wolkenB, r, Math.max(2, Math.round(breite / 110)), hex("#FFFFFF"), hex("#D5E3F0"));

  const bergeB = neuesBild(breite, SICHT_H, true);
  berge(bergeB, seed + 7, hex("#5E6E8C"), hex("#EEF3FA"), 132, 62);

  const fernB = neuesBild(breite, SICHT_H, true);
  // Hügel, darauf die ferne Stadt
  const huegel = wellen(seed + 3, breite, 4);
  for (let x = 0; x < breite; x++) rechteck(fernB, x, Math.round(128 + 6 * huegel(x)), 1, SICHT_H, hex("#4C6B4A"));
  silhouette(fernB, r, hex("#44506A"), 132);

  const dorfB = neuesBild(breite, SICHT_H, true);
  const fuss = 141;
  rechteck(dorfB, 0, fuss - 6, breite, 6, hex("#5E9A45"));
  for (let x = 0; x < breite; x += 2) setze(dorfB, x + (x % 4 === 0 ? 1 : 0), fuss - 7, hex("#7DB858"));
  pflaster(dorfB, fuss, r);
  let x = ganz(r, 2, 10);
  while (x < breite - 40) {
    const wahl = r();
    if (wahl < 0.72) x += fachwerkhaus(dorfB, x, fuss, r) + ganz(r, 4, 14);
    else if (wahl < 0.88) { laubbaum(dorfB, x + 8, fuss, r); x += 20; }
    else { laterneTag(dorfB, x + 4, fuss + 1); x += 14; }
  }

  const vorn = neuesBild(breite, SICHT_H, true);
  const dunkelGruen = hex("#24452A"), gruen = hex("#336437");
  for (let k = 0; k < breite / 70; k++) {
    const bx = k * 70 + ganz(r, 0, 40);
    if (r() < 0.25) {
      // Holzzaun
      for (let i = 0; i < 26; i += 6) rechteck(vorn, bx + i, 158, 3, 22, hex("#4A3426"));
      rechteck(vorn, bx - 2, 163, 30, 2, hex("#5C4230"));
      rechteck(vorn, bx - 2, 171, 30, 2, hex("#5C4230"));
    } else {
      busch(vorn, bx, 184, r, dunkelGruen, gruen);
      grashalme(vorn, bx, 179, r, 14, [dunkelGruen, gruen, hex("#4F7F3D")]);
    }
  }
  return {
    id: "dorf", name: "Fachwerkdorf", icon: "🏘️", dunst: hex("#CDE6F5"), figur: "laeufer", figurY: 164,
    ebenen: [
      { id: "himmel", name: "Himmel", tiefe: Infinity, bild: himmel, himmel: true },
      { id: "wolken", name: "Wolken", tiefe: 10, bild: wolkenB, drift: 3 },
      { id: "berge", name: "Berge", tiefe: 5, bild: bergeB },
      { id: "fern", name: "Ferne Stadt", tiefe: 2.5, bild: fernB },
      { id: "dorf", name: "Dorf und Straße", tiefe: 1, bild: dorfB },
      { id: "vorn", name: "Vordergrund", tiefe: 2 / 3, bild: vorn },
    ],
  };
}

function wald(breite: number, seed: number): Szene {
  const r = zufall(seed);
  const himmel = neuesBild(breite, SICHT_H, true);
  verlauf(himmel, hex("#7FA3D6"), hex("#F7DDB0"));
  sonne(himmel, breite * 0.3, 104, 12, hex("#FFE9A8"));

  const bergeB = neuesBild(breite, SICHT_H, true);
  berge(bergeB, seed + 11, hex("#7381A8"), hex("#E9EDF7"), 128, 70, 4);

  const fernB = neuesBild(breite, SICHT_H, true);
  const fernHell = hex("#355A60"), fernDunkel = hex("#2A4A52");
  rechteck(fernB, 0, 136, breite, SICHT_H - 136, fernDunkel);
  for (let x = 0; x < breite; x += ganz(r, 5, 8)) tanne(fernB, x, 138, ganz(r, 20, 38), fernHell, fernDunkel, null);

  const mitteB = neuesBild(breite, SICHT_H, true);
  rechteck(mitteB, 0, 150, breite, SICHT_H - 150, hex("#234536"));
  for (let x = 0; x < breite; x += ganz(r, 12, 22)) tanne(mitteB, x, 152, ganz(r, 40, 72), hex("#2E6044"), hex("#214832"));

  const bodenB = neuesBild(breite, SICHT_H, true);
  const fuss = 158;
  rechteck(bodenB, 0, fuss, breite, SICHT_H - fuss, hex("#7A5233"));
  for (let i = 0; i < breite * 0.35; i++) setze(bodenB, ganz(r, 0, breite), ganz(r, fuss + 5, SICHT_H), r() < 0.5 ? hex("#6A4429") : hex("#8E6A48"));
  rechteck(bodenB, 0, fuss, breite, 4, hex("#5FA048"));
  for (let x = 0; x < breite; x++) {
    if (r() < 0.5) setze(bodenB, x, fuss - 1, hex("#5FA048"));
    if (r() < 0.25) setze(bodenB, x, fuss - 2, hex("#7CC15A"));
    if (r() < 0.3) setze(bodenB, x, fuss + 4, hex("#4C8A3A"));
  }
  let x = ganz(r, 10, 40);
  while (x < breite - 20) {
    const wahl = r();
    if (wahl < 0.45) laubbaum(bodenB, x, fuss, r, ganz(r, 30, 46));
    else if (wahl < 0.7) {
      // Pilz
      rechteck(bodenB, x, fuss - 4, 2, 4, hex("#F1E6D2"));
      scheibe(bodenB, x + 1, fuss - 5, 3, (_dx, dy) => (dy > 0 ? null : hex("#D8402F")));
      setze(bodenB, x, fuss - 6, hex("#FFFFFF")); setze(bodenB, x + 2, fuss - 7, hex("#FFFFFF"));
    } else {
      // Stein
      scheibe(bodenB, x, fuss - 2, 4, (_dx, dy) => (dy > 1 ? null : dy < -1 ? hex("#A7A9A3") : hex("#80827C")));
    }
    x += ganz(r, 30, 70);
  }

  const vorn = neuesBild(breite, SICHT_H, true);
  const rinde = hex("#1C2A22"), rindeHell = hex("#2B3D31");
  for (let k = 0; k < Math.max(1, Math.round(breite / 220)); k++) {
    const sx = k * 220 + ganz(r, 20, 160), w = ganz(r, 10, 16);
    rechteck(vorn, sx, 0, w, SICHT_H, rinde);
    rechteck(vorn, sx + 2, 0, 2, SICHT_H, rindeHell);
    for (let j = 0; j < SICHT_H; j += ganz(r, 6, 14)) setze(vorn, sx + ganz(r, 4, w - 2), j, rindeHell);
    linie(vorn, sx + w, 40, sx + w + 18, 22, rinde);
    linie(vorn, sx + w, 41, sx + w + 18, 23, rinde);
  }
  for (let k = 0; k < breite / 60; k++) {
    const fx = k * 60 + ganz(r, 0, 30);
    // Farnwedel: gebogene Linien mit Fiedern
    for (let w = 0; w < 4; w++) {
      const richtung = w % 2 === 0 ? -1 : 1, laenge = ganz(r, 12, 20);
      for (let i = 0; i < laenge; i++) {
        const px = fx + richtung * i, py = 180 - Math.round(i * 0.9 - (i * i) / (laenge * 1.6)) - 2;
        setze(vorn, px, py, hex("#2F5A33"));
        if (i % 3 === 0) { setze(vorn, px, py - 1, hex("#3F7442")); setze(vorn, px, py + 1, hex("#25482A")); setze(vorn, px, py - 2, hex("#3F7442")); }
      }
    }
  }
  return {
    id: "wald", name: "Wald am Morgen", icon: "🌲", dunst: hex("#F1DCBC"), figur: "laeufer", figurY: 160,
    ebenen: [
      { id: "himmel", name: "Himmel", tiefe: Infinity, bild: himmel, himmel: true },
      { id: "berge", name: "Berge", tiefe: 8, bild: bergeB },
      { id: "fern", name: "Ferne Tannen", tiefe: 4, bild: fernB },
      { id: "mitte", name: "Tannen", tiefe: 2, bild: mitteB },
      { id: "boden", name: "Waldboden", tiefe: 1, bild: bodenB },
      { id: "vorn", name: "Stämme und Farn", tiefe: 0.6, bild: vorn },
    ],
  };
}

function nacht(breite: number, seed: number): Szene {
  const r = zufall(seed);
  const himmel = neuesBild(breite, SICHT_H, true);
  verlauf(himmel, hex("#090D2A"), hex("#2E2C60"));
  for (let i = 0; i < breite * 0.3; i++) {
    const f = [hex("#FFFFFF"), hex("#BFD4FF"), hex("#FFF1B8"), hex("#8C8FC2")][ganz(r, 0, 3)];
    setze(himmel, ganz(r, 0, breite), ganz(r, 0, 120), f);
  }
  const mondX = breite * 0.2;
  scheibe(himmel, mondX, 36, 19, [244, 237, 207, 30]);
  scheibe(himmel, mondX, 36, 12, hex("#F4EDCF"));
  for (const [dx, dy, rr] of [[-4, -3, 2], [3, 2, 3], [-1, 5, 1], [5, -5, 1]]) scheibe(himmel, mondX + dx, 36 + dy, rr, hex("#DCD2AA"));

  const fernB = neuesBild(breite, SICHT_H, true);
  const fernF = hex("#1D2450");
  rechteck(fernB, 0, 150, breite, 30, fernF);
  for (let x = 0; x < breite;) {
    const w = ganz(r, 12, 30), h = ganz(r, 40, 104);
    rechteck(fernB, x, 150 - h, w, h, fernF);
    for (let j = 150 - h + 4; j < 146; j += 5) for (let i = x + 2; i < x + w - 2; i += 3) if (r() < 0.22) setze(fernB, i, j, hex("#3D4A8F"));
    if (r() < 0.25) { linie(fernB, x + w / 2, 150 - h, x + w / 2, 150 - h - 10, fernF); setze(fernB, x + w / 2, 150 - h - 11, hex("#FF4D4D")); }
    x += w + ganz(r, -2, 3);
  }

  const mitteB = neuesBild(breite, SICHT_H, true);
  const mitteF = hex("#141938");
  rechteck(mitteB, 0, 156, breite, 24, mitteF);
  for (let x = 0; x < breite;) {
    const w = ganz(r, 18, 40), h = ganz(r, 30, 80);
    rechteck(mitteB, x, 156 - h, w, h, mitteF);
    for (let j = 156 - h + 4; j < 150; j += 6) for (let i = x + 3; i < x + w - 3; i += 5) rechteck(mitteB, i, j, 2, 3, r() < 0.35 ? hex("#F2D16B") : hex("#232A52"));
    if (r() < 0.3) { rechteck(mitteB, x + 4, 156 - h - 7, 7, 6, mitteF); rechteck(mitteB, x + 5, 156 - h - 2, 1, 2, mitteF); }
    x += w + ganz(r, 0, 6);
  }

  const haeuserB = neuesBild(breite, SICHT_H, true);
  for (let x = 0; x < breite;) {
    const w = ganz(r, 36, 60), h = ganz(r, 46, 72), f = [hex("#3A2E4A"), hex("#2F2A44"), hex("#41304A")][ganz(r, 0, 2)];
    rechteck(haeuserB, x, 158 - h, w, h, f);
    rechteck(haeuserB, x - 1, 158 - h, w + 2, 3, toene(f, -0.3));
    for (let j = 158 - h + 7; j < 140; j += 11) for (let i = x + 4; i < x + w - 6; i += 9) {
      const an = r() < 0.5;
      rechteck(haeuserB, i, j, 5, 6, an ? hex("#FFD27A") : hex("#1B1A2E"));
      if (an) rechteck(haeuserB, i, j + 3, 5, 1, hex("#F0B85A"));
    }
    if (r() < 0.5) {
      // Laden mit Neonschild
      const neon = r() < 0.5 ? hex("#FF5FA2") : hex("#5FE3FF");
      rechteck(haeuserB, x + 4, 140, w - 8, 18, hex("#1B1A2E"));
      rechteck(haeuserB, x + 5, 141, w - 10, 10, toene(neon, -0.55));
      rechteck(haeuserB, x + 6, 134, w - 12, 1, neon);
      rechteck(haeuserB, x + 6, 138, w - 12, 1, neon);
      for (let i = x + 8; i < x + w - 8; i += 4) setze(haeuserB, i, 136, neon);
    }
    x += w + ganz(r, 0, 4);
  }

  const strasseB = neuesBild(breite, SICHT_H, true);
  rechteck(strasseB, 0, 158, breite, 6, hex("#4A4A5C"));
  rechteck(strasseB, 0, 164, breite, 1, hex("#2A2A36"));
  rechteck(strasseB, 0, 165, breite, 15, hex("#25252F"));
  for (let x = 0; x < breite; x += 16) rechteck(strasseB, x, 173, 8, 1, hex("#C9C27A"));
  for (let x = 20; x < breite; x += 80) {
    const eisen = hex("#14141C");
    // Lichtkegel zuerst, Mast darüber
    for (let j = 124; j < 164; j++) {
      const halb = (j - 120) * 0.45;
      for (let i = Math.round(x - halb); i <= Math.round(x + 2 + halb); i++) blende(strasseB, i, j, [255, 214, 120, 26]);
    }
    rechteck(strasseB, x, 120, 2, 40, eisen);
    rechteck(strasseB, x - 3, 118, 8, 3, eisen);
    rechteck(strasseB, x - 2, 121, 6, 2, hex("#FFE7A3"));
    scheibe(strasseB, x + 1, 122, 5, [255, 231, 163, 40]);
  }

  const vorn = neuesBild(breite, SICHT_H, true);
  const gelaender = hex("#0D0D15");
  rechteck(vorn, 0, 166, breite, 2, gelaender);
  rechteck(vorn, 0, 174, breite, 2, gelaender);
  for (let x = 0; x < breite; x += 14) rechteck(vorn, x, 164, 2, 16, gelaender);
  for (let k = 0; k < breite / 160; k++) {
    const hx = k * 160 + ganz(r, 20, 120);
    // Hydrant
    rechteck(vorn, hx, 166, 6, 14, hex("#5A1E25"));
    rechteck(vorn, hx - 1, 164, 8, 3, hex("#5A1E25"));
    rechteck(vorn, hx - 2, 170, 10, 2, hex("#5A1E25"));
  }
  return {
    id: "nacht", name: "Stadt bei Nacht", icon: "🌃", dunst: hex("#2E2C60"), figur: "laeufer", figurY: 162,
    ebenen: [
      { id: "himmel", name: "Himmel, Mond, Sterne", tiefe: Infinity, bild: himmel, himmel: true },
      { id: "fern", name: "Ferne Hochhäuser", tiefe: 6, bild: fernB },
      { id: "mitte", name: "Hochhäuser", tiefe: 3, bild: mitteB },
      { id: "haeuser", name: "Häuser", tiefe: 1.6, bild: haeuserB },
      { id: "strasse", name: "Straße", tiefe: 1, bild: strasseB },
      { id: "vorn", name: "Geländer", tiefe: 0.6, bild: vorn },
    ],
  };
}

function weltall(breite: number, seed: number): Szene {
  const r = zufall(seed);
  const himmel = neuesBild(breite, SICHT_H, true);
  verlauf(himmel, hex("#05030F"), hex("#170C34"), SICHT_H, 6);

  const nebelB = neuesBild(breite, SICHT_H, true);
  const n1 = wellenOktaven(seed + 21, breite, 6, 3), n2 = wellenOktaven(seed + 22, breite, 5, 3), farbWahl = wellen(seed + 23, breite, 3);
  for (let y = 0; y < SICHT_H; y++) for (let x = 0; x < breite; x++) {
    const v = 0.5 * (n1(x + y * 0.8) + n2(x * 1 - y * 0.6 + 50)) * (0.6 + 0.4 * Math.sin((y / SICHT_H) * Math.PI));
    const stufe = Math.floor((v - 0.42) * 10 + ((x + y) & 1 ? 0.3 : -0.3));
    if (stufe <= 0) continue;
    const f = mische(hex("#7A3FA0"), hex("#2E8C9E"), farbWahl(x));
    setze(nebelB, x, y, [f[0], f[1], f[2], Math.min(3, stufe) * 38]);
  }

  const sterneFern = neuesBild(breite, SICHT_H, true);
  for (let i = 0; i < breite * 0.6; i++) setze(sterneFern, ganz(r, 0, breite), ganz(r, 0, SICHT_H), r() < 0.5 ? hex("#6E6A9C") : hex("#A9A5D6"));

  const planetB = neuesBild(breite, SICHT_H, true);
  const px = breite * 0.62, py = 62, pr = 24;
  const ring = (vorne: boolean) => {
    for (let a = 0; a < Math.PI * 2; a += 0.004) {
      const rx = Math.cos(a) * pr * 2.1, ry = Math.sin(a) * pr * 0.5;
      if (ry > 0 !== vorne) continue;
      for (const k of [0, 1.5, 3]) setze(planetB, px + rx * (1 + k / 60), py + ry * (1 + k / 60) - rx * 0.12, k === 1.5 ? hex("#B79C78") : hex("#E6D5B0"));
    }
  };
  ring(false);
  const baender = [hex("#E8C08A"), hex("#D9A066"), hex("#C27D4A"), hex("#D9A066"), hex("#E8C08A"), hex("#B96F45")];
  scheibe(planetB, px, py, pr, (dx, dy) => {
    const f = baender[Math.floor(((dy + pr) / (2 * pr)) * baender.length + Math.sin(dx / 5) * 0.4) % baender.length] ?? baender[0];
    const schatten = (dx * 0.55 + dy * 0.75) / pr;
    return schatten > 0.55 ? toene(f, -0.55) : schatten > 0.2 ? toene(f, -0.25) : schatten < -0.6 ? toene(f, 0.2) : f;
  });
  ring(true);
  scheibe(planetB, px - pr * 2.6, py + 40, 5, (dx, dy) => ((dx + dy) / 5 > 0.3 ? hex("#55516E") : hex("#A7A3C2")));

  const sterneNah = neuesBild(breite, SICHT_H, true);
  for (let i = 0; i < breite / 12; i++) {
    const sx = ganz(r, 0, breite), sy = ganz(r, 0, SICHT_H);
    setze(sterneNah, sx, sy, hex("#FFFFFF"));
    if (r() < 0.35) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) setze(sterneNah, sx + dx, sy + dy, hex("#9FD8FF"));
  }

  const brocken = (bild: Bild, cx: number, cy: number, rad: number, farben: Farbe[], kraterSeed: number) => {
    const form = wellen(kraterSeed, Math.PI * 2, 7);
    const kr = zufall(kraterSeed);
    for (let dy = -rad * 1.4; dy <= rad * 1.4; dy++) for (let dx = -rad * 1.4; dx <= rad * 1.4; dx++) {
      const d = Math.hypot(dx, dy), a = Math.atan2(dy, dx) + Math.PI;
      if (d > rad * (0.75 + 0.45 * form(a))) continue;
      const licht = (dx * -0.6 + dy * -0.8) / rad;
      setze(bild, cx + dx, cy + dy, licht > 0.35 ? farben[0] : licht > -0.3 ? farben[1] : farben[2]);
    }
    for (let i = 0; i < 3; i++) scheibe(bild, cx + (kr() - 0.5) * rad, cy + (kr() - 0.5) * rad, 1 + kr() * rad * 0.18, farben[2]);
  };
  const asteroidB = neuesBild(breite, SICHT_H, true);
  for (let k = 0; k < Math.max(2, Math.round(breite / 90)); k++) {
    brocken(asteroidB, k * 90 + ganz(r, 10, 70), ganz(r, 20, 160), ganz(r, 5, 11), [hex("#9C8F82"), hex("#6B6058"), hex("#3F3833")], seed * 31 + k);
  }

  const vorn = neuesBild(breite, SICHT_H, true);
  for (let k = 0; k < Math.max(1, Math.round(breite / 300)); k++) {
    const oben = k % 2 === 0;
    brocken(vorn, k * 300 + ganz(r, 40, 220), oben ? ganz(r, -6, 8) : ganz(r, 172, 186), ganz(r, 18, 26), [hex("#3A2F52"), hex("#1E1830"), hex("#120E1E")], seed * 97 + k);
  }
  return {
    id: "all", name: "Weltall", icon: "🚀", dunst: hex("#170C34"), figur: "schiff", figurY: 92,
    ebenen: [
      { id: "himmel", name: "Tiefer Raum", tiefe: Infinity, bild: himmel, himmel: true },
      { id: "nebel", name: "Nebel", tiefe: 30, bild: nebelB },
      { id: "sterneFern", name: "Ferne Sterne", tiefe: 12, bild: sterneFern },
      { id: "planet", name: "Planet", tiefe: 6, bild: planetB },
      { id: "sterneNah", name: "Nahe Sterne", tiefe: 3, bild: sterneNah },
      { id: "asteroiden", name: "Asteroiden", tiefe: 1.25, bild: asteroidB },
      { id: "vorn", name: "Felsbrocken vorn", tiefe: 0.5, bild: vorn },
    ],
  };
}

const BAUER: Record<SzenenId, (breite: number, seed: number) => Szene> = { dorf, wald, nacht, all: weltall };

/** Szene mit Ebenen der Breite `breite` (kachelbar); gleicher Seed = gleiche Szene */
export function baueSzene(id: SzenenId, breite = 640, seed = 1): Szene {
  return BAUER[id](breite, seed);
}
