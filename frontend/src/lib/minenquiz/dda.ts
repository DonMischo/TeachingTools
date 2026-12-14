/**
 * Dynamische Schwierigkeitsanpassung (DDA) fürs Minen-Quiz.
 *
 * Ein kleiner Mamdani-Fuzzy-Regler nach dem Vorbild von api/dda.py:
 * Eingänge sind die Fehlerquote und die mittlere Antwortzeit der letzten
 * Antworten, Ausgänge die Zielstufe (1 leicht … 3 schwer) und wie viel Hilfe
 * es gibt (0–100). Fuzzifizieren → Regeln (UND = min) → Zusammenfassen (max)
 * → Schwerpunkt.
 *
 * Die Antworten bleiben über Explosionen hinweg erhalten: der Regler lernt
 * die Person, nicht das Feld.
 */
import type { Frage, Stufe } from "./fragen";

export interface Antwort { ok: boolean; sekunden: number }

/** So viele Antworten zählen (die neuesten). */
export const FENSTER = 6;
/** Gedachte Antworten vor der ersten echten: zwei mit 40 % Fehlern und 20 s — ein ruhiger Anfang bei »mittel«. */
const VORAB = { anzahl: 2, fehler: 0.4, sekunden: 20 };

type Dreieck = readonly [number, number, number];

function dreieck(x: number, [a, b, c]: Dreieck): number {
  if (x === b) return 1;
  if (x < b) return a === b ? (x <= b ? 1 : 0) : x <= a ? 0 : (x - a) / (b - a);
  return b === c ? 1 : x >= c ? 0 : (c - x) / (c - b);
}

const FEHLER = { niedrig: [0, 0, 35], mittel: [20, 50, 80], hoch: [60, 100, 100] } as const satisfies Record<string, Dreieck>;
const ZEIT = { schnell: [0, 0, 15], mittel: [8, 20, 35], langsam: [25, 60, 60] } as const satisfies Record<string, Dreieck>;
const STUFE = { leicht: [1, 1, 1.8], mittel: [1.4, 2, 2.6], schwer: [2.2, 3, 3] } as const satisfies Record<string, Dreieck>;
const HILFE = { keine: [0, 0, 40], etwas: [20, 50, 80], viel: [60, 100, 100] } as const satisfies Record<string, Dreieck>;

type Regel = {
  fehler?: keyof typeof FEHLER;
  zeit?: keyof typeof ZEIT;
  stufe: keyof typeof STUFE;
  hilfe: keyof typeof HILFE;
};

/** Die Regelbasis: sicher und flott → schwerer, viele Fehler → leichter und mehr Hilfe. */
export const REGELN: Regel[] = [
  { fehler: "niedrig", zeit: "schnell", stufe: "schwer", hilfe: "keine" },
  { fehler: "niedrig", zeit: "mittel", stufe: "schwer", hilfe: "keine" },
  { fehler: "niedrig", zeit: "langsam", stufe: "mittel", hilfe: "keine" },
  { fehler: "mittel", zeit: "schnell", stufe: "mittel", hilfe: "keine" },
  { fehler: "mittel", zeit: "mittel", stufe: "mittel", hilfe: "etwas" },
  { fehler: "mittel", zeit: "langsam", stufe: "leicht", hilfe: "etwas" },
  { fehler: "hoch", stufe: "leicht", hilfe: "viel" },
];

/** Fehlerquote (0–100) und mittlere Zeit (s) der letzten Antworten, mit dem ruhigen Anfang verrechnet. */
export function kennzahlen(verlauf: readonly Antwort[]): { fehler: number; sekunden: number } {
  const neu = verlauf.slice(-FENSTER);
  const n = neu.length + VORAB.anzahl;
  const fehler = (neu.filter(a => !a.ok).length + VORAB.fehler * VORAB.anzahl) / n;
  const zeit = (neu.reduce((s, a) => s + Math.min(60, Math.max(0, a.sekunden)), 0) + VORAB.sekunden * VORAB.anzahl) / n;
  return { fehler: fehler * 100, sekunden: zeit };
}

function schwerpunkt(mengen: Record<string, Dreieck>, staerke: Map<string, number>, [lo, hi]: [number, number]): number {
  const SCHRITTE = 100;
  let zaehler = 0;
  let nenner = 0;
  for (let i = 0; i <= SCHRITTE; i++) {
    const x = lo + ((hi - lo) * i) / SCHRITTE;
    let grad = 0;
    for (const [name, s] of staerke) grad = Math.max(grad, Math.min(s, dreieck(x, mengen[name])));
    zaehler += x * grad;
    nenner += grad;
  }
  return nenner > 0 ? zaehler / nenner : (lo + hi) / 2;
}

export interface Anpassung {
  /** 1 … 3, stetig */
  ziel: number;
  /** die nächstgelegene Stufe */
  stufe: Stufe;
  /** 0 … 100 */
  hilfe: number;
  /** ab hier gibt es eine Hilfe zur Frage (eine falsche Antwort weniger bzw. der erste Buchstabe) */
  helfen: boolean;
}

export function anpassen(verlauf: readonly Antwort[]): Anpassung {
  const { fehler, sekunden } = kennzahlen(verlauf);
  const stufen = new Map<string, number>();
  const hilfen = new Map<string, number>();
  for (const r of REGELN) {
    const s = Math.min(
      r.fehler ? dreieck(fehler, FEHLER[r.fehler]) : 1,
      r.zeit ? dreieck(sekunden, ZEIT[r.zeit]) : 1,
    );
    if (s <= 0) continue;
    stufen.set(r.stufe, Math.max(stufen.get(r.stufe) ?? 0, s));
    hilfen.set(r.hilfe, Math.max(hilfen.get(r.hilfe) ?? 0, s));
  }
  const ziel = schwerpunkt(STUFE, stufen, [1, 3]);
  const hilfe = schwerpunkt(HILFE, hilfen, [0, 100]);
  return { ziel, stufe: Math.min(3, Math.max(1, Math.round(ziel))) as Stufe, hilfe, helfen: hilfe >= 55 };
}

/**
 * Die nächste Frage: die Stufe, die am nächsten am Ziel liegt; bei Gleichstand
 * der Zufall. `meide` (die eben falsch beantwortete) kommt nur, wenn sonst
 * nichts übrig ist.
 */
export function waehleFrage(pool: readonly Frage[], ziel: number, zufall: () => number = Math.random, meide?: string): Frage | null {
  if (pool.length === 0) return null;
  let beste: Frage | null = null;
  let bestWert = Infinity;
  for (const f of pool) {
    const wert = Math.abs(f.stufe - ziel) + (f.id === meide && pool.length > 1 ? 10 : 0) + zufall() * 0.4;
    if (wert < bestWert) { bestWert = wert; beste = f; }
  }
  return beste;
}

/** Hilfe zu einer Freitextfrage: der erste Buchstabe und die Länge. */
export function textHilfe(f: Frage): string {
  const a = f.richtig[0];
  return `Beginnt mit »${a.charAt(0)}« und hat ${a.length} Zeichen.`;
}
