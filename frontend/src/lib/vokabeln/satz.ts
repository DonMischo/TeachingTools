/**
 * Vokabeltrainer: Kapitel und Lehrwerke prüfen, lesen, schreiben.
 *
 * Streng genug für den Editor, freundlich zu KI-Dateien: sammelt alle Fehler und
 * übernimmt nichts halb. Spiegel auf dem Server: api/vokabel_satz.py.
 * Eine Datei kann ein einzelnes Kapitel oder ein ganzes Lehrwerk sein (`lehrwerk` + `kapitel`).
 */
import { ARTEN, LUECKEN_TYPEN, type Art, type Eintrag, type Kapitel, type Lehrwerk, type Luecke, type LueckenTyp, type Satzaufgabe } from "./typen";

export const VERSION = 1;
export const MAX_EINTRAEGE = 400;
export const MAX_SAETZE = 300;
export const MAX_KAPITEL = 60;
export const MAX_TEXT = 200;
export const MAX_SATZ = 400;
export const MAX_TITEL = 120;

export type Pruefung<T> = { wert: T | null; fehler: string[] };

const text = (v: unknown, max = MAX_TEXT): string =>
  v == null ? "" : String(v).split(/\s+/).filter(Boolean).join(" ").slice(0, max);

const istObjekt = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** Liste aus Array oder aus einem Text mit Trennzeichen (; | oder Zeilenumbruch). */
function liste(v: unknown, max = MAX_TEXT): string[] {
  const roh = Array.isArray(v) ? v : typeof v === "string" ? v.split(/[;|\n]/) : [];
  return roh.map(x => text(x, max)).filter(Boolean);
}

export function eindeutig(bisher: Set<string>, wunsch: string, vorsatz: string): string {
  let id = wunsch || `${vorsatz}${bisher.size + 1}`;
  if (bisher.has(id)) { let n = 2; while (bisher.has(`${id}-${n}`)) n++; id = `${id}-${n}`; }
  bisher.add(id);
  return id;
}

export function pruefeEintrag(roh: unknown, wo: string, fehler: string[]): Omit<Eintrag, "id"> & { id: string } | null {
  if (!istObjekt(roh)) { fehler.push(`${wo}: ist kein Objekt.`); return null; }
  const fremd = text(roh.fremd ?? roh.wort ?? roh.word);
  const deutsch = liste(roh.deutsch ?? roh.uebersetzung ?? roh.translation);
  if (!fremd) fehler.push(`${wo}: 'fremd' fehlt.`);
  if (deutsch.length === 0) fehler.push(`${wo}: 'deutsch' fehlt.`);
  const art = text(roh.art ?? "nomen", 20).toLowerCase() as Art;
  if (!ARTEN.includes(art)) fehler.push(`${wo}: 'art' ${JSON.stringify(roh.art)} ist unbekannt (${ARTEN.join(", ")}).`);
  return {
    id: text(roh.id, 40), fremd, deutsch, art: ARTEN.includes(art) ? art : "sonstiges",
    artikel: text(roh.artikel, 10), formen: liste(roh.formen), bsp: text(roh.bsp ?? roh.beispiel, MAX_SATZ),
    bspDeutsch: text(roh.bspDeutsch, MAX_SATZ), hilfe: text(roh.hilfe, MAX_TEXT),
  };
}

function pruefeLuecke(roh: unknown, wo: string, fehler: string[]): Luecke | null {
  if (!istObjekt(roh)) { fehler.push(`${wo}: ist kein Objekt.`); return null; }
  const nr = typeof roh.nr === "number" ? roh.nr : Number(roh.nr);
  const antwort = text(roh.antwort ?? roh.answer);
  if (!Number.isInteger(nr) || nr < 1) fehler.push(`${wo}: 'nr' muss eine Zahl ab 1 sein.`);
  if (!antwort) fehler.push(`${wo}: 'antwort' fehlt.`);
  const typ = text(roh.typ ?? "form", 10) as LueckenTyp;
  if (!LUECKEN_TYPEN.includes(typ)) fehler.push(`${wo}: 'typ' ${JSON.stringify(roh.typ)} ist unbekannt (${LUECKEN_TYPEN.join(", ")}).`);
  const ablenker = liste(roh.ablenker);
  if (typ === "wahl" && ablenker.length < 2) fehler.push(`${wo}: bei 'wahl' mindestens zwei 'ablenker'.`);
  return {
    nr, antwort, alternativen: liste(roh.alternativen), lemma: text(roh.lemma, 60),
    typ: LUECKEN_TYPEN.includes(typ) ? typ : "form", kategorie: text(roh.kategorie, 60), ablenker,
  };
}

