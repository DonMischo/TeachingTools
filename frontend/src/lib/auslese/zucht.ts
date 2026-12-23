/** »Tarnung«, Zucht: Genom → Aussehen → Fundchance, und wer Nachwuchs bekommt. Alles aus dem übergebenen Zufall. */
import { FUND, RINDE, SPIEL, type Allel, type Aussehen, type Genom } from "./werte";

export type Zufall = () => number;

const mittel = (zahlen: number[]) => zahlen.reduce((s, x) => s + x, 0) / zahlen.length;

export const aussehen = (g: Genom): Aussehen => {
  const [h1, h2, ton, zeichnung, groesse] = g.additiv;
  return {
    hell: mittel([...h1, ...h2]),
    ton: mittel(ton),
    zeichnung: mittel(zeichnung),
    groesse: mittel(groesse),
    binde: g.muster[0] === "r" && g.muster[1] === "r",
  };
};

/** Chance je Blick: je weiter von der Rinde und je größer, desto höher. */
export function auffaelligkeit(a: Aussehen): number {
  const abstand = FUND.hell * Math.abs(a.hell - RINDE.hell)
    + FUND.ton * Math.abs(a.ton - RINDE.ton)
    + FUND.zeichnung * Math.abs(a.zeichnung - RINDE.zeichnung)
    + (a.binde ? FUND.binde : 0);
  const x = FUND.versatz + FUND.steil * abstand + FUND.groesse * (a.groesse - 0.5);
  return FUND.min + (FUND.max - FUND.min) / (1 + Math.exp(-x));
}

export const fundchance = (pop: Genom[]) => mittel(pop.map(g => auffaelligkeit(aussehen(g))));

function gemischt<T>(liste: T[], z: Zufall): T[] {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(z() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Geschichtet statt frei gewürfelt, damit jedes Spiel mit der ganzen Spanne beginnt. */
export function startpopulation(n: number, z: Zufall): Genom[] {
  const gene = Array.from({ length: 5 }, () =>
    gemischt(Array.from({ length: 2 * n }, (_, i) => (i + z()) / (2 * n)), z));
  const muster = gemischt(Array.from({ length: 2 * n }, (_, i): Allel => (i < n ? "R" : "r")), z);
  return Array.from({ length: n }, (_, i) => ({
    additiv: gene.map((a): [number, number] => [a[2 * i], a[2 * i + 1]]),
    muster: [muster[2 * i], muster[2 * i + 1]],
  }));
}

/**
 * Runde »Alle gleich«: n gleiche, reinerbige Falter. Reinerbig ist wichtig: mit zwei verschiedenen Allelen
 * brächte schon die Neukombination Unterschiede hervor.
 */
export function klone(n: number): Genom[] {
  return Array.from({ length: n }, () => ({
    additiv: Array.from({ length: 5 }, (): [number, number] => [0.5, 0.5]),
    muster: ["R", "R"],
  }));
}

/** Normalverteilt (Box-Muller); 1 - z(), weil z() auch 0 liefern kann. */
const gauss = (z: Zufall) => Math.sqrt(-2 * Math.log(1 - z())) * Math.cos(2 * Math.PI * z());

export function nachkomme(a: Genom, b: Genom, z: Zufall, mutation: number): Genom {
  const eines = <T>(paar: [T, T]) => paar[z() < 0.5 ? 0 : 1];
  const additiv = (x: number) =>
    z() < mutation ? Math.min(1, Math.max(0, x + SPIEL.sprung * gauss(z))) : x;
  // Die Hälfte der Mustermutationen würfelt dasselbe Allel und ändert nichts.
  const muster = (x: Allel): Allel => (z() < mutation ? (z() < 0.5 ? "R" : "r") : x);
  return {
    additiv: a.additiv.map((paar, i): [number, number] => [additiv(eines(paar)), additiv(eines(b.additiv[i]))]),
    muster: [muster(eines(a.muster)), muster(eines(b.muster))],
  };
}

export function naechsteGeneration(eltern: Genom[], n: number, z: Zufall, mutation: number): Genom[] {
  return Array.from({ length: n }, () => {
    const i = Math.floor(z() * eltern.length);
    let j = Math.floor(z() * (eltern.length - 1));
    if (j >= i) j++;
    return nachkomme(eltern[i], eltern[j], z, mutation);
  });
}

/** Die seltener gefundene Hälfte; bei Gleichstand entscheidet das Los. */
export function amSeltenstenGefunden(pop: Genom[], funde: number[], z: Zufall): Genom[] {
  return pop
    .map((g, i) => ({ g, funde: funde[i], los: z() }))
    .sort((a, b) => a.funde - b.funde || a.los - b.los)
    .slice(0, Math.floor(pop.length / 2))
    .map(x => x.g);
}

/** Kontrollgruppe: die Hälfte nach Los. */
export function ausgelost(pop: Genom[], z: Zufall): Genom[] {
  return gemischt(pop, z).slice(0, Math.floor(pop.length / 2));
}
