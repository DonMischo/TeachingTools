/**
 * Nahbild am Ziel der Reise: ein Haargefäß, so eng, dass die Blutkörperchen nur hintereinander
 * hindurchpassen, darum die Zellen des Organs. Sauerstoff geht hinaus, Kohlenstoffdioxid herein.
 */
import { Maler, T, Z, band, klemme, licht, setze, zellen, zufall } from "../auge/formen";
import { tupfe, type Rampenname } from "../stil";
import type { PixelBild } from "../typen";
import type { Ziel } from "./netz";

export const NB = 200, NH = 120;
/** Mitte und halbe lichte Weite des Haargefäßes */
const MITTE = 60, WEIT = 11;

type Art = Ziel["art"];
type Gewebe = (x: number, y: number) => boolean;

const ORGAN: Record<Art, string> = {
  muskel: "musculus-biceps-brachii", herz: "cor", gehirn: "encephalon", leber: "hepar",
  duenndarm: "intestinum-tenue", niere: "ren", blase: "vesica-urinaria",
};

const oval = (x: number, y: number, mx: number, my: number, rx: number, ry: number) => ((x - mx) / rx) ** 2 + ((y - my) / ry) ** 2;

/** Ein Zellkern mit Licht von oben links */
function kern(id: string, x: number, y: number, mx: number, my: number, rx: number, ry: number): boolean {
  const q = oval(x, y, mx, my, rx, ry);
  if (q > 1) return false;
  const h = 0.25 + 0.55 * licht((x - mx) / rx * 0.8, (y - my) / ry * 0.8, Math.sqrt(1 - q * 0.6));
  return setze(id, "kern", zufall(x, y) < 0.12 ? h - 0.2 : h, 4);
}

/** Skelettmuskel: dicke Fasern nebeneinander, quer gestreift, die Kerne am Rand */
function muskel(id: string): Gewebe {
  return (x, y) => {
    const r = y < MITTE ? MITTE - 15 - y : y - MITTE - 15;
    const faser = Math.floor(r / 17), in_ = r - faser * 17, v = in_ / 7.5 - 1;
    if (in_ > 15) return setze(id, "sehne", 0.3, 1);
    const versatz = zufall(faser, y < MITTE ? 1 : 2) * 90;
    if (kern(id, (x + versatz) % 64, in_, 20, faser % 2 ? 13 : 2.5, 6, 2.4)) return true;
    const streifen = (x + versatz + Math.sin(y * 0.4)) % 5 < 2 ? -0.16 : 0.04;
    return setze(id, "muskel", 0.3 + 0.45 * licht(0, v * 0.8, Math.sqrt(1 - v * v * 0.6)) + streifen, 2);
  };
}

/** Herzmuskel: kürzere Zellen, die sich verzweigen, mit Glanzstreifen und Kern in der Mitte */
function herz(id: string): Gewebe {
  const zuege = [
    [[-5, 8, 8], [60, 12, 8], [120, 6, 8], [205, 12, 8]], [[-5, 31, 8], [50, 30, 8], [110, 36, 8], [160, 29, 8], [205, 33, 8]],
    [[45, 12, 5], [66, 22, 5], [84, 33, 5]], [[130, 33, 5], [152, 20, 5], [172, 9, 5]],
    [[-5, 88, 8], [70, 85, 8], [130, 92, 8], [205, 86, 8]], [[-5, 111, 8], [55, 108, 8], [115, 114, 8], [205, 108, 8]],
    [[20, 110, 5], [42, 98, 5], [62, 86, 5]], [[120, 90, 5], [140, 100, 5], [162, 111, 5]],
  ].map(p => band(p));
  return (x, y) => {
    for (const [n, z] of zuege.entries()) if (z(x, y)) {
      const s = T.s, v = T.v;
      if (kern(id, s % 52, T.quer, 26, 0, 6, 3)) return true;
      // Glanzstreifen: gezackte Grenze zwischen zwei Zellen
      if ((s + n * 19 + (Math.floor((T.quer + 20) / 3) % 2) * 2) % 52 < 2) return setze(id, "herz", 0.05, 3);
      return setze(id, "herz", 0.3 + 0.45 * licht(0, v * 0.8, Math.sqrt(1 - v * v * 0.6)) + (s % 5 < 2 ? -0.13 : 0.03), 2);
    }
    return setze(id, "sehne", 0.25 + 0.2 * zufall(x >> 1, y >> 1), 1);
  };
}

