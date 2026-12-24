/** Welche Teile eines Bildes beschriftet werden, auf dem Bildschirm und auf dem Arbeitsblatt dieselben. */
import { flecken } from "../bild";
import { teil } from "../teile";
import type { Klasse, PixelBild } from "../typen";

/** Teil mit Anker (in Bildpunkten) und Größe seines größten Flecks; `nr` zählt von oben nach unten. */
export type Marke = { id: string; x: number; y: number; punkte: number; nr: number };

export function marken(bild: PixelBild, klasse: Klasse, ab = 0, ohne?: string[]): Marke[] {
  const jeTeil = new Map<string, ReturnType<typeof flecken>[number]>();
  for (const f of flecken(bild)) {
    const id = bild.teile[f.nr - 1].teil;
    if (teil(id).klasse <= klasse && !ohne?.includes(id) && f.punkte >= ab && f.punkte > (jeTeil.get(id)?.punkte ?? 0)) jeTeil.set(id, f);
  }
  return [...jeTeil].map(([id, f]) => ({ id, x: f.ankerX + 0.5, y: f.ankerY + 0.5, punkte: f.punkte }))
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .map((m, i) => ({ ...m, nr: i + 1 }));
}

/** Mehr Zeilen zum Schreiben passen nicht auf ein Blatt. */
export const HOECHSTENS = 56;

/** Bei sehr vielen Marken bleiben die der größten Teile. */
export const fuersBlatt = <M extends { punkte: number }>(alle: M[]): M[] =>
  alle.length <= HOECHSTENS ? alle : [...alle].sort((a, b) => b.punkte - a.punkte).slice(0, HOECHSTENS);
