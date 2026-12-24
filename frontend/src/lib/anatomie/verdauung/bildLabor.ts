/**
 * Die Schalen des Verdauungslabors (240 × 160): Stärke und Eiweiß als Ketten aus Bausteinen, Fett als Tropfen
 * mit einem vergrößerten Molekül daneben. `schale` mischt den alten und den neuen Zustand, damit das Zerlegen zu sehen ist.
 */
import { klemme, licht, Maler, setze, straehnen, zufall } from "../auge/formen";
import type { Rampenname } from "../stil";
import type { PixelBild } from "../typen";
import { klecks, kopie, pixel, type Form } from "./malen";
import { MOLEKUELE, type StoffId, type Zustand } from "./stoffe";

const LB = 240, LH = 160;

/** Aminosäuren unterscheiden sich in Form und Farbe. */
export const AMINOSAEUREN: [Form, Rampenname][] = [
  ["quadrat", "vene"], ["dreieck", "arterie"], ["raute", "lymphe"], ["kreis", "labyrinth"], ["fuenfeck", "niere"], ["kreuz", "nerv"],
];
const FOLGE = [0, 2, 4, 1, 5, 3, 2, 0, 3, 5, 1, 4];
const ZUCKER: [Form, Rampenname] = ["sechseck", "nerv"];

export const bausteinVon = (stoff: "staerke" | "eiweiss", i: number): [Form, Rampenname] => (stoff === "staerke" ? ZUCKER : AMINOSAEUREN[FOLGE[i]]);

/** Plätze der zwölf Bausteine: eine Schlange in zwei Reihen. */
const PLATZ: [number, number][] = Array.from({ length: 12 }, (_, i) => {
  const k = i < 6 ? i : 11 - i;
  return [62 + k * 23, (i < 6 ? 58 : 102) + (k % 2 ? 7 : -7)];
});

/** Wo jeder Baustein liegt: Ganze Stücke treiben ein wenig auseinander. */
export function lagen(stuecke: number[]): [number, number][] {
  const aus: [number, number][] = [];
  let ab = 0;
  for (const n of stuecke) {
    const eigene = PLATZ.slice(ab, ab + n);
    const mx = eigene.reduce((s, p) => s + p[0], 0) / n, my = eigene.reduce((s, p) => s + p[1], 0) / n;
    const weit = stuecke.length > 1 ? 1 : 0;
    const dx = weit * ((mx - 120) * 0.2 + 10 * (zufall(ab, n) - 0.5)), dy = weit * ((my - 80) * 0.38 + 10 * (zufall(n, ab + 3) - 0.5));
    for (const [x, y] of eigene) aus.push([x + dx, y + dy]);
    ab += n;
  }
  return aus;
}

/** Bindungen innerhalb der Stücke: nach welchen Bausteinen die Kette weitergeht. */
export function bindungen(stuecke: number[]): number[] {
  const aus: number[] = [];
  let i = 0;
  for (const n of stuecke) {
    for (let k = 0; k < n - 1; k++) aus.push(i + k);
    i += n;
  }
  return aus;
}

function glas(): PixelBild {
  const m = new Maler(LB, LH, 1, 0, 0);
  m.male((x, y) => {
    const nx = (x - 120) / 116, ny = (y - 80) / 76, q = Math.hypot(nx, ny);
    if (q > 1) return false;
    if (q > 0.93) return setze("schale", "hornhaut", 0.3 + 0.9 * licht((q > 0.965 ? nx : -nx) / q, (q > 0.965 ? ny : -ny) / q, 0.5), 1);
    const glanz = Math.abs(q - 0.82) < 0.02 && nx + ny < -0.6 ? 0.45 : 0;
    return setze("schale", "pupille", 0.62 + 0.25 * klemme(q - 0.4) + glanz + 0.1 * straehnen(x + y, x - y, 3, 9, 4), 1);
  });
  const b = m.fertig();
  b.ids.fill(0);
  return { ...b, teile: [] };
}
let leereSchale: PixelBild | null = null;