/** Nervengewebe: Nervenzellen mit Fortsätzen in einem Filz aus feinen Fasern, dazu kleine Stützzellen */
function gehirn(id: string): Gewebe {
  const orte = [[30, 22], [92, 16], [158, 28], [52, 98], [122, 102], [182, 96]];
  const arme = orte.flatMap(([mx, my], n) => [0, 1, 2, 3, 4].map(k => {
    const w = (k / 5 + zufall(n, k) * 0.15) * 2 * Math.PI, l = 20 + 16 * zufall(k, n);
    return band([[mx, my, 4], [mx + Math.cos(w + 0.3) * l / 2, my + Math.sin(w + 0.3) * l / 2, 1.8], [mx + Math.cos(w) * l, my + Math.sin(w) * l, 0.8]]);
  }));
  return (x, y) => {
    for (const [mx, my] of orte) {
      const q = oval(x, y, mx, my, 10, 9);
      if (q > 1) continue;
      if (kern(id, x, y, mx + 1, my, 4, 4)) return true;
      return setze(id, "nerv", 0.2 + 0.65 * licht((x - mx) / 12, (y - my) / 11, Math.sqrt(1 - q * 0.7)), 4);
    }
    for (const a of arme) if (a(x, y)) return setze(id, "nerv", 0.55 - 0.25 * T.v, 3);
    zellen(x, y, 13);
    if (Z.h < 0.22 && Z.d1 < 3) return setze(id, "kern", 0.45 - Z.dy * 0.08, 2);
    return setze(id, "gehirn", 0.3 + 0.25 * zufall(x >> 1, y >> 1) + (Z.d2 - Z.d1 < 1 ? 0.15 : 0), 1);
  };
}

/** Leber: vieleckige Zellen dicht an dicht mit großem rundem Kern */
function leber(id: string): Gewebe {
  return (x, y) => {
    zellen(x, y, 21);
    if (Z.d2 - Z.d1 < 1.6) return setze(id, "leber", 0.02, 1);
    if (Z.d1 < 4.5) return setze(id, "kern", 0.5 - (Z.dx + Z.dy) * 0.06, 3);
    const h = 0.5 + 0.25 * Z.h - (Z.dx + Z.dy) * 0.018;
    return setze(id, "leber", zufall(x, y) < 0.14 ? h + 0.22 : h, 2);
  };
}

/** Säulenzellen einer Deckschicht: `t` ist 0 an der freien Oberfläche und 1 am Grund. */
function saeulen(id: string, rampe: Rampenname, x: number, t: number, breit: number, kernBei: number): boolean {
  const inZelle = (x + Math.sin(t * 3)) % breit;
  if (inZelle < 1) return setze(id, rampe, 0.05, 2);
  if (kern(id, inZelle, t * 30, breit / 2 + 0.5, kernBei * 30, breit / 2 - 1.5, 4.5)) return true;
  return setze(id, rampe, 0.85 - inZelle / breit * 0.4 - (zufall(x >> 1, t * 15) < 0.2 ? 0.2 : 0), 2);
}

/** Schnitt durch eine Darmzotte: außen der Darminhalt, dann Bürstensaum, Saumzellen und lockeres Gewebe */
function zotte(id: string): Gewebe {
  return (x, y) => {
    const r = Math.min(y, NH - 1 - y) - 5 - 2.5 * Math.sin(x * 0.045);
    if (r < 0) return false;
    if (r < 4) return setze(id, "duenndarm", (x | 0) % 2 ? 0.85 : 0.2, 3);
    if (r < 30) return saeulen(id, "duenndarm", x, (r - 4) / 26, 11, 0.72);
    if (r < 32) return setze(id, "sehne", 0.15, 2);
    zellen(x, y * 1.8, 15);
    if (Z.h < 0.2 && Z.d1 < 3.5) return setze(id, "kern", 0.45, 2);
    return setze(id, "sehne", 0.6 + 0.3 * Z.h - (Z.d2 - Z.d1 < 1.2 ? 0.3 : 0), 1);
  };
}

