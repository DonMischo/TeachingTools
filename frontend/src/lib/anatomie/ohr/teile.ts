/** Alle Teile des Ohrs und der Hörbahn. Hammer, Amboss, Steigbügel und Schläfenbein stehen bei den Knochen, der Schläfenmuskel bei den Muskeln. */
import { TEILE_INNEN } from "./teileInnen";
import { TEILE_OHR } from "./teileOhr";
import type { Teil } from "../typen";

export const OHR_TEILE: Teil[] = [...TEILE_OHR, ...TEILE_INNEN];
