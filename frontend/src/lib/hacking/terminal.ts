/**
 * Terminal-Knacker (Vorbild: die Terminals aus Fallout, eigene Regeln).
 * Das Passwort steht unter lauter Wörtern gleicher Länge. Wer rät, erfährt,
 * an wie vielen Stellen das Wort mit dem Passwort übereinstimmt (»Treffer«).
 */
import { ganz, mische, type Zufall } from "./zufall";

export const WOERTER: Record<number, string[]> = {
  5: ["PROXY", "LOGIN", "TOKEN", "ADMIN", "CRACK", "SHELL", "PATCH", "TRACE", "VIRUS", "ROUTE", "CLOUD", "PIXEL", "BYTES"],
  6: ["SERVER", "KERNEL", "SOCKET", "ROUTER", "BINARY", "CIPHER", "SCRIPT", "MODULE", "BUFFER", "PACKET", "DAEMON", "SHADOW", "ACCESS", "SYSTEM", "CRYPTO", "NEURAL", "MATRIX"],
  7: ["NETWORK", "PROCESS", "CONSOLE", "PAYLOAD", "MACHINE", "PROGRAM", "CONNECT", "DECRYPT", "LOGGING", "ANDROID", "DIGITAL", "ENCRYPT", "HACKING"],
};

export const gleichstand = (a: string, b: string): number => [...a].filter((c, i) => b[i] === c).length;

export type TerminalRunde = { laenge: number; woerter: string[]; passwort: string; versuche: number };

/** Wählt Wörter, die sich ein wenig mit dem Passwort überschneiden — sonst gäbe es nur Nullen. */
export function erzeuge(r: Zufall, laenge: 5 | 6 | 7, anzahl = 9, versuche = 4): TerminalRunde {
  const alle = mische(r, WOERTER[laenge]);
  const passwort = alle[0];
  const rest = alle.slice(1);
  const aehnlich = rest.filter(w => gleichstand(w, passwort) >= 1);
  const andere = rest.filter(w => gleichstand(w, passwort) === 0);
  const gewaehlt = [...aehnlich.slice(0, Math.ceil(anzahl / 2)), ...andere].slice(0, anzahl - 1);
  const mehr = rest.filter(w => !gewaehlt.includes(w));
  while (gewaehlt.length < anzahl - 1 && mehr.length) gewaehlt.push(mehr.shift()!);
  return { laenge, woerter: mische(r, [passwort, ...gewaehlt]), passwort, versuche };
}

const MUELL = "!@#$%^&*()_+-=[]{};:'\",.<>/?|\\~`";

/** Das Terminal-Fenster: Zeilen aus Datenmüll, in die die Wörter eingestreut sind. */
/** Klammerpaare im Datenmüll: Anklicken entfernt ein falsches Wort oder füllt die Versuche auf (wie bei Fallout 3/4). */
export type Stueck = { text: string; wort?: string; klammer?: { id: number; art: "dud" | "reset" } };
export function zeilen(r: Zufall, woerter: string[], zeilenAnzahl = 14, breite = 24, klammern = 0): Stueck[][] {
  const platz = Array.from({ length: zeilenAnzahl }, () => [] as Stueck[]);
  const zeilenFuerWort = mische(r, Array.from({ length: zeilenAnzahl }, (_, i) => i)).slice(0, woerter.length);
  const proZeile = new Map<number, string>();
  zeilenFuerWort.forEach((z, i) => proZeile.set(z, woerter[i]));
  const muell = (n: number) => Array.from({ length: n }, () => MUELL[ganz(r, MUELL.length)]).join("");
  const paare = [["(", ")"], ["[", "]"], ["{", "}"], ["<", ">"]];
  const klammerZeilen = new Set(mische(r, Array.from({ length: zeilenAnzahl }, (_, i) => i).filter(i => !proZeile.has(i))).slice(0, klammern));
  let klammerId = 0;
  for (let z = 0; z < zeilenAnzahl; z++) {
    const w = proZeile.get(z);
    if (!w && klammerZeilen.has(z)) {
      const [o, c] = paare[ganz(r, paare.length)];
      const innen = 2 + ganz(r, 4);
      const vor = ganz(r, breite - innen - 2 + 1);
      if (vor) platz[z].push({ text: muell(vor) });
      // Etwa jedes zweite Paar entfernt ein falsches Wort, die anderen füllen die Versuche auf
      platz[z].push({ text: o + muell(innen).replace(/[()[\]{}<>]/g, "*") + c, klammer: { id: klammerId++, art: r() < 0.5 ? "dud" : "reset" } });
      const nach = breite - innen - 2 - vor;
      if (nach > 0) platz[z].push({ text: muell(nach) });
      continue;
    }
    if (!w) { platz[z].push({ text: muell(breite) }); continue; }
    const vor = ganz(r, breite - w.length + 1);
    if (vor) platz[z].push({ text: muell(vor) });
    platz[z].push({ text: w, wort: w });
    const nach = breite - w.length - vor;
    if (nach > 0) platz[z].push({ text: muell(nach) });
  }
  return platz;
}
