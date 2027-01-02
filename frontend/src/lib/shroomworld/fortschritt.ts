/**
 * Was ShroomWorld über den Fortschritt verrät: `progress.json` (Erfolge und
 * gewonnene Wälder) und `field_guide.json` (gelesene Seiten im Pilzführer).
 * Kennungen und Namen wie im Spiel (src/sim/achievements.gd, realm.gd, i18n/de.po).
 */
import { entpacke, type Dateien } from "@/lib/bausteine/godot";
import { mitLog, type MitLog } from "@/lib/simStand";

/** `autosave.save` schreibt das Spiel von selbst, `shroomworld.save` auf F5. */
export const DATEIEN = ["autosave.save", "shroomworld.save", "progress.json", "field_guide.json", "language.txt"] as const;

export const ERFOLGE: Record<string, string> = {
  first_fruit: "Erste Frucht", first_winter: "Unter dem Schnee", first_puppet: "Hallo, Schwester", oak_partner: "Alter Freund",
  dry_spell: "Trockenzeit", wood_wide_web: "Internet des Waldes", nothing_wasted: "Nichts verschwendet", peacemaker: "Friedensstifter",
  rival_slain: "Ein Wald, ein Pilz", collector: "Gemischter Korb", giant: "Riesig", weathered: "Wettergegerbt", scholar: "Gelehrt",
  great_sporulation: "Der Große Sporenflug", spore_cloud: "Sporenwolke", ring_bearer: "Herr des Rings", own_future: "Leben auf Pump", world_wide: "Weltweit",
};
/** In der Reihenfolge der Bits von `homes`. */
export const WAELDER = ["Alter Mischwald", "Buchenwald", "Verbrannter Wald", "Flusswiese", "Bergkiefern", "Alter Park"];
/** Einträge im Pilzführer */
export const SEITEN = 43;

/** `gefunden`: Kennungen der Seiten im Pilzführer (src/sim/field_guide.gd) */
export type Fortschritt = { erfolge: string[]; waelder: number[]; gefunden: string[] };
export type ShroomStand = { erfolge: string[]; waelder: number[]; seiten: number } & MitLog;
export const leererStand = (): ShroomStand => ({ erfolge: [], waelder: [], seiten: 0, log: [] });

/** Der Inhalt kommt aus dem Browser: nur nehmen, was das Spiel wirklich kennt. */
export function lies(progress: unknown, guide: unknown): Fortschritt {
  const p = (progress && typeof progress === "object" ? progress : {}) as { earned?: unknown; homes?: unknown };
  const homes = typeof p.homes === "number" ? p.homes : 0;
  return {
    erfolge: Array.isArray(p.earned) ? Object.keys(ERFOLGE).filter(id => (p.earned as unknown[]).includes(id)) : [],
    waelder: WAELDER.map((_, i) => i).filter(i => homes & (1 << i)),
    gefunden: Array.isArray(guide) ? [...new Set(guide.filter((x): x is string => typeof x === "string"))].slice(0, SEITEN) : [],
  };
}

export async function fortschrittAus(d: Dateien): Promise<Fortschritt> {
  const json = async (name: string): Promise<unknown> => {
    try { return d[name] ? JSON.parse(new TextDecoder().decode(await entpacke(d[name]))) : null; } catch { return null; }
  };
  return lies(await json("progress.json"), await json("field_guide.json"));
}

export const istLeer = (f: Fortschritt) => !f.erfolge.length && !f.waelder.length && !f.gefunden.length;

/** Trägt Neues in den Stand der Sitzung ein, mit einer Zeile je Erfolg und Wald. Nichts geht verloren. */
export function mitFortschritt(s: ShroomStand, f: Fortschritt): ShroomStand {
  const erfolge = f.erfolge.filter(id => !s.erfolge.includes(id)), waelder = f.waelder.filter(i => !s.waelder.includes(i));
  let neu: ShroomStand = { ...s, erfolge: [...s.erfolge, ...erfolge], waelder: [...s.waelder, ...waelder], seiten: Math.max(s.seiten, f.gefunden.length) };
  // Wer mit altem Spielstand in eine Sitzung kommt, bekommt eine Zeile statt zwanzig.
  if (!s.log.length && erfolge.length + waelder.length > 1) return mitLog(neu, `Spielt weiter mit ${neu.erfolge.length} Erfolgen und ${neu.waelder.length} gewonnenen Wäldern`);
  for (const i of waelder) neu = mitLog(neu, `Wald gewonnen: ${WAELDER[i]}`, true);
  for (const id of erfolge) neu = mitLog(neu, `Erfolg: ${ERFOLGE[id]}`, true);
  return neu;
}
