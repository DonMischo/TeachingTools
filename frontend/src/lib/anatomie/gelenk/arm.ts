/** Zeichnet den rechten Arm von der Seite: Knochenbilder, darüber Bizeps, Armbeuger, Trizeps und eine Kugel in der Hand. */
import { band, Maler, setze, straehnen, T, type Punkt } from "../auge/formen";
import { rundung } from "../ohr/formenOhr";
import { tupfe, type Rampenname } from "../stil";
import type { PixelBild } from "../typen";
import { K, probe, stelle, type Knochenbilder } from "./knochen";
import { bizepsAnsatz, BIZEPS_ZUG, SCHULTER, TRIZEPS_URSPRUNG, trizepsWeg, unterarm, wegLaenge } from "./mechanik";

export type Zieht = "beuger" | "strecker";

const MASS = { breite: 280, hoehe: 350, ppm: 0.43, x: 82, y: 176 };

type Lage = (x: number, y: number) => boolean;
type Schicht = { teil: string; stoff: Rampenname; lage: Lage; heller: number; z: number };

const weg = (a: Punkt, b: Punkt, mm: number): Punkt => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [a[0] + ((b[0] - a[0]) * mm) / l, a[1] + ((b[1] - a[1]) * mm) / l];
};

/** Spindelförmiger Bauch von a nach b; `bogen` wölbt ihn quer zur Zugrichtung (> 0 nach vorn). */
export function bauch(a: Punkt, b: Punkt, halb: number, bogen: number, enden = 4): Lage {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l;
  return band(Array.from({ length: 9 }, (_, i) => {
    const t = i / 8, s = Math.sin(Math.PI * t);
    return [a[0] + (b[0] - a[0]) * t + nx * bogen * s, a[1] + (b[1] - a[1]) * t + ny * bogen * s, enden + (halb - enden) * s ** 0.7];
  }), false);
}

export const sehnenband = (punkte: Punkt[], halb = 3.6): Lage => band(punkte.map(p => [...p, halb]), false);

/** Faserstränge laufen mit der Form; breit genug, dass sie im Bild zu sehen sind. */
export function faerbeMuskel(s: Schicht) {
  if (s.stoff === "sehne") return setze(s.teil, "sehne", 0.2 + 0.7 * rundung() + 0.2 * straehnen(T.s, T.quer, 2.6, 30, 5) + s.heller, s.z);
  const q = T.v * 3.5 + 9, fuge = q - Math.floor(q) < 0.22 ? -0.13 : 0;
  return setze(s.teil, "muskel", 0.1 + 0.66 * rundung() + 0.45 * straehnen(T.s, q, 1, 60, 9) + fuge + s.heller, s.z);
}

/** Bauchlänge gestreckt: daran misst sich die Dicke (gleicher Rauminhalt, halbe Breite ∝ 1/√Länge). */
const BIZEPS_SEHNE = 55, TRIZEPS_SEHNE = 105;
const BIZEPS_A: Punkt = [20, -222];
const bizepsEnde = (grad: number) => weg(bizepsAnsatz(grad), BIZEPS_ZUG, BIZEPS_SEHNE);
export const bizepsBauch = (grad: number) => Math.hypot(...(bizepsEnde(grad).map((w, i) => w - BIZEPS_A[i]) as Punkt));
const trizepsBauch = (grad: number) => wegLaenge(trizepsWeg(grad)) - TRIZEPS_SEHNE;
const dicke = (grund: number, l0: number, l: number) => grund * Math.sqrt(l0 / l);

/** Teilt einen Weg nach `mm`: davor liegt der Bauch, dahinter die Sehne. */
function teile(p: Punkt[], mm: number): [Punkt[], Punkt[]] {
  for (let i = 1; i < p.length; i++) {
    const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    if (mm <= l) { const m = weg(p[i - 1], p[i], mm); return [[...p.slice(0, i), m], [m, ...p.slice(i)]]; }
    mm -= l;
  }
  return [p, [p[p.length - 1]]];
}

