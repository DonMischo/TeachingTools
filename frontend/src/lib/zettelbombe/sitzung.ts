/**
 * »Zettelbombe« in Dashboard und Auswertung (lib/sitzung/typen.ts).
 *
 * Den Stand führt der Server (wer gemeldet, wer geflaggt, was richtig war);
 * das Gerät meldet ihn nur weiter (`standAus`).
 */
import { liste, zahl, type LogEintrag, type SitzungAnsicht } from "@/lib/sitzung/typen";
import type { Stats } from "./typen";

export type ZettelStand = Stats & { log: LogEintrag[] };

export function standAus(stats: Stats, log: LogEintrag[]): ZettelStand {
  return { ...stats, log: log.slice(-50) };
}

export function zettelbombeAnsicht(): SitzungAnsicht {
  return {
    spalten: [
      { id: "richtig", titel: "Antwort angenommen", icon: "✅", art: "zahl", wert: d => zahl(d, "richtig") },
      { id: "falsch", titel: "Antwort als falsch markiert (auch fälschlich gemeldet)", icon: "🚩", art: "zahl", wert: d => zahl(d, "falsch") },
      { id: "gemeldet", titel: "Meldungen", icon: "🙋", art: "zahl", wert: d => zahl(d, "gemeldet") },
      { id: "flags", titel: "Flags gesetzt", icon: "🔍", art: "zahl", wert: d => zahl(d, "flags") },
      { id: "fehlflags", titel: "Flags, die die Lehrkraft aufgehoben hat", icon: "↩️", art: "zahl", wert: d => zahl(d, "fehlflags") },
    ],
    rang: { titel: "Antwort angenommen", art: "zahl", richtung: "max", wert: d => zahl(d, "richtig") },
    log: d => liste(d, "log") as LogEintrag[],
  };
}
