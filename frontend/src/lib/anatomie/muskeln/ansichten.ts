/**
 * Die Muskeln der Sim »Anatomie«: 23 gerenderte Ansichten (scripts/anatomie), nach Körperregion gruppiert,
 * jede in Schichten von außen nach innen, zuletzt nur die Knochen. Jede Ansicht ist ein eigener Brocken
 * und wird erst geladen, wenn sie gebraucht wird.
 */
import { entpacke, type GerendertesBild } from "../bild";
import { einmal } from "../einmal";
import { BEGLEITER, MUSKELN } from "../muskeln";
import { HINTEN, VORN, type Ansicht, type Gruppe } from "../skelett/ansichten";
import { teil } from "../teile";
import type { Klasse, PixelBild, Region, Teil } from "../typen";
import WO from "./wo.json";

export type { Ansicht, Gruppe };

/** Teil → je Ansicht die Schicht (»<ansicht>-<schicht>«), in der es am größten ist; die größte zuerst. */
export const wo = WO as Record<string, string[] | undefined>;
/** »kopf-vorn-2« → »kopf-vorn« */
export const ansichtVon = (ort: string) => ort.slice(0, ort.lastIndexOf("-"));

export const TEILE_MUSKELN: Teil[] = [...MUSKELN, teil("musculus-orbicularis-oculi"), ...BEGLEITER];
/** Mit dem Augenringmuskel, der bei den Teilen des Auges steht. */
export const MUSKELZAHL = MUSKELN.length + 1;

export const GRUPPEN: Gruppe[] = [
  { id: "koerper", name: "Ganzer Körper", ansichten: [
    { id: "koerper-vorn", name: "von vorn", hinweis: VORN },
    { id: "koerper-hinten", name: "von hinten", hinweis: HINTEN },
  ] },
  { id: "kopf", name: "Kopf", ansichten: [
    { id: "kopf-vorn", name: "von vorn", hinweis: VORN },
    { id: "kopf-seite", name: "von der Seite", hinweis: "Die linke Seite des Kopfes, das Gesicht schaut nach links." },
  ] },
  { id: "hals", name: "Hals und Nacken", ansichten: [
    { id: "hals-vorn", name: "von vorn", hinweis: VORN },
    { id: "hals-seite", name: "von der Seite", hinweis: "Die linke Seite des Halses, das Gesicht schaut nach links." },
    { id: "nacken", name: "Nacken", hinweis: HINTEN },
  ] },
  { id: "rumpf", name: "Rumpf", ansichten: [
    { id: "rumpf-vorn", name: "Brust und Bauch", hinweis: VORN },
    { id: "ruecken", name: "Rücken", hinweis: HINTEN },
  ] },
  { id: "arm", name: "Arm", ansichten: [
    { id: "oberarm-vorn", name: "Oberarm vorn", hinweis: "Der linke Oberarm mit der Schulter von vorn." },
    { id: "oberarm-hinten", name: "Oberarm hinten", hinweis: "Der linke Oberarm mit der Schulter von hinten." },
    { id: "unterarm-innen", name: "Unterarm innen", hinweis: "Der linke Unterarm, die Handfläche zeigt nach vorn." },
    { id: "unterarm-aussen", name: "Unterarm außen", hinweis: "Der linke Unterarm von der Seite des Handrückens." },
  ] },
  { id: "hand", name: "Hand", ansichten: [
    { id: "hand-innen", name: "Handfläche", hinweis: "Die linke Hand, Blick auf die Handfläche." },
    { id: "hand-ruecken", name: "Handrücken", hinweis: "Die linke Hand, Blick auf den Handrücken." },
  ] },
  { id: "becken", name: "Beckenboden", ansichten: [
    { id: "becken-oben", name: "von oben", hinweis: "Blick von schräg oben in das Becken. Der Beckenboden schließt es nach unten ab. Vorn liegt oben im Bild." },
  ] },
  { id: "bein", name: "Bein", ansichten: [
    { id: "oberschenkel-vorn", name: "Oberschenkel vorn", hinweis: "Das linke Bein von vorn." },
    { id: "oberschenkel-hinten", name: "Oberschenkel hinten", hinweis: "Das linke Bein von hinten." },
    { id: "unterschenkel-vorn", name: "Unterschenkel vorn", hinweis: "Der linke Unterschenkel von vorn." },
    { id: "unterschenkel-aussen", name: "Unterschenkel außen", hinweis: "Der linke Unterschenkel von außen." },
    { id: "unterschenkel-hinten", name: "Wade", hinweis: "Der linke Unterschenkel von hinten." },
  ] },
  { id: "fuss", name: "Fuß", ansichten: [
    { id: "fuss-oben", name: "von oben", hinweis: "Der linke Fuß von oben." },
    { id: "fuss-sohle", name: "Fußsohle", hinweis: "Die Sohle des linken Fußes." },
  ] },
];

