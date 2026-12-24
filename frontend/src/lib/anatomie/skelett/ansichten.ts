/**
 * Das Skelett der Sim »Anatomie«: 17 gerenderte Ansichten (scripts/anatomie), nach Körperregion gruppiert.
 * Jedes Bild ist ein eigener Brocken und wird erst geladen, wenn es gebraucht wird.
 */
import { entpackeFarbig, type GerendertesBild } from "../bild";
import { teil } from "../teile";
import type { Klasse, PixelBild } from "../typen";
import { ZAEHNE } from "../zaehne";
import WO from "./wo.json";

/** Teil → Ansichten, in denen es zu sehen ist, die größte zuerst (schreibt pixeln.py). */
export const wo = WO as Record<string, string[] | undefined>;

export type Ansicht = {
  id: string; name: string; hinweis: string;
  /** Antippbar, aber hier ohne Beschriftung: nur durch eine Öffnung zu sehen (Nase, Mund, Hinterhauptsloch), oder Zähne (eigene Ansichten). */
  ohne?: string[];
};
export type Gruppe = { id: string; name: string; ansichten: Ansicht[] };

const VORN = "Du siehst den Menschen von vorn: Seine linke Seite liegt rechts im Bild.";
const HINTEN = "Du siehst den Menschen von hinten: Seine linke Seite liegt links im Bild.";

const ZAHN_IDS = ZAEHNE.map(t => t.id);
const WEISHEIT = "Weisheitszähne hat das Modell nicht; mit ihnen wären es 32 statt 28 Zähne.";

export const GRUPPEN: Gruppe[] = [
  { id: "skelett", name: "Ganzes Skelett", ansichten: [
    { id: "skelett-vorn", name: "von vorn", hinweis: VORN, ohne: ["os-occipitale", ...ZAHN_IDS] },
    { id: "skelett-hinten", name: "von hinten", hinweis: HINTEN, ohne: ZAHN_IDS },
  ] },
  { id: "schaedel", name: "Schädel", ansichten: [
    { id: "schaedel-vorn", name: "von vorn", hinweis: VORN, ohne: ["os-occipitale", ...ZAHN_IDS] },
    { id: "schaedel-seite", name: "von der Seite", hinweis: "Die linke Seite des Schädels, das Gesicht schaut nach links.", ohne: ZAHN_IDS },
    { id: "schaedel-hinten", name: "von hinten", hinweis: HINTEN, ohne: ZAHN_IDS },
    { id: "schaedel-unten", name: "von unten", hinweis: "Blick von unten auf die Schädelbasis, ohne Unterkiefer. Oben im Bild liegt das Gesicht. Durch das große Loch zieht das Rückenmark.", ohne: ["os-parietale", ...ZAHN_IDS] },
  ] },
  { id: "zaehne", name: "Zähne", ansichten: [
    { id: "zaehne-oben", name: "Oberkiefer", hinweis: `Blick von unten auf die Kauflächen des Oberkiefers, die Schneidezähne oben im Bild. Die linke Körperseite liegt rechts im Bild. ${WEISHEIT}` },
    { id: "zaehne-unten", name: "Unterkiefer", hinweis: `Blick von oben auf die Kauflächen des Unterkiefers, die Schneidezähne oben im Bild. Die linke Körperseite liegt links im Bild. ${WEISHEIT}` },
  ] },
  { id: "wirbelsaeule", name: "Wirbelsäule", ansichten: [
    { id: "wirbelsaeule-seite", name: "von der Seite", hinweis: "Die linke Seite, der Bauch liegt links im Bild. Gut zu sehen: die doppelte S-Form. Hellblau sind die Bandscheiben." },
    { id: "hals-seite", name: "Hals", hinweis: "Die sieben Halswirbel von der linken Seite. Vorn (links im Bild) schwebt das Zungenbein: Es hängt nur an Muskeln und Bändern." },
  ] },
  { id: "brustkorb", name: "Brustkorb", ansichten: [
    { id: "brustkorb-vorn", name: "von vorn", hinweis: `${VORN} Hellblau ist Knorpel. Dem Modell fehlen die Knorpel der 8. bis 10. Rippe; in Wirklichkeit bilden sie den Rippenbogen mit.` },
  ] },
  { id: "becken", name: "Becken", ansichten: [{ id: "becken-vorn", name: "von vorn", hinweis: VORN }] },
  { id: "hand", name: "Hand", ansichten: [
    { id: "hand-innen", name: "Handfläche", hinweis: "Die linke Hand, Blick auf die Handfläche." },
    { id: "hand-ruecken", name: "Handrücken", hinweis: "Die linke Hand, Blick auf den Handrücken." },
  ] },
  { id: "fuss", name: "Fuß", ansichten: [
    { id: "fuss-oben", name: "von oben", hinweis: "Der linke Fuß von oben." },
    { id: "fuss-innen", name: "Innenseite", hinweis: "Der linke Fuß von innen, von der Großzehe her." },
    { id: "fuss-aussen", name: "Außenseite", hinweis: "Der linke Fuß von außen, von der Kleinzehe her." },
  ] },
];

export const gruppeVon = (ansicht: string) => GRUPPEN.find(g => g.ansichten.some(a => a.id === ansicht))!;

/** Einzeln ausgeschrieben, damit jeder Bundler (Next, Vite, Einzeldatei) die Bilder findet. */
const BILDER: Record<string, () => Promise<{ default: unknown }>> = {
  "skelett-vorn": () => import("./bilder/skelett-vorn.json"),
  "skelett-hinten": () => import("./bilder/skelett-hinten.json"),
  "schaedel-vorn": () => import("./bilder/schaedel-vorn.json"),
  "schaedel-seite": () => import("./bilder/schaedel-seite.json"),
  "schaedel-hinten": () => import("./bilder/schaedel-hinten.json"),
  "schaedel-unten": () => import("./bilder/schaedel-unten.json"),
  "zaehne-oben": () => import("./bilder/zaehne-oben.json"),
  "zaehne-unten": () => import("./bilder/zaehne-unten.json"),
  "hand-innen": () => import("./bilder/hand-innen.json"),
  "hand-ruecken": () => import("./bilder/hand-ruecken.json"),
  "fuss-oben": () => import("./bilder/fuss-oben.json"),
  "fuss-innen": () => import("./bilder/fuss-innen.json"),
  "fuss-aussen": () => import("./bilder/fuss-aussen.json"),
  "wirbelsaeule-seite": () => import("./bilder/wirbelsaeule-seite.json"),
  "hals-seite": () => import("./bilder/hals-seite.json"),
  "brustkorb-vorn": () => import("./bilder/brustkorb-vorn.json"),
  "becken-vorn": () => import("./bilder/becken-vorn.json"),
};

const fertig = new Map<string, Promise<PixelBild>>();
/** Lädt und entpackt eine Ansicht, jede nur einmal. */
export function ladeAnsicht(id: string): Promise<PixelBild> {
  let b = fertig.get(id);
  if (!b) {
    b = BILDER[id]().then(m => entpackeFarbig(m.default as GerendertesBild));
    fertig.set(id, b);
    // Ohne Netz gescheitert: beim nächsten Mal neu versuchen.
    b.catch(() => fertig.delete(id));
  }
  return b;
}

/** Wie viele Teile dieser Gruppe sind für die Klasse beschriftet? Zu wenige lohnen kein Spiel. */
export const spielbar = (g: Gruppe, klasse: Klasse) =>
  Object.entries(wo).filter(([id, wo]) => teil(id).klasse <= klasse && wo!.some(a => g.ansichten.some(x => x.id === a && !x.ohne?.includes(id)))).length >= 6;
