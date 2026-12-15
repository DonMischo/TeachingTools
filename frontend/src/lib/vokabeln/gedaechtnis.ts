/**
 * Gedächtnismodell je Spur (Wort × Richtung oder Lücke): FSRS-artig.
 *
 * Stabilität S = Tage, nach denen die Abrufwahrscheinlichkeit auf 90 % fällt.
 * Schwierigkeit D = 1 (leicht) bis 10 (schwer).
 * Standardparameter und Formeln nach FSRS-5 (open-spaced-repetition), von Hand
 * umgesetzt; es gibt bewusst keine Anpassung je Person (dafür bräuchte es ~1000
 * Antworten). Die Tests prüfen die Form (Monotonie, Grenzen), nicht Referenzwerte
 * der Originalbibliothek. Die Parameter stehen in `W` und lassen sich tauschen.
 *
 * Die Note (1 Nochmal, 2 Schwer, 3 Gut, 4 Leicht) bildet das System selbst aus
 * Richtigkeit und Antwortzeit (`note`); Kinder bewerten sich nicht selbst.
 */

export type Note = 1 | 2 | 3 | 4;

export type Spur = {
  /** Stabilität in Tagen. */
  s: number;
  /** Schwierigkeit 1–10. */
  d: number;
  /** Zeitpunkt der letzten Antwort (ms seit 1970). */
  t: number;
  /** Antworten insgesamt / davon falsch (Nochmal) / Fehlversuche nach Wissen (Lapses). */
  n: number;
  f: number;
  l: number;
  /** Median der letzten Antwortzeiten in ms. */
  rt: number;
  /** Letzte 8 Ergebnisse (1 = richtig, 0 = falsch), neueste zuletzt. */
  h: number[];
  /** Verwechslungen: Spur-ID (oder Wort) → Anzahl. */
  v: Record<string, number>;
};

export const W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192,
  1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
const DECAY = -0.5;
const FACTOR = 19 / 81;
export const TAG = 86_400_000;
export const ZIEL = 0.9;

const klemme = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** Abrufwahrscheinlichkeit nach `tage` Tagen bei Stabilität `s`. */
export const abruf = (tage: number, s: number): number => Math.pow(1 + FACTOR * Math.max(0, tage) / Math.max(s, 0.01), DECAY);

/** Abstand in Tagen, nach dem die Abrufwahrscheinlichkeit auf `r` sinkt. */
export const abstandFuer = (s: number, r = ZIEL): number => (s / FACTOR) * (Math.pow(r, 1 / DECAY) - 1);

export function abrufJetzt(sp: Spur | undefined, jetzt: number): number {
  if (!sp || !sp.n) return 0;
  return abruf((jetzt - sp.t) / TAG, sp.s);
}

const d0 = (note: Note) => klemme(W[4] - Math.exp(W[5] * (note - 1)) + 1, 1, 10);

export function neueSpur(): Spur {
  return { s: 0, d: 0, t: 0, n: 0, f: 0, l: 0, rt: 0, h: [], v: {} };
}

/** Aus Richtigkeit, Zeit und Hilfe die Note machen. `norm` ist die eigene Normalzeit in ms. */
export function note(erg: { urteil: "richtig" | "fast" | "falsch"; ms: number; hilfe?: boolean }, norm: number): Note {
  if (erg.urteil === "falsch") return 1;
  if (erg.urteil === "fast" || erg.hilfe) return 2;
  const q = erg.ms / Math.max(norm, 500);
  if (q > 1.6) return 2;
  if (q < 0.6) return 4;
  return 3;
}

