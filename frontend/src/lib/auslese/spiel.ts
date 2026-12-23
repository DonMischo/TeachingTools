/** »Tarnung«, Spielverlauf allein: ein Reducer, die Oberfläche zeichnet nur. */
import { hash } from "@/lib/bausteine/rng";
import { zufallsquelle } from "@/lib/bausteine/zufall";
import { SPIEL, type Genom } from "./werte";
import { amSeltenstenGefunden, ausgelost, fundchance, klone, naechsteGeneration, startpopulation } from "./zucht";

export type Wie = "bunt" | "aehnlicher" | "auffaelliger";
export type Warum = "wollen" | "nachwuchs" | "zufall";
export type Gleich = "schwerer" | "bleibt" | "auffaelliger";
export type Phase = "vorhersage" | "jagd" | "pause" | "aufloesung" | "vorhersageGleich" | "schluss";
/** gejagt[0] = Start; fang[i] = Fangquote der Jagd i */
export interface Runde { gejagt: Genom[][]; kontrolle: Genom[][]; fang: number[] }
export interface Spiel {
  seed: number;
  phase: Phase;
  gleich: boolean;
  wie: Wie | null;
  warum: Warum | null;
  gleichTipp: Gleich | null;
  runde1: Runde;
  runde2: Runde;
}
export type Aktion =
  | { art: "festlegen"; wie: Wie; warum: Warum }
  | { art: "gejagt"; funde: number[] }
  | { art: "weiter" }
  | { art: "zweiteRunde" }
  | { art: "festlegenGleich"; tipp: Gleich }
  | { art: "neu"; seed: number };

/** Ströme: Gejagte, Kontrolle, Start. Je Zucht neu abgeleitet, damit der Reducer rein bleibt (StrictMode). */
const GEJAGT = 0, KONTROLLE = 1, START = 2;
const strom = (seed: number, runde: number, generation: number, art: number) =>
  zufallsquelle(hash([seed, runde, generation, art]));

export function neuesSpiel(seed: number): Spiel {
  const start = startpopulation(SPIEL.falter, strom(seed, 1, 0, START));
  return {
    seed, phase: "vorhersage", gleich: false, wie: null, warum: null, gleichTipp: null,
    runde1: { gejagt: [start], kontrolle: [start], fang: [] },
    runde2: { gejagt: [klone(SPIEL.falter)], kontrolle: [], fang: [] },
  };
}

export const aktuelleRunde = (s: Spiel) => (s.gleich ? s.runde2 : s.runde1);
export const generationenZahl = (s: Spiel): number => (s.gleich ? SPIEL.generationenGleich : SPIEL.generationen);
export const jagdNr = (s: Spiel) => aktuelleRunde(s).fang.length + (s.phase === "jagd" ? 1 : 0);

/** Zucht nach einer Jagd. Runde 2 ohne Mutation und ohne Kontrolle. */
function gezuechtet(s: Spiel, funde: number[]): Runde {
  const r = aktuelleRunde(s);
  const nr = s.gleich ? 2 : 1;
  const generation = r.fang.length;
  const mutation = s.gleich ? 0 : SPIEL.mutation;
  const z = strom(s.seed, nr, generation, GEJAGT);
  const kinder = naechsteGeneration(amSeltenstenGefunden(r.gejagt[generation], funde, z), SPIEL.falter, z, mutation);
  let kontrolle = r.kontrolle;
  if (!s.gleich) {
    const k = strom(s.seed, nr, generation, KONTROLLE);
    kontrolle = [...kontrolle, naechsteGeneration(ausgelost(kontrolle[generation], k), SPIEL.falter, k, mutation)];
  }
  const quote = funde.reduce((a, b) => a + b, 0) / (SPIEL.falter * SPIEL.blicke);
  return { gejagt: [...r.gejagt, kinder], kontrolle, fang: [...r.fang, quote] };
}

export function spielzug(s: Spiel, a: Aktion): Spiel {
  switch (a.art) {
    case "neu":
      return neuesSpiel(a.seed);
    case "festlegen":
      return s.phase === "vorhersage" ? { ...s, phase: "jagd", wie: a.wie, warum: a.warum } : s;
    case "gejagt":
      if (s.phase !== "jagd") return s;
      return { ...s, phase: "pause", [s.gleich ? "runde2" : "runde1"]: gezuechtet(s, a.funde) };
    case "weiter":
      if (s.phase !== "pause") return s;
      if (aktuelleRunde(s).fang.length < generationenZahl(s)) return { ...s, phase: "jagd" };
      return { ...s, phase: s.gleich ? "schluss" : "aufloesung" };
    case "zweiteRunde":
      return s.phase === "aufloesung" ? { ...s, phase: "vorhersageGleich" } : s;
    case "festlegenGleich":
      return s.phase === "vorhersageGleich" ? { ...s, phase: "jagd", gleich: true, gleichTipp: a.tipp } : s;
  }
}

/** Was in Runde 1 wirklich geschah: Fundchance am Ende gegen den Start. */
export function eingetroffen(s: Spiel): Wie {
  const { gejagt } = s.runde1;
  const verhaeltnis = fundchance(gejagt[gejagt.length - 1]) / fundchance(gejagt[0]);
  return verhaeltnis <= 0.8 ? "aehnlicher" : verhaeltnis >= 1.1 ? "auffaelliger" : "bunt";
}
