/**
 * Passwort-Knacker (Vorbild: Hashcat): ein erfundenes Leck mit sechs Passwörtern, 24 Stunden Rechenzeit,
 * drei Angriffsarten. Gerechnet wird nur die Dauer (Versuche ÷ Tempo) – geknackt wird nichts Echtes.
 */
import { ganz, mische, waehle, type Zufall } from "./zufall";

/** Versuche pro Sekunde: eine Grafikkarte gegen einen schnellen Hash (z. B. MD5). */
export const TEMPO = 1e10;
export const BUDGET = 24 * 3600;

export const WOERTER = [
  "123456", "12345678", "passwort", "hallo", "hallo123", "qwertz", "schatz", "fussball", "ichliebedich", "sommer", "winter",
  "pferd", "katze", "hund", "sonne", "sonnenschein", "drache", "pizza", "schule", "admin", "pony", "einhorn", "minecraft", "dortmund",
];

export type Satz = { id: string; name: string; zeichen: string };
export const ZEICHENSAETZE: Satz[] = [
  { id: "ziffern", name: "Ziffern 0–9", zeichen: "0123456789" },
  { id: "klein", name: "Kleinbuchstaben a–z", zeichen: "abcdefghijklmnopqrstuvwxyz" },
  { id: "kleinziffern", name: "a–z und 0–9", zeichen: "abcdefghijklmnopqrstuvwxyz0123456789" },
  { id: "alnum", name: "A–Z, a–z, 0–9", zeichen: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789" },
  { id: "alle", name: "alle 95 Zeichen der Tastatur", zeichen: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 !\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~" },
];

export type Angriff = { art: "woerterbuch" } | { art: "regeln" } | { art: "brute"; satz: string; laenge: number };

const LEET: Record<string, string> = { 4: "a", "@": "a", 3: "e", 0: "o", 1: "i", "!": "i", 5: "s", $: "s", 7: "t" };

/** Passt das Passwort zu einem Wort plus Regeln (Großbuchstabe vorn, Ersetzungen 4→a, 3→e …, bis zu 4 Ziffern und ! am Ende)? */
export function regelTreffer(pw: string): boolean {
  const ohne = pw.replace(/!$/, "").replace(/[0-9]{1,4}$/, "");
  const kandidaten = new Set([pw, ohne, pw.replace(/!$/, ""), pw.replace(/[0-9]{1,4}!?$/, "")]);
  for (const k of kandidaten) {
    const ent = [...k.toLowerCase()].map(c => LEET[c] ?? c).join("");
    if (WOERTER.includes(k.toLowerCase()) || WOERTER.includes(ent)) return true;
  }
  return false;
}

export const versuche = (zeichen: number, laenge: number) => {
  let n = 0;
  for (let k = 1; k <= laenge; k++) n += zeichen ** k;
  return n;
};

/** Dauer eines Angriffs in Sekunden. */
export function dauer(a: Angriff): number {
  if (a.art === "woerterbuch") return 1;
  if (a.art === "regeln") return 20 * 60;
  const s = ZEICHENSAETZE.find(x => x.id === a.satz)!;
  return versuche(s.zeichen.length, a.laenge) / TEMPO;
}

export function knackt(a: Angriff, pw: string): boolean {
  if (a.art === "woerterbuch") return WOERTER.includes(pw);
  if (a.art === "regeln") return regelTreffer(pw);
  const s = ZEICHENSAETZE.find(x => x.id === a.satz)!;
  return pw.length <= a.laenge && [...pw].every(c => s.zeichen.includes(c));
}

/** Lesbare Dauer: »0,2 Sekunden«, »6 Stunden«, »3 Jahre«, »länger als das Universum alt ist«. */
export function lesbar(s: number): string {
  const f = (x: number, e: string, m: string) => `${x < 10 ? x.toLocaleString("de-DE", { maximumFractionDigits: 1 }) : Math.round(x).toLocaleString("de-DE")} ${x === 1 ? e : m}`;
  if (s < 1) return "unter 1 Sekunde";
  if (s < 60) return f(s, "Sekunde", "Sekunden");
  if (s < 3600) return f(s / 60, "Minute", "Minuten");
  if (s < 86400) return f(s / 3600, "Stunde", "Stunden");
  if (s < 86400 * 365) return f(s / 86400, "Tag", "Tage");
  const j = s / (86400 * 365);
  if (j > 1.4e10) return "länger, als das Universum alt ist";
  if (j > 1e6) return `${(j / 1e6).toLocaleString("de-DE", { maximumFractionDigits: 0 })} Millionen Jahre`;
  return f(j, "Jahr", "Jahre");
}

/** Ein erfundener »Fingerabdruck« (FNV-1a, 4×32 Bit) – sieht aus wie ein Hash, schützt aber nichts. */
export function hash(pw: string): string {
  let aus = "";
  for (let r = 0; r < 4; r++) {
    let h = 0x811c9dc5 ^ (r * 0x9e3779b9);
    for (const c of pw) { h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
    aus += (h >>> 0).toString(16).padStart(8, "0");
  }
  return aus;
}

const zufallsText = (r: Zufall, zeichen: string, n: number) => Array.from({ length: n }, () => zeichen[ganz(r, zeichen.length)]).join("");

export type Konto = { nutzer: string; pw: string; art: "liste" | "wortzahl" | "leet" | "kurz" | "mittel" | "stark" | "satz" };

/** Sechs Konten: drei schwache, zwei mittlere, eines, das in 24 Stunden niemand knackt. */
export function leck(r: Zufall): Konto[] {
  const namen = mische(r, ["lena", "tim", "noah", "emma", "ben", "lea", "finn", "mila", "paul", "ida"]);
  const alnum = ZEICHENSAETZE[3].zeichen;
  let mittel = "";
  do mittel = zufallsText(r, alnum, 8); while (!(/[A-Z]/.test(mittel) && /[a-z]/.test(mittel) && /[0-9]/.test(mittel)));
  const konten: Konto[] = [
    { nutzer: "", pw: waehle(r, ["123456", "passwort", "hallo123", "qwertz", "schatz", "ichliebedich"]), art: "liste" },
    { nutzer: "", pw: waehle(r, ["Sommer2024", "pferd123", "Katze07", "Drache1999", "pizza2010!"]), art: "wortzahl" },
    { nutzer: "", pw: waehle(r, ["P4ssw0rt", "H4ll0!", "S0nn3nsch3in", "Dr4ch3"]), art: "leet" },
    { nutzer: "", pw: zufallsText(r, ZEICHENSAETZE[2].zeichen, 6), art: "kurz" },
    { nutzer: "", pw: mittel, art: "mittel" },
    ganz(r, 2) === 0
      ? { nutzer: "", pw: `${waehle(r, ["pinguin", "toaster", "wolke", "giraffe"])}-${waehle(r, ["tanzt", "singt", "schläft", "rechnet"])}-${waehle(r, ["auf", "unter", "neben"])}-${waehle(r, ["blauem", "rostigem", "kaltem"])}-${waehle(r, ["eis", "dach", "mond"])}`, art: "satz" }
      : { nutzer: "", pw: zufallsText(r, ZEICHENSAETZE[4].zeichen.replace(" ", ""), 14), art: "stark" },
  ];
  return mische(r, konten).map((k, i) => ({ ...k, nutzer: namen[i] }));
}

export const NOETIG = 4;

/** Wie lange bräuchte Durchprobieren für dieses Passwort (kleinster passender Zeichensatz)? Wörter fallen sofort. */
export function schaetze(pw: string): { sekunden: number; grund: string } {
  if (!pw) return { sekunden: 0, grund: "" };
  if (WOERTER.includes(pw)) return { sekunden: 1, grund: "steht in jeder Liste häufiger Passwörter" };
  if (regelTreffer(pw)) return { sekunden: 20 * 60, grund: "ein bekanntes Wort mit üblichen Abwandlungen" };
  const satz = ZEICHENSAETZE.find(s => [...pw].every(c => s.zeichen.includes(c))) ?? { zeichen: { length: 150 }, name: "Sonderzeichen" };
  return { sekunden: versuche(satz.zeichen.length, pw.length) / TEMPO, grund: `${pw.length} Zeichen aus ${satz.zeichen.length} möglichen` };
}

export const punkte = (geknackt: number, rest: number) => geknackt * 60 + Math.round((rest / BUDGET) * 60);
