/**
 * Pixelbilder zum Farbsehen: ein Marktstand (160 × 100) und eine eigene Punktetafel mit versteckter
 * Form. Kein Sehtest und keine nachgemachte Ishihara-Tafel.
 */
import rampen from "../rampen.json";
import type { PixelBild } from "../typen";

export const LUPE = 24;
export const FORMEN = ["herz", "dreieck", "quadrat", "stern"] as const;
export type Form = (typeof FORMEN)[number];

type RGB = readonly [number, number, number];
const rgb = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const rampe = (...h: string[]) => h.map(rgb);

function leer(breite: number, hoehe: number): PixelBild {
  return { breite, hoehe, farben: new Uint8ClampedArray(breite * hoehe * 4), ids: new Uint16Array(breite * hoehe), teile: [] };
}
function punkt(b: PixelBild, x: number, y: number, [r, g, bl]: RGB) {
  if (x >= 0 && y >= 0 && x < b.breite && y < b.hoehe) b.farben.set([r, g, bl, 255], (y * b.breite + x) * 4);
}
const kasten = (b: PixelBild, x: number, y: number, w: number, h: number, f: RGB) => {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) punkt(b, i, j, f);
};

/** Gefüllte Form mit dunklem Rand; `ton` liefert für die Lage (−1 … 1) die Farbe. */
function flaeche(b: PixelBild, cx: number, cy: number, rx: number, ry: number, rand: RGB, ton: (u: number, v: number) => RGB,
  drin: (u: number, v: number) => boolean = (u, v) => u * u + v * v <= 1) {
  for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
    const u = x / (rx + 0.3), v = y / (ry + 0.3);
    if (!drin(u, v)) continue;
    const kante = !drin((x - 1) / (rx + 0.3), v) || !drin((x + 1) / (rx + 0.3), v) || !drin(u, (y - 1) / (ry + 0.3)) || !drin(u, (y + 1) / (ry + 0.3));
    punkt(b, cx + x, cy + y, kante ? rand : ton(u, v));
  }
}
/** Kugelschattierung mit Licht von links oben, 5 Töne (Rampe: Rand, dunkel … hell). */
const kugel = (b: PixelBild, cx: number, cy: number, rx: number, ry: number, f: RGB[], drin?: (u: number, v: number) => boolean) =>
  flaeche(b, cx, cy, rx, ry, f[0], (u, v) => f[Math.max(1, Math.min(5, Math.round(5 - Math.hypot(u + 0.4, v + 0.45) * 3)))], drin);

/** Blatt mit Mittelrippe, um `winkel` gedreht. */
function laub(b: PixelBild, cx: number, cy: number, lang: number, winkel: number, f: RGB[]) {
  const c = Math.cos(winkel), s = Math.sin(winkel);
  for (let y = -lang; y <= lang; y++) for (let x = -lang; x <= lang; x++) {
    const u = (x * c + y * s) / lang, v = (y * c - x * s) / (lang * 0.48);
    const d = u * u + v * v + Math.abs(u) * v * v;
    if (d > 1) continue;
    punkt(b, cx + x, cy + y, d > 0.78 ? f[0] : Math.abs(v) < 0.13 ? f[5] : v < 0 ? f[u < 0 ? 4 : 3] : f[u < 0 ? 3 : 2]);
  }
}

