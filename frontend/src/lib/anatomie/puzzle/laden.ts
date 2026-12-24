/** Lädt Brett und Einzelbilder eines Puzzles, jede Ansicht nur einmal. */
import { entpacke, type GerendertesBild } from "../bild";
import { einmal } from "../einmal";
import { ladeAnsicht } from "../skelett/ansichten";
import type { Bild } from "./brett";
import type { Ansicht } from "./kits";

type Roh = GerendertesBild & { id: string; x: number; y: number };

/** Einzeln ausgeschrieben, damit jeder Bundler die Bilder findet. */
const BILDER: Record<Ansicht, () => Promise<{ default: unknown }>> = {
  "skelett-vorn": () => import("./bilder/skelett-vorn.json"),
  "hand-innen": () => import("./bilder/hand-innen.json"),
  "fuss-oben": () => import("./bilder/fuss-oben.json"),
  "schaedel-seite": () => import("./bilder/schaedel-seite.json"),
};

const einzeln = einmal<Bild[]>(async id => {
  const roh = (await BILDER[id as Ansicht]()).default as Roh[];
  return Promise.all(roh.map(async r => ({ id: r.id, x: r.x, y: r.y, bild: await entpacke(r) })));
});

export const ladePuzzle = (ansicht: Ansicht) => Promise.all([ladeAnsicht(ansicht), einzeln(ansicht)]);
