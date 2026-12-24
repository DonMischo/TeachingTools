/**
 * Gasaustausch als Zufallsbewegung: Teilchen im Lungenbläschen und in der Kapillare. Nichts wird »gezogen«.
 * Jedes Teilchen, das die Wand trifft, kommt mit derselben Wahrscheinlichkeit hindurch, egal in welche
 * Richtung. Netto wandern also mehr dorthin, wo weniger sind. Maße in Bildpunkten.
 */
export type Gas = "o2" | "co2";
export type Ort = "bläschen" | "blut";
/** `gebunden`: Sauerstoff am roten Farbstoff, er wandert mit dem Blutkörperchen und nicht frei umher. */
export type Teilchen = { gas: Gas; ort: Ort; x: number; y: number; gebunden?: boolean };
export type Zelle = { x: number; o2: number };

export const BLAESCHEN = { x: 160, y: 98, r: 82 };
/** Im Blut ist `y` die Tiefe unter der Wand, nicht die Bildzeile: Die Kapillare schmiegt sich ans Bläschen. */
export const KAPILLARE = { x0: 0, x1: 320, tief: 38 };
/** Bildzeile der Kapillarwand: unter dem Bläschen folgt sie der Rundung. */
export const kapOben = (x: number) =>
  BLAESCHEN.y + 4 + Math.sqrt(BLAESCHEN.r ** 2 - Math.min(Math.abs(x - BLAESCHEN.x), 62) ** 2);
/** Die Wand zwischen Bläschen und Kapillare liegt an der unteren Rundung. */
const WAND_X = 52;
const DURCHLASS = 0.55;
/** So viele Teilchen trägt ein Blutkörperchen höchstens. */
export const PLAETZE = 4;
/** Frisches Blut: wenig Sauerstoff, viel Kohlenstoffdioxid (je Fläche verglichen mit dem Bläschen). */
const ZUSTROM = { o2: 3, co2: 30 };
/** Sollzahl im Bläschen: So hält der Atem die Luft frisch. */
const ATMEN = { o2: 90, co2: 8 };

export type Zustand = {
  teilchen: Teilchen[];
  zellen: Zelle[];
  saat: number;
  /** Zähler für alles, was mit dem Atem und dem Blutstrom das Bild verlässt oder betritt. */
  aussen: { o2: number; co2: number };
  /** Netto durch die Wand: O₂ ins Blut, CO₂ ins Bläschen. */
  netto: { o2: number; co2: number };
};

/** Zufall mit Zustand (mulberry32): gleicher Startwert, gleiches Bild. */
function wuerfel(saat: number) {
  let s = saat >>> 0;
  return {
    zahl: () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), s | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    stand: () => s,
  };
}

export const imBlaeschen = (x: number, y: number) => (x - BLAESCHEN.x) ** 2 + (y - BLAESCHEN.y) ** 2 <= (BLAESCHEN.r - 3) ** 2;

function ortImBlaeschen(z: () => number) {
  for (;;) {
    const x = BLAESCHEN.x + (z() * 2 - 1) * BLAESCHEN.r, y = BLAESCHEN.y + (z() * 2 - 1) * BLAESCHEN.r;
    if (imBlaeschen(x, y)) return { x, y };
  }
}
const ortImBlut = (z: () => number, x0: number = KAPILLARE.x0, breite: number = KAPILLARE.x1) =>
  ({ x: x0 + z() * breite, y: 2 + z() * (KAPILLARE.tief - 4) });

export function anfang(saat = 1): Zustand {
  const w = wuerfel(saat), teilchen: Teilchen[] = [];
  for (const gas of ["o2", "co2"] as const) {
    for (let i = 0; i < ATMEN[gas]; i++) teilchen.push({ gas, ort: "bläschen", ...ortImBlaeschen(w.zahl) });
    for (let i = 0; i < ZUSTROM[gas]; i++) teilchen.push({ gas, ort: "blut", ...ortImBlut(w.zahl) });
  }
  const zellen = [0, 1, 2, 3, 4, 5, 6].map(i => ({ x: i * 48 + 20, o2: 0 }));
  return { teilchen, zellen, saat: w.stand(), aussen: { o2: 0, co2: 0 }, netto: { o2: 0, co2: 0 } };
}

export type Lage = {
  /** Wie schnell das Blut strömt: Bildpunkte je Schritt. */
  strom: number;
  anhalten: boolean;
  /** Nur die Wand, kein Blutstrom und kein Atem (für Versuche). */
  zu?: boolean;
};

const SCHRITTWEITE = 6;