export function pruefeSatzaufgabe(roh: unknown, wo: string, fehler: string[]): Satzaufgabe | null {
  if (!istObjekt(roh)) { fehler.push(`${wo}: ist kein Objekt.`); return null; }
  const satz = text(roh.satz ?? roh.text, MAX_SATZ);
  if (!satz) fehler.push(`${wo}: 'satz' fehlt.`);
  const rohLuecken = roh.luecken ?? roh.gaps;
  if (!Array.isArray(rohLuecken) || rohLuecken.length === 0) fehler.push(`${wo}: 'luecken' fehlt oder ist leer.`);
  const luecken: Luecke[] = [];
  const nummern = new Set<number>();
  (Array.isArray(rohLuecken) ? rohLuecken : []).forEach((l, i) => {
    const g = pruefeLuecke(l, `${wo}, Lücke ${i + 1}`, fehler);
    if (!g) return;
    if (nummern.has(g.nr)) fehler.push(`${wo}: Lücke ${g.nr} kommt doppelt vor.`);
    nummern.add(g.nr);
    luecken.push(g);
  });
  for (const g of luecken) if (satz && !satz.includes(`{{${g.nr}}}`)) fehler.push(`${wo}: Platzhalter {{${g.nr}}} fehlt im Satz.`);
  const platzhalter = [...satz.matchAll(/\{\{(\d+)\}\}/g)].map(m => Number(m[1]));
  for (const p of platzhalter) if (!nummern.has(p)) fehler.push(`${wo}: {{${p}}} im Satz hat keine Lücke.`);
  return { id: text(roh.id, 40), satz, uebersetzung: text(roh.uebersetzung, MAX_SATZ), luecken };
}

export function pruefeKapitel(roh: unknown, wo = "Kapitel", vorgabeNr?: number): Pruefung<Kapitel> {
  const fehler: string[] = [];
  if (!istObjekt(roh)) return { wert: null, fehler: [`${wo}: ist kein Objekt.`] };
  const nr = roh.nr == null ? vorgabeNr ?? 1 : Number(roh.nr);
  if (!Number.isInteger(nr) || nr < 1) fehler.push(`${wo}: 'nr' muss eine ganze Zahl ab 1 sein.`);
  const titel = text(roh.titel ?? roh.title, MAX_TITEL);
  if (!titel) fehler.push(`${wo}: 'titel' fehlt.`);

  const rohEintraege = roh.eintraege ?? roh.woerter ?? [];
  const rohSaetze = roh.saetze ?? [];
  if (!Array.isArray(rohEintraege)) fehler.push(`${wo}: 'eintraege' muss eine Liste sein.`);
  if (!Array.isArray(rohSaetze)) fehler.push(`${wo}: 'saetze' muss eine Liste sein.`);
  if (Array.isArray(rohEintraege) && rohEintraege.length > MAX_EINTRAEGE) fehler.push(`${wo}: höchstens ${MAX_EINTRAEGE} Wörter.`);
  if (Array.isArray(rohSaetze) && rohSaetze.length > MAX_SAETZE) fehler.push(`${wo}: höchstens ${MAX_SAETZE} Sätze.`);

  const ids = new Set<string>();
  const eintraege: Eintrag[] = [];
  (Array.isArray(rohEintraege) ? rohEintraege.slice(0, MAX_EINTRAEGE) : []).forEach((e, i) => {
    const p = pruefeEintrag(e, `${wo}, Wort ${i + 1}`, fehler);
    if (p) eintraege.push({ ...p, id: eindeutig(ids, p.id, "w") });
  });
  const satzIds = new Set<string>();
  const saetze: Satzaufgabe[] = [];
  (Array.isArray(rohSaetze) ? rohSaetze.slice(0, MAX_SAETZE) : []).forEach((s, i) => {
    const p = pruefeSatzaufgabe(s, `${wo}, Satz ${i + 1}`, fehler);
    if (p) saetze.push({ ...p, id: eindeutig(satzIds, p.id, "s") });
  });
  const gramIds = new Set<string>();
  const grammatik = (Array.isArray(roh.grammatik) ? roh.grammatik : []).map((g, i) => {
    if (typeof g === "string") return { id: eindeutig(gramIds, "", "g"), name: text(g, 80), beispiel: "" };
    if (!istObjekt(g)) { fehler.push(`${wo}, Grammatik ${i + 1}: ist kein Objekt.`); return null; }
    const name = text(g.name, 80);
    if (!name) fehler.push(`${wo}, Grammatik ${i + 1}: 'name' fehlt.`);
    return { id: eindeutig(gramIds, text(g.id, 40), "g"), name, beispiel: text(g.beispiel, MAX_SATZ) };
  }).filter((g): g is NonNullable<typeof g> => g !== null);

  if (fehler.length) return { wert: null, fehler };
  return { wert: { nr, titel, grammatik, eintraege, saetze, bekannt: liste(roh.bekannt) }, fehler: [] };
}