export function marktSzene(): PixelBild {
  const b = leer(160, 100);
  const laubF = rampe("#16331c", "#245228", "#357232", "#4c913c", "#6fb04a", "#a0cf68");
  const rot = rampe("#46090c", "#8e1418", "#bf2420", "#e0392a", "#f46a48", "#ffc0a0");
  const gruen = rampe("#24400f", "#46701c", "#649426", "#86b534", "#b0d352", "#e2f3a8");
  const holz = rampe("#2b180c", "#56331a", "#7a4c26", "#9c6634", "#bd8447", "#dca866");
  const metall = rampe("#11141c", "#262c3a", "#3a4254", "#505a70", "#6e7a92", "#9aa6bc");

  // Wand, Markise, Tisch
  for (let y = 0; y < 100; y++) for (let x = 0; x < 160; x++) punkt(b, x, y, rgb((x + (Math.floor(y / 8) % 2) * 8) % 16 === 0 || y % 8 === 0 ? "#b9ac96" : "#d8cdb6"));
  for (let x = 0; x < 160; x++) {
    const streifen = Math.floor(x / 10) % 2;
    const bogen = Math.round(10 + 3 * Math.sin((x % 10) / 10 * Math.PI));
    for (let y = 0; y <= bogen; y++) punkt(b, x, y, rgb(streifen ? (y === bogen ? "#8e1418" : y < 4 ? "#a81c1c" : "#d0332a") : y === bogen ? "#9d937d" : y < 4 ? "#e0d8c4" : "#fbf6e6"));
    punkt(b, x, bogen + 1, rgb("#8a7f6b"));
  }
  kasten(b, 0, 82, 160, 18, holz[2]);
  kasten(b, 0, 82, 160, 2, holz[4]);
  for (let x = 0; x < 160; x++) { if (x % 7 < 5) punkt(b, x, 89, holz[1]); if (x % 11 < 6) punkt(b, x, 95, holz[3]); }

  // Ampel
  kasten(b, 15, 62, 4, 21, metall[2]); kasten(b, 15, 62, 1, 21, metall[4]);
  kasten(b, 7, 18, 20, 46, metall[0]); kasten(b, 8, 19, 18, 44, metall[2]); kasten(b, 8, 19, 2, 44, metall[4]);
  kasten(b, 11, 81, 12, 3, metall[1]);
  const lampen = [rot, rampe("#4a3200", "#8a6200", "#c08c04", "#e8b41c", "#ffd84e", "#fff2b0"), rampe("#06391f", "#0a6e3c", "#10985a", "#22bf74", "#62dc98", "#c4f8d8")];
  lampen.forEach((f, i) => { kugel(b, 17, 27 + i * 14, 6, 6, f); kasten(b, 10, 20 + i * 14, 15, 1, metall[0]); });

  // Tomatenstrauch
  for (let y = 20; y < 70; y++) { const x = 63 + Math.round(3 * Math.sin(y / 9)); kasten(b, x, y, 2, 1, laubF[2]); punkt(b, x, y, laubF[4]); }
  for (const [x, y, l, w] of [[47, 24, 12, 0.5], [79, 22, 12, 2.6], [40, 42, 13, -0.2], [86, 40, 13, 3.4], [55, 33, 10, 1.1], [73, 34, 10, 2.1],
    [44, 60, 12, -0.6], [84, 60, 12, 3.8], [63, 18, 9, 1.6], [65, 50, 11, 1.9]]) laub(b, x, y, l, w, laubF);
  for (const [x, y, r, f] of [[50, 36, 8, rot], [76, 33, 7, gruen], [62, 44, 9, rot], [46, 53, 7, gruen], [79, 52, 8, rot], [63, 62, 7, gruen]] as const) {
    kugel(b, x, y, r, r - 1, f);
    punkt(b, x - 3, y - 3, f[5]); punkt(b, x - 2, y - 3, f[5]);
    for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [-2, 1], [2, 1], [0, -1], [0, -2]]) punkt(b, x + dx, y - r + 1 + dy, laubF[dy < 0 ? 2 : 3]);
  }

  // Kiste mit Erdbeeren zwischen Blättern
  kasten(b, 30, 74, 68, 20, holz[0]); kasten(b, 31, 75, 66, 18, holz[3]);
  for (const [x, l, w] of [[37, 9, 0.3], [50, 8, 2.7], [62, 9, 0.9], [74, 8, 2.3], [89, 9, 3.0]]) laub(b, x, 73, l, w, laubF);
  for (const [x, y] of [[39, 72], [49, 76], [57, 71], [68, 75], [80, 71], [88, 75]]) {
    kugel(b, x, y, 5, 6, rot, (u, v) => (u / (1 - 0.42 * Math.max(0, v))) ** 2 + v * v <= 1);
    for (const [dx, dy] of [[-2, -1], [2, 0], [0, 2], [-1, 3], [2, -2]]) punkt(b, x + dx, y + dy, rgb("#ffd96a"));
    for (const [dx, dy] of [[-3, -5], [-2, -5], [-1, -5], [0, -5], [1, -5], [2, -5], [3, -5], [-1, -4], [1, -4], [0, -6], [0, -7]]) punkt(b, x + dx, y + dy, laubF[3]);
  }
  kasten(b, 31, 82, 66, 11, holz[3]); kasten(b, 31, 82, 66, 1, holz[5]); kasten(b, 31, 87, 66, 1, holz[1]);
  for (const x of [33, 94]) for (const y of [84, 90]) kasten(b, x, y, 2, 2, holz[0]);

  // Becher mit Buntstiften
  const stifte = [["#8e1418", "#e0392a", "#f46a48"], ["#46701c", "#86b534", "#b0d352"], ["#1d3f8a", "#3567d0", "#73a0f2"],
    ["#a86a00", "#f0b81c", "#ffe06a"], ["#5a2280", "#9048c0", "#c08ae8"], ["#0d5f5a", "#1ea49a", "#6ad8cc"], ["#5a3018", "#96592c", "#c08a58"]];
  stifte.forEach((f, i) => {
    const x = 108 + i * 6, oben = 30 + [6, 0, 9, 3, 11, 2, 7][i];
    for (let y = oben; y < 72; y++) {
      const dx = Math.round((i - 3) * (72 - y) / 22);
      if (y < oben + 7) {
        const w = Math.floor((y - oben) / 2.4);
        for (let k = -w; k <= w; k++) punkt(b, x + dx + k, y, y < oben + 3 ? rgb(f[1]) : holz[k < 0 ? 5 : 4]);
      } else [0, 1, 1, 2, 2].forEach((_, k) => punkt(b, x + dx + k - 2, y, rgb(f[[2, 2, 1, 1, 0][k]])));
    }
  });
  const becher = rampe("#1c2440", "#33477a", "#4560a0", "#5b7cc0", "#829fda", "#b6ccf4");
  kasten(b, 104, 68, 46, 26, becher[0]);
  for (let x = 105; x < 149; x++) kasten(b, x, 69, 1, 24, becher[x < 109 ? 4 : x < 113 ? 5 : x < 128 ? 3 : x < 141 ? 2 : 1]);
  kasten(b, 105, 69, 44, 2, becher[5]); kasten(b, 105, 77, 44, 2, rgb("#fbf6e6")); kasten(b, 105, 81, 44, 1, rgb("#fbf6e6"));
  // Kleine Tomaten auf dem Tisch
  kugel(b, 17, 91, 7, 6, rot); kugel(b, 152, 92, 6, 5, gruen);
  kasten(b, 16, 84, 2, 2, laubF[3]); kasten(b, 151, 86, 2, 2, laubF[3]);
  return b;
}

