import type { GeraetRaum } from "./typen";
import { PC_RAUM } from "./pc";

/** Geräte mit 3D-Ansicht. Alle anderen bleiben bei der Zeichnung. */
export const RAUM: Partial<Record<string, GeraetRaum>> = { pc: PC_RAUM };
export type * from "./typen";
