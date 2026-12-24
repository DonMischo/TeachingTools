/** Reiz und Impuls am Axon: Schwelle, Impulse je Sekunde, Leitungszeit und der Lauf im Bild. */
export const SCHWELLE = 4;
/** Impulse je Sekunde: unter der Schwelle keine, darüber um so mehr, je stärker der Reiz (0…10). */
export const frequenz = (reiz: number) => (reiz < SCHWELLE ? 0 : 10 + ((reiz - SCHWELLE) / (10 - SCHWELLE)) * 90);
/** Leitungsgeschwindigkeit in m/s. */
export const TEMPO_MIT = 100, TEMPO_OHNE = 1;
export const dauer = (meter: number, mitHuelle: boolean) => meter / (mitHuelle ? TEMPO_MIT : TEMPO_OHNE);

/** Größenvergleich: Zellkörper so groß wie ein Tennisball. */
export const SOMA_MM = 0.05, BALL_CM = 7, AXON_M = 1;
export const VERGROESSERUNG = (BALL_CM * 10) / SOMA_MM;
export const AXON_IM_MODELL_KM = (AXON_M * VERGROESSERUNG) / 1000;

/** Bildspalten der Schnürringe im Bild »Erregung«. */
export const RINGE = [22, 88, 154, 220, 286];
/** Zeitlupe des Bildes: ohne Hülle Bildpunkte je Sekunde, mit Hülle Sekunden je Sprung. */
const KRIECHEN = 56, SPRUNG = 0.28;

/** Wo ein Impuls `dt` Sekunden nach dem Reiz steht; `null`, wenn er das Bild verlassen hat. */
export function lage(dt: number, mitHuelle: boolean): number | null {
  if (mitHuelle) return RINGE[Math.floor(dt / SPRUNG)] ?? null;
  const x = RINGE[0] + dt * KRIECHEN;
  return x > 330 ? null : x;
}

export type Lauf = { zeit: number; reize: { t: number; staerke: number }[] };
export const LAUF_ANFANG: Lauf = { zeit: 0, reize: [] };

/** Abstand der Reize im Bild bei Dauerreiz, in Sekunden. */
const abstand = (reiz: number) => (reiz < SCHWELLE ? 1.5 : 40 / frequenz(reiz));

export const reize = (l: Lauf, staerke: number): Lauf => ({ ...l, reize: [...l.reize, { t: l.zeit, staerke }] });

export function weiter(l: Lauf, sekunden: number, reiz: number, dauerreiz: boolean): Lauf {
  const zeit = l.zeit + sekunden;
  const neu = { zeit, reize: l.reize.filter(r => zeit - r.t < 6) };
  const letzter = l.reize.at(-1);
  return dauerreiz && reiz > 0 && (!letzter || zeit - letzter.t >= abstand(reiz)) ? reize(neu, reiz) : neu;
}
