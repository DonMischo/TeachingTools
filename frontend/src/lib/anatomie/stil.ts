/**
 * Pixel-Art-Stil der Sim »Anatomie«: aus Teilnummern und Helligkeit werden Farben.
 * Fünf Töne je Gewebe (rampen.json), 4×4-Bayer-Raster nur an den Tongrenzen,
 * ein Punkt breite Umrisse und ein Glanzrand oben links. Die Nummern bleiben unangetastet.
 */
import rampen from "./rampen.json";

export type Rampenname = keyof typeof rampen;

type Rgb = [number, number, number];
const RGB = Object.fromEntries(
  Object.entries(rampen).map(([n, r]) => [n, r.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) as Rgb)]),
) as Record<Rampenname, Rgb[]>;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16 - 0.5);
const HELL = (n: Rampenname) => RGB[n][3][0] * 0.3 + RGB[n][3][1] * 0.59 + RGB[n][3][2] * 0.11;

/** Einen Bildpunkt direkt in einen Rampenton setzen (Äderchen, Glanzlichter). */
export function tupfe(farben: Uint8ClampedArray, i: number, rampe: Rampenname, stufe: number) {
  const c = RGB[rampe][stufe];
  farben[i * 4] = c[0]; farben[i * 4 + 1] = c[1]; farben[i * 4 + 2] = c[2]; farben[i * 4 + 3] = 255;
}

export function faerbe(p: {
  breite: number; hoehe: number; ids: ArrayLike<number>; helligkeit: ArrayLike<number>;
  gewebe: (id: number) => Rampenname;
  /** Gewebe je Bildpunkt, wenn ein Teil mehrere hat (Muskel mit Sehne). */
  stoff?: (i: number) => Rampenname;
  /** Feine Linien (Wimpern, Fasern): sie bekommen und erzeugen keinen Umriss. */
  fein?: (id: number) => boolean;
  /** Weicher Übergang (Haut an Haut): heller Umriss statt dunklem. */
  weich?: (a: number, b: number) => boolean;
}): Uint8ClampedArray {
  const { breite: B, hoehe: H, ids } = p;
  const stoff = p.stoff ?? ((i: number) => p.gewebe(ids[i]));
  const id = (x: number, y: number) => (x < 0 || y < 0 || x >= B || y >= H ? -1 : ids[y * B + x]);
  const gleich = (x: number, y: number, n: number) => { const m = id(x, y); return m === n || m === -1; };

  // Dick ist, was in einem Kreuz aus fünf gleichen Punkten liegt; alles Schmalere behält seine Farbe.
  const kern = new Uint8Array(B * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) {
    const n = ids[y * B + x];
    if (n && gleich(x - 1, y, n) && gleich(x + 1, y, n) && gleich(x, y - 1, n) && gleich(x, y + 1, n)) kern[y * B + x] = 1;
  }
  const istKern = (x: number, y: number, n: number) => id(x, y) === n && kern[y * B + x] === 1;
  const dick = (x: number, y: number) => {
    const n = ids[y * B + x];
    return istKern(x, y, n) || istKern(x - 1, y, n) || istKern(x + 1, y, n) || istKern(x, y - 1, n) || istKern(x, y + 1, n);
  };
  const fest = new Uint8Array(B * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) {
    const n = ids[y * B + x];
    if (n && !p.fein?.(n) && dick(x, y)) fest[y * B + x] = 1;
  }

  const rand: (Rampenname | undefined)[] = new Array(B * H);
  const sanft = new Uint8Array(B * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) {
    const i = y * B + x, n = ids[i];
    if (!n) continue;
    // Außenkante zum leeren Grund: Umriss auf dem eigenen Randpunkt
    if (!p.fein?.(n) && (id(x - 1, y) === 0 || id(x + 1, y) === 0 || id(x, y - 1) === 0 || id(x, y + 1) === 0)) rand[i] = stoff(i);
    for (let k = 0; k < 2; k++) {
      const dx = 1 - k, dy = k, m = id(x + dx, y + dy);
      if (m <= 0 || m === n || p.fein?.(n) || p.fein?.(m)) continue;
      const j = i + dx + dy * B;
      const ziel = fest[i] ? i : fest[j] ? j : -1;
      if (ziel < 0) continue;
      rand[ziel] = HELL(stoff(i)) < HELL(stoff(j)) ? stoff(i) : stoff(j);
      if (p.weich?.(n, m)) sanft[ziel] = 1;
    }
  }

  const farben = new Uint8ClampedArray(B * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) {
    const i = y * B + x, n = ids[i];
    if (!n) continue;
    const r = rand[i];
    if (r) { tupfe(farben, i, r, sanft[i] ? 2 : 0); continue; }
    let ton = Math.round(1 + p.helligkeit[i] * 4 + BAYER[(y % 4) * 4 + (x % 4)] * 0.35);
    // Glanzrand: links oder oben liegt ein Umriss oder ein anderes Teil
    if (fest[i] && ((x > 0 && (rand[i - 1] && !sanft[i - 1])) || (y > 0 && (rand[i - B] && !sanft[i - B])))) ton++;
    tupfe(farben, i, stoff(i), Math.max(1, Math.min(5, ton)));
  }
  return farben;
}
