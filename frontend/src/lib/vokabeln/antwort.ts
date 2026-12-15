/**
 * Antworten vergleichen: richtig, fast richtig (Tippfehler) oder falsch.
 *
 * Verglichen wird ohne Groß-/Kleinschreibung, Satzzeichen und Klammerzusätze.
 * Akzente zählen nicht als Fehler, wenn die Lehrkraft sie erlaubt (`akzente: "egal"`);
 * dann ist »cafe« richtig, sonst »fast«.
 */
import type { Eintrag } from "./typen";

export type Urteil = "richtig" | "fast" | "falsch";
export type Optionen = {
  /** egal = Akzente werden ignoriert; zaehlen = nur »fast« ohne Akzent. */
  akzente?: "egal" | "zaehlen";
  /** Eine Tippfehler-Toleranz von einem Zeichen erlauben. */
  tippfehler?: boolean;
};

const OHNE_AKZENT = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ß/g, "ss");

/** Vergleichsform: klein, ohne Klammerzusatz und Satzzeichen, einfache Leerzeichen. */
export function normal(s: string): string {
  return s.toLowerCase().replace(/\([^)]*\)/g, " ").replace(/[.,;:!?¿¡"„“”'’`´]/g, m => (m === "'" || m === "’" ? "'" : " ")).replace(/\s+/g, " ").trim();
}

/** Damerau-Levenshtein (nur benachbarte Vertauschung), mit Abbruch über `max`. */
export function abstand(a: string, b: string, max = 3): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const k = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + k);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/** Englische Verben stehen oft mit »to«, Nomen mit Artikel: beides darf fehlen oder dastehen. */
function varianten(s: string, artikel: string[]): string[] {
  const n = normal(s);
  const aus = new Set<string>([n]);
  const teile = n.split(" ");
  if (teile.length > 1 && (teile[0] === "to" || artikel.includes(teile[0]))) aus.add(teile.slice(1).join(" "));
  if (teile.length > 1 && teile[0].endsWith("'") && artikel.includes(teile[0])) aus.add(teile.slice(1).join(" "));
  if (n.startsWith("l'") || n.startsWith("d'")) aus.add(n.slice(2));
  return [...aus];
}

/** Prüft eine Eingabe gegen alle richtigen Antworten. */
export function pruefe(eingabe: string, richtig: string[], opt: Optionen = {}, artikel: string[] = []): Urteil {
  const e = varianten(eingabe, artikel);
  if (!e[0]) return "falsch";
  const ziele = richtig.flatMap(r => varianten(r, artikel));
  if (ziele.some(z => e.includes(z))) return "richtig";
  if (ziele.some(z => e.some(x => OHNE_AKZENT(x) === OHNE_AKZENT(z)))) return opt.akzente === "zaehlen" ? "fast" : "richtig";
  if (opt.tippfehler !== false) {
    for (const z of ziele) for (const x of e) {
      const a = OHNE_AKZENT(x), b = OHNE_AKZENT(z);
      // Sehr kurze Wörter: ein Zeichen daneben ist schon ein anderes Wort (an/in, la/le)
      if (b.length >= 4 && abstand(a, b, 1) <= 1) return "fast";
      if (b.length >= 9 && abstand(a, b, 2) <= 2) return "fast";
    }
  }
  return "falsch";
}

/** Alle richtigen Antworten eines Wortes für die Richtung fremd→deutsch bzw. deutsch→fremd. */
export function richtige(e: Eintrag, richtung: "fd" | "df"): string[] {
  if (richtung === "fd") return e.deutsch;
  return [e.fremd, ...(e.artikel ? [`${e.artikel} ${e.fremd}`] : [])];
}

/** Welches andere Wort war gemeint? (Eingabe passt zu dessen Antwort.) */
export function verwechselt(eingabe: string, andere: Eintrag[], richtung: "fd" | "df", artikel: string[] = []): Eintrag | null {
  for (const a of andere) if (pruefe(eingabe, richtige(a, richtung), { tippfehler: false }, artikel) === "richtig") return a;
  return null;
}
