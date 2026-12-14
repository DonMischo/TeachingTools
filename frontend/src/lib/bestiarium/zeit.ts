/**
 * Tag und Nacht des Bestiariums: eine Spieluhr, die in Echtzeit läuft. Ein Spieltag dauert 9,6 Minuten (alle 2 Sekunden vergehen 5 Spielminuten). Schlafen
 * (im Bett oder in der Bettrolle) verschiebt die Uhr (`Stand.zeitVersatz`), die Welt selbst läuft nicht weiter. Reine Rechnung.
 *
 * Phase f (0 … 1 über den Tag): Morgengrauen bei TAG_AB, Dämmerung bei NACHT_AB; dazwischen ist es hell. Die Spielstunde ist
 * so gelegt, dass 6 Uhr am Morgen beginnt und 20 Uhr 24 Minuten abends ist (die Nacht ist länger als der Abend).
 */
import { KARTEN, type Karte } from "./daten";
import type { Stand } from "./stand";

/** Die Uhr tickt in Fünf-Minuten-Schritten (Spielzeit), alle 2 Sekunden einer: ein Spieltag dauert 288 Schritte = 9,6 Minuten Echtzeit */
export const ZEIT_SCHRITT_MS = 2000, ZEIT_SCHRITT_MIN = 5;
export const SCHRITTE_JE_TAG = (24 * 60) / ZEIT_SCHRITT_MIN;
export const TAG_MS = SCHRITTE_JE_TAG * ZEIT_SCHRITT_MS;
/** Ab hier ist es hell (Anteil des Tages) und ab hier dunkel */
export const TAG_AB = 0.15, NACHT_AB = 0.75;
/** So breit ist die Dämmerung (Anteil des Tages): Das Licht blendet über */
const DAEMMERUNG = 0.07;

/** Anteil des Tages (0 … 1) zu diesem Zeitpunkt */
export function phase(s: Pick<Stand, "zeitVersatz">, jetzt = Date.now()): number {
  return schrittNr(s, jetzt) / SCHRITTE_JE_TAG;
}
/** Welcher Fünf-Minuten-Schritt des Tages ist gerade (0 … 287)? */
export const schrittNr = (s: Pick<Stand, "zeitVersatz">, jetzt = Date.now()): number => {
  const n = Math.floor((jetzt + (s.zeitVersatz ?? 0)) / ZEIT_SCHRITT_MS) % SCHRITTE_JE_TAG;
  return n < 0 ? n + SCHRITTE_JE_TAG : n;
};
export const istNachtPhase = (f: number) => f >= NACHT_AB || f < TAG_AB;
export const nachtAm = (s: Pick<Stand, "zeitVersatz">, jetzt = Date.now()) => istNachtPhase(phase(s, jetzt));

/** Wie dunkel ist es? 0 hell … 1 Nacht; in der Dämmerung gleitet es über (Morgen- und Abendrot) */
export function dunkelheit(f: number): number {
  const glatt = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
  if (f >= NACHT_AB - DAEMMERUNG && f < 0.9) return glatt((f - (NACHT_AB - DAEMMERUNG)) / (2 * DAEMMERUNG));
  if (f >= 0.9) return 1;
  return 1 - glatt((f - (TAG_AB - DAEMMERUNG)) / (2 * DAEMMERUNG));
}

/** Uhrzeit der Spielwelt: Der Morgen (TAG_AB) ist 6 Uhr */
export function uhrzeit(f: number): string {
  const tag = 24 * 60;
  const m = (((Math.round(f * tag) - Math.round(TAG_AB * tag) + 6 * 60) % tag) + tag) % tag;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}
/** Tageszeit als Wort für die Anzeige */
export function tageszeit(f: number): "morgen" | "tag" | "abend" | "nacht" {
  if (istNachtPhase(f)) return f >= NACHT_AB + 0.0 || f < TAG_AB ? "nacht" : "abend";
  if (f < TAG_AB + 0.1) return "morgen";
  if (f >= NACHT_AB - 0.12) return "abend";
  return "tag";
}

