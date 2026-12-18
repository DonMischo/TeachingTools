/**
 * Ein Versuch als Aufzeichnung: was man getan hat, und wann.
 *
 * Die Welt ist deterministisch (fester Takt, feste Reihenfolge). Gleicher
 * Aufbau plus gleiche Eingaben zu den gleichen Zeiten ergibt also den gleichen
 * Versuch — und damit lässt sich eine Kettenreaktion **zurückspulen**: eine neue
 * Welt bis zum gewählten Zeitpunkt laufen lassen, statt Zustände zu speichern.
 *
 * Nicht aufgezeichnet wird das Greifen mit der Hand (ein Strom aus Zeigerlagen);
 * wer greift, macht den Versuch `unspulbar`.
 */
import { Beobachter, type LaborEreignis } from "./ereignis";
import type { Aufbau } from "./modell";
import { TAKT, Welt } from "./welt";

export type Eingabe =
  | { t: number; art: "wert"; teil: string; werte: Record<string, number> }
  | { t: number; art: "drehzahl"; verbinder: string; drehzahl: number }
  | { t: number; art: "loese"; verbinder: string };

export class Ablauf {
  eingaben: Eingabe[] = [];
  /** Falsch, sobald etwas dazukam, das sich nicht wiederholen lässt (Greifen). */
  spulbar = true;

  nimm(e: Eingabe) { this.eingaben.push(e); }
  unspulbar() { this.spulbar = false; }
}

/** Wendet eine Eingabe auf die Welt an — live und beim Spulen dieselbe Stelle. */
export function wende(welt: Welt, e: Eingabe) {
  if (e.art === "wert") welt.setzeTeilWert(e.teil, e.werte);
  else if (e.art === "drehzahl") welt.setzeDrehzahl(e.verbinder, e.drehzahl);
  else welt.loese(e.verbinder);
}

/**
 * Baut den Versuch neu bis zur Zeit `bis` (Sekunden) auf.
 *
 * Der Aufrufer bekommt die Welt (und muss sie irgendwann zerstören), den
 * Beobachter — mit seinem Gedächtnis für Flanken, damit es nach dem Spulen
 * ohne Doppelmeldung weitergeht — und alle Ereignisse bis dahin. `proTakt`
 * sieht jeden Takt, etwa für die Aufzeichnung der Messschreiber. Eingaben gelten ab dem Takt, in dem sie gemacht wurden —
 * so wie live, wo sie zwischen zwei Takten ankommen.
 */
export function spule(
  aufbau: Aufbau, eingaben: readonly Eingabe[], bis: number, proTakt?: (welt: Welt) => void,
): { welt: Welt; beobachter: Beobachter; ereignisse: LaborEreignis[] } {
  const welt = new Welt(aufbau);
  const beobachter = new Beobachter(aufbau);
  const ereignisse: LaborEreignis[] = [];
  let naechste = 0;
  const takte = Math.round(bis / TAKT);
  for (let i = 0; i < takte; i++) {
    while (naechste < eingaben.length && eingaben[naechste].t <= welt.t + 1e-9) wende(welt, eingaben[naechste++]);
    welt.schritt();
    ereignisse.push(...beobachter.beobachte(welt));
    proTakt?.(welt);
  }
  return { welt, beobachter, ereignisse };
}
