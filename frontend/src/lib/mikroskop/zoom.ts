/** Der durchgehende Zoom: eine Zahl (Bildbreite in Metern), Ursprung K auf der Schnittkante. */

import foto from "./foto.json";

export interface Sicht { x: number; y: number; b: number }
export type StationId = "baum" | "zweig" | "blatt" | "schnitt" | "gewebe" | "zelle" | "chloroplast";
export interface Station { id: StationId; name: string; b: number; x: number; y: number; knopf: boolean }

/** Bildmitte einer gerenderten Aufnahme in Metern (foto.json aus dem Blender-Skript). */
const mitteVon = (b: number) => {
  const { x, y } = foto.bilder.find(f => f.b === b)!;
  return { x, y };
};

export const STATIONEN: Station[] = [
  { id: "baum", name: "Baum", b: 12, ...mitteVon(12), knopf: true },
  { id: "zweig", name: "Zweig", b: .6, ...mitteVon(0.6), knopf: true },
  { id: "blatt", name: "Blatt", b: .08, ...mitteVon(0.08), knopf: true },
  { id: "schnitt", name: "Schnitt", b: 2.5e-3, x: -420e-6, y: 60e-6, knopf: false },
  { id: "gewebe", name: "Gewebe", b: 250e-6, x: 0, y: 0, knopf: true },
  { id: "zelle", name: "Zelle", b: 72e-6, x: 8e-6, y: -25.5e-6, knopf: true },
  { id: "chloroplast", name: "Chloroplast", b: 6e-6, x: 8.2e-6, y: -41.2e-6, knopf: true },
];

export const B_MAX = 12, B_MIN = 6e-6;

const begrenzt = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));

export function breiteBei(z: number): number {
  return B_MAX * Math.pow(B_MIN / B_MAX, begrenzt(z, 0, 1));
}

export function stelleFuer(b: number): number {
  return Math.log(begrenzt(b, B_MIN, B_MAX) / B_MAX) / Math.log(B_MIN / B_MAX);
}

export function sichtBei(b: number): Sicht {
  const breite = begrenzt(b, B_MIN, B_MAX);
  let i = 0;
  while (i < STATIONEN.length - 2 && breite < STATIONEN[i + 1].b) i++;
  const a = STATIONEN[i], z = STATIONEN[i + 1];
  const t = (a.b - breite) / (a.b - z.b);
  return { x: a.x + (z.x - a.x) * t, y: a.y + (z.y - a.y) * t, b: breite };
}

/** Nächstgelegene Station mit Knopf. */
export function stationBei(b: number): Station {
  const abstand = (s: Station) => Math.abs(Math.log(b / s.b));
  return STATIONEN.filter(s => s.knopf).reduce((best, s) => (abstand(s) < abstand(best) ? s : best));
}

/** Rahmen der Station i+1 im Rahmen der Station i: Mitte und Breite, 0..1. */
export function anker(i: number): { x: number; y: number; b: number } {
  const a = STATIONEN[i], z = STATIONEN[i + 1];
  return { x: .5 + (z.x - a.x) / a.b, y: .5 + (z.y - a.y) / (a.b * 9 / 16), b: z.b / a.b };
}

/** Bis hierher geht der Zoom, solange noch nicht geschnitten ist. */
export const Z_SCHNITT = stelleFuer(STATIONEN[2].b);

export function laenge(m: number): string {
  const rund = Number(m.toPrecision(2));
  const einheiten: [number, string][] = [[1, "m"], [1e-2, "cm"], [1e-3, "mm"], [1e-6, "µm"], [1e-9, "nm"]];
  const [faktor, name] = einheiten.find(([f]) => rund >= f * (1 - 1e-9)) ?? einheiten[einheiten.length - 1];
  return `${String(Number((rund / faktor).toPrecision(2))).replace(".", ",")} ${name}`;
}

export function massstab(b: number, breitePx: number, maxPx = 120): { m: number; px: number; text: string } {
  const hoechstens = b * maxPx / breitePx;
  const zehner = Math.pow(10, Math.floor(Math.log10(hoechstens) + 1e-9));
  const stufe = [5, 2, 1].find(s => s * zehner <= hoechstens * (1 + 1e-9)) ?? 1;
  const m = stufe * zehner;
  return { m, px: m / b * breitePx, text: laenge(m) };
}