/** So weit muss der Versatz wachsen, damit die Uhr bei Phase `ziel` steht */
export function versatzBis(s: Pick<Stand, "zeitVersatz">, ziel: number, jetzt = Date.now()): number {
  const zielNr = Math.round(ziel * SCHRITTE_JE_TAG), jetztNr = schrittNr(s, jetzt);
  return (s.zeitVersatz ?? 0) + ((((zielNr - jetztNr) % SCHRITTE_JE_TAG) + SCHRITTE_JE_TAG) % SCHRITTE_JE_TAG) * ZEIT_SCHRITT_MS;
}

/**
 * Schlafen: bei Nacht bis kurz nach dem Morgengrauen, am Tag bis kurz nach Einbruch der Nacht.
 * Der Zustand `nacht` folgt der Uhr (zeitAbgleich); hier steht er schon richtig, damit Aufrufer sofort weiterrechnen können.
 */
export function zeitSchlafen(s: Stand, jetzt = Date.now()): Stand {
  const ziel = s.nacht ? TAG_AB + 0.05 : NACHT_AB + 0.06;   // Morgen: Dämmerung fast vorbei; Nacht: schon richtig dunkel
  return { ...s, zeitVersatz: versatzBis(s, ziel, jetzt) };
}

/**
 * Gleicht `nacht` (und die Zählung der Nächte) mit der Uhr ab: Beginnt die Nacht, zählt `nachtNr` hoch; am Morgen gehen die Kerzen
 * aus dem Raum und die Fenster zu. Ohne Änderung kommt derselbe Stand zurück (kein neues Rendern).
 */
export function zeitAbgleich(s: Stand, jetzt = Date.now()): Stand {
  const n = nachtAm(s, jetzt);
  if (!!s.nacht === n) return s;
  return n ? { ...s, nacht: true, nachtNr: (s.nachtNr ?? 0) + 1 } : { ...s, nacht: false, dunkel: [], fensterAuf: [] };
}

// ── Wesen: Tag, Nacht oder jederzeit ──────────────────────────────────────────────
export type Aktiv = "tag" | "nacht" | "egal";
/** Einzelne Wesen gegen die Klasse: Nachtwesen unter den Tieren, Tagwesen unter den Geistern und Schatten */
const ZEIT_AUSNAHMEN: Record<string, Aktiv> = {
  nachtkrapp: "nacht", camazotz: "nacht", chupacabra: "nacht", "spring-heeled-jack": "nacht", werewolf: "nacht", rougarou: "nacht", wendigo: "nacht",
  "will-o-the-wisp": "nacht", wisp: "nacht", "luz-mala": "nacht", krampus: "nacht", garm: "nacht", cerberos: "nacht", "black-shuck-barghest": "nacht", "slender-man": "nacht",
  poludnitsa: "tag", "easter-bunny": "tag", "christmas-elf": "tag", "sun-wukong": "tag", sirin: "tag", unicorn: "tag", fenghuang: "tag", thunderbird: "tag",
  mimic: "egal",
};
/** Wann zeigt sich ein Wesen? Schatten und Geister nur nachts, Göttliches am Tag, alles andere jederzeit (Ausnahmen oben) */
export function aktivZeit(k: Pick<Karte, "id" | "klasse">): Aktiv {
  return ZEIT_AUSNAHMEN[k.id] ?? (k.klasse === "shadow" || k.klasse === "spirit" ? "nacht" : k.klasse === "divine" ? "tag" : "egal");
}
/** Zeigt sich das Wesen jetzt? */
export const zeitPasst = (k: Pick<Karte, "id" | "klasse">, nacht: boolean): boolean => {
  const a = aktivZeit(k);
  return a === "egal" || (a === "nacht") === nacht;
};
/** Für Prüfungen: Anzahl der Wesen je Aktivzeit */
export const aktivZaehlung = () => KARTEN.reduce((z, k) => { z[aktivZeit(k)]++; return z; }, { tag: 0, nacht: 0, egal: 0 } as Record<Aktiv, number>);
