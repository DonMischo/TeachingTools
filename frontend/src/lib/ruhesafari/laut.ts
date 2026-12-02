/**
 * Ruhe-Safari: aus Mikrofon-Samples wird ein ruhiger Lautstärkewert.
 *
 * Nichts wird aufgenommen oder verschickt: Es wird nur der Pegel des gerade
 * anliegenden Puffers gerechnet und über ein gleitendes Zeitfenster gemittelt.
 * So hebt ein einzelnes Husten den Wert kaum an.
 *
 * Skala »Pegel«: 0–100, entspricht dBFS + 100 (0 dBFS = 100 = Vollaussteuerung).
 * Ein stiller Raum liegt je nach Mikrofon bei etwa 25–40, Flüstern bei 40–50,
 * normales Reden bei 55–70.
 */
import type { Einstellungen, Lautstaerkeziel, Ziel } from "./typen";

/** Pegel (0–100) eines Puffers aus Samples zwischen −1 und 1. */
export function pegelAus(samples: ArrayLike<number>): number {
  if (samples.length === 0) return 0;
  let summe = 0;
  for (let i = 0; i < samples.length; i++) summe += samples[i] * samples[i];
  const rms = Math.sqrt(summe / samples.length);
  if (rms <= 0) return 0;
  return Math.max(0, Math.min(100, 20 * Math.log10(rms) + 100));
}

/** Gleitender Mittelwert über die letzten `fensterMs` Millisekunden. */
export class Glaetter {
  private werte: { t: number; v: number }[] = [];
  constructor(private fensterMs = 2000) {}

  neu(t: number, v: number): number {
    this.werte.push({ t, v });
    const grenze = t - this.fensterMs;
    while (this.werte.length > 1 && this.werte[0].t < grenze) this.werte.shift();
    return this.wert();
  }

  wert(): number {
    if (this.werte.length === 0) return 0;
    let s = 0;
    for (const w of this.werte) s += w.v;
    return s / this.werte.length;
  }

  leeren() { this.werte = []; }
}

/**
 * Grundrauschen des Raums (Lüfter, Rauschen des Mikrofons): das 10-%-Quantil
 * der geglätteten Werte der letzten zwei Minuten. Kurze Stille-Lücken reichen,
 * damit es auch in einer lauten Phase nicht mitwandert.
 */
export class Grundrauschen {
  private werte: { t: number; v: number }[] = [];
  constructor(private fensterMs = 120_000, private anteil = 0.1) {}

  neu(t: number, v: number): number {
    this.werte.push({ t, v });
    const grenze = t - this.fensterMs;
    while (this.werte.length > 1 && this.werte[0].t < grenze) this.werte.shift();
    const s = this.werte.map(w => w.v).sort((a, b) => a - b);
    return s[Math.min(s.length - 1, Math.floor(s.length * this.anteil))];
  }
}

/** So hoch steht Stille auf der Skala, wenn das Grundrauschen abgezogen wird. */
export const PEGEL_BASIS = 30;
/** Pegel über dem Grundrauschen, auf die gewohnte Skala gelegt (Stille = 30). */
export const relativ = (glatt: number, boden: number) => PEGEL_BASIS + Math.max(0, glatt - boden);

/** Anzeige-Balken: 25 = leer, 95 = voll – Stille steht dann fast ganz links. */
export const ANZEIGE_MIN = 25;
export const ANZEIGE_MAX = 95;
export const anzeigeAnteil = (p: number) => Math.max(0, Math.min(1, (p - ANZEIGE_MIN) / (ANZEIGE_MAX - ANZEIGE_MIN)));

export type Bandfilter = "aus" | "brummen" | "sprache";
/** Filter vor dem Messen: »brummen« schneidet tiefes Brummen ab, »sprache« lässt nur den Sprachbereich durch. */
export function filterKette(b: Bandfilter): { type: "highpass" | "lowpass"; frequency: number }[] {
  if (b === "brummen") return [{ type: "highpass", frequency: 150 }];
  if (b === "sprache") return [{ type: "highpass", frequency: 300 }, { type: "lowpass", frequency: 3400 }];
  return [];
}

/** Das, was vom AnalyserNode gebraucht wird (zum Testen ersetzbar). */
export interface Analysator {
  fftSize: number;
  getFloatTimeDomainData(ziel: Float32Array<ArrayBuffer>): void;
}

/** Liest den Analysator und glättet: ein Wert je Aufruf. */
export class Messer {
  private puffer: Float32Array<ArrayBuffer>;
  private glaetter: Glaetter;
  private rauschen = new Grundrauschen();
  constructor(private analysator: Analysator, fensterMs = 2000) {
    this.puffer = new Float32Array(analysator.fftSize);
    this.glaetter = new Glaetter(fensterMs);
  }

  /** roh: Pegel dieses Puffers; glatt: gleitendes Mittel; boden: Grundrauschen */
  messen(jetzt: number): { roh: number; glatt: number; boden: number } {
    this.analysator.getFloatTimeDomainData(this.puffer);
    const roh = pegelAus(this.puffer);
    const glatt = this.glaetter.neu(jetzt, roh);
    return { roh, glatt, boden: this.rauschen.neu(jetzt, glatt) };
  }
}

// ── Grenzen ────────────────────────────────────────────────────────────────

/** Feste Grenzen ohne Kalibrierung (Pegel). */
export const ZIEL_FEST: Record<Lautstaerkeziel, number> = { stumm: 45, einzel: 55, partner: 65 };
/** Abstand über dem kalibrierten Ruhepegel. */
export const ZIEL_ABSTAND: Record<Lautstaerkeziel, number> = { stumm: 6, einzel: 12, partner: 20 };

export const ZIEL_NAMEN: Record<Lautstaerkeziel, string> = {
  stumm: "Stumm", einzel: "Einzelarbeit", partner: "Partnerarbeit",
};

/**
 * Pegel, ab dem es »zu laut« ist. Mit abgezogenem Grundrauschen liegt Stille
 * bei PEGEL_BASIS – das wirkt wie eine laufende Kalibrierung.
 */
export function grenzeFuer(ziel: Ziel, cfg: Pick<Einstellungen, "kalibrierung"> & { rauschfilter?: { grundrauschen: boolean } }): number {
  if (typeof ziel === "number") return ziel;
  const basis = cfg.rauschfilter?.grundrauschen ? PEGEL_BASIS : cfg.kalibrierung;
  return basis != null ? basis + ZIEL_ABSTAND[ziel] : ZIEL_FEST[ziel];
}

/**
 * Ruhepegel aus den Messwerten der Kalibrierung: der Median, damit ein Stuhlrücken
 * oder Husten den Raum nicht lauter macht, als er ist.
 */
export function kalibriere(werte: number[]): number | null {
  if (werte.length === 0) return null;
  const s = [...werte].sort((a, b) => a - b);
  const m = s.length >> 1;
  const median = s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  return Math.round(median * 10) / 10;
}
