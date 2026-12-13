/**
 * Das Verlies als begehbare Karte: Die Begegnungen stehen als Räume in einem Plan des TaskCrawlers (lib/gebaeude/frei.ts),
 * das Tor am Ende führt ins Innerste. Hier steht nur, was nicht von der Oberfläche abhängt: welcher Baustil zur Gegend passt,
 * welche Saat die Karte bekommt (je Verlies fest) und wie die Zustände der Stationen aus dem Gang folgen.
 */
import { baueFreiPlan, type FreiOrt, type FreiPlan } from "@/lib/gebaeude/frei";
import { kartenArt } from "@/components/gebaeude/frei/welt";
import type { RaumZustand, Stil } from "@/components/gebaeude/szene";
import type { BiotopArt } from "./umland";
import type { Verlies } from "./verlies";
import { anzahlFunde, type FundStatus } from "./verliesFunde";

/** Baustil der Welt aus dem Eingang und der Region: Höhlen unter der Erde, Ruinen als Tempel, Burg und Gruft als Säle, sonst bewachsen */
export function verliesStil(v: Pick<Verlies, "region" | "art">): Stil {
  if (v.region === "castle") return "burg";
  if (v.region === "graveyard") return "viktorianisch";
  const art: BiotopArt = v.art;
  if (art === "hoehleneingang" || art === "tropfstein" || art === "kristall" || art === "baumhoehle" || art === "wurzelhoehle") return "hoehle";
  if (art === "ruinenbogen" || art === "steinkreis" || art === "felsnadel") return "antike";
  return "pilze";
}

/** Je Verlies feste Saat: dieselbe Karte bei jedem Besuch */
export function verliesSaat(key: string): number {
  let h = 7;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return h % 9973;
}

/** Plan mit einer Station je Begegnung und danach je einer Ader (Erz); das Tor ist der Weg ins Innerste */
export function verliesPlan(v: Pick<Verlies, "key" | "region" | "art" | "raeume" | "spass">): { plan: FreiPlan; stil: Stil } {
  const stil = verliesStil(v);
  const stationen = Math.max(1, v.raeume.length) + anzahlFunde(v);
  return { plan: baueFreiPlan([stationen], verliesSaat(v.key), [kartenArt(stil)]), stil };
}

/** Zustand der Stationen: Geschaffte sind gelöst, die nächste ist offen, die übrigen liegen noch dahinter (gelesen = grau). Danach die Adern: Erz zum Abbauen oder grau */
export function stationsZustaende(anzahl: number, geschafft: number, adern: FundStatus[] = [], wach: boolean[] = []): RaumZustand[] {
  const kaempfe = Array.from({ length: anzahl }, (_, i): RaumZustand => (i < geschafft ? "geloest" : i === geschafft ? "offen" : "gelesen"));
  // eine bewachte Ader, deren Wächter beim Abbau aufgewacht ist, ist eine Station mit Gegner
  return [...kaempfe, ...adern.map((a, i): RaumZustand => (a === "hinterhalt" && wach[i] ? "offen" : a === "bereit" || a === "hinterhalt" ? "info" : "gelesen"))];
}

export type Ankunft = { art: "kampf"; raum: number } | { art: "ader"; nr: number } | { art: "innerstes" } | { art: "reihenfolge"; naechste: number } | { art: "nichts" };

/** Was eine Ankunft an einem Ort bedeutet: Die Begegnungen gehen der Reihe nach, das Tor öffnet erst nach der letzten; Stationen danach sind Adern */
export function ankunft(ort: FreiOrt, anzahl: number, geschafft: number): Ankunft {
  if (ort.art === "raum") {
    if (ort.raum >= anzahl) return { art: "ader", nr: ort.raum - anzahl };
    if (ort.raum === geschafft) return { art: "kampf", raum: ort.raum };
    if (ort.raum > geschafft) return { art: "reihenfolge", naechste: geschafft };
    return { art: "nichts" };
  }
  if (ort.art === "ziel") return geschafft >= anzahl ? { art: "innerstes" } : { art: "reihenfolge", naechste: geschafft };
  return { art: "nichts" };
}
