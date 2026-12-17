/**
 * Begleiterin: die Pixel-Helferin unten rechts in Werkzeugen (Sims, Aktivitäten,
 * Tools, /play). Sprite-Sheet und Frame-Karte erzeugt scripts/begleiterin/zeichne.py
 * (Übersicht aller Animationen: `python zeichne.py uebersicht.png`).
 */
import sprite from "./begleiterinSprite.json";
import { modulZuPfad } from "@/module/register";

export const SPRITE_URL = "/begleiterin/begleiterin.png";

/** Grundzustände (Schleifen) und einmalige Aktionen; Bilder: scripts/begleiterin/zeichne.py. */
export type Zustand = "idle" | "reden" | "lesen" | "schlafen" | "zuhoeren" | "schmunzeln";
/** Aktionen, die Sims mit `zeige()` aus useBegleiterin() auslösen können. */
export const AKTIONEN = ["hallo", "hiListen", "blaettern", "freuen", "staunen", "nicken", "erklaeren", "nachdenken", "schwindelig", "aufwachen", "umschauen"] as const;
export type BegleitAktion = (typeof AKTIONEN)[number];
export type AnimationName = Zustand | BegleitAktion;
/** Wie sie aussieht: Pixelfigur (Sprite.tsx) oder gezeichnet (LexiIllustriert.tsx). */
export const AUSSEHEN = ["pixel", "illustriert"] as const;
export type Aussehen = (typeof AUSSEHEN)[number];
export interface SpriteAnimation { frames: number[]; ms: number; schleife: boolean }
/** Blickrichtung der Pupillen: l/r = links/rechts, o/u = oben/unten. */
export type Blick = "l" | "r" | "o" | "u" | "lo" | "ro" | "lu" | "ru";
export const SPRITE = sprite as {
  groesse: number; frames: string[]; animationen: Record<AnimationName, SpriteAnimation>;
  /** Bildname → Richtung → Bild mit verschobenen Pupillen (nur Ruhebilder). */
  blick: Record<string, Record<Blick, number>>;
};

/** Bild für eine Blickrichtung (sonst das Bild selbst). */
export function mitBlick(frame: number, blick: Blick | null | undefined): number {
  return (blick && SPRITE.blick[SPRITE.frames[frame]]?.[blick]) ?? frame;
}

/**
 * Wohin sie schaut, wenn die Maus um (dx, dy) Pixel von ihrem Gesicht entfernt ist
 * (y nach unten). Nah dran oder ohne Maus: geradeaus (null).
 */
export function blickZu(dx: number, dy: number, nah = 60): Blick | null {
  if (Math.hypot(dx, dy) < nah) return null;
  const w = (Math.atan2(dy, dx) * 180) / Math.PI; // 0 = rechts, 90 = unten
  const richtungen: Blick[] = ["r", "ru", "u", "lu", "l", "lo", "o", "ro"];
  return richtungen[Math.round(((w + 360) % 360) / 45) % 8];
}

/** Ohne Eingabe so lange: erst schaut sie sich um, dann liest sie, dann schläft sie ein. */
export const UMSCHAUEN_AB = 9_000;
export const LESEN_AB = 25_000;
export const SCHLAFEN_AB = 80_000;
/** So viele Klicks in so kurzer Zeit machen schwindelig. */
export const SCHWINDEL_KLICKS = 4;
export const SCHWINDEL_MS = 1500;

/** Bereiche, deren zweites Pfadstück die Feature-ID ist (wie in features.yml). */
const BEREICHE = ["simulationen", "aktivitaeten", "tools", "sportundspiele"];

/** Werkzeuge ganz ohne Begleiterin (Feature-ID wie in features.yml):
 *  barometer (Umfrage) — wer antwortet, soll unbeeinflusst antworten. */
const OHNE_BEGLEITERIN = ["barometer"];

/** Ob die Begleiterin auf dieser Seite steht: in Werkzeugen, nie auf Beamer-/Host-Seiten
 *  und nie in Werkzeugen aus OHNE_BEGLEITERIN (/tools/<id>/… wie /play/<id>/…). */
export function begleiterinSichtbar(pfad: string): boolean {
  const teile = pfad.split("/").filter(Boolean);
  if (teile.includes("host")) return false;
  if (OHNE_BEGLEITERIN.includes(teile[1])) return false;
  return teile[0] === "play" || (BEREICHE.includes(teile[0]) && teile.length >= 2);
}

/** Feature-ID aus dem Pfad, z. B. /simulationen/vulkan → "vulkan". Heißt die Seite anders als ihr
 *  Modul (/simulationen/bilder → "bildformate"), gilt der Slug des Moduls: nach ihm sind Kurzhilfe,
 *  Wiki-Eintrag und Rundgänge benannt. */
export function featureAusPfad(pfad: string): string | null {
  const [bereich, slug] = pfad.split("/").filter(Boolean);
  if (!bereich || !slug || !BEREICHE.includes(bereich)) return null;
  return modulZuPfad(`/${bereich}/${slug}`)?.slug ?? slug;
}

/** Wie lange sie beim Sprechen den Mund bewegt: grob nach Textlänge. */
export function redeDauer(text: string): number {
  return Math.min(4000, Math.max(1200, text.length * 45));
}
