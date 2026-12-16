/** »Stadtentwicklung« in Dashboard und Auswertung: Aufträge mit Regelprüfung, Quiz im Wachstum. */
import { liste, objekt, type Daten, type LogEintrag, type SitzungAnsicht } from "@/lib/sitzung/typen";
import { mitLog, type MitLog } from "@/hooks/useSimStand";
import { AUFTRAEGE, sterne } from "./regeln";
import { NEU_AUFTRAEGE } from "./neu/auftraege";

export type AuftragStand = { sterne: number; ok: number; von: number; versuche: number };
export type StadtStand = MitLog & {
  /** Bestes Prüfergebnis je Auftrag */
  auftraege: Record<string, AuftragStand>;
  /** Prüfungen im Sandkasten (»Prüfen als …«) */
  sandkasten: number;
  quiz: { richtig: number; gefragt: number };
};

export const stadtLeer = (): StadtStand => ({ auftraege: {}, sandkasten: 0, quiz: { richtig: 0, gefragt: 0 }, log: [] });

/** Ein geprüfter Plan; `auftrag` fehlt im Sandkasten. */
export function stadtGeprueft(s: StadtStand, p: { auftrag?: string; titel: string; ergebnis: { ok: boolean }[] }): StadtStand {
  const ok = p.ergebnis.filter(e => e.ok).length, von = p.ergebnis.length, st = sterne(p.ergebnis);
  const text = `${p.auftrag ? "Auftrag" : "Sandkasten"} »${p.titel}«: Regelprüfung ${ok}/${von} ${"⭐".repeat(st) || "☆"}`;
  if (!p.auftrag) return mitLog({ ...s, sandkasten: s.sandkasten + 1 }, text, st === 3);
  const alt = s.auftraege[p.auftrag];
  const besser = !alt || ok / (von || 1) > alt.ok / (alt.von || 1);
  const neu: AuftragStand = besser ? { sterne: st, ok, von, versuche: (alt?.versuche ?? 0) + 1 } : { ...alt, versuche: alt.versuche + 1 };
  return mitLog({ ...s, auftraege: { ...s.auftraege, [p.auftrag]: neu } }, text, st === 3);
}

export function stadtQuiz(s: StadtStand, frage: string, ok: boolean): StadtStand {
  return mitLog({ ...s, quiz: { richtig: s.quiz.richtig + (ok ? 1 : 0), gefragt: s.quiz.gefragt + 1 } },
    `Quiz: ${frage} ${ok ? "✓" : "✗"}`, ok);
}

const auftrag = (d: Daten, id: string) => objekt(objekt(d, "auftraege"), id) as Partial<AuftragStand>;
/** klassische Zeichen-Aufträge und die im neuen Aufbauspiel */
const ALLE = [...AUFTRAEGE, ...NEU_AUFTRAEGE].map(a => ({ id: a.id, titel: a.titel, icon: a.icon }));
const sterneGesamt = (d: Daten) => ALLE.reduce((n, a) => n + (auftrag(d, a.id).sterne ?? 0), 0);
const quiz = (d: Daten) => objekt(d, "quiz") as { richtig?: number; gefragt?: number };

export function stadtAnsicht(): SitzungAnsicht {
  return {
    spalten: [
      { id: "sterne", titel: "Sterne aus Aufträgen", icon: "⭐", art: "zahl", wert: sterneGesamt },
      { id: "auftraege", titel: "Aufträge mit 3 Sternen", icon: "📐", art: "anteil", max: ALLE.length,
        wert: d => ALLE.filter(a => auftrag(d, a.id).sterne === 3).length },
      { id: "quiz", titel: "Quiz richtig", icon: "❓", art: "text",
        wert: d => (quiz(d).gefragt ? `${quiz(d).richtig ?? 0}/${quiz(d).gefragt}` : null) },
      { id: "sandkasten", titel: "Prüfungen im Sandkasten", icon: "🧱", art: "zahl",
        wert: d => (typeof d.sandkasten === "number" ? d.sandkasten : null) },
    ],
    aufgaben: ALLE,
    geschafft: (d, id) => (auftrag(d, id).sterne ?? 0) >= 2,
    // voll ab so vielen Sternen wie die klassischen Aufträge hergeben, egal aus welcher Art: ältere Stände sinken nicht
    fortschritt: d => Math.min(1, sterneGesamt(d) / (3 * AUFTRAEGE.length)),
    rang: { titel: "Sterne aus Aufträgen", art: "zahl", richtung: "max", wert: sterneGesamt },
    log: d => liste(d, "log") as LogEintrag[],
  };
}
