/**
 * Die ausgerollte Hörschnecke: links der Steigbügel im ovalen Fenster, darunter das runde Fenster,
 * in der Mitte die Basilarmembran, rechts das Schneckenloch. Der ruhende Grund wird einmal gemalt,
 * je Bild kommen nur Membran, Fußplatte und rundes Fenster dazu.
 * Außerdem Knochen- und Flüssigkeitsmuster, die auch das Corti-Bild nutzt.
 */
import { flaeche, klemme, Maler, setze, straehnen, T, zellen, Z } from "../auge/formen";
import { tupfe, type Rampenname } from "../stil";
import type { PixelBild } from "../typen";

/** Schwammknochen in Bildpunkten: dichte Rinde am Rand (`rand` = Abstand dorthin), innen Poren. */
export function knochen(teil: string, x: number, y: number, rand = 99): boolean {
  const korn = straehnen(x + 0.4 * y, y, 2, 3, 31);
  if (rand < 4) return setze(teil, "knochen", 0.72 + 0.12 * korn, 4);
  zellen(x * 0.65 + 2.5 * Math.sin(y * 0.3 + x * 0.1), y + 2 * Math.sin(x * 0.25), 6);
  const pore = Z.h < 0.8 ? 1 + 2.2 * ((Z.h * 7.3) % 1) : 0;
  if (Z.d1 < pore) return setze(teil, "knochen", Z.dx + Z.dy > 0.3 ? 0.36 : 0.14, 4);
  return setze(teil, "knochen", (Z.d2 - Z.d1 < 1 ? 0.76 : 0.6) + 0.1 * korn, 4);
}

/** Klare Flüssigkeit mit weichem Schimmer. */
export function fluessig(teil: string, x: number, y: number, hell: number, stoff: Rampenname = "kammerwasser"): boolean {
  const schimmer = 0.07 * Math.sin((x - y) * 0.09 + 2 * Math.sin((x + y) * 0.031)) + 0.09 * straehnen(x + y, x - y, 4, 16, 21);
  return setze(teil, stoff, hell - 0.0007 * (x + y) + 0.12 + schimmer, 1);
}

const B = 320, H = 160, MITTE = 80, VON = 28, BIS = 284;
export const xAusOrt = (s: number) => VON + s * (BIS - VON);
export const ortAusX = (x: number) => (x - VON) / (BIS - VON);
const dicke = (s: number) => 3 + 8 * klemme(s);

const LUMEN: number[][] = [[26, 24], [80, 27], [170, 39], [250, 51], [290, 56], [303, 68], [305, 80], [303, 92], [290, 104], [250, 109], [170, 121], [80, 133], [26, 136]];
const HUELLE: number[][] = [[14, 8], [80, 11], [170, 23], [250, 35], [290, 39], [304, 45], [314, 56], [318, 68], [319, 80], [318, 92], [314, 104], [304, 115], [290, 121], [250, 125], [170, 137], [80, 149], [14, 152]];