const linie = (b: PixelBild, ax: number, ay: number, bx: number, by: number, rampe: Rampenname, stufe: number) => {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
  for (let k = 0; k <= n; k++) pixel(b, ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n, rampe, stufe);
};
const strich = (b: PixelBild, a: [number, number], z: [number, number]) => {
  // Der Schattenrand liegt quer zur Bindung, auch wenn sie senkrecht steht.
  const [dx, dy] = Math.abs(z[1] - a[1]) > Math.abs(z[0] - a[0]) ? [1, 0] : [0, 1];
  linie(b, a[0] + dx, a[1] + dy, z[0] + dx, z[1] + dy, "lederhaut", 1);
  linie(b, a[0] - dx, a[1] - dy, z[0] - dx, z[1] - dy, "lederhaut", 3);
  linie(b, a[0], a[1], z[0], z[1], "lederhaut", 4);
};

/** Eine kleine Schere, deren Klingen auf und zu gehen (`auf` 0 … 1). */
function schere(b: PixelBild, x: number, y: number, auf: number) {
  const w = 2 + 5 * auf;
  for (const s of [-1, 1]) {
    linie(b, x, y, x + s * w, y - 10, "zahn", 5);
    linie(b, x + 1, y, x + s * w + 1, y - 10, "zahn", 2);
    linie(b, x, y, x - s * 4, y + 5, "arterie", 3);
    klecks(b, x - s * 5, y + 8, 3, "arterie");
    pixel(b, x - s * 5, y + 8, "pupille", 2);
  }
}

/** Blitz an der zerschnittenen Stelle. */
function funke(b: PixelBild, x: number, y: number, r: number) {
  for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) {
    linie(b, x + dx * r * 0.5, y + dy * r * 0.5, x + dx * r, y + dy * r, "gelberfleck", 4);
  }
}

function kette(b: PixelBild, stoff: "staerke" | "eiweiss", vor: number[], nach: number[], p: number) {
  const a = lagen(vor), z = lagen(nach), t = klemme((p - 0.4) / 0.6);
  const ort = a.map(([x, y], i): [number, number] => [x + (z[i][0] - x) * t, y + (z[i][1] - y) * t]);
  const heil = bindungen(nach), alte = bindungen(vor);
  for (const i of p < 0.4 ? alte : heil) strich(b, ort[i], ort[i + 1]);
  ort.forEach(([x, y], i) => {
    const [form, rampe] = bausteinVon(stoff, i);
    klecks(b, x, y, 7.5, rampe, form);
  });
  if (p >= 1) return;
  for (const i of alte) {
    if (heil.includes(i)) continue;
    const x = (ort[i][0] + ort[i + 1][0]) / 2, y = (ort[i][1] + ort[i + 1][1]) / 2;
    if (p < 0.4) schere(b, x, y, 1 - p / 0.4);
    else funke(b, x, y, 9 * (1 - t) + 2);
  }
}

// ---------- Fett ----------

/** Eine Fettsäure: lange Zickzackkette, `laenge` Glieder. */
function fettsaeure(b: PixelBild, x: number, y: number, laenge: number, schritt = 4) {
  for (let k = 0; k < laenge; k++) {
    const ax = x + k * schritt, ay = y + (k % 2) * 3;
    linie(b, ax, ay, ax + schritt, y + ((k + 1) % 2) * 3, "fett", 4);
    linie(b, ax, ay + 1, ax + schritt, y + ((k + 1) % 2) * 3 + 1, "fett", 2);
  }
}

/** Die vergrößerte Ansicht rechts: ein Molekül aus Glycerin und drei Fettsäuren, gespalten rücken sie ab. */
function molekuel(b: PixelBild, weg: number) {
  for (let y = -46; y <= 46; y++) for (let x = -46; x <= 46; x++) {
    const q = Math.hypot(x, y);
    if (q <= 44) pixel(b, 188 + x, 80 + y, q > 42 ? "lederhaut" : "pupille", q > 42 ? 3 : 2);
  }
  // Glycerin: drei Glieder übereinander
  const gx = 166 - 6 * weg;
  linie(b, gx, 62, gx, 98, "kern", 4);
  linie(b, gx + 1, 62, gx + 1, 98, "kern", 2);
  [62, 80, 98].forEach((y, i) => {
    klecks(b, gx, y, 6, "kern");
    const ab = gx + 7 + 9 * weg, fy = y - 2 + (i - 1) * 4 * weg;
    if (weg < 0.5) linie(b, gx + 5, y, ab, fy + 1, "lederhaut", 4);
    fettsaeure(b, ab, fy, 8);
  });
}

