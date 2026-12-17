/**
 * Karteikarten-Builder: Kartensatz prüfen, lesen, schreiben und auf A4-Bögen verteilen.
 *
 * Eine Karte hat ein Thema (Kopf, bestimmt die Farbe), optional eine Überschrift
 * und eine kurze Liste Fakten. Sechs Karten passen auf einen A4-Bogen (2 × 3).
 * Überschrift und Fakten dürfen LaTeX-Formeln enthalten (siehe formel.ts).
 * Sätze liegen in der Bibliothek der Lehrkraft (api/aktivitaeten/karteikarten), als Datei oder, ohne Konto, als Entwurf im Browser.
 */
export const VERSION = 1;
export const PRO_SEITE = 6;
export const MAX_KARTEN = 120;
export const MAX_FAKTEN = 8;
export const MAX_THEMA = 40;
export const MAX_UEBERSCHRIFT = 80;
export const MAX_FAKT = 200;
export const MAX_TITEL = 120;

export type Karte = { id: string; thema: string; titel: string; fakten: string[]; icon: string };
export type Kartensatz = { titel: string; fach: string; karten: Karte[] };
export type Pruefung = { satz: Kartensatz | null; fehler: string[] };

/** Auf die Höchstlänge kürzen. Mit Formeln das Doppelte: LaTeX-Quelltext ist viel länger als das Gesetzte. */
export const kuerzen = (s: string, max: number) => s.slice(0, s.includes("$") ? 2 * max : max);

const text = (v: unknown, max: number): string =>
  v == null ? "" : kuerzen(String(v).split(/\s+/).filter(Boolean).join(" "), max);

const istObjekt = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** Fakten aus Liste oder aus einem Text mit Zeilenumbrüchen. */
function faktenAus(v: unknown): string[] {
  const roh = Array.isArray(v) ? v : typeof v === "string" ? v.split(/\r?\n/) : [];
  return roh.map(f => text(f, MAX_FAKT)).filter(Boolean);
}

/** Streng genug für den Editor, freundlich zu KI-Dateien: sammelt alle Fehler, übernimmt nichts halb. */
export function pruefeSatz(daten: unknown): Pruefung {
  const fehler: string[] = [];
  if (!istObjekt(daten)) return { satz: null, fehler: ["Das ist kein Kartensatz (ein JSON-Objekt wird erwartet)."] };
  if (daten.version != null && daten.version !== VERSION) fehler.push(`'version' ${String(daten.version)} wird nicht unterstützt (erwartet: ${VERSION}).`);
  const titel = text(daten.titel, MAX_TITEL);
  if (!titel) fehler.push("'titel' fehlt.");
  const liste = daten.karten ?? daten.cards;
  if (!Array.isArray(liste) || liste.length === 0) fehler.push("'karten' fehlt oder ist leer.");
  const karten: Karte[] = [];
  if (Array.isArray(liste)) {
    if (liste.length > MAX_KARTEN) fehler.push(`Höchstens ${MAX_KARTEN} Karten (hier: ${liste.length}).`);
    const ids = new Set<string>();
    liste.slice(0, MAX_KARTEN).forEach((k, i) => {
      const n = `Karte ${i + 1}`;
      if (!istObjekt(k)) { fehler.push(`${n}: ist kein Objekt.`); return; }
      const thema = text(k.thema ?? k.topic, MAX_THEMA);
      const fakten = faktenAus(k.fakten ?? k.fakt ?? k.facts);
      if (!thema) fehler.push(`${n}: 'thema' fehlt.`);
      if (fakten.length === 0) fehler.push(`${n}: mindestens ein Fakt in 'fakten' fehlt.`);
      if (fakten.length > MAX_FAKTEN) fehler.push(`${n}: höchstens ${MAX_FAKTEN} Fakten (hier: ${fakten.length}).`);
      let id = text(k.id, 40) || `k${i + 1}`;
      if (ids.has(id)) { fehler.push(`${n}: id '${id}' ist doppelt.`); id = `${id}-${i + 1}`; }
      ids.add(id);
      karten.push({ id, thema, titel: text(k.titel ?? k.ueberschrift, MAX_UEBERSCHRIFT), fakten: fakten.slice(0, MAX_FAKTEN), icon: [...String(k.icon ?? "").trim()].slice(0, 2).join("") });
    });
  }
  if (fehler.length) return { satz: null, fehler };
  return { satz: { titel, fach: text(daten.fach, 60), karten }, fehler: [] };
}

