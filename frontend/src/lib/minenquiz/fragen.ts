/**
 * Fragen und Einstellungen des Minen-Quiz.
 *
 * Eine Frage hat eine oder mehrere richtige Antworten. Mit falschen Antworten
 * wird sie zur Auswahlfrage, ohne zur Freitextfrage (jede richtige Antwort
 * zählt, Groß-/Kleinschreibung und Leerzeichen egal). `stufe` 1–3 ist die
 * Schwierigkeit, nach der die DDA (dda.ts) auswählt.
 *
 * Die Lehrkraft legt alles in den Sitzungs-Einstellungen ab
 * (ToolSession.settings, für Lernende lesbar).
 */

export type Stufe = 1 | 2 | 3;

export interface Frage {
  id: string;
  text: string;
  richtig: string[];
  falsch: string[];
  stufe: Stufe;
}

export type Modus = "minen" | "quiz";

export interface Einstellungen {
  breite: number;
  hoehe: number;
  /** womit Lernende starten; umschalten können sie immer */
  modus: Modus;
  fragen: Frage[];
}

export const STUFEN: Record<Stufe, string> = { 1: "leicht", 2: "mittel", 3: "schwer" };

export const GRENZEN = { breite: [5, 30], hoehe: [5, 20] } as const;

const klemme = (x: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, Math.round(x)));

/** Wie viele Minen auf ein Feld passen: das erste Aufdecken bekommt ein freies 3×3. */
export function hoechstensMinen(breite: number, hoehe: number): number {
  return Math.max(1, breite * hoehe - 9);
}

/** Minen = Anzahl der Fragen, aber nie mehr, als aufs Feld passen. */
export function minenZahl(e: Pick<Einstellungen, "breite" | "hoehe" | "fragen">): number {
  return Math.max(1, Math.min(e.fragen.length, hoechstensMinen(e.breite, e.hoehe)));
}

export const istAuswahl = (f: Frage) => f.falsch.length > 0;

/** Für den Vergleich: klein, Leerzeichen zusammengefasst, Dezimalkomma = Punkt. */
export function normiere(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, " ").replace(/(\d),(\d)/g, "$1.$2");
}

export function pruefe(f: Frage, antwort: string): boolean {
  const a = normiere(antwort);
  return a !== "" && f.richtig.some(r => normiere(r) === a);
}

/** Antwortmöglichkeiten einer Auswahlfrage, gemischt; `ohne` lässt falsche weg (Hilfe der DDA). */
export function auswahl(f: Frage, zufall: () => number = Math.random, ohne = 0): string[] {
  const falsch = mische(f.falsch, zufall).slice(0, Math.max(1, f.falsch.length - ohne));
  return mische([f.richtig[0], ...falsch], zufall);
}

export function mische<T>(xs: readonly T[], zufall: () => number = Math.random): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(zufall() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const teile = (s: string) => s.split(";").map(t => t.trim()).filter(Boolean);

let zaehler = 0;
export const neueId = () => `f${Date.now().toString(36)}${(zaehler++).toString(36)}`;

/**
 * Mehrere Fragen aus Text, eine je Zeile:
 *   `Frage | richtig | falsch | falsch`
 * Mehrere richtige Antworten mit `;` trennen (`4; vier`). Ohne falsche
 * Antworten wird es eine Freitextfrage. Eine Ziffer 1–3 mit Doppelpunkt am
 * Anfang setzt die Stufe (`3: Frage | …`), sonst mittel.
 */
export function ausText(text: string): { fragen: Frage[]; fehler: string[] } {
  const fragen: Frage[] = [];
  const fehler: string[] = [];
  text.split(/\r?\n/).forEach((zeile, i) => {
    let z = zeile.trim();
    if (!z || z.startsWith("#")) return;
    let stufe: Stufe = 2;
    const m = z.match(/^([123])\s*:\s*/);
    if (m) { stufe = Number(m[1]) as Stufe; z = z.slice(m[0].length); }
    const [frage, richtig, ...falsch] = z.split("|").map(t => t.trim());
    const r = teile(richtig ?? "");
    if (!frage || r.length === 0) {
      fehler.push(`Zeile ${i + 1}: Frage und richtige Antwort fehlen (Frage | Antwort).`);
      return;
    }
    fragen.push({ id: neueId(), text: frage, richtig: r, falsch: falsch.filter(Boolean), stufe });
  });
  return { fragen, fehler };
}

/** Rückweg zu `ausText`. */
export function alsText(fragen: Frage[]): string {
  return fragen.map(f => [`${f.stufe}: ${f.text}`, f.richtig.join("; "), ...f.falsch].join(" | ")).join("\n");
}

export const BEISPIEL_FRAGEN: Frage[] = [
  { id: "b1", stufe: 1, text: "Wie viel ist 7 · 8?", richtig: ["56"], falsch: ["54", "64", "48"] },
  { id: "b2", stufe: 1, text: "Wie viele Beine hat eine Spinne?", richtig: ["8", "acht"], falsch: [] },
  { id: "b3", stufe: 1, text: "Welcher Planet ist der Sonne am nächsten?", richtig: ["Merkur"], falsch: ["Venus", "Mars", "Erde"] },
  { id: "b4", stufe: 2, text: "Wie heißt die Hauptstadt von Frankreich?", richtig: ["Paris"], falsch: [] },
  { id: "b5", stufe: 2, text: "Wie viel sind 25 % von 80?", richtig: ["20"], falsch: ["25", "16", "40"] },
  { id: "b6", stufe: 2, text: "Welches Gas brauchen Pflanzen für die Fotosynthese?", richtig: ["Kohlenstoffdioxid", "Kohlendioxid", "CO2"], falsch: ["Sauerstoff", "Stickstoff", "Helium"] },
  { id: "b7", stufe: 3, text: "Wie viel ist 2 hoch 10?", richtig: ["1024"], falsch: [] },
  { id: "b8", stufe: 3, text: "In welchem Jahr fiel die Berliner Mauer?", richtig: ["1989"], falsch: ["1990", "1961", "1987"] },
];

export const STANDARD: Einstellungen = { breite: 9, hoehe: 9, modus: "minen", fragen: BEISPIEL_FRAGEN };

function frageAus(x: unknown, i: number): Frage | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  const text = typeof o.text === "string" ? o.text.trim() : "";
  const liste = (v: unknown) => (Array.isArray(v) ? v.filter((s): s is string => typeof s === "string" && s.trim() !== "").map(s => s.trim()) : []);
  const richtig = liste(o.richtig);
  if (!text || richtig.length === 0) return null;
  const stufe = [1, 2, 3].includes(Number(o.stufe)) ? (Number(o.stufe) as Stufe) : 2;
  return { id: typeof o.id === "string" && o.id ? o.id : `f${i}`, text, richtig, falsch: liste(o.falsch), stufe };
}