export function pruefeLehrwerk(roh: unknown): Pruefung<Lehrwerk> {
  const fehler: string[] = [];
  if (!istObjekt(roh)) return { wert: null, fehler: ["Das ist kein Lehrwerk (ein JSON-Objekt wird erwartet)."] };
  if (roh.version != null && roh.version !== VERSION) fehler.push(`'version' ${String(roh.version)} wird nicht unterstützt (erwartet: ${VERSION}).`);
  const kopf = istObjekt(roh.lehrwerk) ? roh.lehrwerk : roh;
  const titel = text(kopf.titel, MAX_TITEL);
  const sprache = text(kopf.sprache, 10).toLowerCase();
  if (!titel) fehler.push("'titel' fehlt.");
  if (!sprache) fehler.push("'sprache' fehlt.");
  const jg = kopf.jahrgang == null || kopf.jahrgang === "" ? null : Number(kopf.jahrgang);
  if (jg != null && (!Number.isInteger(jg) || jg < 1 || jg > 13)) fehler.push("'jahrgang' muss eine Zahl von 1 bis 13 sein.");
  const rohKapitel = roh.kapitel;
  if (!Array.isArray(rohKapitel)) fehler.push("'kapitel' fehlt (eine Liste wird erwartet).");
  else if (rohKapitel.length > MAX_KAPITEL) fehler.push(`Höchstens ${MAX_KAPITEL} Kapitel.`);
  const kapitel: Kapitel[] = [];
  const nummern = new Set<number>();
  (Array.isArray(rohKapitel) ? rohKapitel.slice(0, MAX_KAPITEL) : []).forEach((k, i) => {
    const p = pruefeKapitel(k, `Kapitel ${i + 1}`, i + 1);
    fehler.push(...p.fehler);
    if (!p.wert) return;
    if (nummern.has(p.wert.nr)) fehler.push(`Kapitel ${i + 1}: Nummer ${p.wert.nr} kommt doppelt vor.`);
    nummern.add(p.wert.nr);
    kapitel.push(p.wert);
  });
  if (fehler.length) return { wert: null, fehler };
  kapitel.sort((a, b) => a.nr - b.nr);
  return { wert: { titel, sprache, jahrgang: jg, kapitel }, fehler: [] };
}

/** Eine Datei kann ein einzelnes Kapitel (mit `eintraege`/`saetze`) oder ein Lehrwerk sein. */
export type Datei = { art: "kapitel"; kapitel: Kapitel } | { art: "lehrwerk"; lehrwerk: Lehrwerk };

export function ausText(json: string, vorgabeNr?: number): { datei: Datei | null; fehler: string[] } {
  let daten: unknown;
  try { daten = JSON.parse(json); } catch { return { datei: null, fehler: ["Das ist kein gültiges JSON."] }; }
  if (istObjekt(daten) && Array.isArray(daten.kapitel)) {
    const p = pruefeLehrwerk(daten);
    return { datei: p.wert ? { art: "lehrwerk", lehrwerk: p.wert } : null, fehler: p.fehler };
  }
  const roh = istObjekt(daten) && istObjekt(daten.kapitel) ? daten.kapitel : daten;
  const k = pruefeKapitel(roh, "Kapitel", vorgabeNr);
  return { datei: k.wert ? { art: "kapitel", kapitel: k.wert } : null, fehler: k.fehler };
}

export const zumExport = (k: Kapitel) => ({
  nr: k.nr, titel: k.titel,
  ...(k.grammatik.length ? { grammatik: k.grammatik } : {}),
  eintraege: k.eintraege.map(e => ({ id: e.id, fremd: e.fremd, deutsch: e.deutsch, art: e.art,
    ...(e.artikel ? { artikel: e.artikel } : {}), ...(e.formen.length ? { formen: e.formen } : {}),
    ...(e.bsp ? { bsp: e.bsp } : {}), ...(e.bspDeutsch ? { bspDeutsch: e.bspDeutsch } : {}), ...(e.hilfe ? { hilfe: e.hilfe } : {}) })),
  ...(k.saetze.length ? { saetze: k.saetze } : {}),
  ...(k.bekannt.length ? { bekannt: k.bekannt } : {}),
});