/**
 * KI-Dateien schreiben oft `"$\frac{1}{2}$"` mit einfachem Backslash. JSON liest `\f` dann als
 * Seitenvorschub (die Formel ist still kaputt) oder bricht bei `\s` ganz ab. Deshalb werden
 * einzelne Backslashes innerhalb von Formeln vor dem Lesen verdoppelt; richtige Dateien bleiben gleich.
 */
export function formelnRetten(json: string): string {
  // Ein schon verdoppelter Backslash, \" , \/ und \u00e4 (Python schreibt Umlaute so) bleiben, jeder andere wird verdoppelt.
  const verdoppeln = (s: string) => s.replace(/\\([\\"/]|u[0-9a-fA-F]{4})|\\/g, (m, paar) => (paar ? m : "\\\\"));
  return json.replace(/"(?:[^"\\]|\\.)*"/g, literal => (!literal.includes("$") ? literal : literal
    .replace(/\\\\|\\\$/g, m => (m === "\\$" ? "\\\\$" : m))
    .replace(/\$\$[^$]+?\$\$|\$(?!\s)(?:\\.|[^$\\])+?\$/g, verdoppeln)));
}

export function ausText(json: string): Pruefung {
  let daten: unknown;
  try { daten = JSON.parse(formelnRetten(json)); } catch { return { satz: null, fehler: ["Das ist kein gültiges JSON."] }; }
  return pruefeSatz(daten);
}

export function zumExport(satz: Kartensatz) {
  return {
    version: VERSION,
    titel: satz.titel,
    ...(satz.fach ? { fach: satz.fach } : {}),
    karten: satz.karten.map(k => ({ id: k.id, thema: k.thema, ...(k.titel ? { titel: k.titel } : {}), ...(k.icon ? { icon: k.icon } : {}), fakten: k.fakten })),
  };
}

export const alsText = (satz: Kartensatz) => JSON.stringify(zumExport(satz), null, 2);

const SONDER: Record<string, string> = { ä: "ae", ö: "oe", ü: "ue", ß: "ss" };
export function dateiname(satz: Kartensatz, endung = "json"): string {
  const t = satz.titel.toLowerCase().replace(/[äöüß]/g, c => SONDER[c]).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return `karteikarten_${t || "satz"}.${endung}`;
}

export function neueKarte(vorhandene: Karte[], thema = ""): Karte {
  let n = vorhandene.length + 1;
  while (vorhandene.some(k => k.id === `k${n}`)) n++;
  return { id: `k${n}`, thema, titel: "", fakten: [""], icon: "" };
}

/** Fehler je Karte für den Editor (Index → Text). Leere Fakten zählen nicht. */
export function pruefeEditor(satz: Kartensatz): { satz: string | null; karten: Record<number, string> } {
  const karten: Record<number, string> = {};
  satz.karten.forEach((k, i) => {
    if (!k.thema.trim()) karten[i] = "Thema fehlt";
    else if (!k.fakten.some(f => f.trim())) karten[i] = "Mindestens ein Fakt fehlt";
  });
  return { satz: satz.titel.trim() ? null : "Titel fehlt", karten };
}

/** Editor-Stand → sauberer Satz (leere Fakten raus). Null, solange etwas fehlt. */
export function bereinigt(satz: Kartensatz): Kartensatz | null {
  const roh = { ...satz, karten: satz.karten.map(k => ({ ...k, fakten: k.fakten.filter(f => f.trim()) })) };
  return pruefeSatz(roh).satz;
}

/** Karten auf Bögen zu je sechs. */
export function seiten<T>(karten: T[]): T[][] {
  const s: T[][] = [];
  for (let i = 0; i < karten.length; i += PRO_SEITE) s.push(karten.slice(i, i + PRO_SEITE));
  return s;
}

