/**
 * Hörmodell der Sim »Anatomie« (reine Funktionen): Ort eines Tons in der Schnecke (Greenwood),
 * Wanderwelle, Druckverstärkung im Mittelohr, Nervenimpulse, Laufzeit zwischen den Ohren
 * und die Lärm-Faustregel. Vereinfacht für den Unterricht.
 */
export type Ton = { hz: number; db: number };

export const HZ_MIN = 20, HZ_MAX = 20000;
const klemme = (v: number, von: number, bis: number) => Math.max(von, Math.min(bis, v));

/** Greenwood (Mensch): f = 165,4 · (10^(2,1·x) − 0,88), x = 0 an der Spitze. Ort: 0 = Eingang, 1 = Spitze. */
export function ort(hz: number): number {
  const x = Math.log10(klemme(hz, HZ_MIN, HZ_MAX) / 165.4 + 0.88) / 2.1;
  return klemme(1 - x, 0, 1);
}

export function hzAmOrt(s: number): number {
  return klemme(165.4 * (10 ** (2.1 * (1 - klemme(s, 0, 1))) - 0.88), HZ_MIN, HZ_MAX);
}

/** Lautstärke in dB → Höhe der Welle 0 … 1 (20 dB ≈ 0,08; 60 → 0,5; 100 → 1). */
export function staerke(db: number): number {
  const x = (db - 60) / 40;
  return klemme(0.5 + 0.46 * x + 0.04 * x * x, 0, 1);
}

/** Breite der Hüllkurve: flacher Anstieg vom Eingang her, steiler Abfall dahinter. */
const VOR = 0.16, HINTER = 0.045;

function einzel(t: Ton, s: number): number {
  const d = s - ort(t.hz);
  return staerke(t.db) * Math.exp(-((d / (d < 0 ? VOR : HINTER)) ** 2));
}

const stelle = (i: number, n: number) => (n > 1 ? i / (n - 1) : 0);

/** Hüllkurve der Wanderwelle vom Eingang (Index 0) zur Spitze; bei mehreren Tönen das Maximum. */
export function huelle(toene: Ton[], n: number): Float32Array {
  return Float32Array.from({ length: n }, (_, i) => Math.max(0, ...toene.map(t => einzel(t, stelle(i, n)))));
}

/** Phasenverzug in Schwingungen: wächst zum Gipfel hin auf 2,5, deshalb läuft die Welle zur Spitze. */
export const phase = (s: number, gipfel: number) => Math.min(6, 2.5 * (s / Math.max(gipfel, 0.05)) ** 2);

/** Momentbild der Membran zur Zeit `t` (Sekunden der Wirklichkeit). */
export function welle(toene: Ton[], n: number, t: number): Float32Array {
  return Float32Array.from({ length: n }, (_, i) => {
    const s = stelle(i, n);
    let summe = 0;
    for (const ton of toene) summe += einzel(ton, s) * Math.sin(2 * Math.PI * (ton.hz * t - phase(s, ort(ton.hz))));
    return klemme(summe, -1, 1);
  });
}

/** Schalldruck aller Töne zusammen, −1 … 1. */
export function schall(toene: Ton[], t: number): number {
  let summe = 0, gesamt = 0;
  for (const ton of toene) {
    const a = staerke(ton.db);
    summe += a * Math.sin(2 * Math.PI * ton.hz * t);
    gesamt += a;
  }
  return summe / Math.max(1, gesamt);
}

/**
 * Mittelohr: Trommelfell 55 mm² auf die Fußplatte 3,2 mm², dazu Hebel 1,3.
 * Ohne Knöchelchen käme nur etwa ein Tausendstel der Schallenergie in die Flüssigkeit.
 */
export function druckverstaerkung() {
  const faktor = (55 / 3.2) * 1.3;
  const ohneAnteil = 0.001;
  return { faktor, db: 20 * Math.log10(faktor), ohneAnteil, ohneDb: -10 * Math.log10(ohneAnteil) };
}

/** Impulse je Sekunde einer Nervenfaser: etwa 50 in Ruhe, höchstens etwa 250. */
export function impulse(db: number): number {
  return 50 + 200 / (1 + Math.exp(-(db - 55) / 10));
}

/**
 * Laufzeitunterschied zwischen den Ohren (Woodworth) in Sekunden.
 * Winkel: 0° = vorn, 90° = rechts. Positiv: rechts zuerst, negativ: links zuerst.
 */
export function laufzeit(winkelGrad: number): number {
  let w = ((((winkelGrad + 180) % 360) + 360) % 360) - 180;
  // Hinten ist spiegelgleich zu vorn.
  if (Math.abs(w) > 90) w = Math.sign(w) * (180 - Math.abs(w));
  const a = (w * Math.PI) / 180;
  return (0.0875 / 343) * (a + Math.sin(a));
}

/** Arbeitsschutz-Faustregel: 85 dB(A) acht Stunden lang, je 3 dB mehr nur halb so lang. In Minuten. */
export const erlaubteZeit = (db: number) => 480 * 2 ** ((85 - db) / 3);

export function zeitText(minuten: number): string {
  const wort = (n: number, eins: string, viele: string) => `${n} ${n === 1 ? eins : viele}`;
  if (minuten >= 60 * 48) return "mehrere Tage";
  if (minuten >= 60) return wort(Math.round(minuten / 60), "Stunde", "Stunden");
  if (minuten >= 1) return wort(Math.round(minuten), "Minute", "Minuten");
  const s = minuten * 60;
  return s >= 1 ? wort(Math.round(s), "Sekunde", "Sekunden") : "weniger als 1 Sekunde";
}

/** Schaden im Modell, 0 … 1: nichts unterhalb der Grenze, darüber mit jeder Verdopplung mehr. */
export function schaden(db: number, minuten: number): number {
  return klemme(Math.log2(minuten / erlaubteZeit(db)) / 8, 0, 1);
}
