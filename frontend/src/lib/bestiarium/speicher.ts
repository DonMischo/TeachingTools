/**
 * Spielstand als JSON-Datei sichern und wieder einlesen. Die Datei enthält den ganzen Stand in einer Hülle mit Spielname und Version.
 * Beim Einlesen wird alles geprüft und bereinigt: Unbekannte Karten und Gegenstände (zum Beispiel aus einer anderen Version) fallen weg,
 * fehlende Felder bekommen ihre Anfangswerte. Reine Rechnung, ohne React.
 */
import { KARTEN } from "./daten";
import { DINGE } from "./gegenstaende";
import { ersetzeAlteKarten, leererStand, type Stand, type Stufe } from "./stand";

export const DATEI_SPIEL = "bestiarium";
export const DATEI_VERSION = 1;
const STUFEN = new Set<Stufe>(["geruecht", "getroffen", "studiert"]);
const KARTEN_IDS = new Set(KARTEN.map(k => k.id));

export interface Datei { spiel: typeof DATEI_SPIEL; version: number; exportiert: string; stand: Stand }

/** Der Inhalt der Sicherungsdatei */
export function exportiere(s: Stand, jetzt: Date = new Date()): string {
  const d: Datei = { spiel: DATEI_SPIEL, version: DATEI_VERSION, exportiert: jetzt.toISOString(), stand: s };
  return JSON.stringify(d, null, 2);
}

/** Dateiname mit Datum: bestiarium-spielstand-2026-12-11.json */
export const dateiName = (jetzt: Date = new Date()) => `bestiarium-spielstand-${jetzt.toISOString().slice(0, 10)}.json`;

const istObjekt = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const texte = (x: unknown): string[] => (Array.isArray(x) ? x.filter((t): t is string => typeof t === "string") : []);

export type Einlesen = { ok: true; stand: Stand; hinweise: string[] } | { ok: false; fehler: string };

/** Liest eine Sicherungsdatei (oder einen blanken Stand) ein, prüft sie und macht einen gültigen Stand daraus */
export function importiere(text: string): Einlesen {
  let roh: unknown;
  try { roh = JSON.parse(text); } catch { return { ok: false, fehler: "Das ist keine gültige JSON-Datei." }; }
  if (!istObjekt(roh)) return { ok: false, fehler: "Die Datei enthält keinen Spielstand." };
  let quelle0: unknown = roh;
  if ("stand" in roh) {
    if (roh.spiel !== DATEI_SPIEL) return { ok: false, fehler: "Die Datei gehört zu einem anderen Spiel." };
    if (typeof roh.version === "number" && roh.version > DATEI_VERSION) return { ok: false, fehler: "Die Datei stammt aus einer neueren Version des Spiels." };
    quelle0 = roh.stand;
  }
  if (!istObjekt(quelle0) || quelle0.v !== 1 || !istObjekt(quelle0.karten) || !Array.isArray(quelle0.tasche)) return { ok: false, fehler: "Die Datei enthält keinen Spielstand des Bestiariums." };

  // Ältere Sicherungen kennen Karten, die inzwischen zusammengelegt sind: zuerst auf die bleibende Karte umstellen
  const quelle = ersetzeAlteKarten(quelle0 as unknown as Stand) as unknown as Record<string, unknown> & { karten: Record<string, unknown>; tasche: unknown[] };
  const hinweise: string[] = [];
  const karten: Record<string, Stufe> = {};
  let verworfen = 0;
  for (const [id, st] of Object.entries(quelle.karten)) {
    if (KARTEN_IDS.has(id) && STUFEN.has(st as Stufe)) karten[id] = st as Stufe; else verworfen++;
  }
  const tasche = texte(quelle.tasche).filter(id => DINGE[id]);
  const verworfeneDinge = quelle.tasche.length - tasche.length;
  if (verworfen) hinweise.push(`${verworfen} unbekannte Karten ausgelassen`);
  if (verworfeneDinge) hinweise.push(`${verworfeneDinge} unbekannte Gegenstände ausgelassen`);

  const stand: Stand = { ...leererStand(), ...(quelle as Partial<Stand>), v: 1, karten, tasche, aufgehoben: texte(quelle.aufgehoben) };
  if (typeof stand.taler !== "number" || !Number.isFinite(stand.taler) || stand.taler < 0) stand.taler = 0;
  if (typeof stand.region !== "string" || !stand.region) stand.region = leererStand().region;
  stand.ausruestung = texte(quelle.ausruestung).filter(id => stand.tasche.includes(id));
  if (Array.isArray(quelle.deck)) stand.deck = texte(quelle.deck).filter(id => karten[id] === "getroffen" || karten[id] === "studiert");
  stand.lauf = Array.isArray(quelle.lauf) ? (quelle.lauf as unknown[]).map(x => (x === 1 ? 1 as const : 0 as const)).slice(-5) : undefined;
  stand.erschoepft = Array.isArray(quelle.erschoepft) ? texte(quelle.erschoepft).filter(id => karten[id] === "getroffen" || karten[id] === "studiert") : undefined;
  stand.schwer = quelle.schwer === true ? true : undefined;
  stand.fackelAus = quelle.fackelAus === true ? true : undefined;
  stand.gefertigt = Array.isArray(quelle.gefertigt) ? texte(quelle.gefertigt) : undefined;
  stand.erfolge = istObjekt(quelle.erfolge) ? Object.fromEntries(Object.entries(quelle.erfolge).filter(([, z]) => typeof z === "number" && Number.isFinite(z))) as Record<string, number> : undefined;
  if (typeof quelle.zeitVersatz === "number" && Number.isFinite(quelle.zeitVersatz)) stand.zeitVersatz = quelle.zeitVersatz; else delete stand.zeitVersatz;
  const habe = (id: string) => karten[id] === "getroffen" || karten[id] === "studiert";
  if (Array.isArray(quelle.favoriten)) stand.favoriten = texte(quelle.favoriten).filter(id => KARTEN_IDS.has(id));
  if (Array.isArray(quelle.vorlagen)) {
    stand.vorlagen = (quelle.vorlagen as unknown[]).filter(istObjekt).filter(v => typeof v.name === "string" && Array.isArray(v.karten))
      .map(v => ({ name: String(v.name).slice(0, 40), karten: texte(v.karten).filter(habe) })).slice(0, 30);
  }
  // ein laufender Gang durch ein Verlies und Ähnliches gehört nicht in eine geladene Sicherung
  delete stand.verlies;
  return { ok: true, stand, hinweise };
}

/** Kurzfassung eines Stands für die Rückfrage vor dem Überschreiben */
export function zusammenfassung(s: Stand): { gesammelt: number; studiert: number; taler: number; hueter: number } {
  const werte = Object.values(s.karten);
  return { gesammelt: werte.filter(w => w === "getroffen" || w === "studiert").length, studiert: werte.filter(w => w === "studiert").length, taler: s.taler ?? 0, hueter: s.hueter?.length ?? 0 };
}

/**
 * Ein Stand aus dem Konto (lib/modulSpeicher.ts): geprüft wie eine Sicherung, aber der laufende Gang
 * durchs Verlies bleibt — man spielt an einem anderen Gerät weiter, wo man war.
 */
export function vomKonto(daten: unknown): Stand | null {
  const r = importiere(JSON.stringify(daten));
  if (!r.ok) return null;
  const gang = istObjekt(daten) ? daten.verlies : undefined;
  if (istObjekt(gang) && typeof gang.key === "string" && typeof gang.raum === "number" && Array.isArray(gang.verbraucht)) {
    r.stand.verlies = gang as unknown as Stand["verlies"];
  }
  return r.stand;
}
