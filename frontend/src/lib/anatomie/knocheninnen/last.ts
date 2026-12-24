/** Rechenmodell der Prüfbank: drei Proben unter Gewicht, Rohr gegen Stab und die Phasen der Bruchheilung. */

/** `bis`: ab diesem Gewicht bricht die Probe; `weit`: Durchbiegung in Bildpunkten bei Gewicht 100. */
export const PROBEN = {
  knochen: { name: "Knochen", bis: 70, weit: 20 },
  "ohne-kalk": { name: "ohne Kalk", bis: Infinity, weit: 62 },
  "ohne-eiweiss": { name: "ohne Eiweiß", bis: 22, weit: 8 },
} as const;
export type Probe = keyof typeof PROBEN;

export const gebrochen = (p: Probe, last: number) => last > PROBEN[p].bis;
/** Elastisch: die Durchbiegung wächst im gleichen Maß wie das Gewicht. */
export const biegung = (p: Probe, last: number) => (PROBEN[p].weit * last) / 100;

/**
 * Rohr mit derselben Querschnittsfläche wie ein voller Stab (Außenradius 1). `k` = Innenradius / Außenradius.
 * Flächenmoment I = π/4 (R⁴ − r⁴): Steifigkeit ∝ I, Bruchfestigkeit ∝ I / R; beides im Verhältnis zum Stab.
 */
export function rohr(k: number) {
  const aussen = 1 / Math.sqrt(1 - k * k);
  const steif = aussen ** 4 * (1 - k ** 4);
  return { aussen, innen: k * aussen, steif, fest: steif / aussen };
}

/** Bruchheilung auf dem Zeitregler 0 … 100; die Phasen gehen ineinander über. */
export const PHASEN = [
  { ab: 0, name: "Bluterguss", dauer: "die ersten Tage", text: "Aus den gerissenen Gefäßen läuft Blut in den Spalt und gerinnt. Zellen räumen auf und locken Helfer an." },
  { ab: 16, name: "Weicher Kallus", dauer: "beginnt nach ungefähr 1 bis 2 Wochen", text: "Knorpel und Fasern überbrücken den Spalt. Neue Blutgefäße wachsen hinein. Belasten kann man das noch nicht." },
  { ab: 42, name: "Harter Kallus", dauer: "ungefähr einige Wochen bis 3 Monate", text: "Der Knorpel wird zu Knochen. Eine dicke Wulst aus ungeordnetem Knochen hält die Enden fest." },
  { ab: 68, name: "Umbau", dauer: "ungefähr Monate bis Jahre", text: "Die Wulst wird abgebaut, die Markhöhle öffnet sich wieder. Am Ende sieht der Knochen fast aus wie vorher." },
] as const;
export const phase = (zeit: number) => PHASEN.reduce((n, p, i) => (zeit >= p.ab ? i : n), 0);

/**
 * Umbau eines Knochensäulchens auf dem Regler 0 … 100: erst gräbt sich ein Tunnel auf (`loch` 0 … 1 = Anteil des
 * Radius), dann wird er von außen nach innen gefüllt, bis nur der Kanal bleibt.
 */
export const KANAL = 0.2;
export function umbau(regler: number) {
  if (regler <= 45) return { bauen: false, loch: regler / 45 };
  return { bauen: true, loch: Math.max(KANAL, 1 - ((regler - 45) / 50) * (1 - KANAL)) };
}
