/**
 * Knochen von Arm und Knie als drehbare Einzelbilder (scripts/anatomie/gelenke.py): rechte Körperseite, von rechts
 * gesehen. Koordinaten in mm ab der Gelenkachse, u nach vorn (rechts im Bild), v nach unten.
 */
import { entpackeNummern } from "../bild";
import { einmal } from "../einmal";
import daten from "./bilder.json";

export type Knochenname = keyof typeof daten.bilder;
export type Knochenbild = {
  breite: number; hoehe: number; mm: number; ax: number; ay: number;
  teile: string[]; ids: Uint16Array; hell: Float32Array; schnitt: Uint8Array;
};
export type Knochenbilder = Record<Knochenname, Knochenbild>;

export const ladeKnochen = einmal(async (): Promise<Knochenbilder> => Object.fromEntries(
  await Promise.all(Object.entries(daten.bilder).map(async ([name, { daten: gepackt, ...bild }]) => {
    const { ids, werte } = await entpackeNummern(gepackt, bild.breite * bild.hoehe);
    const hell = new Float32Array(ids.length), schnitt = new Uint8Array(ids.length);
    let p = 0;
    ids.forEach((id, i) => {
      if (!id) return;
      const wert = werte[p++];
      hell[i] = (wert & 15) / 15;
      schnitt[i] = wert >> 4;
    });
    return [name, { ...bild, ids, hell, schnitt }];
  })),
) as Knochenbilder);

/** Wo ein Knochen steht: erst um `um` drehen (Grad, > 0: das untere Ende geht nach hinten), dann verschieben. */
export type Stellung = { grad: number; du?: number; dv?: number; um?: readonly [number, number] };

/** Punkt des ungedrehten Knochens → Ort im Bild. */
export function stelle({ grad, du = 0, dv = 0, um = [0, 0] }: Stellung, u: number, v: number): [number, number] {
  const w = grad * Math.PI / 180, c = Math.cos(w), s = Math.sin(w), x = u - um[0], y = v - um[1];
  return [x * c - y * s + um[0] + du, x * s + y * c + um[1] + dv];
}

/** Was `probe` zuletzt getroffen hat. */
export const K = { teil: "", hell: 0, schnitt: false };

/** Liegt an (u, v) im Bild dieser Knochen? Dann stehen Teil, Helligkeit 0 … 1 und Schnittfläche in `K`. */
export function probe(bild: Knochenbild, stellung: Stellung): (u: number, v: number) => boolean {
  const { grad, du = 0, dv = 0, um = [0, 0] } = stellung;
  const w = grad * Math.PI / 180, c = Math.cos(w), s = Math.sin(w);
  const { breite: B, hoehe: H, mm, ax, ay, ids, hell, schnitt, teile } = bild;
  return (u, v) => {
    const x = u - du - um[0], y = v - dv - um[1];
    const fx = (x * c + y * s + um[0]) / mm + ax, fy = (y * c - x * s + um[1]) / mm + ay;
    const i = Math.floor(fx), j = Math.floor(fy);
    if (i < 0 || j < 0 || i >= B || j >= H) return false;
    const k = j * B + i, id = ids[k];
    if (!id) return false;
    // Helligkeit über die Nachbarn desselben Teils gemittelt: gedreht flimmert sie sonst.
    let summe = 0, zahl = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const n = k + b * B + a;
      if (i + a < 0 || i + a >= B || ids[n] !== id) continue;
      summe += hell[n]; zahl++;
    }
    K.teil = teile[id - 1]; K.hell = summe / zahl; K.schnitt = schnitt[k] === 1;
    return true;
  };
}

const zwischen = (tafel: number[][], grad: number) => {
  const n = Math.max(0, Math.min(tafel.length - 1.001, grad / 10)), i = Math.floor(n), f = n - i;
  return tafel[i].map((a, k) => a + (tafel[i + 1][k] - a) * f);
};

/** Kniebeugung 0 … 140°: Das Schienbein dreht und rollt etwas auf den Rollhügeln. */
export function schienbein(grad: number): Stellung {
  const [du, dv] = zwischen(daten.tibia, grad);
  return { grad, du, dv };
}

/** Die Kniescheibe gleitet vorn um den Oberschenkelknochen; ihr Band zum Schienbein bleibt gleich lang. */
export function kniescheibe(grad: number): Stellung {
  const [u, v, dreh] = zwischen(daten.patella, grad), [u0, v0] = daten.patella[0];
  // Im Bild sitzt sie noch 8 mm tiefer (HOEHER in gelenke.py).
  return { grad: dreh, du: u - u0, dv: v - v0 - 8, um: [u0, v0 + 8] };
}