/** Die Szene mit runder Lupe, in der die Farben `andere` zu sehen sind. */
export function mitLupe(b: PixelBild, andere: Uint8ClampedArray, mx: number, my: number): PixelBild {
  const farben = new Uint8ClampedArray(b.farben), aus = { ...b, farben };
  const ring = rampen.hornhaut.map(rgb);
  const cx = Math.round(mx), cy = Math.round(my);
  for (let y = cy - LUPE - 2; y <= cy + LUPE + 2; y++) for (let x = cx - LUPE - 2; x <= cx + LUPE + 2; x++) {
    if (x < 0 || y < 0 || x >= b.breite || y >= b.hoehe) continue;
    const d = Math.hypot(x - cx, y - cy), i = (y * b.breite + x) * 4;
    if (d < LUPE) farben.set(andere.subarray(i, i + 4), i);
    else if (d < LUPE + 2) punkt(aus, x, y, d < LUPE + 1 ? ring[5] : ring[0]);
  }
  return aus;
}

// ---------- Punktetafel ----------

function inForm(form: Form, u: number, v: number): boolean {
  if (form === "quadrat") return Math.abs(u) < 0.45 && Math.abs(v) < 0.45;
  if (form === "dreieck") return v < 0.4 && v > -0.6 && Math.abs(u) < (v + 0.6) * 0.62;
  if (form === "herz") { const x = u * 1.8, y = -v * 1.8 + 0.1; return (x * x + y * y - 1) ** 3 - x * x * y ** 3 < 0; }
  const winkel = Math.atan2(u, -v), teil = Math.abs((((winkel / (Math.PI * 2 / 5)) % 1) + 1) % 1 - 0.5) * 2;
  return Math.hypot(u, v) < 0.3 + 0.38 * teil;
}

// Für die Grünschwäche sehen die Paare fast gleich aus; drei Helligkeiten, damit Hell/Dunkel nichts verrät.
export const TAFEL_GRUND = ["#7d8c3c", "#94a548", "#abbd55"], TAFEL_FORM = ["#d25046", "#f85c52", "#fe8c5e"];

export function punkteTafel(form: Form): PixelBild {
  const n = 192, b = leer(n, n), mitte = (n - 1) / 2;
  kasten(b, 0, 0, n, n, rgb("#f4f1e8"));
  let z = 7;
  const zufall = () => (z = (z * 48271) % 2147483647) / 2147483647;
  const kreise: [number, number, number][] = [];
  const grund = rampe(...TAFEL_GRUND), vorn = rampe(...TAFEL_FORM);
  for (const [r, versuche] of [[7, 700], [5.5, 900], [4, 1800], [3, 2500], [2, 3000]]) for (let i = 0; i < versuche; i++) {
    const x = zufall() * n, y = zufall() * n;
    if (Math.hypot(x - mitte, y - mitte) + r > mitte || kreise.some(([a, c, s]) => (a - x) ** 2 + (c - y) ** 2 < (r + s + 1) ** 2)) continue;
    kreise.push([x, y, r]);
    const farbe = (inForm(form, (x - mitte) / mitte, (y - mitte) / mitte) ? vorn : grund)[Math.floor(zufall() * 3)];
    for (let j = Math.floor(y - r); j <= y + r; j++) for (let k = Math.floor(x - r); k <= x + r; k++)
      if ((k - x) ** 2 + (j - y) ** 2 <= r * r) punkt(b, k, j, farbe);
  }
  return b;
}