/** Plätze der 16 Tröpfchen. */
const TROEPFCHEN: [number, number][] = Array.from({ length: 16 }, (_, i) => {
  const w = i * 2.4, r = 58 * Math.sqrt((i + 0.6) / 16);
  return [80 + r * Math.cos(w), 80 + r * 0.86 * Math.sin(w)];
});

function fett(b: PixelBild, vor: Zustand, nach: Zustand, p: number) {
  const zwischen = (a: number, z: number) => a + (z - a) * p;
  const verteilt = zwischen(vor.tropfen > 1 ? 1 : 0, nach.tropfen > 1 ? 1 : 0);
  const gespalten = zwischen(vor.gespalten, nach.gespalten) / MOLEKUELE;
  const ganz = gespalten >= 1;
  if (!ganz) {
    if (verteilt === 0) {
      klecks(b, 80, 80, 44, "fett");
    } else {
      TROEPFCHEN.forEach(([x, y], i) => {
        const gx = 80 + (x - 80) * verteilt, gy = 80 + (y - 80) * verteilt;
        klecks(b, gx, gy, 44 - 35.5 * verteilt, "fett");
        if (verteilt === 1 && i % 3 === 0) pixel(b, gx - 3, gy - 4, "zahn", 5);
      });
    }
  }
  // Gespaltene Moleküle: kleine Glycerine und lose Fettsäuren
  const frei = Math.round(gespalten * MOLEKUELE);
  for (let i = 0; i < frei; i++) {
    const randlage = nach.tropfen === 1;
    const [tx, ty] = TROEPFCHEN[i];
    const x = randlage ? 80 + 58 * Math.cos(i * 2.1 - 1) : tx, y = randlage ? 80 + 56 * Math.sin(i * 2.1 - 1) : ty;
    // ein Glycerin und seine drei Fettsäuren
    for (const k of [-4, 0, 4]) {
      klecks(b, x - 8, y + k, 2, "kern");
      fettsaeure(b, x - 4 + (k ? 0 : 3), y + k * 1.5 - 1, 4, 3);
    }
  }
  molekuel(b, klemme(nach.gespalten > 0 && (nach.tropfen > 1 || nach.gespalten === MOLEKUELE) ? gespalten : 0));
  linie(b, 130, 62, 148, 56, "lederhaut", 3);
  linie(b, 130, 98, 148, 104, "lederhaut", 3);
  if (p > 0 && p < 1 && nach.gespalten > vor.gespalten) {
    schere(b, 66 + 20 * Math.sin(p * 9), 70, Math.abs(Math.sin(p * 14)));
    funke(b, 100, 96, 4 + 8 * p);
  }
}

/** Die Schale während des Übergangs `p` (0 … 1) vom Zustand `vor` zu `nach`. */
export function schale(stoff: StoffId, vor: Zustand, nach: Zustand, p: number): PixelBild {
  const b = kopie((leereSchale ??= glas()));
  if (stoff === "fett") fett(b, vor, nach, p);
  else kette(b, stoff, vor.stuecke, nach.stuecke, p);
  return b;
}

/** Ein einzelner Baustein für die Legende. */
export function legendenbild(art: [Form, Rampenname] | "fettsaeure" | "glycerin"): PixelBild {
  const breite = art === "fettsaeure" ? 34 : 20, hoehe = 20;
  const b = { breite, hoehe, ids: new Uint16Array(breite * hoehe), teile: [], farben: new Uint8ClampedArray(breite * hoehe * 4) };
  if (art === "fettsaeure") fettsaeure(b, 1, 8, 8);
  else if (art === "glycerin") for (const y of [4, 10, 16]) klecks(b, 10, y, 3, "kern");
  else klecks(b, 10, 10, 7.5, art[1], art[0]);
  return b;
}
