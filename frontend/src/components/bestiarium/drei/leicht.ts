/**
 * Kleinigkeiten zur 3D-Ansicht, die ohne three.js auskommen — damit das Spiel die schwere Szene (szene.ts)
 * erst lädt, wenn jemand die 3D-Ansicht wirklich öffnet.
 */
import { NPC_BERUFE, type Avatar } from "@/components/gebaeude/avatar";

/** 0 = sparsam (Tablets): keine Schatten, keine Nachbearbeitung, weniger Bewuchs · 1 = fein */
export type Detail = 0 | 1;

export const webglDa = () => typeof window !== "undefined" && "WebGL2RenderingContext" in window;

const AVATAR_VON: Record<string, Avatar> = {
  townsfolk_m: { klasse: "normal", form: "m", haut: 0 }, townsfolk_f: { klasse: "normal", form: "w", haut: 1 },
  merchant: { klasse: "normal", form: "m", haut: 2 }, alchemist: { klasse: "priester", form: "w", haut: 0 },
  mage: { klasse: "magier", form: "w", haut: 0 }, king: { klasse: "krieger", form: "m", haut: 1 },
};
/**
 * 3D-Figur zu einer Pixelfigur der Dorfleute. `look` (»<beruf>_<m|w>«) wählt eines der NPC-Modelle;
 * bis es geladen ist (und ohne WebGL), steht die Figur der Pixelfigur an seiner Stelle.
 */
export const avatarFuer = (figur: string, look?: string): Avatar => {
  const grund = AVATAR_VON[figur] ?? AVATAR_VON.townsfolk_m;
  const [beruf, form] = look?.split("_") ?? [];
  if (!beruf || (form !== "m" && form !== "w") || !(NPC_BERUFE as readonly string[]).includes(beruf)) return grund;
  return { ...grund, form, npc: beruf };
};