/**
 * Einstellungen aus der Sitzung lesen. Ohne eigene Fragen gibt es die
 * Beispielfragen, damit das Spiel nie leer startet.
 */
export function einstellungenAus(settings: Record<string, unknown> | null | undefined): Einstellungen & { eigene: boolean } {
  const s = settings ?? {};
  const fragen = Array.isArray(s.fragen) ? s.fragen.map(frageAus).filter((f): f is Frage => f !== null) : [];
  return {
    breite: typeof s.breite === "number" ? klemme(s.breite, GRENZEN.breite) : STANDARD.breite,
    hoehe: typeof s.hoehe === "number" ? klemme(s.hoehe, GRENZEN.hoehe) : STANDARD.hoehe,
    modus: s.modus === "quiz" ? "quiz" : "minen",
    fragen: fragen.length ? fragen : BEISPIEL_FRAGEN,
    eigene: fragen.length > 0,
  };
}

/** Kennung in der JSON-Datei, damit sich fremde Dateien erkennen lassen. */
export const JSON_FORMAT = "tt-minenquiz";

/** Ein Fragensatz als JSON (Export, Bearbeiten als JSON). Ids bleiben draußen — sie sind nur intern. */
export function alsJson(e: Einstellungen): string {
  return JSON.stringify({
    format: JSON_FORMAT, version: 1,
    breite: e.breite, hoehe: e.hoehe, modus: e.modus,
    fragen: e.fragen.map(({ text, richtig, falsch, stufe }) => ({ stufe, text, richtig, falsch })),
  }, null, 2);
}

/**
 * JSON lesen (Import, Bearbeiten als JSON). Erlaubt ist das Format von
 * `alsJson` oder nur eine Liste von Fragen; fehlende Maße bleiben wie `bisher`.
 * Fehler nennen die Frage, damit man sie im Text findet.
 */
export function ausJson(text: string, bisher: Einstellungen): { einstellungen: Einstellungen } | { fehler: string } {
  let roh: unknown;
  try { roh = JSON.parse(text); } catch (e) { return { fehler: `Kein gültiges JSON: ${(e as Error).message}` }; }
  const o: Record<string, unknown> = Array.isArray(roh) ? { fragen: roh } : roh && typeof roh === "object" ? roh as Record<string, unknown> : {};
  if (!Array.isArray(o.fragen)) return { fehler: "Es fehlt die Liste »fragen«." };
  const fragen: Frage[] = [];
  for (let i = 0; i < o.fragen.length; i++) {
    const f = frageAus({ ...(o.fragen[i] as object), id: undefined }, i);
    if (!f) return { fehler: `Frage ${i + 1}: »text« und mindestens eine Antwort in »richtig« sind nötig.` };
    fragen.push({ ...f, id: neueId() });
  }
  if (fragen.length === 0) return { fehler: "Die Liste »fragen« ist leer." };
  const mass = klemmeMass(
    typeof o.breite === "number" ? o.breite : bisher.breite,
    typeof o.hoehe === "number" ? o.hoehe : bisher.hoehe,
  );
  const modus: Modus = o.modus === "quiz" ? "quiz" : o.modus === "minen" ? "minen" : bisher.modus;
  return { einstellungen: { ...mass, modus, fragen } };
}

export function klemmeMass(breite: number, hoehe: number): { breite: number; hoehe: number } {
  return { breite: klemme(breite, GRENZEN.breite), hoehe: klemme(hoehe, GRENZEN.hoehe) };
}
