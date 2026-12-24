/** Rechnen am Ellenbogen und am Knie: Ansätze, Muskellängen, Hebel und Kraft. Maße in mm ab der Gelenkachse, wie in knochen.ts. */
import type { Punkt } from "../auge/formen";
import { schienbein, stelle, type Stellung } from "./knochen";

const abstand = (a: Punkt, b: Punkt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// --- Ellenbogen -------------------------------------------------------------

/** Der Unterarm dreht beim Beugen nach vorn. */
export const unterarm = (grad: number): Stellung => ({ grad: -grad });

/** Zugpunkt des Bizeps vorn am Oberarmknochen (beide Köpfe als eine Linie) und sein Ansatz an der Speiche. */
export const BIZEPS_ZUG: Punkt = [10, -230];
const BIZEPS_ANSATZ: Punkt = [12, 40];
export const bizepsAnsatz = (grad: number) => stelle(unterarm(grad), ...BIZEPS_ANSATZ);
/** Gelenkhöcker über der Pfanne: Dort beginnt der lange Kopf. */
export const SCHULTER: Punkt = [-13, -286];
export const bizepsLaenge = (grad: number) => abstand(SCHULTER, BIZEPS_ZUG) + abstand(BIZEPS_ZUG, bizepsAnsatz(grad));

/** Abstand der Achse von der Zuglinie. Gestreckt liegt die Sehne auf dem Knochen, darum mindestens 20 mm. */
export function bizepsHebel(grad: number): number {
  const a = BIZEPS_ZUG, b = bizepsAnsatz(grad);
  return Math.max(20, Math.abs(a[0] * b[1] - a[1] * b[0]) / abstand(a, b));
}

/** Kraft in N, die der Bizeps allein zum Halten braucht: Unterarm und Hand 2,5 kg bei 16 cm, Kugel bei 38 cm. */
export const bizepsKraft = (kugelKg: number, grad: number) =>
  (9.81 * (2.5 * 160 + kugelKg * 380) * Math.sin(grad * Math.PI / 180)) / bizepsHebel(grad);

/** Ursprung des Trizeps unter der Pfanne. */
export const TRIZEPS_URSPRUNG: Punkt = [-18, -262];
/** Ab hier läuft die Sehne hinten um das Gelenk. */
const HINTEN: Punkt = [-26, -62];
const HAKEN: Punkt = [-21, -2];
const RADIUS = 22;

/** Weg des Trizeps vom Ursprung bis zum Ellenhaken; gebeugt legt sich die Sehne außen um das Gelenk. */
export function trizepsWeg(grad: number): Punkt[] {
  const ende = stelle(unterarm(grad), ...HAKEN);
  // Winkel im Bild: 180° = hinten, 90° = unten.
  const vonHier = Math.atan2(HINTEN[1], HINTEN[0]) + 2 * Math.PI;
  const beruehrt = vonHier - Math.acos(RADIUS / Math.hypot(...HINTEN));
  // gestreckt liegt der Haken etwas über der Waagerechten: ohne Sprung von 180° auf −180° weiterzählen
  const bis = (Math.atan2(ende[1], ende[0]) + 2 * Math.PI) % (2 * Math.PI);
  const bogen: Punkt[] = [];
  if (bis < beruehrt) {
    const n = Math.ceil((beruehrt - bis) / 0.25);
    for (let i = 0; i < n; i++) {
      const w = beruehrt - ((beruehrt - bis) * i) / n;
      bogen.push([RADIUS * Math.cos(w), RADIUS * Math.sin(w)]);
    }
  }
  return [TRIZEPS_URSPRUNG, HINTEN, ...bogen, ende];
}

export const wegLaenge = (p: Punkt[]) => p.slice(1).reduce((s, q, i) => s + abstand(p[i], q), 0);
export const trizepsLaenge = (grad: number) => wegLaenge(trizepsWeg(grad));

// --- Knie -------------------------------------------------------------------

/** Kniescheibenband: Ansatz am Schienbeinhöcker und unterer Pol der Kniescheibe (in deren Einzelbild). */
export const HOECKER: Punkt = [32.4, 66.4];
export const POL: Punkt = [35.2, 30.5];

/** Kreuzbänder: unten am Schienbein, oben in der Grube zwischen den Rollhügeln (so, dass sich die Länge wenig ändert). */
export const KREUZBAND = {
  vorn: { schienbein: [20, 21] as Punkt, schenkel: [1, -3] as Punkt },
  hinten: { schienbein: [-12, 31] as Punkt, schenkel: [7, 1] as Punkt },
};
export const kreuzbandLaenge = (welches: keyof typeof KREUZBAND, grad: number) =>
  abstand(KREUZBAND[welches].schenkel, stelle(schienbein(grad), ...KREUZBAND[welches].schienbein));

/** So weit (mm) rutscht das Schienbein ohne vorderes Kreuzband nach vorn: leicht gebeugt am weitesten (Modell). */
export const rutsch = (grad: number) => 10 * Math.max(0, Math.min(1, grad / 20, 1 - (grad - 30) / 120));

/** Lage des Schienbeins; ohne vorderes Kreuzband nach vorn verschoben (in seiner eigenen Richtung). */
export function schienbeinLage(grad: number, ohneBand = false): Stellung {
  const s = schienbein(grad);
  if (!ohneBand) return s;
  const r = rutsch(grad), w = grad * Math.PI / 180;
  return { grad, du: s.du! + r * Math.cos(w), dv: s.dv! + r * Math.sin(w) };
}
