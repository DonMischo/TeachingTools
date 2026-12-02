/** Alle Stile der Ruhe-Safari. Neuer Stil: StilDef bauen und hier eintragen. */
import type { Stil } from "@/lib/ruhesafari/typen";
import type { StilDef } from "./typen";
import { SVG_STIL } from "./svg";
import { PIXEL_STIL } from "./pixel";

export const STILE: Record<Stil, StilDef> = {
  svg: SVG_STIL,
  pixel: PIXEL_STIL,
};
