/**
 * Export von Wortschatz und Grammatik, vor allem für KI (LLM):
 * Lehrkräfte wählen Lehrwerk und Kapitel und füttern damit eine KI, die Sätze und Texte
 * nur mit bekanntem Wortschatz schreibt. Das Ergebnis geht über den Import zurück.
 *
 * Der Export enthält nur Inhalt: nie Namen, nie Lernstände.
 */
import { normal } from "./antwort";
import { lehrwerkZumExport, zumExport } from "./satz";
import type { Eintrag, Kapitel, Lehrwerk, Sprache } from "./typen";
import { grammatikBis, reihenfolge, woerterbuchBis, type Band, type Bekannt } from "./woerterbuch";

export type Format = "voll" | "ki" | "text" | "csv" | "anki";
export type Inhalt = { woerter: boolean; grammatik: boolean; beispiele: boolean; saetze: boolean; notizen: boolean };

export type ExportOpt = {
  format: Format;
  /** Von Kapitel (nur ohne `kumulativ`) und bis Kapitel einschließlich; ohne Angabe alles. */
  von?: number;
  bis?: number;
  /** Alle bisher bekannten Wörter bis `bis`, auch aus Vorgänger-Bänden. */
  kumulativ: boolean;
  inhalt: Inhalt;
};

export const STANDARD_INHALT: Inhalt = { woerter: true, grammatik: true, beispiele: true, saetze: false, notizen: false };

/** Grobe Schätzung: etwa 3,5 Zeichen je Token (mehrsprachiger Text). */
export const tokens = (text: string): number => Math.ceil(text.length / 3.5);

function gewaehlt(baende: Band[], o: ExportOpt): Bekannt[] {
  const alle = woerterbuchBis(baende, o.bis);
  return o.kumulativ || o.von == null ? alle : alle.filter(e => e.band === baende.length - 1 && e.kap >= o.von!);
}

function kapitelAuswahl(baende: Band[], o: ExportOpt): Kapitel[] {
  const letzter = baende.length - 1;
  return reihenfolge(baende)
    .filter(s => o.kumulativ || s.band === letzter)
    .filter(s => (o.bis == null || s.band !== letzter || s.kapitel.nr <= o.bis) && (o.kumulativ || o.von == null || s.kapitel.nr >= o.von))
    .map(s => s.kapitel);
}

