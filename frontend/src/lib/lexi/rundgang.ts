/**
 * Lexis Rundgänge: Schritt für Schritt durch ein Blatt einer Sim (Daten: src/module/<slug>/lexi.json).
 *
 * Alles hier ist reine Rechnung ohne React. Die Daten sind nur Text: Sie werden als Text gezeigt und
 * vorgelesen, nie als HTML, Link oder Auswahlregel ausgewertet. `pruefeLexi` wirft jedes Stück weg,
 * das nicht zur festen Form passt (Länge, Zeichen, Ereignisname); so kann auch eine Datei, die einmal
 * von Hand oder aus einem Editor kommt, nichts anderes tun als Text anzeigen.
 */

/** Ein Schritt: was Lexi sagt, worauf man achten soll, und was zum Weitergehen führt. */
export interface Schritt {
  id: string;
  titel?: string;
  /** Die Erklärung, kurz (zwei, drei Sätze). */
  text: string;
  /** »Achte auf …«: was man in der Sim sehen oder ausprobieren soll. */
  achte?: string;
  /** Ereignis, das den Schritt von selbst weiterschaltet (»geloest:speicher«, »erkundet:zoom«, »geaendert:qualitaet«). */
  bei?: string;
  /** Anderer Wortlaut fürs Vorlesen (Zahlen, Zeichen, die man anders spricht). */
  ton?: string;
}

export interface Rundgang {
  id: string;
  titel: string;
  /** Blatt/Reiter der Sim, zu dem er gehört (die Sim meldet ihn mit useLexiOrt); ohne: überall. */
  ort?: string;
  schritte: Schritt[];
}

export interface LexiDatei { rundgaenge: Rundgang[] }

export const GRENZEN = { rundgaenge: 20, schritte: 30, kennung: 40, titel: 80, text: 420, achte: 260, ton: 520 } as const;

const KENNUNG = /^[a-z0-9][a-z0-9-]*$/;
/** Ereignisse: Art, Doppelpunkt, Kennung (geloest:speicher, erkundet:zoom). `geaendert:<kennung>` meldet Lexi selbst,
 *  wenn jemand einen Regler, ein Auswahlfeld oder einen Schalter verstellt (lib/lexi/aenderung.ts). */
const EREIGNIS = /^(geloest|erkundet|geaendert):[A-Za-z0-9_-]{1,40}$/;
/** Etwas, das wie ein HTML-Tag aussieht. Wird als Text gezeigt, soll aber gar nicht erst in den Daten stehen. */
const TAG = /<\/?[a-zA-Z!][^>]*>/;

export const ereignisName = (art: "geloest" | "erkundet" | "geaendert", kennung: string) => `${art}:${kennung}`;

const istText = (x: unknown, max: number, min = 1): x is string =>
  typeof x === "string" && x.trim().length >= min && x.length <= max && !TAG.test(x);

function kennung(x: unknown): string | null {
  return typeof x === "string" && x.length <= GRENZEN.kennung && KENNUNG.test(x) ? x : null;
}

function pruefeSchritt(roh: unknown, wo: string, fehler: string[]): Schritt | null {
  if (!roh || typeof roh !== "object" || Array.isArray(roh)) { fehler.push(`${wo}: kein Objekt`); return null; }
  const r = roh as Record<string, unknown>;
  const id = kennung(r.id);
  if (!id) { fehler.push(`${wo}: id fehlt oder hat unerlaubte Zeichen`); return null; }
  if (!istText(r.text, GRENZEN.text)) { fehler.push(`${wo}: text fehlt, ist zu lang oder enthält ein Tag`); return null; }
  const s: Schritt = { id, text: r.text.trim() };
  for (const [feld, max] of [["titel", GRENZEN.titel], ["achte", GRENZEN.achte], ["ton", GRENZEN.ton]] as const) {
    if (r[feld] === undefined) continue;
    if (!istText(r[feld], max)) { fehler.push(`${wo}: ${feld} ist zu lang oder enthält ein Tag`); return null; }
    s[feld] = (r[feld] as string).trim();
  }
  if (r.bei !== undefined) {
    if (typeof r.bei !== "string" || !EREIGNIS.test(r.bei)) { fehler.push(`${wo}: bei »${String(r.bei)}« ist kein Ereignis`); return null; }
    s.bei = r.bei;
  }
  return s;
}

