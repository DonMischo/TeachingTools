/**
 * Eine Sammlung von Ansichten, die man Schicht für Schicht abträgt (Muskeln, Organe, Adern, Nerven):
 * Gruppen von Ansichten, wo welches Teil am besten zu sehen ist, und das Laden der Bilder.
 */
import { entpacke, type GerendertesBild } from "./bild";
import { einmal } from "./einmal";
import type { Ansicht as Einzelansicht, Gruppe as Einzelgruppe } from "./skelett/ansichten";
import { teil } from "./teile";
import type { Klasse, PixelBild, Teil } from "./typen";

export type Ansicht = Einzelansicht & {
  /** Was auf jeder Schicht zu sehen ist, von außen nach innen. Ohne Angabe zählen sie nur: »Schicht 2 von 5«. */
  stufen?: string[];
};
export type Gruppe = Omit<Einzelgruppe, "ansichten"> & { ansichten: Ansicht[] };

/** Eine Schicht einer Ansicht, passend zu `Schicht` des Betrachters. */
export type SchichtBild = { id: string; name: string; bild: PixelBild; ohne: string[] };

/** »kopf-vorn-2« → »kopf-vorn« */
export const ansichtVon = (ort: string) => ort.slice(0, ort.lastIndexOf("-"));

export type Sammlung = {
  gruppen: Gruppe[];
  /** Alles, was hier beschriftet und gesucht wird; der Rest ist nur antippbar. */
  teile: Teil[];
  /** Teil → je Ansicht die Schicht (»<ansicht>-<schicht>«), in der es am größten ist; die größte zuerst. */
  wo: Record<string, string[] | undefined>;
  /** Die letzte Schicht jeder Ansicht zeigt nur Knochen. */
  knochenZuletzt: boolean;
  gruppeVon: (ansicht: string) => Gruppe;
  /** Ansicht und Schicht, die für ein Teil aus der Liste aufgehen */
  zielVon: (id: string) => string | undefined;
  /** Lädt und entpackt alle Schichten einer Ansicht, jede Ansicht nur einmal. */
  lade: (ansicht: string) => Promise<SchichtBild[]>;
  /** Sind in dieser Gruppe genug Teile für die Klasse beschriftet? Zu wenige lohnen kein Spiel. */
  spielbar: (g: Gruppe, klasse: Klasse) => boolean;
};

export function sammlung({ gruppen, teile, wo, bilder, knochenZuletzt = false, daheim }: {
  gruppen: Gruppe[]; teile: Teil[]; wo: Record<string, string[] | undefined>;
  /** Einzeln ausgeschriebene Importe, damit jeder Bundler (Next, Vite, Einzeldatei) die Bilder findet. */
  bilder: Record<string, () => Promise<{ default: unknown }>>;
  knochenZuletzt?: boolean;
  /** Gehört das Teil in diese Ansicht? Am größten ist es manchmal in einer Nachbarregion. */
  daheim?: (id: string, ansicht: string) => boolean;
}): Sammlung {
  const ids = new Set(teile.map(t => t.id));
  return {
    gruppen, teile, wo, knochenZuletzt,
    gruppeVon: ansicht => gruppen.find(g => g.ansichten.some(a => a.id === ansicht))!,
    zielVon: id => wo[id]?.find(ort => daheim?.(id, ansichtVon(ort))) ?? wo[id]?.[0],
    lade: einmal(async (ansicht): Promise<SchichtBild[]> => {
      const lagen = (await bilder[ansicht]()).default as (GerendertesBild & { schicht: string })[];
      return Promise.all(lagen.map(async (lage, i) => {
        const bild = await entpacke(lage);
        const knochen = knochenZuletzt && i === lagen.length - 1;
        // Ohne Beschriftung: alles, was nicht zur Sammlung gehört; auf der Knochenschicht auch die Zähne.
        const ohne = [...new Set(bild.teile.map(t => t.teil))].filter(id => knochen ? teil(id).system !== "skelett" : !ids.has(id));
        return { id: `${ansicht}-${lage.schicht}`, name: knochen ? "Knochen" : i === 0 ? "außen" : String(i + 1), bild, ohne };
      }));
    }),
    spielbar: (g, klasse) =>
      teile.filter(t => t.klasse <= klasse && wo[t.id]?.some(ort => g.ansichten.some(a => a.id === ansichtVon(ort)))).length >= 6,
  };
}
