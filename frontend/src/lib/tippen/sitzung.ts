/** »Tippen« in Dashboard und Auswertung (siehe lib/sitzung/typen.ts). */
import { liste, objekt, zahl, type Daten, type LogEintrag, type SitzungAnsicht } from "@/lib/sitzung/typen";
import { mitLog, type MitLog } from "@/lib/simStand";
import { LEKTIONEN } from "./lektionen";

export type TippErgebnis = { wert: number; anschlaege: number; fehler: number; dauer_ms: number; kontext: string };

/** Je Lektion (Titel) die beste Geschwindigkeit; Wortregen-Punkte (mehr ist besser), Tastenjagd-Schnitt in ms (weniger ist besser). */
export type TippStand = MitLog & {
  lektionen: Record<string, { best: number; runden: number }>;
  bestApm: number | null;
  wortregen: { best: number; runden: number } | null;
  jagd: { bestMs: number; runden: number } | null;
};
export const leererTippStand = (): TippStand => ({ lektionen: {}, bestApm: null, wortregen: null, jagd: null, log: [] });

const fehlerText = (f: number) => `${f} Fehler`;

export function tippErgebnis(s: TippStand, modus: "lektionen" | "wortregen" | "tastenjagd", e: TippErgebnis): TippStand {
  if (modus === "lektionen") {
    const alt = s.lektionen[e.kontext];
    return mitLog({
      ...s,
      lektionen: { ...s.lektionen, [e.kontext]: { best: Math.max(alt?.best ?? 0, e.wert), runden: (alt?.runden ?? 0) + 1 } },
      bestApm: Math.max(s.bestApm ?? 0, e.wert),
    }, `Lektion »${e.kontext}«: ${e.wert} Anschläge/Min, ${fehlerText(e.fehler)}`, true);
  }
  if (modus === "wortregen") return mitLog({
    ...s, wortregen: { best: Math.max(s.wortregen?.best ?? 0, e.wert), runden: (s.wortregen?.runden ?? 0) + 1 },
  }, `Wortregen (${e.kontext}): ${e.wert} Punkte, ${fehlerText(e.fehler)}`);
  return mitLog({
    ...s, jagd: { bestMs: Math.min(s.jagd?.bestMs ?? Infinity, e.wert), runden: (s.jagd?.runden ?? 0) + 1 },
  }, `Tastenjagd (${e.kontext}): ${e.wert} ms je Taste, ${fehlerText(e.fehler)}`);
}

const lektion = (d: Daten, titel: string) => objekt(objekt(d, "lektionen"), titel) as { best?: number };

export function tippenAnsicht(): SitzungAnsicht {
  return {
    spalten: [
      { id: "apm", titel: "Beste Anschläge/Min (Lektionen)", icon: "⌨️", art: "zahl", wert: d => zahl(d, "bestApm") },
      { id: "lektionen", titel: "Lektionen geschafft", icon: "📚", art: "anteil", max: LEKTIONEN.length,
        wert: d => LEKTIONEN.filter(l => lektion(d, l.titel).best !== undefined).length },
      { id: "wortregen", titel: "Bestwert Wortregen (Punkte)", icon: "🌧️", art: "zahl", wert: d => (objekt(d, "wortregen").best as number | undefined) ?? null },
      { id: "jagd", titel: "Schnellste Tastenjagd (ms je Taste)", icon: "🎯", art: "zahl", einheit: "ms",
        wert: d => (objekt(d, "jagd").bestMs as number | undefined) ?? null },
    ],
    aufgaben: LEKTIONEN.map(l => ({ id: l.titel, titel: l.titel, icon: "📚" })),
    geschafft: (d, id) => lektion(d, id).best !== undefined,
    rang: { titel: "Beste Anschläge/Min", art: "zahl", richtung: "max", wert: d => zahl(d, "bestApm") },
    log: d => liste(d, "log") as LogEintrag[],
  };
}
