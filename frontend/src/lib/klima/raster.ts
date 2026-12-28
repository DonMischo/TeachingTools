/**
 * Klimakarte als grobes Gitter (0,5°) aus public/karten/welt-klima-globus.png:
 * Klimatyp je Feld, dazu die Entfernung zum Meer. Damit lässt sich der Globus eingrenzen.
 */
import { KLIMA_BILD, KLIMA_TYPEN } from "@/lib/karten/koeppen";
import type { Haupt } from "./diagramm";

export const B = 720, H = 360;
export type Raster = { /** 0 = Meer, sonst Nummer des Typs (1–30) */ typ: Uint8Array; /** km bis zum nächsten Meer, 0 auf dem Meer */ meer: Float32Array };

export const feld = (breite: number, laenge: number) =>
  Math.min(H - 1, Math.max(0, Math.floor((90 - breite) * 2))) * B + ((Math.floor((laenge + 180) * 2) % B) + B) % B;
export const mitte = (i: number) => ({ breite: 90 - (Math.floor(i / B) + 0.5) / 2, laenge: ((i % B) + 0.5) / 2 - 180 });
export const typName = (n: number) => KLIMA_TYPEN[n - 1]?.id ?? null;
export const haupt = (n: number) => (KLIMA_TYPEN[n - 1]?.id[0] ?? null) as Haupt | null;

/** Entfernung zum Meer: zwei Durchläufe (Chamfer) mit der wirklichen Länge der Schritte, Osten und Westen verbunden */
export function meerAbstand(typ: Uint8Array): Float32Array {
  const d = new Float32Array(B * H).map((_, i) => (typ[i] ? 1e6 : 0));
  const dy = 55.6, dx = (y: number) => Math.max(1, dy * Math.cos(((90 - (y + 0.5) / 2) * Math.PI) / 180));
  const lauf = (y: number, x: number, vor: 1 | -1) => {
    const i = y * B + x, w = dx(y), g = Math.hypot(w, dy), z = y - vor;
    let m = Math.min(d[i], d[y * B + ((x - vor + B) % B)] + w);
    if (z >= 0 && z < H) m = Math.min(m, d[z * B + x] + dy, d[z * B + ((x + 1) % B)] + g, d[z * B + ((x - 1 + B) % B)] + g);
    d[i] = m;
  };
  for (let r = 0; r < 2; r++) {
    for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) lauf(y, x, 1);
    for (let y = H - 1; y >= 0; y--) for (let x = B - 1; x >= 0; x--) lauf(y, x, -1);
  }
  return d;
}

let geladen: Promise<Raster> | null = null;
/** Einmal je Seite laden; scheitert es, darf der nächste Aufruf es neu versuchen. */
export function ladeRaster(): Promise<Raster> {
  geladen ??= new Promise<Raster>((ok, nein) => {
    const bild = new Image();
    bild.onload = () => {
      const c = document.createElement("canvas");
      c.width = B; c.height = H;
      const g = c.getContext("2d", { willReadFrequently: true })!;
      g.imageSmoothingEnabled = false; // Nummern dürfen nicht gemittelt werden
      g.drawImage(bild, 0, 0, B, H);
      const roh = g.getImageData(0, 0, B, H).data, typ = new Uint8Array(B * H);
      for (let i = 0; i < typ.length; i++) typ[i] = roh[i * 4];
      ok({ typ, meer: meerAbstand(typ) });
    };
    bild.onerror = () => { geladen = null; nein(new Error("Klimakarte fehlt")); };
    bild.src = KLIMA_BILD;
  });
  return geladen;
}
