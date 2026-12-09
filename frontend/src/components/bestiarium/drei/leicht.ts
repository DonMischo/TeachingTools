/**
 * Kleinigkeiten zur 3D-Ansicht, die ohne three.js auskommen — damit das Spiel die schwere Szene (szene.ts)
 * erst lädt, wenn jemand die 3D-Ansicht wirklich öffnet.
 */
import type { Avatar } from "@/components/gebaeude/avatar";

/** 0 = sparsam (Tablets): keine Schatten, keine Nachbearbeitung, weniger Bewuchs · 1 = fein */
export type Detail = 0 | 1;

export const webglDa = () => typeof window !== "undefined" && "WebGL2RenderingContext" in window;

const AVATAR_VON: Record<string, Avatar> = {
  townsfolk_m: { klasse: "normal", form: "m", haut: 0 }, townsfolk_f: { klasse: "normal", form: "w", haut: 1 },
  merchant: { klasse: "normal", form: "m", haut: 2 }, alchemist: { klasse: "priester", form: "w", haut: 0 },
  mage: { klasse: "magier", form: "w", haut: 0 }, king: { klasse: "krieger", form: "m", haut: 1 },
};
/** 3D-Figur zu einer Pixelfigur der Dorfleute */
export const avatarFuer = (figur: string): Avatar => AVATAR_VON[figur] ?? AVATAR_VON.townsfolk_m;