export const lehrwerkZumExport = (l: Lehrwerk) => ({
  version: VERSION,
  lehrwerk: { titel: l.titel, sprache: l.sprache, ...(l.jahrgang != null ? { jahrgang: l.jahrgang } : {}) },
  kapitel: l.kapitel.map(zumExport),
});

export const kapitelAlsText = (k: Kapitel) => JSON.stringify({ version: VERSION, ...zumExport(k) }, null, 2);
export const lehrwerkAlsText = (l: Lehrwerk) => JSON.stringify(lehrwerkZumExport(l), null, 2);

/** Neues leeres Kapitel mit der nächsten Nummer. */
export function neuesKapitel(vorhandene: Pick<Kapitel, "nr">[], titel = ""): Kapitel {
  const nr = vorhandene.reduce((m, k) => Math.max(m, k.nr), 0) + 1;
  return { nr, titel: titel || `Kapitel ${nr}`, grammatik: [], eintraege: [], saetze: [], bekannt: [] };
}

export function neuerEintrag(vorhandene: Eintrag[]): Eintrag {
  const ids = new Set(vorhandene.map(e => e.id));
  let n = vorhandene.length + 1;
  while (ids.has(`w${n}`)) n++;
  return { id: `w${n}`, fremd: "", deutsch: [""], art: "nomen", artikel: "", formen: [], bsp: "", bspDeutsch: "", hilfe: "" };
}

// ── Import aus Tabelle und Liste ─────────────────────────────────────

/** Erkennt Tab, Semikolon oder Komma als Trenner (Excel, Quizlet, Anki). */
function trenner(kopfzeile: string): string {
  if (kopfzeile.includes("\t")) return "\t";
  if (kopfzeile.includes(";")) return ";";
  return ",";
}

function zeilenTeilen(z: string, t: string): string[] {
  if (t !== ",") return z.split(t).map(s => s.trim());
  const teile: string[] = []; let akt = ""; let q = false;
  for (const c of z) {
    if (c === '"') q = !q;
    else if (c === "," && !q) { teile.push(akt.trim()); akt = ""; }
    else akt += c;
  }
  teile.push(akt.trim());
  return teile;
}

/**
 * Tabelle aus Excel/Quizlet/Anki → Wörter. Spalten in dieser Reihenfolge:
 * fremd, deutsch, artikel, beispiel (alle ab »deutsch« optional). Eine Kopfzeile wird erkannt.
 * Mehrere Übersetzungen mit | oder ; innerhalb der Zelle (bei Semikolon-Tabellen nur |).
 */
export function ausTabelle(roh: string): { eintraege: Eintrag[]; fehler: string[] } {
  const zeilen = roh.split(/\r?\n/).map(z => z.trim()).filter(Boolean);
  const fehler: string[] = [];
  if (zeilen.length === 0) return { eintraege: [], fehler: ["Die Tabelle ist leer."] };
  const t = trenner(zeilen[0]);
  const istKopf = /^(fremd|wort|word|vokabel|vocabulary)\b/i.test(zeilen[0]);
  const eintraege: Eintrag[] = [];
  const ids = new Set<string>();
  zeilen.slice(istKopf ? 1 : 0).forEach((z, i) => {
    const s = zeilenTeilen(z, t);
    const wo = `Zeile ${i + 1 + (istKopf ? 1 : 0)}`;
    const e = pruefeEintrag({ fremd: s[0], deutsch: (s[1] ?? "").split("|"), artikel: s[2] ?? "", bsp: s[3] ?? "", art: s[2] ? "nomen" : "sonstiges" }, wo, fehler);
    if (e) eintraege.push({ ...e, id: eindeutig(ids, "", "w") });
  });
  return { eintraege, fehler };
}

/** »elephant = Elefant« je Zeile (auch »–«, »-«, Doppelpunkt, Tab). */
export function ausZeilen(roh: string): { eintraege: Eintrag[]; fehler: string[] } {
  const fehler: string[] = [];
  const eintraege: Eintrag[] = [];
  const ids = new Set<string>();
  roh.split(/\r?\n/).map(z => z.trim()).filter(Boolean).forEach((z, i) => {
    const m = z.match(/^(.+?)\s*(?:=|\t|\s[-–—]\s|:)\s*(.+)$/);
    if (!m) { fehler.push(`Zeile ${i + 1}: Trenner fehlt (»fremd = deutsch«).`); return; }
    const e = pruefeEintrag({ fremd: m[1], deutsch: m[2].split("|"), art: "sonstiges" }, `Zeile ${i + 1}`, fehler);
    if (e) eintraege.push({ ...e, id: eindeutig(ids, "", "w") });
  });
  return { eintraege, fehler };
}

