/**
 * Zettelbombe: die JSON-Vorlage prüfen, bauen, lesen und schreiben.
 *
 * Dieselben Regeln wie api/zettelbombe_satz.py (Spiegel). Der Editor prüft
 * live, der Import zeigt alle Fehler auf einmal, der Server prüft noch einmal.
 *
 * Sätze liegen in der Bibliothek der Lehrkraft (api/aktivitaeten/zettelbombe) und als Datei vor
 * (Import/Export); `lokal*` liest nur noch Vorlagen aus der Zeit vor der Bibliothek.
 */
import type { Paar, Satz } from "./typen";

export const VERSION = 1;
export const MAX_PAARE = 200;
export const MAX_FRAGE = 300;
export const MAX_ANTWORT = 200;
export const MAX_TITEL = 120;
export const MAX_FACH = 60;

const text = (v: unknown, max: number): string =>
  v == null ? "" : String(v).split(/\s+/).filter(Boolean).join(" ").slice(0, max);

export type Pruefung = { satz: Satz | null; fehler: string[] };

/** Lenient wie der Server: fehlende `id` wird nach der Stelle vergeben (p1, p2 …). */
export function pruefeSatz(daten: unknown): Pruefung {
  if (typeof daten !== "object" || daten === null || Array.isArray(daten)) {
    return { satz: null, fehler: ["Eine Vorlage ist ein JSON-Objekt"] };
  }
  const d = daten as Record<string, unknown>;
  const fehler: string[] = [];
  const version = d.version ?? VERSION;
  if (version !== VERSION) fehler.push(`'version' ${JSON.stringify(version)} ist unbekannt (erwartet: ${VERSION})`);
  const titel = text(d.titel, MAX_TITEL);
  if (!titel) fehler.push("'titel' fehlt");

  const paare: Paar[] = [];
  if (!Array.isArray(d.paare) || !d.paare.length) fehler.push("Mindestens ein Paar nötig ('paare')");
  else if (d.paare.length > MAX_PAARE) fehler.push(`Höchstens ${MAX_PAARE} Paare`);
  else {
    const gesehen = new Set<string>();
    d.paare.forEach((roh, i) => {
      const wo = `Paar ${i + 1}`;
      if (typeof roh !== "object" || roh === null || Array.isArray(roh)) { fehler.push(`${wo}: muss ein Objekt sein`); return; }
      const p = roh as Record<string, unknown>;
      const frage = text(p.frage, MAX_FRAGE), antwort = text(p.antwort, MAX_ANTWORT);
      if (!frage) fehler.push(`${wo}: 'frage' fehlt`);
      if (!antwort) fehler.push(`${wo}: 'antwort' fehlt`);
      const id = p.id != null ? text(p.id, 40) : `p${i + 1}`;
      if (!id) fehler.push(`${wo}: 'id' ist leer`);
      else if (gesehen.has(id)) fehler.push(`${wo}: 'id' "${id}" kommt doppelt vor`);
      gesehen.add(id);
      paare.push({ id, frage, antwort });
    });
  }
  if (fehler.length) return { satz: null, fehler };
  const satz: Satz = { version: VERSION, titel, paare };
  const fach = text(d.fach, MAX_FACH);
  if (fach) satz.fach = fach;
  return { satz, fehler: [] };
}

/** Fehler je Paar für den Editor (Index → Text), dazu die Fehler des Satzes selbst. */
export function pruefeEditor(s: Satz): { satz: string | null; paare: Record<number, string> } {
  const paare: Record<number, string> = {};
  const ids = new Map<string, number>();
  s.paare.forEach((p, i) => {
    const f: string[] = [];
    if (!p.frage.trim()) f.push("Frage fehlt");
    if (!p.antwort.trim()) f.push("Antwort fehlt");
    if (ids.has(p.id)) f.push("ID doppelt");
    ids.set(p.id, i);
    if (f.length) paare[i] = f.join(", ");
  });
  const satz = !s.titel.trim() ? "Titel fehlt" : !s.paare.length ? "Mindestens ein Paar nötig"
    : s.paare.length > MAX_PAARE ? `Höchstens ${MAX_PAARE} Paare` : null;
  return { satz, paare };
}