/** Niere: Harnkanälchen, quer geschnitten; oben der Raum, in dem der Harn gesammelt wird */
function niere(id: string): Gewebe {
  const rohre = [[30, 100], [84, 102], [138, 99], [190, 103]];
  return (x, y) => {
    if (y < MITTE) {
      if (y < 24 + 2 * Math.sin(x * 0.11)) return setze(id, "harnleiter", 0.9 - zufall(x >> 1, y >> 1) * 0.12, 1);
      // Deckzellen (Fußzellen), die dem Haargefäß aufsitzen
      if (kern(id, x % 34, y, 17, 38, 7, 4)) return true;
      zellen(x, y, 12);
      return setze(id, "niere", 0.75 - (Z.d2 - Z.d1 < 1.3 ? 0.55 : 0) - (y - 24) * 0.008, 2);
    }
    for (const [mx, my] of rohre) {
      const d = Math.hypot(x - mx, y - my), w = Math.atan2(y - my, x - mx);
      if (d > 25) continue;
      if (d < 8) return setze(id, "harnleiter", 0.85 - (my - y) * 0.02, 1);
      const stueck = ((w / (2 * Math.PI)) * 9 + 9) % 1;
      if (d > 23.5 || stueck < 1.2 / d * 1.4) return setze(id, "niere", 0.02, 2);
      if (Math.hypot(stueck - 0.55, (d - 16) / 8) < 0.33) return setze(id, "kern", 0.4, 3);
      return setze(id, "niere", 0.45 + 0.4 * licht((x - mx) / 30, (y - my) / 30, 0.8) - (d < 11 && (x + y) % 2 < 1 ? 0.3 : 0), 2);
    }
    return setze(id, "sehne", 0.3 + 0.2 * zufall(x >> 1, y >> 1), 1);
  };
}

/** Harnblase: innen der Harn, die Schleimhaut mit großen Deckzellen, darunter glatte Muskelzellen */
function blase(id: string): Gewebe {
  const spindeln: { sp: ReturnType<typeof band>; x: number; y: number }[] = [];
  for (const [zeile, y] of [41, 80, 89, 98, 107, 116].entries()) for (let x = (zeile % 2) * 27 - 20; x < NB + 30; x += 54) {
    spindeln.push({ x, y, sp: band([[x - 30, y + 1, 0.5], [x - 14, y, 3.5], [x, y - 0.5, 5], [x + 14, y, 3.5], [x + 30, y - 1, 0.5]]) });
  }
  return (x, y) => {
    const falte = 2.5 * Math.sin(x * 0.07);
    if (y < 9 + falte) return setze(id, "harnleiter", 0.9 - zufall(x >> 1, y >> 1) * 0.12, 1);
    if (y < 36 + falte * 0.6) {
      // oben breite Schirmzellen, darunter kleinere in Schichten
      const oben = y < 19 + falte;
      zellen(x * (oben ? 0.55 : 1), y, oben ? 11 : 9);
      if (Z.d2 - Z.d1 < 1.1) return setze(id, "blase", 0.08, 2);
      if (Z.d1 < 2.6) return setze(id, "kern", 0.45, 3);
      return setze(id, "blase", (oben ? 0.85 : 0.6) + 0.2 * Z.h - Z.dy * 0.02, 2);
    }
    for (const z of spindeln) if (z.sp(x, y)) {
      const v = T.v;
      if (kern(id, x, y, z.x, z.y, 7, 1.8)) return true;
      return setze(id, "muskel", 0.35 + 0.45 * licht(0, v * 0.8, Math.sqrt(1 - v * v * 0.6)) + (zufall(x >> 3, y) < 0.3 ? 0.14 : 0), 2);
    }
    return setze(id, "sehne", 0.3 + 0.2 * zufall(x >> 1, y >> 1), 1);
  };
}

const GEWEBE: Record<Art, (id: string) => Gewebe> = { muskel, herz, gehirn, leber, duenndarm: zotte, niere, blase };

/** Das stehende Bild: Gewebe und das leere Haargefäß */
export function zeichneNahbild(art: Art): PixelBild {
  const m = new Maler(NB, NH, 1, 0, 0), gewebe = GEWEBE[art](ORGAN[art]);
  const kerne = [[28, -1], [96, 1], [170, -1], [62, 1]];
  m.male((x, y) => {
    const d = y - MITTE - 1.2 * Math.sin(x * 0.05), a = Math.abs(d);
    if (a < WEIT) return setze("vas-capillare", "fett", 0.78 - (d + WEIT) * 0.01 - (a > WEIT - 2 ? 0.14 : 0), 1);
    for (const [kx, seite] of kerne) if (kern("vas-capillare", x, d, kx, seite * (WEIT + 2), 8, 2.6)) return true;
    if (a < WEIT + 3) return setze("vas-capillare", "druese", d < 0 ? 0.75 : 0.5, 5);
    return gewebe(x, y);
  });
  return m.fertig();
}

