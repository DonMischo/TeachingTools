// Messung im Reaktionsrennen: Ablauf eines Versuchs, Grenzen und Auswertung. Alle Zeiten in ms, von außen hereingereicht.

export type Sinn = "sehen" | "hoeren";

export const VERSUCHE = 5;
/** Schneller ist körperlich nicht möglich: Dann war es geraten. */
const SCHNELLSTENS: Record<Sinn, number> = { sehen: 140, hoeren: 105 };
export const SPAETESTENS = 1500;
/** Zufällige Wartezeit bis zum Signal, `zufall` von 0 bis 1 */
export const wartezeit = (zufall: number) => 1200 + zufall * 2300;

type Ausgang = { art: "zeit"; ms: number } | { art: "frueh" } | { art: "verpasst" };

export type Messung = {
  sinn: Sinn;
  /** »warte«: Versuch läuft (beim Ton auch während des Tons), »jetzt«: das Licht-Signal ist an */
  phase: "bereit" | "warte" | "jetzt";
  /** Zeitpunkt, zu dem das Signal zu sehen oder zu hören ist */
  signal: number | null;
  zeiten: Record<Sinn, number[]>;
  letzte: Ausgang | null;
};

export type Ereignis =
  | { art: "sinn"; sinn: Sinn }
  /** beim Ton steht der Zeitpunkt schon beim Start fest */
  | { art: "start"; signal?: number }
  | { art: "an" }
  | { art: "gemalt"; zeit: number }
  | { art: "druck"; zeit: number }
  | { art: "verpasst" };

export const ANFANG: Messung = { sinn: "sehen", phase: "bereit", signal: null, zeiten: { sehen: [], hoeren: [] }, letzte: null };

const ende = (m: Messung, letzte: Ausgang): Messung => ({ ...m, phase: "bereit", signal: null, letzte });

export function messen(m: Messung, e: Ereignis): Messung {
  if (e.art === "sinn") return { ...ANFANG, sinn: e.sinn, zeiten: m.zeiten };
  if (e.art === "start") {
    if (m.phase !== "bereit") return m;
    // Nach fünf Versuchen beginnt eine neue Runde.
    const zeiten = m.zeiten[m.sinn].length < VERSUCHE ? m.zeiten : { ...m.zeiten, [m.sinn]: [] };
    return { ...m, phase: "warte", signal: e.signal ?? null, zeiten, letzte: null };
  }
  if (m.phase === "bereit") return m;
  if (e.art === "an") return { ...m, phase: "jetzt" };
  if (e.art === "gemalt") return m.phase === "jetzt" ? { ...m, signal: e.zeit } : m;
  if (e.art === "verpasst") return ende(m, { art: "verpasst" });
  const dauer = m.signal === null ? -1 : e.zeit - m.signal;
  if (dauer < SCHNELLSTENS[m.sinn]) return ende(m, { art: "frueh" });
  if (dauer > SPAETESTENS) return ende(m, { art: "verpasst" });
  const ms = Math.round(dauer);
  return ende({ ...m, zeiten: { ...m.zeiten, [m.sinn]: [...m.zeiten[m.sinn], ms] } }, { art: "zeit", ms });
}

/** Die mittlere von fünf Zeiten; vorher gibt es keine. */
export const median = (zeiten: number[]) => (zeiten.length < VERSUCHE ? null : [...zeiten].sort((a, b) => a - b)[(VERSUCHE - 1) / 2]);
