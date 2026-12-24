/** Das Pixelbild fürs Papier: auf seinen Inhalt zugeschnitten, ganzzahlig vergrößert, farbig oder als Umriss. */
import { idBei } from "../bild";
import type { PixelBild } from "../typen";

/** Ein Bildpunkt wird zu so vielen mal so vielen Punkten, sonst verwischt ihn der PDF-Betrachter. */
export const FAKTOR = 4;

type Blattbild = {
  /** Ecke des Ausschnitts und seine Größe, in Bildpunkten des Originals */
  x0: number; y0: number; breite: number; hoehe: number;
  /** RGBA, `breite * FAKTOR` × `hoehe * FAKTOR`, deckend auf Weiß */
  daten: Uint8ClampedArray;
};

export function blattBild(bild: PixelBild, umriss: boolean): Blattbild {
  const { breite: b, hoehe: h, ids, farben } = bild;
  let links = b, oben = h, rechts = 0, unten = 0;
  for (let i = 0; i < ids.length; i++) {
    if (!ids[i] && !farben[i * 4 + 3]) continue;
    const x = i % b, y = (i - x) / b;
    links = Math.min(links, x); rechts = Math.max(rechts, x);
    oben = Math.min(oben, y); unten = Math.max(unten, y);
  }
  // Ringsum ein leerer Punkt, damit auch der Umriss links und oben Platz hat.
  const x0 = links - 1, y0 = oben - 1, breite = rechts - links + 3, hoehe = unten - oben + 3;
  const weit = breite * FAKTOR;
  const daten = new Uint8ClampedArray(weit * hoehe * FAKTOR * 4).fill(255);
  for (let y = 0; y < hoehe; y++) {
    for (let x = 0; x < breite; x++) {
      const [qx, qy] = [x0 + x, y0 + y];
      let farbe: number[];
      if (umriss) {
        const id = idBei(bild, qx, qy);
        if (id === idBei(bild, qx + 1, qy) && id === idBei(bild, qx, qy + 1)) continue;
        farbe = [0, 0, 0];
      } else {
        if (qx < 0 || qy < 0 || qx >= b || qy >= h) continue;
        const i = (qy * b + qx) * 4, deckt = farben[i + 3] / 255;
        farbe = [0, 1, 2].map(k => farben[i + k] * deckt + 255 * (1 - deckt));
      }
      for (let dy = 0; dy < FAKTOR; dy++) {
        for (let dx = 0; dx < FAKTOR; dx++) daten.set(farbe, ((y * FAKTOR + dy) * weit + x * FAKTOR + dx) * 4);
      }
    }
  }
  return { x0, y0, breite, hoehe, daten };
}