/** Ruhender Grund ohne die bewegten Teile. */
function male(bewegt: boolean): PixelBild {
  const m = new Maler(B, H, 1, 0, 0);
  const lumen = flaeche(LUMEN, false), huelle = flaeche(HUELLE, false);
  m.male((x, y) => {
    if (bewegt) {
      const s = ortAusX(x);
      if (s >= 0 && s <= 1 && Math.abs(y - MITTE) < dicke(s) / 2) return setze("lamina-basilaris", "knochen", 0.6, 3);
      // Steigbügel: Fußplatte, zwei Schenkel, Köpfchen
      if (x >= 19 && x < 25 && y > 39 && y < 65) return setze("stapes", "knochen", 0.75 - (x - 19) * 0.08, 5);
      if (x >= 5 && x < 19) {
        const schenkel = 12 * Math.sqrt(klemme((x - 6) / 13));
        if (Math.abs(Math.abs(y - 52) - schenkel) < 2.2) return setze("stapes", "knochen", y < 52 ? 0.85 : 0.45, 5);
      }
      if (Math.hypot(x - 6, y - 52) < 4) return setze("stapes", "knochen", 0.65 + (52 - y) * 0.05, 5);
      if (x >= 20 && x < 25 && y > 95 && y < 121) return setze("fenestra-cochleae", "bindehaut", 0.7 - (x - 20) * 0.1, 3);
    }
    if (lumen(x, y)) {
      if (x < 25 && y > 38 && y < 66) return fluessig("fenestra-vestibuli", x, y, 0.5);
      // zum Rand hin etwas dunkler, so wirkt der Gang rund
      const tief = 0.22 * klemme(1 - T.rand / 9);
      // am Schneckenloch geht der Farbton der oberen Treppe weich in den der unteren über
      if (x >= BIS) return fluessig("helicotrema", x, y, 0.64 - 0.18 * klemme((y - 73) / 14) - tief);
      return fluessig(y < MITTE ? "scala-vestibuli" : "scala-tympani", x, y, (y < MITTE ? 0.64 : 0.46) - tief);
    }
    // Fensternischen in der Knochenwand links
    if (x >= 14 && x <= 27 && y > 38 && y < 66) return fluessig("fenestra-vestibuli", x, y, 0.3);
    if (x >= 14 && x <= 27 && y > 94 && y < 122) return setze("fenestra-cochleae", "bindehaut", y < 97 || y > 118 ? 0.2 : 0.05, 2);
    if (huelle(x, y)) return knochen("os-temporale", x, y, T.rand);
    return false;
  });
  return m.fertig();
}

type Grund = { bild: PixelBild; membran: number; platte: number; fenster: number };
let grund: Grund | null = null;
function ruhe(): Grund {
  if (grund) return grund;
  const mit = male(true), ohne = male(false);
  // Wo die Gänge und das Schneckenloch nur aneinanderstoßen, bleibt kein Umriss stehen
  const wie = (x: number, y: number, qx: number, qy: number) => ohne.farben.copyWithin((y * B + x) * 4, (qy * B + qx) * 4, (qy * B + qx) * 4 + 4);
  for (let x = VON - 1; x < BIS + 2; x++) for (let y = MITTE - 2; y <= MITTE + 1; y++) wie(x, y, x, y < MITTE ? y - 4 : y + 4);
  for (let x = BIS - 2; x <= BIS + 2; x++) for (let y = 54; y < 107; y++) wie(x, y, x < BIS ? x - 4 : x + 4, y);
  // der Grund bekommt die Nummern des vollständigen Bildes
  const nr = (teil: string) => mit.teile.findIndex(t => t.teil === teil) + 1;
  const ids = ohne.ids.map(n => (n ? nr(ohne.teile[n - 1].teil) : 0));
  return (grund = {
    bild: { ...ohne, ids, teile: mit.teile },
    membran: nr("lamina-basilaris"), platte: nr("stapes"), fenster: nr("fenestra-cochleae"),
  });
}

/** Wert eines beliebig langen Felds an der Stelle s (0 … 1). */
function bei(feld: ArrayLike<number>, s: number): number {
  const n = feld.length;
  if (!n) return 0;
  const p = klemme(s) * (n - 1), i = Math.floor(p);
  return feld[i] + ((feld[Math.min(n - 1, i + 1)] ?? 0) - feld[i]) * (p - i);
}

