/**
 * Mimiken je Region: Eine Mimik versteckt sich in dem, was in ihrer Gegend unauffällig herumsteht (Fass im Dorf, hohler Stumpf im
 * Wald, Weidenkorb am Wasser, Erzlore in den Höhlen, Rucksack im Gebirge, sonst eine Truhe). Echte Schätze liegen in denselben Dingen:
 * Man sieht erst beim Öffnen, was darin wohnt.
 *
 * Sie kämpft so stark wie die Gegend: Rang und KI folgen der Stufe des Gebiets, ihr Hort und das, was sie einem abnimmt, wachsen mit.
 * Auf dem Friedhof gibt es keine Mimik: Dort sind die Särge der Gruft die Überraschung (ereignisse.ts).
 */
import type { Text } from "./daten";
import { gebietStufe, type StufeNr } from "./stufen";
import { regionVon } from "./welt";

export type Tarnung = "truhe" | "fass" | "stumpf" | "korb" | "lore" | "rucksack";

const T = (de: string, en: string): Text => ({ de, en });

export const TARNUNGEN: Record<Tarnung, { name: Text; /** Was beim Öffnen passiert, wenn eine Mimik darin sitzt */ auf: Text; /** Wo die Mimik wohnt (für »In diesem … sitzt eine Mimik«) */ darin: Text }> = {
  truhe: { name: T("Truhe", "Chest"), auf: T("Der Deckel klappt auf: Zähne, eine Zunge, zwei Augen!", "The lid flips open: teeth, a tongue, two eyes!"), darin: T("In dieser Truhe sitzt eine Mimik.", "A mimic lives in this chest.") },
  fass: { name: T("Fass", "Barrel"), auf: T("Der Fassdeckel springt hoch, und aus dem Spundloch rollen zwei Augen!", "The barrel lid pops up, and two eyes roll out of the bung hole!"), darin: T("In diesem Fass sitzt eine Mimik.", "A mimic lives in this barrel.") },
  stumpf: { name: T("Hohler Baumstumpf", "Hollow stump"), auf: T("Die Rinde reißt auf wie ein Maul: Splitterzähne und zwei Augen im Astloch!", "The bark splits open like a mouth: splinter teeth and two eyes in the knothole!"), darin: T("In diesem Stumpf sitzt eine Mimik.", "A mimic lives in this stump.") },
  korb: { name: T("Weidenkorb", "Wicker basket"), auf: T("Der Korbdeckel hebt sich, und zwischen den Weiden blitzen Zähne!", "The basket lid lifts, and teeth flash between the willow strands!"), darin: T("In diesem Korb sitzt eine Mimik.", "A mimic lives in this basket.") },
  lore: { name: T("Erzlore", "Ore cart"), auf: T("Die Lore rollt dir entgegen, das Erz klappt auseinander: ein Maul voller Zähne!", "The cart rolls towards you and the ore splits apart: a mouth full of teeth!"), darin: T("In dieser Lore sitzt eine Mimik.", "A mimic lives in this ore cart.") },
  rucksack: { name: T("Verlassener Rucksack", "Abandoned backpack"), auf: T("Die Klappe des Rucksacks schlägt auf: Zähne statt Proviant!", "The backpack flap flies open: teeth instead of supplies!"), darin: T("In diesem Rucksack sitzt eine Mimik.", "A mimic lives in this backpack.") },
};

const JE_REGION: Record<string, Tarnung> = {
  village: "fass",
  forest: "stumpf", dark_forest: "stumpf", mythic_forest: "stumpf",
  waters: "korb", moor: "korb", sea: "korb",
  caves: "lore",
  mountains: "rucksack", ice: "rucksack",
};

/** Worin sich Schätze und Mimiken an diesem Ort verstecken (Ort oder Region) */
export const tarnungVon = (ort: string): Tarnung => JE_REGION[regionVon(ort)] ?? "truhe";

/** Regionen ohne Mimik */
export const KEINE_MIMIK = new Set(["graveyard"]);
export const mimikMoeglich = (ort: string): boolean => !KEINE_MIMIK.has(regionVon(ort));

/** Rang der Mimik: die Stufe des Gebiets */
export const mimikRang = (ort: string): StufeNr => gebietStufe(ort);

/** Taler in einem Versteck: Grundbetrag mal Stufe des Gebiets */
export const versteckTaler = (grund: number, ort: string): number => grund * gebietStufe(ort);

/** Was eine Mimik einem nach einer Niederlage abnimmt: mit der Stufe mehr, nie mehr, als man hat */
export const mimikNimmt = (taler: number, rang: number): number => Math.min(taler, 5 * Math.max(1, rang) + Math.floor(taler / 5));

/** 3D-Modell eines Verstecks (geschlossen oder als entlarvte Mimik); die Truhe heißt wie bisher »truhe« und »mimik« */
export type Versteck3D = "truhe" | "mimik" | `tarn_${Exclude<Tarnung, "truhe">}` | `mimik_${Exclude<Tarnung, "truhe">}`;
export const versteck3d = (tarnung: Tarnung, entlarvt: boolean): Versteck3D =>
  tarnung === "truhe" ? (entlarvt ? "mimik" : "truhe") : entlarvt ? `mimik_${tarnung}` : `tarn_${tarnung}`;
