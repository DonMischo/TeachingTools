/** Rechnung zum Blatt »Atmen«: Atemzug, Volumen, Druck. Durchschnittswerte, vereinfacht. */

export type Art = "ruhe" | "tief" | "sprint";
export type Weise = "beide" | "zwerchfell" | "rippen";

/** `tief`/`hoch`: Lage von Zwerchfell und Rippen im Bild (0 ganz ausgeatmet, 1 ganz eingeatmet). */
export const ARTEN = {
  ruhe: { name: "In Ruhe", zuege: 12, liter: 0.5, ab: 2.4, tief: 0.25, hoch: 0.65 },
  tief: { name: "Tief", zuege: 6, liter: 2.5, ab: 1.6, tief: 0.05, hoch: 1 },
  sprint: { name: "Nach dem Sprint", zuege: 35, liter: 2, ab: 2, tief: 0.15, hoch: 0.95 },
} as const;

/** Wie viel Luft ein Weg allein ungefähr schafft (grob: Das Zwerchfell leistet den größeren Teil). */
export const WEISEN = {
  beide: { name: "Mit Zwerchfell und Rippen", anteil: 1 },
  zwerchfell: { name: "Nur Zwerchfell (Bauchatmung)", anteil: 0.7 },
  rippen: { name: "Nur Rippen (Brustatmung)", anteil: 0.4 },
} as const;

/** Luft, die auch nach kräftigem Ausatmen in der Lunge bleibt. */
export const RESTLUFT = 1.2;
/** Anteil des Atemzugs, in dem eingeatmet wird. */
export const EINATMEN = 0.4;
/** Widerstand der Atemwege: hPa je Liter und Sekunde. */
const WIDERSTAND = 4;

export const dauer = (art: Art) => 60 / ARTEN[art].zuege;
const anteil = (t: number, art: Art) => (((t / dauer(art)) % 1) + 1) % 1;

/** Füllung des Zuges 0 … 1: am Umkehrpunkt steht die Luft. */
export function zug(t: number, art: Art): number {
  const p = anteil(t, art);
  return p < EINATMEN ? (1 - Math.cos(Math.PI * p / EINATMEN)) / 2 : (1 + Math.cos(Math.PI * (p - EINATMEN) / (1 - EINATMEN))) / 2;
}

/** Änderung des Volumens in Litern je Sekunde; positiv = Luft strömt ein. */
export function fluss(t: number, art: Art): number {
  const p = anteil(t, art), ein = p < EINATMEN;
  const teil = ein ? EINATMEN : 1 - EINATMEN, q = ein ? p / teil : (p - EINATMEN) / teil;
  return (ein ? 1 : -1) * ARTEN[art].liter * (Math.PI / 2) * Math.sin(Math.PI * q) / (teil * dauer(art));
}

export const volumen = (t: number, art: Art, weise: Weise = "beide") => ARTEN[art].ab + WEISEN[weise].anteil * ARTEN[art].liter * zug(t, art);
/** Druck in der Lunge gegenüber außen in hPa. */
export const druck = (t: number, art: Art, weise: Weise = "beide") => -WIDERSTAND * WEISEN[weise].anteil * fluss(t, art);
export const jeMinute = (art: Art, weise: Weise = "beide") => ARTEN[art].zuege * ARTEN[art].liter * WEISEN[weise].anteil;

/** Lage im Bild zur Zeit `t`. */
export const lage = (t: number, art: Art) => ARTEN[art].tief + (ARTEN[art].hoch - ARTEN[art].tief) * zug(t, art);
/** Volumen, wenn man das Zwerchfell mit der Hand bewegt. */
export const handVolumen = (v: number, weise: Weise = "beide") => RESTLUFT + 4 * WEISEN[weise].anteil * v;

/** Was sich bewegt: Zwerchfell `z` und Rippen `r`, je 0 … 1. */
export const bewegung = (v: number, weise: Weise) => ({ z: weise === "rippen" ? 0.3 : v, r: weise === "zwerchfell" ? 0.3 : v });

export type Stroemung = "ein" | "aus" | "still";
export const stroemung = (hPa: number): Stroemung => (hPa < -0.05 ? "ein" : hPa > 0.05 ? "aus" : "still");
