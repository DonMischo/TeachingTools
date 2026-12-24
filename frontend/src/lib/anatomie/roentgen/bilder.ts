/** Lädt die Bilder des »Röntgen-Detektivs«: die Schatten aus bilder.json und das Farbbild mit dem markierten Teil. */
import { maske, nummern, umriss } from "../bild";
import { einmal } from "../einmal";
import { ORGAN_SAMMLUNG } from "../organe/ansichten";
import { ladeAnsicht } from "../skelett/ansichten";
import type { PixelBild } from "../typen";
import type { Blick, Fall } from "./faelle";
import type { Schatten } from "./film";

type Gepackt = Record<string, Partial<Record<Blick, { breite: number; hoehe: number; mm: number; daten: string }>>>;

const alle = einmal(() => import("./bilder.json").then(m => m.default as Gepackt));

export async function ladeSchatten(fall: string, blick: Blick): Promise<Schatten> {
  const { breite, hoehe, mm, daten } = (await alle(""))[fall][blick]!;
  const strom = new DecompressionStream("deflate");
  const w = strom.writable.getWriter();
  void w.write(Uint8Array.from(atob(daten), c => c.charCodeAt(0))).then(() => w.close(), () => {});
  const werte = new Uint8Array(await new Response(strom.readable).arrayBuffer());
  return { breite, hoehe, mm, werte };
}

/** Das Farbbild, in dem das Teil gezeigt wird: eine Skelettansicht oder eine Schicht einer Organansicht (»rumpf-vorn-3«). */
export async function ladeOrt(ort: string): Promise<PixelBild> {
  if (!/-\d$/.test(ort)) return ladeAnsicht(ort);
  return (await ORGAN_SAMMLUNG.lade(ort.slice(0, -2))).find(s => s.id === ort)!.bild;
}

type Lage = Fall["lage"];
export const markierteNummern = (bild: PixelBild, { teile, seite }: Lage) => new Set(teile.flatMap(id => nummern(bild, id, seite)));

const MARKE = [255, 40, 170, 255];

/** Rahmt alle Teile der Lage zusammen zwei Punkte breit ein; nichts wird abgedunkelt. */
export function markiert(bild: PixelBild, lage: Lage): PixelBild {
  const nrs = markierteNummern(bild, lage);
  const farben = bild.farben.slice();
  const innen = umriss(bild, nrs);
  const drin = maske(bild, nrs);
  for (const { x, y } of innen) drin[y * bild.breite + x] = 1;
  const aussen = umriss({ ...bild, ids: Uint16Array.from(drin) }, new Set([1]));
  for (const { x, y } of [...innen, ...aussen]) farben.set(MARKE, (y * bild.breite + x) * 4);
  return { ...bild, farben };
}
