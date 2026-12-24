/** Blatt »Skelett zusammensetzen«: die fünf Bausätze, ihre Teile und deren Namen. */
import { name, teil, type Namen } from "../teile";

export type KitId = "gross" | "knochen" | "hand" | "fuss" | "schaedel";
export type Ansicht = "skelett-vorn" | "hand-innen" | "fuss-oben" | "schaedel-seite";
export type Kit = {
  id: KitId; titel: string; ansicht: Ansicht;
  /** Liegt in der schweren Stufe schon am Platz. */
  start: string;
  /** Teile, die aus mehreren Bildern bestehen; ohne Angabe ist jedes Bild ein Teil. */
  gruppen?: Record<string, string[]>;
  /** Was vereinfacht ist. */
  hinweis: string;
};

const beide = (...ids: string[]) => ids.flatMap(id => [`${id}-links`, `${id}-rechts`]);
const jeSeite = (gruppe: string, ...ids: string[]) =>
  Object.fromEntries(["links", "rechts"].map(s => [`${gruppe}-${s}`, ids.map(id => `${id}-${s}`)]));

const ZAEHNE = "Die Zähne sitzen fest in den Kiefern. Dem Modell fehlen die Weisheitszähne";
const SKELETT = `${ZAEHNE} und die Knorpel der 8. bis 10. Rippe.`;

export const KITS: Kit[] = [
  { id: "gross", titel: "Skelett (14 Teile)", ansicht: "skelett-vorn", start: "wirbelsaeule", hinweis: SKELETT, gruppen: {
    schaedel: ["cranium", "mandibula"],
    wirbelsaeule: ["vertebrae-cervicales", "vertebrae-thoracicae", "vertebrae-lumbales"],
    brustkorb: [...beide("costae"), "sternum"],
    ...jeSeite("schulter", "scapula", "clavicula"),
    ...jeSeite("arm", "humerus", "ulna", "radius"),
    ...jeSeite("hand", "manus"),
    becken: [...beide("os-coxae"), "os-sacrum"],
    ...jeSeite("bein", "femur", "patella", "tibia", "fibula"),
    ...jeSeite("fuss", "pes"),
  } },
  { id: "knochen", titel: "Skelett (33 Teile)", ansicht: "skelett-vorn", start: "os-sacrum",
    hinweis: `${SKELETT} Das Zungenbein fehlt hier, weil der Unterkiefer es von vorn verdeckt.` },
  { id: "hand", titel: "Hand", ansicht: "hand-innen", start: "os-capitatum",
    hinweis: "Vereinfacht: Jeder Finger ist hier ein Teil, obwohl er aus zwei oder drei Knochen besteht." },
  { id: "fuss", titel: "Fuß", ansicht: "fuss-oben", start: "talus",
    hinweis: "Vereinfacht: Jede Zehe ist hier ein Teil, obwohl sie aus zwei oder drei Knochen besteht." },
  { id: "schaedel", titel: "Schädel", ansicht: "schaedel-seite", start: "os-sphenoidale",
    hinweis: `${ZAEHNE}. Siebbein, Tränenbein und Gaumenbein sind keine eigenen Teile.` },
];

