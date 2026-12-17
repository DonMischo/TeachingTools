/**
 * Pixel-Studio: Werkzeuge »Spiegeln« und »Transformieren«. Ein Bereich (Auswahl oder Inhalt einer Ebene)
 * wird herausgeschnitten, umgeformt und mittig an dieselbe Stelle zurückgesetzt. Alles ohne Glätten
 * (nächster Nachbar), damit keine neuen Farben entstehen.
 */
import { ausMaske, ausschnittAuswahl, leeren, zuMaske, type Auswahl } from "./auswahl";
import { drehen90, einsetzen, skaliereTeil, spiegelnH, spiegelnV, type Rahmen } from "./werkzeuge";
import type { Teil } from "./verformen";

/** eine Umformung eines Ausschnitts; muss jeden Wert gleich behandeln (sie läuft auch über die Maske) */
export type Umformung = (t: Teil) => Teil;

export const SPIEGELN_H: Umformung = t => ({ ...t, teil: spiegelnH(t.teil, t.w, t.h) });
export const SPIEGELN_V: Umformung = t => ({ ...t, teil: spiegelnV(t.teil, t.w, t.h) });
/** 90° im Uhrzeigersinn */
export const DREHEN_RECHTS: Umformung = t => ({ teil: drehen90(t.teil, t.w, t.h), w: t.h, h: t.w });
export const DREHEN_LINKS: Umformung = t => DREHEN_RECHTS(DREHEN_RECHTS(DREHEN_RECHTS(t)));
export const DREHEN_180: Umformung = t => DREHEN_RECHTS(DREHEN_RECHTS(t));
export const skalierenAuf = (nb: number, nh: number): Umformung => t => ({ teil: skaliereTeil(t.teil, t.w, t.h, nb, nh), w: nb, h: nh });

/** knapper Rahmen um alle gesetzten Pixel der Zellen (null, wenn alle leer sind) */
export function inhaltsRahmen(zellen: Uint8Array[], W: number, H: number): Rahmen | null {
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (const z of zellen) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (z[y * W + x]) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/**
 * Den Bereich `r` der Zelle `z` umformen (an Ort und Stelle). Das Ergebnis sitzt mit seiner Mitte auf der Mitte
 * des alten Bereichs und wird an der Leinwand abgeschnitten. Gibt die Auswahl um das Ergebnis zurück
 * (mit umgeformter Maske), null, wenn nichts auf der Leinwand übrig bleibt.
 */
export function bereichUmformen(z: Uint8Array, W: number, H: number, r: Auswahl, f: Umformung): Auswahl | null {
  const neu = f({ teil: ausschnittAuswahl(z, W, r), w: r.w, h: r.h });
  const maske = r.maske ? f({ teil: r.maske, w: r.w, h: r.h }).teil : null;
  leeren(z, W, r);
  const x0 = Math.round(r.x + r.w / 2 - neu.w / 2), y0 = Math.round(r.y + r.h / 2 - neu.h / 2);
  einsetzen(z, W, H, neu.teil, neu.w, neu.h, x0, y0);
  const a: Auswahl = { x: x0, y: y0, w: neu.w, h: neu.h, maske };
  return ausMaske(zuMaske(a, W, H), W, H);
}
