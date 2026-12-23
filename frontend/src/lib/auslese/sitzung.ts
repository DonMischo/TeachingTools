/**
 * »auslese« in Dashboard und Auswertung (lib/sitzung/typen.ts; Meldung: useStandMelden in der Komponente).
 *
 * Absichtlich ohne Fangquote und ohne Rangliste: Wer wenige Falter findet, sieht vielleicht schlecht oder
 * unterscheidet Farben schwer. Das geht die Klasse nichts an. Gezählt wird nur, welche Runde gespielt ist.
 */
import { liste, objekt, type Daten, type LogEintrag, type SitzungAnsicht } from "@/lib/sitzung/typen";

const gespielt = (d: Daten, id: string) => Number(objekt(d, "zaehler")[id] ?? 0);

export const ausleseAnsicht = (): SitzungAnsicht => ({
  spalten: [
    { id: "runden", titel: "Gespielte Runden", icon: "🦋", art: "zahl", wert: d => gespielt(d, "runde1") + gespielt(d, "runde2") },
  ],
  aufgaben: [
    { id: "runde1", titel: "Runde 1: Jagd über acht Generationen", icon: "🦋" },
    { id: "runde2", titel: "Runde 2: Alle gleich", icon: "👯" },
  ],
  geschafft: (d, id) => gespielt(d, id) > 0,
  log: d => liste(d, "log") as LogEintrag[],
});