/** Je Thema eine feste Farbe (RGB), in der Reihenfolge des ersten Auftretens. */
export const PALETTE: [number, number, number][] = [
  [224, 120, 32], [37, 99, 235], [106, 146, 26], [200, 48, 48], [124, 58, 237], [8, 145, 178], [219, 39, 119], [180, 120, 0],
];
export function themenFarben(karten: Karte[]): Map<string, [number, number, number]> {
  const m = new Map<string, [number, number, number]>();
  for (const k of karten) { const t = k.thema.trim().toLowerCase(); if (!m.has(t)) m.set(t, PALETTE[m.size % PALETTE.length]); }
  return m;
}
export const farbe = (m: Map<string, [number, number, number]>, k: Karte) => m.get(k.thema.trim().toLowerCase()) ?? PALETTE[0];
export const hex = (c: [number, number, number]) => c.map(v => v.toString(16).padStart(2, "0")).join("").toUpperCase();

export const BEISPIEL: Kartensatz = {
  titel: "Vulkane und Erdbeben",
  fach: "Geografie",
  karten: [
    { id: "k1", thema: "Vulkane", titel: "Schildvulkan", icon: "🌋", fakten: ["Flache, breite Form wie ein Schild.", "Dünnflüssige Lava fließt weit.", "Beispiel: Mauna Loa auf Hawaii."] },
    { id: "k2", thema: "Vulkane", titel: "Schichtvulkan", icon: "🌋", fakten: ["Steiler Kegel aus Lava und Asche.", "Zähflüssige Lava, oft heftige Ausbrüche.", "Beispiel: Vesuv in Italien."] },
    { id: "k3", thema: "Vulkane", titel: "Magma und Lava", icon: "🔥", fakten: ["Magma ist die Schmelze unter der Erde.", "Lava heißt sie, wenn sie austritt."] },
    { id: "k4", thema: "Erdbeben", titel: "Wie entsteht ein Beben?", icon: "🫨", fakten: ["Platten verhaken sich und lösen sich ruckartig.", "Der Herd liegt unter der Erde, das Epizentrum darüber."] },
    { id: "k5", thema: "Erdbeben", titel: "Richter-Skala", icon: "📈", fakten: ["Misst die Stärke eines Bebens.", "Ein Schritt höher bedeutet etwa 32-mal mehr Energie.", "Energie: $E \\sim 10^{1{,}5 \\cdot M}$ (M ist die Stärke)."] },
    { id: "k6", thema: "Platten", titel: "Plattengrenzen", icon: "🧩", fakten: ["Platten driften auseinander, aufeinander zu oder aneinander vorbei.", "Dort entstehen die meisten Vulkane und Beben."] },
  ],
};

/** Datei für eine KI: Beispiel plus Anleitung (wird beim Einlesen ignoriert). */
export function kiVorlage() {
  return {
    _anleitung: [
      "Erstelle einen Kartensatz für Kinder als JSON in genau dieser Form.",
      `'thema' (höchstens ${MAX_THEMA} Zeichen) ist der Kopf der Karte; Karten mit gleichem Thema bekommen dieselbe Farbe.`,
      `'titel' ist eine optionale Überschrift (höchstens ${MAX_UEBERSCHRIFT} Zeichen), 'icon' ein optionales Emoji.`,
      `'fakten' sind 1 bis ${MAX_FAKTEN} kurze, kindgerechte Sätze (höchstens ${MAX_FAKT} Zeichen). Eher 2 bis 4 Fakten, damit die Karte lesbar bleibt.`,
      "Formeln in 'titel' und 'fakten' als LaTeX zwischen $…$, zum Beispiel $a^2 + b^2 = c^2$ oder $\\frac{1}{2}$; eine Formel in eigener Zeile zwischen $$…$$. In 'thema' keine Formeln.",
      "Im JSON jeden Backslash doppelt schreiben (so wie hier). Ein echtes Dollarzeichen (Währung) als \\$ schreiben.",
      `Höchstens ${MAX_KARTEN} Karten; sechs davon passen auf eine A4-Seite. Antworte nur mit dem JSON, ohne '_anleitung'.`,
    ],
    ...zumExport(BEISPIEL),
  };
}
