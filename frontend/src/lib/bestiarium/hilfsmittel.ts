/**
 * Hilfsmittel: Der Reisebedarf aus der Tasche (Fackel, Bettrolle, Moorschuhe, Sonnenhut …), den der Fallensteller macht. Jedes Stück lässt sich
 * im Reiter »Tasche« mit einem Häkchen an- und ausschalten. Angeschaltet sieht man es an der Figur (Welt.tsx, Ausstattung.tsx): eine Fackel in
 * der Hand, ein Sonnenhut auf dem Kopf, ein Schirm überm Kopf … Der Zugang zu den Gebieten (zugang.ts) hängt nur am Besitz, nicht am Häkchen.
 */
import { DINGE } from "./gegenstaende";
import type { Stand } from "./stand";

/** Wo am Körper das Stück zu sehen ist */
export type Stelle = "kopf" | "hand" | "ruecken" | "fuss" | "guertel";
export const SICHTBAR: Record<string, { zeichen: string; stelle: Stelle }> = {
  fackel: { zeichen: "🔥", stelle: "hand" },
  sonnenhut: { zeichen: "👒", stelle: "kopf" },
  oelpapierschirm: { zeichen: "☂️", stelle: "kopf" },
  moorschuhe: { zeichen: "👢", stelle: "fuss" },
  bergausruestung: { zeichen: "🧗", stelle: "ruecken" },
  bettrolle: { zeichen: "🏕️", stelle: "ruecken" },
  wasserschlauch: { zeichen: "💧", stelle: "guertel" },
};

/** Welche Hilfsmittel man hat: alles aus der Tasche mit der Art »Reisebedarf«, einmal je Stück */
export const hilfsmittel = (s: Pick<Stand, "tasche">): string[] => [...new Set(s.tasche.filter(id => DINGE[id]?.art === "reise"))];
/** Ist das Hilfsmittel angeschaltet? (Die Fackel merkt sich ihr Häkchen in `fackelAus`, alle anderen in `reiseAus`.) */
export const hilfAn = (s: Pick<Stand, "tasche" | "fackelAus" | "reiseAus">, id: string): boolean =>
  s.tasche.includes(id) && (id === "fackel" ? !s.fackelAus : !s.reiseAus?.includes(id));
/** Häkchen umlegen */
export function hilfUmschalten(s: Stand, id: string): Stand {
  if (id === "fackel") return { ...s, fackelAus: !s.fackelAus };
  const aus = s.reiseAus ?? [];
  return { ...s, reiseAus: aus.includes(id) ? aus.filter(x => x !== id) : [...aus, id] };
}
/** Was gerade an der Figur zu sehen ist: angeschaltete Hilfsmittel, die ein Bild haben */
export const getragenSichtbar = (s: Pick<Stand, "tasche" | "fackelAus" | "reiseAus">): string[] => hilfsmittel(s).filter(id => SICHTBAR[id] && hilfAn(s, id));