type Form = "rund" | "quadrat" | "raute" | "kreuz";
const FORMEN: Record<Form, (dx: number, dy: number) => boolean> = {
  rund: (dx, dy) => dx * dx + dy * dy <= 5,
  quadrat: (dx, dy) => Math.max(Math.abs(dx), Math.abs(dy)) <= 1,
  raute: (dx, dy) => Math.abs(dx) * 1.5 + Math.abs(dy) <= 3,
  kreuz: (dx, dy) => Math.abs(dx) === Math.abs(dy) && Math.abs(dx) <= 2,
};
/** Die Teilchen, ihre Form und Farbe; so stehen sie auch in der Legende. */
export const TEILCHEN = {
  o2: { form: "rund", rampe: "arterie", stufe: 3, text: "Sauerstoff (O₂): rote runde Punkte" },
  co2: { form: "quadrat", rampe: "vene", stufe: 3, text: "Kohlenstoffdioxid (CO₂): blaue Quadrate" },
  naehr: { form: "raute", rampe: "nerv", stufe: 4, text: "Nährstoffe: gelbe Rauten" },
  harn: { form: "kreuz", rampe: "galle", stufe: 2, text: "Harnstoff: grüne Kreuze" },
} as const satisfies Record<string, { form: Form; rampe: Rampenname; stufe: number; text: string }>;
type Teilchen = keyof typeof TEILCHEN;
export const teilchenIn = (art: Art): Teilchen[] =>
  ["o2", "co2", ...(art === "duenndarm" ? ["naehr" as const] : art === "niere" ? ["harn" as const] : [])];

/** Wie viel Sauerstoff ein Blutkörperchen an der Stelle x noch trägt (1 voll, 0 abgegeben) */
export const ladung = (x: number) => klemme(1 - (x - 40) / 120);

/** Wo Teilchen Nummer `n` einer Sorte nach `t` Sekunden ist; `p` läuft 0…1 auf seinem Weg. */
function weg(sorte: Teilchen, n: number, t: number): [number, number] {
  const p = (t * 0.45 + zufall(n, sorte.length)) % 1, seite = n % 2 ? 1 : -1;
  const x = 42 + ((n * 37) % 128) + 7 * (zufall(n, 3) - 0.5);
  const weit = 28 + 18 * zufall(n, 5);
  if (sorte === "o2") return [x + p * 8, MITTE + seite * (6 + p * weit)];
  if (sorte === "co2") return [x + 14 + p * 8, MITTE + seite * (6 + (1 - p) * weit)];
  if (sorte === "naehr") return [x + p * 10, 3 + p * (MITTE - 3)];
  return [x + p * 6, MITTE - p * (MITTE - 8)];
}

/** Stehendes Bild plus Blutkörperchen und Teilchen nach `t` Sekunden */
export function mitLeben(bild: PixelBild, art: Art, t: number): PixelBild {
  const farben = bild.farben.slice();
  const setzePunkt = (x: number, y: number, rampe: Rampenname, stufe: number) => {
    if (x >= 0 && y >= 0 && x < NB && y < NH) tupfe(farben, y * NB + x, rampe, stufe);
  };
  // Eine Kette von Zellen, jede wie ein Fingerhut vorwärts gewölbt, weil es so eng ist
  for (let n = 0; n < 5; n++) {
    const cx = Math.round(((t * 16 + n * 48) % 240) - 20), cy = Math.round(MITTE + 1.2 * Math.sin(cx * 0.05));
    const voll = ladung(cx);
    for (let dy = -10; dy <= 10; dy++) for (let dx = -14; dx <= 14; dx++) {
      const ex = dx + (dy * dy) / 22 - 2, q = (ex / 11) ** 2 + (dy / 10) ** 2;
      if (q > 1) continue;
      const hell = (((dx & 1) * 2 + (dy & 1) * 3) % 4) / 4 < voll;
      const delle = ((ex + 2) / 5) ** 2 + (dy / 5) ** 2 < 1;
      const stufe = q > 0.74 ? 0 : (hell ? 3 : 1) + (delle ? -1 : 0) + (dx + dy < -8 ? 1 : 0);
      setzePunkt(cx + dx, cy + dy, "arterie", Math.max(0, stufe));
    }
  }
  for (const sorte of teilchenIn(art)) {
    const { form, rampe, stufe } = TEILCHEN[sorte];
    for (let n = 0; n < (sorte === "o2" || sorte === "co2" ? 12 : 9); n++) {
      const [x, y] = weg(sorte, n, t).map(Math.round);
      // erst der dunkle Rand, dann das Teilchen: So sieht man es auf jedem Gewebe.
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        const drin = FORMEN[form](dx, dy);
        const rand = !drin && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => FORMEN[form](dx + a, dy + b));
        if (drin) setzePunkt(x + dx, y + dy, rampe, dx + dy < 0 ? stufe + 1 : stufe);
        // heller Rand, nur um die gelben Rauten ein dunkler: Die gehen durch helle Zellen.
        else if (rand) setzePunkt(x + dx, y + dy, sorte === "naehr" ? "kern" : "mark", sorte === "naehr" ? 0 : 5);
      }
    }
  }
  return { ...bild, farben };
}
