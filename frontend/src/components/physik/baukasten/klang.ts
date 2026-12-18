/**
 * Ein Glockenton aus der Schwingungsgleichung: der Grundton und ein paar
 * unharmonische Obertöne, die in der Luft schnell verklingen.
 *
 * Browser spielen erst nach einer Berührung der Seite Ton ab; wer einen Versuch
 * gestartet hat, hat sie schon angetippt. Wo es keinen Ton gibt (Tests, ältere
 * Browser), bleibt es still und nichts bricht ab.
 */
let kontext: AudioContext | null = null;

/** Die Teiltöne einer Glocke im Verhältnis zum Grundton und ihre Lautstärke. */
const TEILTOENE: [number, number][] = [[1, 1], [2.0, 0.5], [2.76, 0.4], [5.4, 0.2]];

export function klingeln(frequenz: number, lautstaerke = 0.12): void {
  try {
    const AC = typeof window === "undefined" ? undefined : window.AudioContext;
    if (!AC) return;
    kontext ??= new AC();
    if (kontext.state === "suspended") void kontext.resume();
    const jetzt = kontext.currentTime;
    const aus = kontext.createGain();
    aus.gain.setValueAtTime(lautstaerke, jetzt);
    aus.gain.exponentialRampToValueAtTime(0.0001, jetzt + 2.4);
    aus.connect(kontext.destination);
    for (const [faktor, anteil] of TEILTOENE) {
      const o = kontext.createOscillator();
      const g = kontext.createGain();
      o.frequency.value = frequenz * faktor;
      g.gain.value = anteil / TEILTOENE.length;
      o.connect(g).connect(aus);
      o.start(jetzt);
      o.stop(jetzt + 2.5);
    }
  } catch {
    // kein Ton — kein Problem
  }
}