/**
 * Satz mit Klammer-Markierung → Satzaufgabe: »Yesterday we [went](go) to the zoo.«
 * ([antwort](lemma); mehrere Lücken sind erlaubt, Nummern werden vergeben.)
 */
export function ausMarkierung(roh: string, kategorie = "", id = ""): Satzaufgabe | null {
  const luecken: Luecke[] = [];
  const satz = roh.trim().replace(/\[([^\]]+)\](?:\(([^)]*)\))?/g, (_m, a: string, l?: string) => {
    const nr = luecken.length + 1;
    luecken.push({ nr, antwort: text(a), alternativen: [], lemma: text(l ?? "", 60), typ: l ? "form" : "wort", kategorie, ablenker: [] });
    return `{{${nr}}}`;
  });
  return luecken.length ? { id, satz: text(satz, MAX_SATZ), uebersetzung: "", luecken } : null;
}

/** Satz mit Platzhaltern wieder als Markierung (für den Editor). */
export function alsMarkierung(s: Satzaufgabe): string {
  return s.satz.replace(/\{\{(\d+)\}\}/g, (_m, n: string) => {
    const g = s.luecken.find(l => l.nr === Number(n));
    return g ? `[${g.antwort}]${g.lemma ? `(${g.lemma})` : ""}` : "";
  });
}

export const BEISPIEL: Kapitel = {
  nr: 1, titel: "Unit 1 – At the zoo",
  grammatik: [{ id: "to-be", name: "to be", beispiel: "The elephant is big." }],
  eintraege: [
    { id: "w1", fremd: "elephant", deutsch: ["Elefant"], art: "nomen", artikel: "", formen: ["elephants"], bsp: "The elephant is big.", bspDeutsch: "Der Elefant ist groß.", hilfe: "" },
    { id: "w2", fremd: "big", deutsch: ["groß"], art: "adjektiv", artikel: "", formen: [], bsp: "", bspDeutsch: "", hilfe: "" },
    { id: "w3", fremd: "go", deutsch: ["gehen", "fahren"], art: "verb", artikel: "", formen: ["goes", "went", "gone"], bsp: "", bspDeutsch: "", hilfe: "" },
  ],
  saetze: [{ id: "s1", satz: "Yesterday we {{1}} to the zoo.", uebersetzung: "Gestern sind wir in den Zoo gegangen.",
    luecken: [{ nr: 1, antwort: "went", alternativen: [], lemma: "go", typ: "form", kategorie: "simple-past-unregelmaessig", ablenker: ["goed", "gone", "go"] }] }],
  bekannt: [],
};

/** Beispieldatei mit Anleitung (Schlüssel »_anleitung« wird beim Import ignoriert), für Menschen und KI. */
export function vorlageAlsText(art: "kapitel" | "lehrwerk"): string {
  const anleitung = [
    "Felder: fremd (Wort in der Fremdsprache), deutsch (Liste der Übersetzungen), art (nomen|verb|adjektiv|adverb|phrase|sonstiges), artikel (nur bei Nomen, sonst weglassen), formen (z. B. Mehrzahl oder Verbformen), bsp/bspDeutsch (Beispielsatz), hilfe (Eselsbrücke).",
    "Sätze mit Lücken: In satz steht {{1}}, {{2}} … für jede Lücke. Je Lücke: nr, antwort, lemma (Grundform, bei Formen), typ (form = eintippen, wahl = Auswahl, wort = Funktionswort), kategorie (Grammatikthema), ablenker (typische falsche Formen), alternativen (weitere richtige Antworten).",
    "Verwende nur Wörter und Grammatik, die bis zu diesem Kapitel bekannt sind. Wörter aus früheren Kapiteln stehen nicht noch einmal in eintraege.",
    "ids (w1, w2 …, s1 …) sind nur innerhalb eines Kapitels eindeutig und dürfen nach dem Üben nicht geändert werden.",
  ];
  const k = zumExport(BEISPIEL);
  return JSON.stringify(art === "kapitel"
    ? { _anleitung: anleitung, version: VERSION, ...k }
    : { _anleitung: anleitung, version: VERSION, lehrwerk: { titel: "Beispiel-Lehrwerk", sprache: "en", jahrgang: 5 }, kapitel: [k] }, null, 2);
}

/** Datei einlesen (nur Text, begrenzt), damit nichts Riesiges im Browser landet. */
export async function dateiText(f: File, maxBytes = 2_000_000): Promise<string> {
  if (f.size > maxBytes) throw new Error("Die Datei ist zu groß.");
  return f.text();
}