export function neueId(paare: Paar[]): string {
  let n = paare.length + 1;
  while (paare.some(p => p.id === `p${n}`)) n++;
  return `p${n}`;
}
export const neuesPaar = (paare: Paar[]): Paar => ({ id: neueId(paare), frage: "", antwort: "" });
export const neuerSatz = (): Satz => ({ version: VERSION, titel: "", paare: [neuesPaar([])] });

export const BEISPIEL: Satz = {
  version: VERSION,
  titel: "Beispiel: Zellbiologie",
  fach: "Biologie",
  paare: [
    { id: "p1", frage: "Wo liegt die Erbsubstanz der Zelle?", antwort: "Im Zellkern" },
    { id: "p2", frage: "Was umgibt die Zelle nach außen?", antwort: "Die Zellmembran" },
    { id: "p3", frage: "Wo läuft die Fotosynthese ab?", antwort: "In den Chloroplasten" },
    { id: "p4", frage: "Welches Organell stellt die Energie bereit?", antwort: "Die Mitochondrien" },
  ],
};

/** Reihenfolge der Schlüssel für eine lesbare Datei. */
export function zumExport(s: Satz): Satz {
  const out: Satz = { version: VERSION, titel: s.titel, paare: s.paare.map(p => ({ id: p.id, frage: p.frage, antwort: p.antwort })) };
  if (s.fach) return { version: out.version, titel: out.titel, fach: s.fach, paare: out.paare };
  return out;
}

export function dateiname(s: Satz): string {
  const roh = s.titel.toLowerCase().replace(/ß/g, "ss").replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `zettelbombe_${roh || "vorlage"}.json`;
}

/** Eine Datei oder eingefügten Text lesen: Satz oder alle Fehler. */
export function ausText(roh: string): Pruefung {
  let daten: unknown;
  try { daten = JSON.parse(roh); } catch { return { satz: null, fehler: ["Das ist kein gültiges JSON."] }; }
  return pruefeSatz(daten);
}

// ── Browser der Lehrkraft (Komfort, nicht auf dem Server) ───────────────────

const LOKAL = "hp_zettelbombe_saetze";
const AKTIV = "hp_zettelbombe_aktiv";

export type LokalerSatz = { id: string; satz: Satz; geaendert: string };

export function lokalLaden(): LokalerSatz[] {
  try {
    const roh = JSON.parse(localStorage.getItem(LOKAL) ?? "[]");
    if (!Array.isArray(roh)) return [];
    return roh.flatMap(e => {
      const p = pruefeSatz(e?.satz);
      return p.satz && typeof e.id === "string" ? [{ id: e.id, satz: p.satz, geaendert: String(e.geaendert ?? "") }] : [];
    });
  } catch { return []; }
}

function lokalSchreiben(liste: LokalerSatz[]) {
  try { localStorage.setItem(LOKAL, JSON.stringify(liste)); } catch { /* voll oder gesperrt */ }
}

export function lokalSpeichern(satz: Satz, id?: string): LokalerSatz {
  const liste = lokalLaden();
  const eintrag: LokalerSatz = { id: id ?? `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, satz, geaendert: new Date().toISOString() };
  lokalSchreiben(id && liste.some(e => e.id === id) ? liste.map(e => (e.id === id ? eintrag : e)) : [...liste, eintrag]);
  return eintrag;
}

export function lokalLoeschen(id: string) { lokalSchreiben(lokalLaden().filter(e => e.id !== id)); }

export function aktivMerken(satz: Satz | null) {
  try {
    if (satz) sessionStorage.setItem(AKTIV, JSON.stringify(satz)); else sessionStorage.removeItem(AKTIV);
  } catch { /* nur Komfort */ }
}
export function aktivLesen(): Satz | null {
  try { return pruefeSatz(JSON.parse(sessionStorage.getItem(AKTIV) ?? "null")).satz; } catch { return null; }
}
