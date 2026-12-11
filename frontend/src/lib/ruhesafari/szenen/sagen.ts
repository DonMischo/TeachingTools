import type { Szene, Tier } from "../typen";
import { KREATUREN } from "@/lib/pixel/kreaturen";

/**
 * Sagenwelten: sieben Szenen mit den animierten Fabelwesen aus
 * lib/pixel/kreaturen (Gruppe = Szene). Die Landschaften sind Blender-Renders
 * mit gleicher Aufteilung: freier Boden unten (y 0.82–0.95), Himmel für
 * Schwebendes oben (Kreatur.fliegt; Geflügelte, die stehen, leben am Boden und
 * fliegen nur ab und zu auf); im Nebelsee liegt Wasser in der Mitte.
 */
type Bereich = Tier["ort"];

interface Sagenwelt {
  id: string;
  name: string;
  icon: string;
  beschreibung: string;
  boden: Bereich;
  himmel: Bereich;
  wasser?: Bereich;
}

const BODEN: Bereich = { x: [0.1, 0.9], y: [0.84, 0.95] };
const HIMMEL: Bereich = { x: [0.1, 0.9], y: [0.3, 0.46] };

const WELTEN: Sagenwelt[] = [
  { id: "sagenwald", name: "Sagenwald", icon: "🍄", boden: BODEN, himmel: HIMMEL,
    beschreibung: "Eine Lichtung im Märchenwald: Wichtel, Feen und Waldgeister trauen sich nur heraus, wenn es still ist." },
  { id: "wolkenreich", name: "Wolkenreich", icon: "☁️", boden: { x: [0.12, 0.88], y: [0.84, 0.94] }, himmel: { x: [0.08, 0.92], y: [0.26, 0.5] },
    beschreibung: "Schwebende Inseln über einem Wolkenmeer, Heimat von Himmelsrossen und Feuervögeln." },
  { id: "drachenberge", name: "Drachenberge", icon: "🐉", boden: BODEN, himmel: HIMMEL,
    beschreibung: "Glühende Lava, schroffe Felsen und Höhlen – hier schlafen Drachen, solange niemand sie weckt." },
  { id: "nebelsee", name: "Nebelsee", icon: "🌫️", boden: BODEN, himmel: HIMMEL, wasser: { x: [0.16, 0.84], y: [0.66, 0.74] },
    beschreibung: "Ein stiller See im Nebel. Wer lange leise bleibt, sieht vielleicht Nessie auftauchen." },
  { id: "nordland", name: "Nordland", icon: "❄️", boden: BODEN, himmel: HIMMEL,
    beschreibung: "Verschneite Tannen, Eis und Runensteine im hohen Norden: das Reich von Trollen und Riesen." },
  { id: "geisterburg", name: "Geisterburg", icon: "🏰", boden: BODEN, himmel: HIMMEL,
    beschreibung: "Eine alte Burg im Mondlicht. Ihre Geister mögen keinen Lärm – mit Stille lockt man sie heraus." },
  { id: "oase", name: "Wüstenoase", icon: "🏜️", boden: BODEN, himmel: HIMMEL,
    beschreibung: "Palmen, Dünen und Pyramiden: In der Oase rasten Dschinn und die Sphinx." },
];

/** Wesen, die im Wasser auftauchen (nur, wo die Szene Wasser hat); dazu alle mit Kreatur.wasser */
const IM_WASSER = new Set(["nessie", "seeschlange", "kelpie", "jiaoren", "wassergeist"]);

export const SAGEN_SZENEN: Szene[] = WELTEN.map(w => ({
  id: w.id,
  name: w.name,
  icon: w.icon,
  beschreibung: w.beschreibung,
  tiere: KREATUREN.filter(k => k.gruppe === w.id).map(k => ({
    id: k.id,
    name: k.name,
    seltenheit: k.seltenheit,
    ort: k.fliegt ? w.himmel : w.wasser && (k.wasser || IM_WASSER.has(k.id)) ? w.wasser : w.boden,
    groesse: k.groesse,
    ruhe: k.fliegt ? "schweben" : "atmen",
    info: k.info,
  })),
}));

/** ids der Sagenwelten (Stile hängen ihre Bilder daran) */
export const SAGEN_IDS = WELTEN.map(w => w.id);
