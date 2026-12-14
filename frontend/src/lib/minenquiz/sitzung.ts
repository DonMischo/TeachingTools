/**
 * Minen-Quiz in Dashboard und Auswertung (siehe lib/sitzung/typen.ts).
 *
 * Gemeldet wird je Frage richtig/Versuche, dazu Explosionen, gewonnene Felder,
 * die Bestzeit, die Stufe der DDA und der Verlauf. `dda` sind die letzten
 * Antworten, damit die Anpassung ein Neuladen übersteht.
 */
import { liste, objekt, type Daten, type LogEintrag, type SitzungAnsicht } from "@/lib/sitzung/typen";
import { mitLog, type MitLog } from "@/lib/simStand";
import { FENSTER, type Antwort } from "./dda";
import type { Stufe } from "./fragen";

export interface MinenStand extends MitLog {
  fragen: Record<string, { richtig: number; versuche: number }>;
  explosionen: number;
  siege: number;
  /** Sekunden des schnellsten gewonnenen Minenfelds */
  bestzeit: number | null;
  /** fertig gespielte Textquiz-Runden */
  quizRunden: number;
  stufe: Stufe;
  dda: Antwort[];
}

export const leererMinenStand = (): MinenStand => ({
  fragen: {}, explosionen: 0, siege: 0, bestzeit: null, quizRunden: 0, stufe: 2, dda: [], log: [],
});

const kurz = (s: string, n = 60) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

export function beantwortet(s: MinenStand, a: { id: string; text: string; ok: boolean; sekunden: number; antwort: string; stufe: Stufe }): MinenStand {
  const alt = s.fragen[a.id] ?? { richtig: 0, versuche: 0 };
  const fragen = { ...s.fragen, [a.id]: { richtig: alt.richtig + (a.ok ? 1 : 0), versuche: alt.versuche + 1 } };
  const dda = [...s.dda, { ok: a.ok, sekunden: Math.round(a.sekunden) }].slice(-FENSTER * 2);
  return mitLog({ ...s, fragen, dda, stufe: a.stufe }, `${kurz(a.text)} → ${kurz(a.antwort || "–", 30)}`, a.ok);
}

export const explodiert = (s: MinenStand): MinenStand =>
  mitLog({ ...s, explosionen: s.explosionen + 1 }, "💥 Auf eine Mine getreten — alles auf Anfang", false);

export const gewonnen = (s: MinenStand, sekunden: number, minen: number): MinenStand =>
  mitLog({ ...s, siege: s.siege + 1, bestzeit: s.bestzeit == null ? sekunden : Math.min(s.bestzeit, sekunden) },
    `🏆 Alle ${minen} Minen entschärft in ${sekunden} s`, true);

export const quizFertig = (s: MinenStand, fragen: number): MinenStand =>
  mitLog({ ...s, quizRunden: s.quizRunden + 1 }, `📝 Textquiz geschafft: alle ${fragen} Fragen richtig`, true);

const zahl = (d: Daten, k: string) => (typeof d[k] === "number" ? (d[k] as number) : null);
const ergebnisse = (d: Daten) => Object.values(objekt(d, "fragen")) as Partial<{ richtig: number; versuche: number }>[];
const summe = (d: Daten, k: "richtig" | "versuche") => ergebnisse(d).reduce((n, e) => n + (e?.[k] ?? 0), 0);
const STUFE_TEXT: Record<number, string> = { 1: "leicht", 2: "mittel", 3: "schwer" };

export function minenquizAnsicht(): SitzungAnsicht {
  return {
    spalten: [
      { id: "richtig", titel: "Richtig beantwortet", icon: "✔", art: "zahl", wert: d => summe(d, "richtig") },
      { id: "versuche", titel: "Antworten", icon: "✍️", art: "zahl", wert: d => summe(d, "versuche") },
      { id: "quote", titel: "Trefferquote", icon: "🎯", art: "zahl", einheit: "%",
        wert: d => (summe(d, "versuche") ? Math.round((100 * summe(d, "richtig")) / summe(d, "versuche")) : null) },
      { id: "explosionen", titel: "Explosionen", icon: "💥", art: "zahl", wert: d => zahl(d, "explosionen") },
      { id: "siege", titel: "Felder geräumt", icon: "🏆", art: "zahl", wert: d => zahl(d, "siege") },
      { id: "bestzeit", titel: "Bestzeit", icon: "⏱️", art: "zahl", einheit: "s", wert: d => zahl(d, "bestzeit") },
      { id: "stufe", titel: "Stufe (DDA)", icon: "📶", art: "text", wert: d => STUFE_TEXT[zahl(d, "stufe") ?? 0] ?? null },
    ],
    rang: { titel: "Richtig beantwortet", art: "zahl", richtung: "max", wert: d => summe(d, "richtig") },
    log: d => liste(d, "log") as LogEintrag[],
  };
}
