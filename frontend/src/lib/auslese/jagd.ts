/** »Tarnung«, Jagd: eine Folge stehender Ausschnitte, und was ein Tipp darin bewirkt. */
import { JAGD, spannweite } from "./werte";
import type { Zufall } from "./zucht";

export interface Buehne { breite: number; hoehe: number }
/** x, y als Anteil 0..1 der Bühne; winkel in Radiant */
export interface Platz { falter: number; x: number; y: number; winkel: number }
/** lage 0..1: welcher Teil des langen Rindenstreifens */
export interface Ausschnitt { lage: number; plaetze: Platz[] }

/** Rand als Anteil der Spannweite, damit auch ein gedrehter Falter ganz zu sehen ist */
const RAND = 0.62;
const VERSUCHE = 24;
/** Ab diesem Abstand (in mittleren Spannweiten) genügt ein Platz: so bleibt die Anordnung zufällig */
const LUFT = 2.2;
const NEIGUNG = 0.9;
const SPRUNG_LAGE = 0.25;

const mass = (b: Buehne) => Math.sqrt(b.breite * b.hoehe);
const weite = (groesse: number, b: Buehne) => spannweite(groesse) * mass(b);
const abstand = (p: Platz, x: number, y: number, b: Buehne) =>
  Math.hypot(p.x * b.breite - x, p.y * b.hoehe - y);

function setze(falter: number[], groessen: number[], buehne: Buehne, z: Zufall): Platz[] {
  const plaetze: Platz[] = [];
  for (const f of falter) {
    const w = weite(groessen[f], buehne);
    const rand = RAND * w;
    let bester = { x: 0, y: 0, luft: -1 };
    for (let v = 0; v < VERSUCHE && bester.luft < LUFT; v++) {
      const x = rand + z() * (buehne.breite - 2 * rand);
      const y = rand + z() * (buehne.hoehe - 2 * rand);
      // Abstand zum engsten Nachbarn, gemessen in der mittleren Spannweite des Paars
      const luft = Math.min(Infinity, ...plaetze.map(p =>
        abstand(p, x, y, buehne) / ((w + weite(groessen[p.falter], buehne)) / 2)));
      if (luft > bester.luft) bester = { x, y, luft };
    }
    plaetze.push({ falter: f, x: bester.x / buehne.breite, y: bester.y / buehne.hoehe, winkel: (2 * z() - 1) * NEIGUNG });
  }
  return plaetze;
}

export function jagdplan(groessen: number[], blicke: number, buehne: Buehne, z: Zufall): Ausschnitt[] {
  const plan: Ausschnitt[] = [];
  for (let runde = 0; runde < blicke; runde++) {
    const reihe = groessen.map((_, i) => i);
    for (let i = reihe.length - 1; i > 0; i--) {
      const j = Math.floor(z() * (i + 1));
      [reihe[i], reihe[j]] = [reihe[j], reihe[i]];
    }
    for (let i = 0; i < reihe.length; i += JAGD.jeAusschnitt) {
      const vorige = plan.at(-1)?.lage;
      let lage = z();
      while (vorige !== undefined && Math.abs(lage - vorige) < SPRUNG_LAGE) lage = z();
      plan.push({ lage, plaetze: setze(reihe.slice(i, i + JAGD.jeAusschnitt), groessen, buehne, z) });
    }
  }
  return plan;
}

export interface Jagd {
  plan: Ausschnitt[];
  nr: number;
  erwischt: number[];
  funde: number[];
  fehlzeiten: number[];
  gesperrtBis: number;
}

export function neueJagd(plan: Ausschnitt[], falter: number): Jagd {
  return { plan, nr: 0, erwischt: [], funde: Array<number>(falter).fill(0), fehlzeiten: [], gesperrtBis: 0 };
}

export type Tipp = "treffer" | "daneben" | "gesperrt";

/** px, py und minRadius in Bühneneinheiten, t in Millisekunden. */
export function tippe(
  j: Jagd, px: number, py: number, t: number, groessen: number[], buehne: Buehne, minRadius: number,
): { jagd: Jagd; ergebnis: Tipp; falter?: number } {
  if (t < j.gesperrtBis) return { jagd: j, ergebnis: "gesperrt" };
  let treffer: { falter: number; d: number } | undefined;
  for (const p of j.plan[j.nr].plaetze) {
    if (j.erwischt.includes(p.falter)) continue;
    // Jeder Falter hat seinen eigenen Radius; unter den erreichbaren gewinnt der nächste.
    const d = abstand(p, px, py, buehne);
    const radius = Math.max(JAGD.trefferRadius * weite(groessen[p.falter], buehne), minRadius);
    if (d <= radius && (!treffer || d < treffer.d)) treffer = { falter: p.falter, d };
  }
  if (treffer) {
    const { falter } = treffer;
    const funde = j.funde.map((n, i) => (i === falter ? n + 1 : n));
    return { jagd: { ...j, funde, erwischt: [...j.erwischt, falter], fehlzeiten: [] }, ergebnis: "treffer", falter };
  }
  const fehlzeiten = [...j.fehlzeiten.filter(f => t - f < JAGD.fehlgriffMs), t];
  const sperre = fehlzeiten.length >= JAGD.fehlgriffe;
  return {
    jagd: { ...j, fehlzeiten: sperre ? [] : fehlzeiten, gesperrtBis: sperre ? t + JAGD.sperreMs : j.gesperrtBis },
    ergebnis: "daneben",
  };
}

export const alleErwischt = (j: Jagd) => j.plan[j.nr].plaetze.every(p => j.erwischt.includes(p.falter));
export const weiter = (j: Jagd): Jagd => ({ ...j, nr: j.nr + 1, erwischt: [] });
export const vorbei = (j: Jagd) => j.nr >= j.plan.length;