/**
 * Prüft eine Datei. Liefert, was brauchbar ist, und für jedes weggeworfene Stück einen Fehlertext.
 * Ein kaputter Schritt kippt nur seinen Rundgang nicht, er fehlt darin.
 */
export function pruefeLexi(roh: unknown): { datei: LexiDatei; fehler: string[] } {
  const fehler: string[] = [];
  const leer = { datei: { rundgaenge: [] }, fehler };
  const liste = roh && typeof roh === "object" ? (roh as Record<string, unknown>).rundgaenge : null;
  if (!Array.isArray(liste)) { fehler.push("rundgaenge fehlt"); return leer; }
  const rundgaenge: Rundgang[] = [];
  const gesehen = new Set<string>();
  liste.slice(0, GRENZEN.rundgaenge).forEach((x, i) => {
    const wo = `rundgaenge[${i}]`;
    const r = x && typeof x === "object" ? x as Record<string, unknown> : null;
    const id = r && kennung(r.id);
    if (!r || !id) { fehler.push(`${wo}: id fehlt oder hat unerlaubte Zeichen`); return; }
    if (gesehen.has(id)) { fehler.push(`${wo}: id »${id}« doppelt`); return; }
    if (!istText(r.titel, GRENZEN.titel) || !Array.isArray(r.schritte)) { fehler.push(`${wo}: titel oder schritte fehlen`); return; }
    const ort = r.ort === undefined ? undefined : kennung(r.ort);
    if (r.ort !== undefined && !ort) { fehler.push(`${wo}: ort hat unerlaubte Zeichen`); return; }
    const ids = new Set<string>();
    const schritte = r.schritte.slice(0, GRENZEN.schritte)
      .map((s, j) => pruefeSchritt(s, `${wo}.schritte[${j}]`, fehler))
      .filter((s): s is Schritt => {
        if (!s) return false;
        if (ids.has(s.id)) { fehler.push(`${wo}: Schritt-id »${s.id}« doppelt`); return false; }
        ids.add(s.id);
        return true;
      });
    if (!schritte.length) { fehler.push(`${wo}: kein brauchbarer Schritt`); return; }
    gesehen.add(id);
    rundgaenge.push({ id, titel: r.titel.trim(), ...(ort ? { ort } : {}), schritte });
  });
  return { datei: { rundgaenge }, fehler };
}

/** Die Rundgänge, die auf diesem Blatt angeboten werden: die dazu passenden, dann die ohne Ort. */
export function rundgaengeFuer(alle: Rundgang[], ort: string | null): Rundgang[] {
  const passend = alle.filter(r => r.ort && r.ort === ort);
  return [...passend, ...alle.filter(r => !r.ort)];
}

/** Nach dem Schritt `i`: der nächste, oder null am Ende. */
export const naechster = (r: Rundgang, i: number): number | null => (i + 1 < r.schritte.length ? i + 1 : null);

/** Soll das Ereignis den Schritt weiterschalten? Nur wenn er genau dieses erwartet. */
export const schaltetWeiter = (s: Schritt, ereignis: string): boolean => s.bei === ereignis;

/** Was Lexi vorliest: eigener Wortlaut (`ton`), sonst Titel, Text und »Achte auf«. */
export function vorlesetext(s: Schritt): string {
  if (s.ton) return s.ton;
  const satz = (t: string) => (/[.!?:]$/.test(t) ? t : `${t}.`);
  return [s.titel, s.text, s.achte ? `Achte darauf: ${s.achte}` : ""].filter(Boolean).map(t => satz(t as string)).join(" ");
}