const csvZelle = (s: string) => (/[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

/** Ein Wort als Textzeile: »elephant (pl. elephants) = Elefant«. */
export function zeile(e: Eintrag, kap?: number): string {
  const fremd = [e.artikel, e.fremd].filter(Boolean).join(" ");
  const formen = e.formen.length ? ` (${e.formen.join(", ")})` : "";
  return `${fremd}${formen} = ${e.deutsch.join(" | ")}${kap != null ? ` [${kap}]` : ""}`;
}

export function prompt(sprache: Sprache, o: ExportOpt, bis?: number): string {
  return [
    `Du schreibst Übungsmaterial für Schülerinnen und Schüler (Fremdsprache: ${sprache.name}).`,
    "Verwende ausschließlich Wörter aus der Wortliste (dazu Eigennamen und Zahlen) und nur die aufgeführte Grammatik.",
    "Keine unbekannten Wörter, auch keine Synonyme. Kurze Sätze, passend zur Klassenstufe.",
    bis != null ? `Der Stand reicht bis Kapitel ${bis}.` : "",
    "Schreibe 10 Übungssätze mit je einer Lücke und antworte NUR mit JSON in diesem Format:",
    '{"saetze":[{"satz":"Yesterday we {{1}} to the zoo.","uebersetzung":"…","luecken":[{"nr":1,"antwort":"went","lemma":"go","typ":"form","kategorie":"simple-past-unregelmaessig","ablenker":["goed","gone"]}]}]}',
    '"typ" ist "form" (Grundform vorgegeben und Form eintippen), "wahl" (Auswahl, mind. zwei "ablenker") oder "wort" (Funktionswort).',
  ].filter(Boolean).join("\n");
}

export type Ausgabe = { text: string; dateiendung: string; mime: string; tokens: number; anzahl: number };

export function exportieren(baende: Band[], lehrwerk: Pick<Lehrwerk, "titel" | "sprache" | "jahrgang">, sprache: Sprache, o: ExportOpt): Ausgabe {
  const w = o.inhalt.woerter ? gewaehlt(baende, o) : [];
  const g = o.inhalt.grammatik ? grammatikBis(baende, o.bis).filter(x => o.kumulativ || o.von == null || x.kap >= o.von) : [];
  const stand = o.bis != null ? `bis Kapitel ${o.bis}` : "alle Kapitel";
  const bereinigt = (e: Eintrag): Eintrag => ({
    ...e, bsp: o.inhalt.beispiele ? e.bsp : "", bspDeutsch: o.inhalt.beispiele ? e.bspDeutsch : "", hilfe: o.inhalt.notizen ? e.hilfe : "",
  });
  let text = "";
  let anzahl = w.length;
  let endung = "json", mime = "application/json";

  if (o.format === "voll") {
    const kapitel = kapitelAuswahl(baende, o).map(k => ({
      ...k,
      eintraege: o.inhalt.woerter ? k.eintraege.map(bereinigt) : [],
      grammatik: o.inhalt.grammatik ? k.grammatik : [],
      saetze: o.inhalt.saetze ? k.saetze : [],
    }));
    anzahl = kapitel.reduce((s, k) => s + k.eintraege.length, 0);
    text = JSON.stringify(lehrwerkZumExport({ ...lehrwerk, kapitel }), null, 2);
  } else if (o.format === "ki") {
    const kopf = { sprache: sprache.code, ...(lehrwerk.jahrgang != null ? { jahrgang: lehrwerk.jahrgang } : {}), stand };
    text = JSON.stringify({
      ...kopf,
      woerter: w.map(e => ({ fremd: [e.artikel, e.fremd].filter(Boolean).join(" "), deutsch: e.deutsch, art: e.art,
        ...(e.formen.length ? { formen: e.formen } : {}), ...(o.inhalt.beispiele && e.bsp ? { bsp: e.bsp } : {}), kap: e.kap })),
      ...(o.inhalt.grammatik ? { grammatik: g.map(x => (x.beispiel ? `${x.name} (z. B. ${x.beispiel})` : x.name)) } : {}),
      regeln: ["Verwende nur Wörter aus 'woerter' (plus Eigennamen und Zahlen).", "Nutze nur die Grammatik aus 'grammatik'."],
    }, null, 1);
  } else if (o.format === "text") {
    endung = "txt"; mime = "text/plain";
    text = [`${sprache.name}, ${stand}`, ...(g.length ? ["", "Grammatik:", ...g.map(x => `- ${x.name}${x.beispiel ? ` (z. B. ${x.beispiel})` : ""}`)] : []),
      "", "Wörter:", ...w.map(e => zeile(e, e.kap))].join("\n");
  } else if (o.format === "csv") {
    endung = "csv"; mime = "text/csv";
    text = ["fremd;deutsch;art;artikel;formen;beispiel;kapitel", ...w.map(e => [e.fremd, e.deutsch.join(" | "), e.art, e.artikel, e.formen.join(" | "),
      o.inhalt.beispiele ? e.bsp : "", String(e.kap)].map(csvZelle).join(";"))].join("\n");
  } else {
    endung = "txt"; mime = "text/tab-separated-values";
    text = w.map(e => `${[e.artikel, e.fremd].filter(Boolean).join(" ")}\t${e.deutsch.join(", ")}\t${o.inhalt.beispiele ? e.bsp : ""}`).join("\n");
  }
  return { text, dateiendung: endung, mime, tokens: tokens(text), anzahl };
}

export function dateiname(lehrwerk: { titel: string }, o: ExportOpt, endung: string): string {
  const t = normal(lehrwerk.titel).replace(/[äöüß]/g, c => ({ ä: "ae", ö: "oe", ü: "ue", ß: "ss" }[c] ?? c)).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const kap = o.bis != null ? `-bis-kap${o.bis}` : "";
  return `vokabeln_${t || "lehrwerk"}${kap}-${o.format}.${endung}`;
}

export { zumExport };