/** Namen für Stücke, die es so nicht in der Teileliste gibt: Alltagsname, Fachname, ein Satz. */
const EIGEN: Record<string, [string, string, string]> = {
  cranium: ["Hirnschädel mit Oberkiefer", "Cranium", "Er umschließt das Gehirn und trägt die oberen Zähne."],
  "vertebrae-cervicales": ["Halswirbelsäule", "Vertebrae cervicales", "Sieben Halswirbel tragen den Kopf und lassen ihn drehen und nicken."],
  "vertebrae-thoracicae": ["Brustwirbelsäule", "Vertebrae thoracicae", "An den zwölf Brustwirbeln setzen die Rippen an."],
  "vertebrae-lumbales": ["Lendenwirbelsäule", "Vertebrae lumbales", "Fünf kräftige Lendenwirbel tragen den Oberkörper."],
  costae: ["Rippen", "Costae", "Die Rippen dieser Seite schützen Herz und Lunge und heben sich beim Einatmen."],
  "os-sacrum": ["Kreuzbein mit Steißbein", "Os sacrum et os coccygis", "Es liegt am unteren Ende der Wirbelsäule zwischen den beiden Hüftbeinen."],
  manus: ["Handknochen", "Ossa manus", "Handwurzel, Mittelhand und Finger: Mit ihnen kannst du greifen."],
  pes: ["Fußknochen", "Ossa pedis", "Fußwurzel, Mittelfuß und Zehen tragen beim Stehen das ganze Gewicht."],
  "finger-1": ["Daumen", "Pollex", "Er hat nur zwei Glieder und kann den anderen Fingern gegenübergestellt werden."],
  "finger-2": ["Zeigefinger", "Index", "Er hat drei Glieder und liegt neben dem Daumen."],
  "finger-3": ["Mittelfinger", "Digitus medius", "Er ist meist der längste Finger."],
  "finger-4": ["Ringfinger", "Digitus anularis", "Er liegt zwischen Mittelfinger und kleinem Finger."],
  "finger-5": ["Kleiner Finger", "Digitus minimus manus", "Er hat drei kurze Glieder und liegt außen an der Hand."],
  "zehe-1": ["Großzehe", "Hallux", "Sie hat zwei Glieder und drückt dich beim Gehen vom Boden ab."],
  "zehe-2": ["2. Zehe", "Digitus secundus pedis", "Sie hat drei Glieder und liegt neben der Großzehe."],
  "zehe-3": ["3. Zehe", "Digitus tertius pedis", "Sie ist die mittlere der fünf Zehen."],
  "zehe-4": ["4. Zehe", "Digitus quartus pedis", "Sie liegt neben der Kleinzehe."],
  "zehe-5": ["Kleinzehe", "Digitus minimus pedis", "Sie liegt außen am Fuß."],
  schaedel: ["Schädel", "Cranium", "Er schützt das Gehirn. Nur der Unterkiefer lässt sich bewegen."],
  wirbelsaeule: ["Wirbelsäule", "Columna vertebralis", "Sie hält den Körper aufrecht und schützt das Rückenmark."],
  brustkorb: ["Brustkorb", "Thorax", "Rippen und Brustbein schützen Herz und Lunge."],
  schulter: ["Schulterblatt und Schlüsselbein", "Scapula et clavicula", "Sie verbinden den Arm mit dem Rumpf."],
  arm: ["Armknochen", "Humerus, Ulna, Radius", "Oberarmknochen, Elle und Speiche bilden das Gerüst des Arms."],
  becken: ["Becken", "Pelvis", "Die Hüftbeine und das Kreuzbein tragen den Oberkörper."],
  bein: ["Beinknochen", "Femur, Patella, Tibia, Fibula", "Oberschenkelknochen, Kniescheibe, Schienbein und Wadenbein tragen dich."],
  hand: ["Handknochen", "Ossa manus", "Handwurzel, Mittelhand und Finger: Mit ihnen kannst du greifen."],
  fuss: ["Fußknochen", "Ossa pedis", "Fußwurzel, Mittelfuß und Zehen tragen beim Stehen das ganze Gewicht."],
};

/** Name, Seite des Menschen und Erklärung eines Stücks (»femur-links«). */
export function stueckName(id: string, namen: Namen) {
  const [, basis, seite] = /^(.*?)(?:-(links|rechts))?$/.exec(id)!;
  const e = EIGEN[basis];
  return {
    name: e ? e[namen === "fach" ? 1 : 0] : name(teil(basis), namen),
    seite: seite as "links" | "rechts" | undefined,
    text: e ? e[2] : teil(basis).text,
  };
}
