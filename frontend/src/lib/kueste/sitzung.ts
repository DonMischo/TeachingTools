/** »Küstendynamik« in Dashboard und Auswertung (siehe lib/sitzung/typen.ts). */
import { liste, objekt, type Daten, type LogEintrag, type SitzungAnsicht } from "@/lib/sitzung/typen";
import { mitLog, type MitLog } from "@/hooks/useSimStand";

export type KuesteStand = MitLog & {
  /** Beschriften-Quiz in Querschnitt und Kliff zusammen */
  quiz: { richtig: number; gefragt: number };
  /** Begriffe, die mindestens einmal richtig angetippt wurden */
  gefunden: string[];
  /** Gebaute Schutzmaßnahmen (Namen, je einmal) */
  massnahmen: string[];
  sturmfluten: number;
  /** Besuchte Bereiche (siehe BEREICHE) */
  gesehen: string[];
};

export const kuesteLeer = (): KuesteStand =>
  ({ quiz: { richtig: 0, gefragt: 0 }, gefunden: [], massnahmen: [], sturmfluten: 0, gesehen: [], log: [] });

export const BEREICHE = [
  { id: "flach", titel: "Flachküste", icon: "🏖️" },
  { id: "steil", titel: "Steilküste", icon: "🪨" },
  { id: "marsch", titel: "Marsch mit Deich", icon: "🛡️" },
  { id: "draufsicht", titel: "Draufsicht (Längsstrom)", icon: "🧭" },
  { id: "gezeiten", titel: "Gezeiten", icon: "🌙" },
];

export type KuesteEreignis =
  | { art: "quiz"; begriff: string; ok: boolean }
  | { art: "massnahme"; name: string; ergebnis?: string; ok?: boolean }
  | { art: "sturmflut"; wo: string; stark: boolean }
  | { art: "bauen"; was: string }
  | { art: "gesehen"; id: string };

const dazu = (l: string[], x: string) => (l.includes(x) ? l : [...l, x]);

export function kuesteMelden(s: KuesteStand, e: KuesteEreignis): KuesteStand {
  switch (e.art) {
    case "quiz":
      return mitLog({
        ...s,
        quiz: { richtig: s.quiz.richtig + (e.ok ? 1 : 0), gefragt: s.quiz.gefragt + 1 },
        gefunden: e.ok ? dazu(s.gefunden, e.begriff) : s.gefunden,
      }, `Quiz: ${e.begriff} ${e.ok ? "gefunden" : "verfehlt"}`, e.ok);
    case "massnahme":
      return mitLog({ ...s, massnahmen: dazu(s.massnahmen, e.name) },
        `Gebaut: ${e.name}${e.ergebnis ? ` — ${e.ergebnis}` : ""}`, e.ok);
    case "sturmflut":
      return mitLog({ ...s, sturmfluten: s.sturmfluten + 1 }, `${e.stark ? "Schwere Sturmflut" : "Sturmflut"} ausgelöst (${e.wo})`);
    case "bauen":
      return mitLog(s, `Draufsicht: ${e.was}`);
    case "gesehen": {
      if (s.gesehen.includes(e.id)) return s;
      const b = BEREICHE.find(x => x.id === e.id);
      return mitLog({ ...s, gesehen: [...s.gesehen, e.id] }, `Erkundet: ${b?.titel ?? e.id}`);
    }
  }
}

const quiz = (d: Daten) => objekt(d, "quiz") as { richtig?: number; gefragt?: number };

export function kuesteAnsicht(): SitzungAnsicht {
  return {
    spalten: [
      { id: "quiz", titel: "Quiz richtig", icon: "❓", art: "text",
        wert: d => (quiz(d).gefragt ? `${quiz(d).richtig ?? 0}/${quiz(d).gefragt}` : null) },
      { id: "begriffe", titel: "Gefundene Begriffe", icon: "🏷️", art: "zahl", wert: d => liste(d, "gefunden").length },
      { id: "massnahmen", titel: "Gebaute Schutzmaßnahmen", icon: "🏗️", art: "zahl", wert: d => liste(d, "massnahmen").length },
      { id: "sturmfluten", titel: "Sturmfluten", icon: "🌪️", art: "zahl", wert: d => (typeof d.sturmfluten === "number" ? d.sturmfluten : null) },
    ],
    aufgaben: BEREICHE,
    geschafft: (d, id) => liste(d, "gesehen").includes(id),
    rang: { titel: "Quiz richtig", art: "zahl", richtung: "max", wert: d => quiz(d).richtig ?? null },
    log: d => liste(d, "log") as LogEintrag[],
  };
}
