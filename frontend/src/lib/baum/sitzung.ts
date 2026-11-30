/**
 * »Baumleben« in Dashboard und Auswertung (siehe lib/sitzung/typen.ts).
 *
 * Die Module arbeiten direkt am DOM; sie melden Ereignisse über `BL.melde`
 * (gesetzt von components/baum/Baumleben.tsx). Gewertet wird nur, was eine
 * Wertung hat: das Baum-Quiz (richtig/falsch) und »Sei ein Baum« (Punkte).
 * Lebenslauf, Stoffströme und Fotosynthese erscheinen nur als besuchte Reiter.
 */
import { liste, objekt, zahl, type Daten, type LogEintrag, type SitzungAnsicht } from "@/lib/sitzung/typen";
import { mitLog, type MitLog } from "@/hooks/useSimStand";

/** Reiter: [id, Beschriftung, Modul in BL] */
export const BAUM_REITER = [
  ["leben", "Lebenslauf", "Life"],
  ["stroeme", "Im Baum", "Flows"],
  ["foto", "Fotosynthese", "Photo"],
  ["bestimmen", "Bäume bestimmen", "Key"],
  ["spiel", "Sei ein Baum", "Game"],
] as const;

export type BaumEreignis =
  | { art: "reiter"; id: string }
  | { art: "quiz"; kind: "blatt" | "foto"; baum: string; ok: boolean }
  | { art: "quizEnde"; kind: "blatt" | "foto"; richtig: number; von: number }
  | { art: "spiel"; baum: string; punkte: number; forst: boolean; alter: number };

export interface BaumStand extends MitLog {
  reiter: string[];
  quiz: { richtig: number; versuche: number };
  /** Bester Quiz-Durchgang (richtige von 10) */
  quizBest: number | null;
  spiele: number;
  spielBest: number | null;
}

export const leererBaumStand = (): BaumStand =>
  ({ reiter: [], quiz: { richtig: 0, versuche: 0 }, quizBest: null, spiele: 0, spielBest: null, log: [] });

const QUIZ = { blatt: "Blätter", foto: "Fotos" } as const;

export function baumEreignis(s: BaumStand, e: BaumEreignis): BaumStand {
  switch (e.art) {
    case "reiter": {
      const r = BAUM_REITER.find(x => x[0] === e.id);
      if (!r) return s;
      const text = `🌳 Reiter »${r[1]}«`;
      if (s.log.at(-1)?.text === text) return s;
      return mitLog({ ...s, reiter: s.reiter.includes(e.id) ? s.reiter : [...s.reiter, e.id] }, text);
    }
    case "quiz":
      return mitLog({ ...s, quiz: { richtig: s.quiz.richtig + (e.ok ? 1 : 0), versuche: s.quiz.versuche + 1 } },
        `Quiz ${QUIZ[e.kind]}: ${e.baum}`, e.ok);
    case "quizEnde":
      return mitLog({ ...s, quizBest: Math.max(s.quizBest ?? 0, e.richtig) }, `🏁 Quiz ${QUIZ[e.kind]}: ${e.richtig} von ${e.von} richtig`);
    case "spiel":
      return mitLog({ ...s, spiele: s.spiele + 1, spielBest: Math.max(s.spielBest ?? 0, e.punkte) },
        `🌱 Sei ein Baum: ${e.baum} (${e.forst ? "Forst" : "Naturwald"}), ${e.alter} Jahre, ${e.punkte} Punkte`);
  }
}

const quiz = (d: Daten, k: "richtig" | "versuche") => {
  const v = objekt(d, "quiz")[k];
  return typeof v === "number" ? v : 0;
};

export function baumAnsicht(): SitzungAnsicht {
  return {
    spalten: [
      { id: "quiz", titel: "Quiz: richtig erkannt", icon: "🍃", art: "zahl", wert: d => quiz(d, "richtig") },
      { id: "quote", titel: "Quiz: Trefferquote", icon: "🎯", art: "zahl", einheit: "%",
        wert: d => (quiz(d, "versuche") ? Math.round((100 * quiz(d, "richtig")) / quiz(d, "versuche")) : null) },
      { id: "quiz-best", titel: "Bester Quiz-Durchgang (von 10)", icon: "🏁", art: "zahl", wert: d => zahl(d, "quizBest") },
      { id: "spiele", titel: "Gespielte Leben (Sei ein Baum)", icon: "🌱", art: "zahl", wert: d => zahl(d, "spiele") },
      { id: "spiel-best", titel: "Beste Punkte (Sei ein Baum)", icon: "🏆", art: "zahl", wert: d => zahl(d, "spielBest") },
    ],
    aufgaben: BAUM_REITER.map(([id, titel]) => ({ id, titel })),
    geschafft: (d, id) => liste(d, "reiter").includes(id),
    rang: { titel: "Beste Punkte (Sei ein Baum)", art: "zahl", richtung: "max", wert: d => zahl(d, "spielBest") },
    log: d => liste(d, "log") as LogEintrag[],
  };
}
