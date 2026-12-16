/**
 * Unterwelt (Stufe 5): Man kommt nur durch den Ritualkreis auf dem Friedhof hinein (Schwelle der Unterwelt, karten/graveyard.json
 * Objekt `ritualkreis`). Er öffnet sich erst ab Stufe 5 und nur mit Totenkerzen (zugang.ts, Rufus macht sie aus Grabwachs).
 *
 * Die Wesen der Unterwelt standen bisher im Gebiet »underworld« des Friedhofs; dazu kommen die Todesgestalten von den Wegen und
 * Gräbern. Sie ziehen hierher um, ihre geprüften Texte bleiben in texte/graveyard.json (`herkunft`).
 * Plan: docs/bestiarium-ereignisse-regionen.md, Abschnitt 3.
 */
import type { Region, Text } from "./daten";

export const UNTERWELT = "underworld";
/** Die Region, aus der die Wesen kommen und in der der Ritualkreis liegt */
export const UNTERWELT_VON = "graveyard";

/**
 * Wesen der Unterwelt und ihr Gebiet dort. Die Gebiete sind drei Unterwelten, die ineinander übergehen (unterwelt_raster.py):
 * »styx« im Westen die griechische (Hades), »gericht« in der Mitte die nordische (Hel), »abgrund« im Osten die christliche Hölle.
 * Die Schlüssel sind älter als diese Aufteilung und bleiben, weil Spielstände und Karten sie nennen.
 */
export const UNTERWELT_WESEN: Record<string, "styx" | "gericht" | "abgrund"> = {
  cerberos: "styx", death: "styx", "meng-po": "styx", "heibai-wuchang": "styx", "jeoseung-saja": "styx",
  garm: "gericht", nidhoggr: "gericht", erlik: "gericht", "baron-samedi": "gericht",
  "apep-apophis": "abgrund", abaddon: "abgrund", belial: "abgrund", demon: "abgrund", devil: "abgrund", iblis: "abgrund", lilith: "abgrund",
};

export const UNTERWELT_REGION: Region = {
  name: { de: "Unterwelt", en: "Underworld" },
  gebiete: {
    styx: { de: "Ufer des Styx", en: "Banks of the Styx" },
    gericht: { de: "Hels Nebelhallen", en: "Hel's halls of mist" },
    abgrund: { de: "Höllenschlund", en: "The maw of hell" },
  },
};
/** Der Friedhof ohne seine Unterwelt: Im Osten liegt jetzt nur noch die Höhle mit dem Ritualkreis */
export const FRIEDHOF_REGION_NAME: Text = { de: "Friedhöfe", en: "Graveyards" };
export const SCHWELLE: Text = { de: "Schwelle der Unterwelt", en: "Threshold of the underworld" };

/** Ab dieser Stufe lässt sich der Ritualkreis entzünden */
export const RITUAL_STUFE = 5;
/** Was man dafür braucht (zugang.ts / gegenstaende.ts) */
export const RITUAL_DING = "totenkerzen";
/** Wo man in der Unterwelt ankommt und wo man zurück auf dem Friedhof steht (mitten im Kreis) */
export const UNTERWELT_ANKUNFT: [number, number] = [4, 19];
export const RITUALKREIS_MITTE: [number, number] = [42, 8];