function muskeln(grad: number, zieht: Zieht): Schicht[] {
  const beugt = zieht === "beuger" ? 0.1 : -0.04, streckt = zieht === "strecker" ? 0.1 : -0.04;
  const s = (teil: string, stoff: Rampenname, lage: Lage, heller: number, z: number): Schicht => ({ teil, stoff, lage, heller, z });
  const BI = "musculus-biceps-brachii", BR = "musculus-brachialis", TRI = "musculus-triceps-brachii";

  const ansatz = bizepsAnsatz(grad), ende = bizepsEnde(grad);
  const biDick = dicke(20, bizepsBauch(0), bizepsBauch(grad));
  const brAnsatz = stelle(unterarm(grad), 4, 28), brA: Punkt = [3, -148], brEnde = weg(brAnsatz, brA, 20);
  const brLang = Math.hypot(brEnde[0] - brA[0], brEnde[1] - brA[1]);
  const [triBauch, triSehne] = teile(trizepsWeg(grad), trizepsBauch(grad));
  const triEnde = triBauch[triBauch.length - 1];

  return [
    // von vorn nach hinten: Was zuerst kommt, verdeckt das Folgende
    s(BI, "muskel", bauch(BIZEPS_A, weg(ende, ansatz, 6), biDick, 5 + biDick * 0.25), beugt, 5),
    s(BI, "sehne", sehnenband([weg(ende, BIZEPS_A, 14), ende, ansatz]), beugt, 4),
    // langer Kopf über den Oberarmkopf, kurzer Kopf vom Rabenschnabelfortsatz
    s(BI, "sehne", band([[...SCHULTER, 2.8], [3, -297, 2.6], [19, -287, 2.8], [26, -262, 3.4], [24, -236, 4.5], [...BIZEPS_A, 6]]), beugt - 0.14, 4),
    s(BI, "sehne", band([[-24, -277, 2.8], [-6, -256, 3], [8, -238, 4], [...BIZEPS_A, 6]]), beugt - 0.14, 3),
    s(BR, "muskel", bauch(brA, brEnde, dicke(17, 156, brLang), 8), beugt - 0.18, 3),
    s(BR, "sehne", sehnenband([weg(brEnde, brA, 6), brAnsatz]), beugt, 3),
    s(TRI, "muskel", bauch(weg(TRIZEPS_URSPRUNG, [-30, -200], 12), triEnde, dicke(23, trizepsBauch(0), trizepsBauch(grad)), -15, 5), streckt, 4),
    s(TRI, "sehne", sehnenband([weg(triEnde, TRIZEPS_URSPRUNG, 14), ...triSehne], 4.4), streckt, 3),
    s(TRI, "sehne", sehnenband([TRIZEPS_URSPRUNG, weg(TRIZEPS_URSPRUNG, [-30, -200], 20)]), streckt, 3),
  ];
}

export function zeichneArm(knochen: Knochenbilder, grad: number, zieht: Zieht = "beuger"): PixelBild {
  const m = new Maler(MASS.breite, MASS.hoehe, MASS.ppm, MASS.x, MASS.y);
  const oben = probe(knochen["arm-oben"], { grad: 0 }), unten = probe(knochen["arm-unten"], unterarm(grad));
  const schichten = muskeln(grad, zieht);
  m.male((u, v) => {
    for (const s of schichten) if (s.lage(u, v)) return faerbeMuskel(s);
    // Der Ellenhaken liegt vor dem Oberarmknochen; die Rinde ist etwas dunkler als die Sehnen.
    if (unten(u, v)) return setze(K.teil, "knochen", 0.04 + 0.88 * K.hell, 2);
    return oben(u, v) && setze(K.teil, "knochen", 0.04 + 0.88 * K.hell, 1);
  });
  return m.fertig();
}

/** Legt die Kugel in die offene Hand; die Finger bleiben davor. */
export function mitKugel(bild: PixelBild, kg: number, grad: number): PixelBild {
  if (!kg) return bild;
  const r = 24 + 1.6 * kg;
  const [u, v] = stelle(unterarm(grad), 56 + (r + 3) * 0.95, 302 - (r + 3) * 0.3);
  const mx = u * MASS.ppm + MASS.x, my = v * MASS.ppm + MASS.y, pr = r * MASS.ppm;
  const farben = bild.farben.slice();
  for (let j = Math.max(0, Math.floor(my - pr)); j <= Math.min(bild.hoehe - 1, my + pr); j++) {
    for (let i = Math.max(0, Math.floor(mx - pr)); i <= Math.min(bild.breite - 1, mx + pr); i++) {
      const x = (i + 0.5 - mx) / pr, y = (j + 0.5 - my) / pr, q = x * x + y * y;
      if (q > 1 || bild.ids[j * bild.breite + i]) continue;
      const hell = -0.45 * x - 0.55 * y + 0.7 * Math.sqrt(1 - q);
      const glanz = (x + 0.36) ** 2 + (y + 0.42) ** 2 < 0.035;
      tupfe(farben, j * bild.breite + i, "lederhaut", q > (1 - 1.4 / pr) ** 2 ? 0 : glanz ? 5 : hell > 0.72 ? 3 : hell > 0.35 ? 2 : 1);
    }
  }
  return { ...bild, farben };
}
