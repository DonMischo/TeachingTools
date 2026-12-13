/**
 * Begleiterin: die Pixel-Helferin unten rechts in Werkzeugen (Sims, Aktivitäten,
 * Tools, /play). Sprite-Sheet und Frame-Karte erzeugt scripts/begleiterin/zeichne.py.
 */
import sprite from "./begleiterinSprite.json";

export const SPRITE_URL = "/begleiterin/begleiterin.png";

export type AnimationName = "idle" | "reden" | "blaettern";
export interface SpriteAnimation { frames: number[]; ms: number; schleife: boolean }
export const SPRITE = sprite as { groesse: number; frames: string[]; animationen: Record<AnimationName, SpriteAnimation> };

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

/** Feature-ID aus dem Pfad, z. B. /simulationen/vulkan → "vulkan". */
export function featureAusPfad(pfad: string): string | null {
  const [bereich, slug] = pfad.split("/").filter(Boolean);
  return bereich && slug && BEREICHE.includes(bereich) ? slug : null;
}

/** Wie lange sie beim Sprechen den Mund bewegt: grob nach Textlänge. */
export function redeDauer(text: string): number {
  return Math.min(4000, Math.max(1200, text.length * 45));
}
