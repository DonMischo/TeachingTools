/** Die fünf Gelenkarten: Achsen und Bereiche, Beispiele im Körper, Bewegungsfolge und die Zuordnungsaufgabe. */

export type Art = "kugel" | "scharnier" | "zapfen" | "sattel" | "ei";
export type Achse = { name: string; min: number; max: number };
export type Gelenkart = {
  id: Art;
  name: string;
  auch?: string;
  vergleich: string;
  achsen: Achse[];
  /** Bewegungen, die die Form verhindert */
  nicht: { name: string; grund: string }[];
  /** Vorbild des Modells: Knochen der festen und der bewegten Seite */
  modell: { wo: string; fest: string; bewegt: string };
  beispiele: { wo: string; teile: string[] }[];
  probier: string;
};

const DREHEN = "um die eigene Achse drehen";
const VOR = "vor und zurück";
const SEITE = "zur Seite";

export const ARTEN: Gelenkart[] = [
  {
    id: "kugel", name: "Kugelgelenk",
    vergleich: "Wie der Kugelkopf eines Fotostativs oder das Gelenk in einem Joystick.",
    achsen: [{ name: VOR, min: -45, max: 45 }, { name: SEITE, min: -40, max: 40 }, { name: DREHEN, min: -40, max: 40 }],
    nicht: [],
    modell: { wo: "Hüftgelenk", fest: "os-coxae", bewegt: "femur" },
    beispiele: [
      { wo: "Schulter (flache Pfanne, sehr beweglich)", teile: ["scapula", "humerus"] },
      { wo: "Hüfte (tiefe Pfanne, sehr stabil)", teile: ["os-coxae", "femur"] },
    ],
    probier: "Male mit dem gestreckten Arm große Kreise in die Luft.",
  },
  {
    id: "scharnier", name: "Scharniergelenk",
    vergleich: "Wie eine Türangel.",
    achsen: [{ name: "beugen und strecken", min: 0, max: 130 }],
    nicht: [
      { name: SEITE, grund: "Die Rolle liegt in einer Rinne." },
      { name: DREHEN, grund: "Die Rinne umfasst die Rolle." },
    ],
    modell: { wo: "Ellenbogen", fest: "humerus", bewegt: "ulna" },
    beispiele: [
      { wo: "Oberarm und Elle", teile: ["humerus", "ulna"] },
      { wo: "Mittel- und Endgelenke der Finger", teile: ["phalanx-proximalis-manus-3", "phalanx-media-manus-3", "phalanx-distalis-manus-3"] },
    ],
    probier: "Beuge und strecke einen Finger in der Mitte. Zur Seite bewegt er sich dort nicht.",
  },
  {
    id: "zapfen", name: "Zapfengelenk", auch: "Radgelenk oder Drehgelenk",
    vergleich: "Wie ein Schlüssel, der sich im Schloss dreht.",
    achsen: [{ name: "drehen", min: -60, max: 60 }],
    nicht: [
      { name: VOR, grund: "Der Ring hält den Zapfen fest." },
      { name: SEITE, grund: "Der Ring hält den Zapfen fest." },
    ],
    modell: { wo: "Elle und Speiche am Ellenbogen", fest: "ulna", bewegt: "radius" },
    beispiele: [
      { wo: "1. und 2. Halswirbel", teile: ["vertebra-c1", "vertebra-c2"] },
      { wo: "Elle und Speiche", teile: ["ulna", "radius"] },
    ],
    probier: "Schüttle den Kopf, als würdest du »nein« sagen.",
  },
  {
    id: "sattel", name: "Sattelgelenk",
    vergleich: "Wie eine Reiterin im Sattel: Sie kann vor und zurück rutschen und zur Seite kippen.",
    achsen: [{ name: VOR, min: -30, max: 30 }, { name: SEITE, min: -25, max: 25 }],
    nicht: [{ name: DREHEN, grund: "Die zwei Sättel greifen kreuzweise ineinander." }],
    modell: { wo: "Daumensattelgelenk", fest: "os-trapezium", bewegt: "os-metacarpale-1" },
    beispiele: [{ wo: "Daumen unten am Handgelenk", teile: ["os-trapezium", "os-metacarpale-1"] }],
    probier: "Lass den Daumen kreisen.",
  },
  {
    id: "ei", name: "Eigelenk",
    vergleich: "Wie ein Ei im Eierbecher, nur dass Kopf und Mulde länglich sind.",
    achsen: [{ name: VOR, min: -50, max: 50 }, { name: SEITE, min: -25, max: 25 }],
    nicht: [{ name: DREHEN, grund: "Der Kopf ist oval, nicht rund." }],
    modell: { wo: "Handgelenk", fest: "radius", bewegt: "os-scaphoideum" },
    beispiele: [
      { wo: "Handgelenk", teile: ["radius", "os-scaphoideum", "os-lunatum"] },
      { wo: "Kopf auf dem 1. Halswirbel (Nicken)", teile: ["os-occipitale", "vertebra-c1"] },
    ],
    probier: "Winke nur aus dem Handgelenk, erst auf und ab, dann nach links und rechts.",
  },
];

export const art = (id: Art) => ARTEN.find(a => a.id === id)!;

/**
 * Stellungen für »Vorführen«: jede Achse einmal hin und zurück. Mit `sanft` in kleinen Schritten,
 * sonst nur die Endstellungen und die Ruhelage.
 */
export function vorfuehren(a: Gelenkart, sanft: boolean): number[][] {
  const ruhe = a.achsen.map(() => 0);
  const aus: number[][] = [];
  a.achsen.forEach((achse, i) => {
    let von = 0;
    for (const nach of [achse.max, achse.min, 0]) {
      if (nach === von) continue;
      const n = sanft ? Math.ceil(Math.abs(nach - von) / 6) : 1;
      for (let k = 1; k <= n; k++) aus.push(ruhe.map((v, j) => (j === i ? Math.round(von + ((nach - von) * k) / n) : v)));
      von = nach;
    }
  });
  return aus;
}

/** Zuordnungsaufgabe in ihrer ersten Reihenfolge. */
export const AUFGABEN: { wo: string; art: Art; grund: string }[] = [
  { wo: "Hüfte", art: "kugel", grund: "Der runde Kopf des Oberschenkelknochens sitzt in einer tiefen Pfanne. Das Bein bewegt sich um drei Achsen." },
  { wo: "Daumen unten am Handgelenk", art: "sattel", grund: "Zwei Sattelflächen liegen kreuzweise aufeinander. Der Daumen geht vor, zurück und zur Seite." },
  { wo: "Kopf schütteln", art: "zapfen", grund: "Der 1. Halswirbel dreht sich um einen Zapfen des 2. Halswirbels." },
  { wo: "Handgelenk", art: "ei", grund: "Ein ovaler Kopf liegt in einer ovalen Mulde. Die Hand kippt in zwei Richtungen, dreht sich dort aber nicht." },
  { wo: "Mittleres Fingergelenk", art: "scharnier", grund: "Eine Rolle liegt in einer Rinne. Der Finger lässt sich nur beugen und strecken." },
  { wo: "Schulter", art: "kugel", grund: "Der runde Oberarmkopf bewegt sich an einer flachen Pfanne um drei Achsen." },
  { wo: "Hand umdrehen (Handfläche nach oben und unten)", art: "zapfen", grund: "Am Ellenbogen dreht sich der Kopf der Speiche in einem Ring. So legt sich die Speiche über die Elle." },
  { wo: "Ellenbogen beugen", art: "scharnier", grund: "Die Elle greift um eine Rolle des Oberarmknochens. Es geht nur um eine Achse." },
];
