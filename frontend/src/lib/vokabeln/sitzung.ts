/**
 * Vokabeltrainer in Dashboard und Auswertung (lib/sitzung/typen.ts).
 *
 * Der volle Lernstand liegt in `vokabel_lernstaende`; ins Dashboard geht nur eine kleine
 * Zusammenfassung je Person (`zusammenfassung`, weit unter 16 kB).
 */
import { liste, objekt, zahl, type LogEintrag, type SitzungAnsicht } from "@/lib/sitzung/typen";
import { stufe } from "./gedaechtnis";
import { serie, type Lernstand } from "./stand";

export type Zusammenfassung = {
  neu: number; lernen: number; sicher: number; fest: number; problem: number;
  /** Anteil sicher oder fest an allen Spuren, 0–100. */
  beherrscht: number;
  antworten: number;
  quote: number | null;
  serie: number;
  sekunden: number;
  kapitel: Record<string, number>;
  grammatik: Record<string, number>;
  log: LogEintrag[];
};

/** `spuren`: alle Spuren der freigeschalteten Kapitel mit ihrem Kapitel. */
export function zusammenfassung(st: Lernstand, spuren: { id: string; kap: number }[], jetzt: number): Zusammenfassung {
  const z = { neu: 0, lernen: 0, sicher: 0, fest: 0, problem: 0 };
  const kap: Record<string, { ok: number; alle: number }> = {};
  let antworten = 0, richtig = 0;
  for (const s of spuren) {
    const sp = st.spuren[s.id];
    const stu = stufe(sp, jetzt);
    z[stu]++;
    const k = (kap[String(s.kap)] ??= { ok: 0, alle: 0 });
    k.alle++;
    if (stu === "sicher" || stu === "fest") k.ok++;
    if (sp) { antworten += sp.n; richtig += sp.n - sp.f; }
  }
  const alle = spuren.length || 1;
  const grammatik: Record<string, number> = {};
  for (const [id, k] of Object.entries(st.kategorien)) if (k.n >= 2) grammatik[id] = Math.round((k.r / k.n) * 100);
  return {
    ...z,
    beherrscht: Math.round(((z.sicher + z.fest) / alle) * 100),
    antworten, quote: antworten ? Math.round((richtig / antworten) * 100) : null,
    serie: serie(st.tage, jetzt),
    sekunden: st.sekunden,
    kapitel: Object.fromEntries(Object.entries(kap).map(([n, k]) => [n, Math.round((k.ok / k.alle) * 100)])),
    grammatik,
    log: st.log.slice(-30).map(e => ({ zeit: e.zeit, text: e.text, ok: e.ok })),
  };
}

export function vokabelnAnsicht(): SitzungAnsicht {
  return {
    spalten: [
      { id: "beherrscht", titel: "Wörter, die sitzen (sicher oder fest)", icon: "✅", art: "anteil", max: 100, wert: d => zahl(d, "beherrscht") ?? 0 },
      { id: "problem", titel: "Problemwörter", icon: "⚠️", art: "zahl", wert: d => zahl(d, "problem") },
      { id: "lernen", titel: "Am Lernen", icon: "📖", art: "zahl", wert: d => zahl(d, "lernen") },
      { id: "quote", titel: "Trefferquote", icon: "🎯", art: "zahl", einheit: "%", wert: d => zahl(d, "quote") },
      { id: "serie", titel: "Serie (Tage in Folge)", icon: "🔥", art: "zahl", wert: d => zahl(d, "serie") },
      { id: "zeit", titel: "Übungszeit", icon: "⏱", art: "zeit", wert: d => { const s = zahl(d, "sekunden"); return s == null ? null : s * 1000; } },
    ],
    fortschritt: d => (zahl(d, "beherrscht") ?? 0) / 100,
    rang: { titel: "Wörter, die sitzen", art: "zahl", richtung: "max", wert: d => zahl(d, "beherrscht") },
    log: d => liste(d, "log") as LogEintrag[],
  };
}

/** Beherrschung je Kapitel (für die Kapitelansicht der Lehrkraft). */
export const kapitelBeherrschung = (d: Record<string, unknown>): Record<string, number> =>
  Object.fromEntries(Object.entries(objekt(d, "kapitel")).filter(([, v]) => typeof v === "number")) as Record<string, number>;