export const gruppeVon = (ansicht: string) => GRUPPEN.find(g => g.ansichten.some(a => a.id === ansicht))!;

/** Am größten ist ein Muskel manchmal in einer Nachbarregion: der Kaumuskel am Hals, lange Fingermuskeln an der Hand. */
const HEIMAT: Partial<Record<Region, string>> = { gesicht: "kopf", "schulter-arm": "arm" };
const GANZ_ZU_SEHEN: Record<string, string> = { "musculus-trapezius": "ruecken", "musculus-flexor-digitorum-longus": "unterschenkel-hinten" };

/** Ansicht und Schicht, die für einen Muskel aus der Liste aufgehen */
export function zielVon(id: string): string | undefined {
  const daheim = (ansicht: string) =>
    GANZ_ZU_SEHEN[id] ? ansicht === GANZ_ZU_SEHEN[id] : gruppeVon(ansicht).id === HEIMAT[teil(id).region];
  return wo[id]?.find(ort => daheim(ansichtVon(ort))) ?? wo[id]?.[0];
}

/** Einzeln ausgeschrieben, damit jeder Bundler (Next, Vite, Einzeldatei) die Bilder findet. */
const BILDER: Record<string, () => Promise<{ default: unknown }>> = {
  "koerper-vorn": () => import("./bilder/koerper-vorn.json"),
  "koerper-hinten": () => import("./bilder/koerper-hinten.json"),
  "kopf-vorn": () => import("./bilder/kopf-vorn.json"),
  "kopf-seite": () => import("./bilder/kopf-seite.json"),
  "hals-vorn": () => import("./bilder/hals-vorn.json"),
  "hals-seite": () => import("./bilder/hals-seite.json"),
  "nacken": () => import("./bilder/nacken.json"),
  "rumpf-vorn": () => import("./bilder/rumpf-vorn.json"),
  "ruecken": () => import("./bilder/ruecken.json"),
  "oberarm-vorn": () => import("./bilder/oberarm-vorn.json"),
  "oberarm-hinten": () => import("./bilder/oberarm-hinten.json"),
  "unterarm-innen": () => import("./bilder/unterarm-innen.json"),
  "unterarm-aussen": () => import("./bilder/unterarm-aussen.json"),
  "hand-innen": () => import("./bilder/hand-innen.json"),
  "hand-ruecken": () => import("./bilder/hand-ruecken.json"),
  "becken-oben": () => import("./bilder/becken-oben.json"),
  "oberschenkel-vorn": () => import("./bilder/oberschenkel-vorn.json"),
  "oberschenkel-hinten": () => import("./bilder/oberschenkel-hinten.json"),
  "unterschenkel-vorn": () => import("./bilder/unterschenkel-vorn.json"),
  "unterschenkel-aussen": () => import("./bilder/unterschenkel-aussen.json"),
  "unterschenkel-hinten": () => import("./bilder/unterschenkel-hinten.json"),
  "fuss-oben": () => import("./bilder/fuss-oben.json"),
  "fuss-sohle": () => import("./bilder/fuss-sohle.json"),
};

/** Eine Schicht einer Ansicht, passend zu `Schicht` des Betrachters. */
export type SchichtBild = { id: string; name: string; bild: PixelBild; ohne: string[] };

const MUSKEL_IDS = new Set(TEILE_MUSKELN.map(t => t.id));

/** Lädt und entpackt alle Schichten einer Ansicht, jede Ansicht nur einmal. */
export const ladeAnsicht = einmal(async (ansicht): Promise<SchichtBild[]> => {
  const lagen = (await BILDER[ansicht]()).default as (GerendertesBild & { schicht: string })[];
  return Promise.all(lagen.map(async (lage, i) => {
    const bild = await entpacke(lage);
    const knochen = i === lagen.length - 1;
    // Ohne Beschriftung: in den Muskelschichten alles, was kein Muskel ist, bei den Knochen auch die Zähne.
    const ohne = [...new Set(bild.teile.map(t => t.teil))].filter(id =>
      knochen ? teil(id).system !== "skelett" : !MUSKEL_IDS.has(id));
    return { id: `${ansicht}-${lage.schicht}`, name: knochen ? "Knochen" : i === 0 ? "außen" : String(i + 1), bild, ohne };
  }));
});

/** Wie viele Muskeln dieser Gruppe sind für die Klasse beschriftet? Zu wenige lohnen kein Spiel. */
export const spielbar = (g: Gruppe, klasse: Klasse) =>
  TEILE_MUSKELN.filter(t => t.klasse <= klasse && wo[t.id]?.some(ort => g.ansichten.some(a => a.id === ansichtVon(ort)))).length >= 6;
