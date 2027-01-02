/**
 * Was Runoff über den Fortschritt verrät: alles in `save.json` (scripts/view/main.gd im
 * Repository des Spiels). Kennungen wie im Spiel (chapter.gd, rules.gd, notes.gd), Namen aus content/de.json.
 */
import { entpacke, type Dateien } from "@/lib/bausteine/godot";
import { mitLog, type MitLog } from "@/lib/simStand";

export const DATEIEN = ["save.json"] as const;

export const KAPITEL: Record<string, string> = {
  park: "Der überflutete Park", castle: "Das Schloss im See", crypt: "Die Gruft", plain: "Die trockene Ebene", library: "Die versunkene Bibliothek",
  observatory: "Die Sternwarte", offices: "Die toten Büros", house: "Das Elternhaus", margin: "Der Rand",
};
export const FARBEN: Record<string, string> = { ochre: "Ocker", blue: "Blau", gold: "Gold", red: "Rot", rose: "Rosa", violet: "Violett", green: "Grün" };
export const TATEN: Record<string, string> = {
  door: "Der Weg dahinter", whole: "Nichts verloren", self: "Auf dir selbst", water: "Zehn Bäder", stain: "Satt getrunken",
  swift: "Schneller als die Seite", seven: "Alle Farben", lent: "Nur geliehen", dot: "Der Punkt", margin: "Über den Rand",
};
/** Je zwei Zettel in allen Kapiteln außer dem Rand */
export const ZETTEL = Object.keys(KAPITEL).filter(k => k !== "margin").flatMap(k => [`${k}.a`, `${k}.b`]);

export type Fortschritt = { kapitel: string[]; farben: string[]; taten: string[]; zettel: string[] };
export type RunoffStand = { kapitel: string[]; farben: string[]; taten: string[]; zettel: number } & MitLog;
export const leererStand = (): RunoffStand => ({ kapitel: [], farben: [], taten: [], zettel: 0, log: [] });

/** Der Inhalt kommt aus dem Browser: nur nehmen, was das Spiel wirklich kennt. */
export function lies(save: unknown): Fortschritt {
  const s = (save && typeof save === "object" ? save : {}) as Record<string, unknown>;
  const aus = (feld: string, bekannt: string[]) => { const l = s[feld]; return Array.isArray(l) ? bekannt.filter(id => l.includes(id)) : []; };
  const seiten = (s.pages && typeof s.pages === "object" ? s.pages : {}) as Record<string, { done?: unknown } | null>;
  return {
    kapitel: Object.keys(KAPITEL).filter(k => Number(seiten[k]?.done) > 0),
    farben: aus("seen", Object.keys(FARBEN)), taten: aus("deeds", Object.keys(TATEN)), zettel: aus("scraps", ZETTEL),
  };
}

export async function fortschrittAus(d: Dateien): Promise<Fortschritt> {
  try { return lies(d["save.json"] ? JSON.parse(new TextDecoder().decode(await entpacke(d["save.json"]))) : null); } catch { return lies(null); }
}

export const istLeer = (f: Fortschritt) => !f.kapitel.length && !f.farben.length && !f.taten.length && !f.zettel.length;

/** Ereignisse für Lexi: was in `f` neu ist gegenüber `alt`. */
export function neues(alt: Fortschritt, f: Fortschritt): { art: "geloest" | "erkundet"; id: string }[] {
  const dazu = (feld: keyof Fortschritt) => f[feld].filter(id => !alt[feld].includes(id));
  return [
    ...dazu("kapitel").map(id => ({ art: "geloest" as const, id })),
    ...dazu("taten").map(id => ({ art: "geloest" as const, id: `tat-${id}` })),
    ...dazu("farben").map(id => ({ art: "erkundet" as const, id })),
    ...(f.zettel.length > alt.zettel.length ? [{ art: "erkundet" as const, id: "zettel" }] : []),
  ];
}

/** Trägt Neues in den Stand der Sitzung ein, mit einer Zeile je Kapitel, Farbe und Tat. Nichts geht verloren. */
export function mitFortschritt(s: RunoffStand, f: Fortschritt): RunoffStand {
  const dazu = (feld: "kapitel" | "farben" | "taten") => f[feld].filter(id => !s[feld].includes(id));
  const kapitel = dazu("kapitel"), farben = dazu("farben"), taten = dazu("taten");
  let neu: RunoffStand = {
    ...s, kapitel: [...s.kapitel, ...kapitel], farben: [...s.farben, ...farben], taten: [...s.taten, ...taten], zettel: Math.max(s.zettel, f.zettel.length),
  };
  // Wer mit altem Spielstand in eine Sitzung kommt, bekommt eine Zeile statt zwanzig.
  if (!s.log.length && kapitel.length + farben.length + taten.length > 1) return mitLog(neu, `Spielt weiter: ${neu.kapitel.length} Kapitel geschafft, ${neu.farben.length} Farben gefunden`);
  for (const id of farben) neu = mitLog(neu, `Farbe gefunden: ${FARBEN[id]}`, true);
  for (const id of kapitel) neu = mitLog(neu, `Kapitel geschafft: ${KAPITEL[id]}`, true);
  for (const id of taten) neu = mitLog(neu, `Im Skizzenbuch: ${TATEN[id]}`, true);
  return neu;
}