/** Eine Antwort verbuchen. Gibt eine neue Spur zurück (nichts wird verändert). */
export function verbuche(alt: Spur | undefined, n: Note, ms: number, jetzt: number): Spur {
  const sp = alt && alt.n ? alt : neueSpur();
  const richtig = n >= 2;
  const h = [...sp.h, richtig ? 1 : 0].slice(-8);
  const rts = sp.rt && sp.n ? sp.rt * 0.7 + ms * 0.3 : ms; // gleitend, träge genug gegen Ausreißer
  const aus: Spur = { ...sp, n: sp.n + 1, f: sp.f + (n === 1 ? 1 : 0), t: jetzt, h, rt: Math.round(rts), v: { ...sp.v } };

  if (!sp.n) { // erste Antwort
    aus.s = W[n - 1];
    aus.d = d0(n);
    aus.l = n === 1 ? 1 : 0;
    return aus;
  }
  const tage = (jetzt - sp.t) / TAG;
  const r = abruf(tage, sp.s);
  // Schwierigkeit: Note 3 ändert nichts, Nochmal macht schwerer, Leicht leichter; Rückzug zur Mitte
  const delta = -W[6] * (n - 3);
  const dd = sp.d + delta * (10 - sp.d) / 9;
  aus.d = klemme(W[7] * d0(4) + (1 - W[7]) * dd, 1, 10);

  if (tage < 1) { // mehrfach am selben Tag: kurzfristige Stabilität
    const faktor = Math.exp(W[17] * (n - 3 + W[18]));
    aus.s = Math.max(0.01, sp.s * (n >= 3 ? Math.max(faktor, 1) : faktor));
  } else if (n === 1) {
    const s = W[11] * Math.pow(sp.d, -W[12]) * (Math.pow(sp.s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r));
    aus.s = Math.max(0.01, Math.min(s, sp.s));
    aus.l = sp.l + 1;
  } else {
    const schwer = n === 2 ? W[15] : 1;
    const leicht = n === 4 ? W[16] : 1;
    aus.s = sp.s * (1 + Math.exp(W[8]) * (11 - sp.d) * Math.pow(sp.s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) * schwer * leicht);
  }
  return aus;
}

/** Wann die Spur wieder fällig wird (ms). */
export const faelligAm = (sp: Spur, r = ZIEL): number => sp.t + abstandFuer(sp.s, r) * TAG;

export type Stufe = "neu" | "lernen" | "sicher" | "fest" | "problem";

/** Problemspur: oft falsch, schwierig oder zuletzt mehrfach daneben. */
export function istProblem(sp: Spur | undefined): boolean {
  if (!sp || !sp.n) return false;
  const letzte = sp.h.slice(-4);
  const zuletztFalsch = letzte.filter(x => x === 0).length;
  return sp.l >= 3 || (sp.d >= 8 && sp.n >= 3) || (letzte.length >= 3 && zuletztFalsch >= 2);
}

/** Ob die Spur oft verwechselt wird (Hilfe anbieten). */
export const hartnaeckig = (sp: Spur | undefined): boolean => !!sp && sp.l >= 4;

export function stufe(sp: Spur | undefined, jetzt: number): Stufe {
  if (!sp || !sp.n) return "neu";
  if (istProblem(sp)) return "problem";
  const r = abrufJetzt(sp, jetzt);
  if (sp.s >= 21 && r >= 0.8) return "fest";
  if (sp.s >= 4 && r >= 0.7) return "sicher";
  return "lernen";
}

/** Normalzeit je Aufgabenform (ms): gleitender Mittelwert der eigenen richtigen Antworten. */
export type Normzeiten = Record<string, { ms: number; n: number }>;
export const STANDARD_ZEIT: Record<string, number> = { wahl: 4500, tippen: 9000, luecke: 12000 };

export function normzeit(z: Normzeiten, form: string): number {
  const e = z[form];
  if (!e || e.n < 5) return STANDARD_ZEIT[form] ?? 8000;
  return e.ms;
}

export function normzeitAktualisieren(z: Normzeiten, form: string, ms: number): Normzeiten {
  const e = z[form] ?? { ms, n: 0 };
  const neu = e.n === 0 ? ms : e.ms * 0.9 + Math.min(ms, e.ms * 3) * 0.1;
  return { ...z, [form]: { ms: Math.round(neu), n: Math.min(e.n + 1, 999) } };
}