export function zeichneAusgerollt({ welle, huelle }: { welle: ArrayLike<number>; huelle?: ArrayLike<number> }): PixelBild {
  const g = ruhe();
  const ids = g.bild.ids.slice(), farben = g.bild.farben.slice();
  const punkt = (x: number, y: number, nr: number, stoff: Rampenname, stufe: number) => {
    const i = y * B + x;
    ids[i] = nr;
    tupfe(farben, i, stoff, stufe);
  };

  // Fußplatte und rundes Fenster: gegenläufig mit dem Wert am Eingang
  const hub = Math.round(klemme(bei(welle, 0), -1, 1) * 4);
  for (let y = 36; y < 68; y++) for (let x = 0; x < 26; x++) {
    let stufe = -1;
    if (x >= 19 && x < 25 && y > 39 && y < 65) stufe = x === 19 || x === 24 || y === 40 || y === 64 ? 0 : 5 - Math.floor((x - 19) / 2);
    else if (x >= 3 && x < 19) {
      const d = x < 6 ? 99 : Math.abs(Math.abs(y + 0.5 - 52) - 12 * Math.sqrt(klemme((x - 6) / 13)));
      const kopf = Math.hypot(x + 0.5 - 7, y + 0.5 - 52);
      if (d < 2.4 || kopf < 4.5) stufe = (d < 2.4 && d > 1.3) || (kopf >= 3.3 && d >= 2.4) ? 0 : y < 52 ? 4 : 2;
    }
    if (stufe >= 0) punkt(Math.max(0, x - hub), y, g.platte, "knochen", stufe);
  }
  for (let y = 95; y < 121; y++) {
    const bauch = Math.round(hub * Math.sin(((y - 94.5) / 26) * Math.PI));
    for (let k = 0; k < 5; k++) punkt(20 + bauch + k, y, g.fenster, "bindehaut", k === 0 || k === 4 ? 0 : 5 - k);
  }

  // Basilarmembran: je Spalte, mit Querfasern, die nach hinten länger werden
  let altO = -1, altU = -1;
  for (let x = VON; x < BIS; x++) {
    const s = ortAusX(x + 0.5), d = dicke(s);
    const cy = MITTE - klemme(bei(welle, s), -1, 1) * 16;
    let o = Math.round(cy - d / 2);
    let u = Math.round(cy + d / 2) - 1;
    const o0 = o, u0 = u;
    if (altO >= 0) { o = Math.min(o, altU); u = Math.max(u, altO); }   // keine Lücken in steilen Stücken
    altO = o0; altU = u0;
    // die Gänge enden an der Membran, auch wenn sie ausgelenkt ist
    for (let y = Math.min(o, MITTE); y <= Math.max(u, MITTE - 1); y++) {
      const soll = y < o ? "scala-vestibuli" : y > u ? "scala-tympani" : "";
      const i = y * B + x;
      if (!soll || (y < MITTE) === (y < o)) continue;
      const q = i + (soll === "scala-tympani" ? 18 : -18) * B;
      ids[i] = g.bild.ids[q];
      farben.set(g.bild.farben.subarray(q * 4, q * 4 + 4), i * 4);
    }
    const warm = huelle !== undefined && bei(huelle, s) > 0.5;
    const stoff: Rampenname = warm ? "netzhaut" : "knochen";
    const faser = x % 3 === 0;
    for (let y = o; y <= u; y++) {
      const stufe = y === o || y === u ? 0 : faser ? 2 : y === o + 1 ? 5 : y === u - 1 ? (warm ? 3 : 2) : 4;
      punkt(x, y, g.membran, stoff, stufe);
    }
  }

  // Hüllkurve als helle Punktlinie, die Nummern bleiben
  if (huelle !== undefined) {
    for (let x = VON; x < BIS; x += 4) {
      const h = klemme(bei(huelle, ortAusX(x + 0.5)));
      for (const v of [-1, 1]) {
        const y = Math.round(MITTE + v * (h * 16 + dicke(ortAusX(x)) / 2 + 2));
        for (const k of [0, 1]) { tupfe(farben, y * B + x + k, "gelberfleck", 4); tupfe(farben, (y + 1) * B + x + k, "gelberfleck", 1); }
      }
    }
  }
  return { breite: B, hoehe: H, ids, teile: g.bild.teile, farben };
}
