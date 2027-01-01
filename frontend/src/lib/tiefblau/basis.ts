/** Uhr und Raumluft: was Rechnung, Werkstatt und Oberfläche gemeinsam brauchen. */
import { GASE, type Gas } from "./stoffe";
import type { Raum } from "./typen";

export const TAKT = 300;
export const TAG = 86_400;
export const STUNDE = 3600;
export const NULLPUNKT = 273.15;
export const summe = (r: Raum) => GASE.reduce((n, g) => n + r.luft[g], 0);
export const anteil = (r: Raum, g: Gas) => r.luft[g] / summe(r);
export const celsius = (k: number) => k - NULLPUNKT;
export const stundeVon = (t: number) => (t % TAG) / STUNDE;