/** Ein Schritt. Gibt einen neuen Zustand zurück und ändert den alten nicht. */
export function schritt(alt: Zustand, { strom, anhalten, zu }: Lage): Zustand {
  const w = wuerfel(alt.saat), z = w.zahl;
  const netto = { ...alt.netto }, aussen = { ...alt.aussen };
  const zellen = alt.zellen.map(c => ({ ...c }));
  let teilchen = alt.teilchen.map(t => ({ ...t }));

  for (const t of teilchen) {
    if (t.gebunden) continue;
    const x = t.x + (z() * 2 - 1) * SCHRITTWEITE * 1.6, y = t.y + (z() * 2 - 1) * SCHRITTWEITE * 1.6;
    const wandnah = Math.abs(t.x - BLAESCHEN.x) < WAND_X;
    if (t.ort === "bläschen") {
      if (imBlaeschen(x, y)) { t.x = x; t.y = y; }
      else if (y > BLAESCHEN.y && Math.abs(x - BLAESCHEN.x) < WAND_X && z() < DURCHLASS) {
        t.ort = "blut"; t.x = x; t.y = 2 + z() * 8;
        netto[t.gas] += t.gas === "o2" ? 1 : -1;
      }
    } else {
      const nx = zu ? (x < KAPILLARE.x0 ? -x : x > KAPILLARE.x1 ? 2 * KAPILLARE.x1 - x : x) : x;
      if (y < 2) {
        if (wandnah && z() < DURCHLASS) {
          // Zurück durch die Wand, an die nächste Stelle am Boden des Bläschens
          const bx = Math.max(BLAESCHEN.x - WAND_X, Math.min(BLAESCHEN.x + WAND_X, nx));
          t.x = bx; t.y = BLAESCHEN.y + Math.sqrt((BLAESCHEN.r - 4) ** 2 - (bx - BLAESCHEN.x) ** 2) - z() * 8;
          t.ort = "bläschen";
          netto[t.gas] += t.gas === "o2" ? -1 : 1;
        }
      } else {
        t.x = nx;
        t.y = Math.min(KAPILLARE.tief - 2, y);
      }
    }
  }
  if (zu) return { teilchen, zellen, saat: w.stand(), aussen, netto };

  // Blutstrom: Plasma und Blutkörperchen wandern nach rechts.
  for (const t of teilchen) if (t.ort === "blut" && !t.gebunden) t.x += strom;
  for (const c of zellen) {
    c.x += strom;
    // Hämoglobin greift sich freien Sauerstoff, der gerade vorbeikommt.
    for (const t of teilchen) {
      if (c.o2 >= PLAETZE) break;
      if (t.gas === "o2" && t.ort === "blut" && !t.gebunden && Math.abs(t.x - c.x) < 16 && z() < 0.5) { t.gebunden = true; c.o2++; }
    }
  }
  // Gebundener Sauerstoff zählt in der Zelle, als Teilchen ist er nicht mehr frei unterwegs.
  teilchen = teilchen.filter(t => {
    if (t.gebunden) return false;
    if (t.ort === "blut" && (t.x > KAPILLARE.x1 || t.x < KAPILLARE.x0)) { aussen[t.gas]++; return false; }
    return true;
  });
  for (const c of zellen) {
    if (c.x <= KAPILLARE.x1 + 16) continue;
    aussen.o2 += c.o2;
    c.x -= KAPILLARE.x1 + 32;
    c.o2 = 0;
  }

  // Neues Blut fließt links herein, so viel, wie es dem Strom entspricht.
  for (const gas of ["o2", "co2"] as const) {
    const menge = (ZUSTROM[gas] * strom) / KAPILLARE.x1;
    for (let n = Math.floor(menge) + (z() < menge % 1 ? 1 : 0); n > 0; n--) {
      teilchen.push({ gas, ort: "blut", ...ortImBlut(z, KAPILLARE.x0, Math.max(1, strom)) });
      aussen[gas]--;
    }
    // Der Atem hält die Luft im Bläschen frisch. Beim Anhalten bleibt nur, was durch die Wand geht.
    if (anhalten) continue;
    const soll = ATMEN[gas];
    const da = teilchen.filter(t => t.gas === gas && t.ort === "bläschen");
    if (da.length < soll && z() < 0.6) { teilchen.push({ gas, ort: "bläschen", ...ortImBlaeschen(z) }); aussen[gas]--; }
    else if (da.length > soll && z() < 0.6) { teilchen.splice(teilchen.indexOf(da[Math.floor(z() * da.length)]), 1); aussen[gas]++; }
  }
  return { teilchen, zellen, saat: w.stand(), aussen, netto };
}

/** Alles zusammen, drinnen, am Farbstoff und draußen: Diese Zahl bleibt immer gleich. */
export const gesamt = (s: Zustand, gas: Gas) =>
  s.teilchen.filter(t => t.gas === gas).length + (gas === "o2" ? s.zellen.reduce((n, c) => n + c.o2, 0) : 0) + s.aussen[gas];

export const zahlIn = (s: Zustand, gas: Gas, ort: Ort) => s.teilchen.filter(t => t.gas === gas && t.ort === ort).length;
