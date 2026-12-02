/** Korallenriff im Pixel-Stil: eigene Sprites, 16-Farben-Palette. */
import type { PixelSzene } from "./typen";
import { PB, PH } from "./typen";
import { flaeche, rechteck, sprite } from "./werkzeug";

const PAL = {
  o: "#f47a1f", w: "#ffffff", k: "#111111", b: "#2f63d8", B: "#14234f", y: "#ffd23a",
  r: "#e9573f", R: "#b83a26", P: "#ffc29a", p: "#f6b8e2", q: "#e77fc0", g: "#8cae5a",
  n: "#7b5a2e", N: "#94703a", s: "#f2c230", S: "#d99a16", m: "#2d4566", M: "#d6e3ef",
  e: "#6e8a3a", E: "#c9d46a",
};

const KORALLE = [
  "x.x...x.",
  "x.x..x.x",
  ".xx..xx.",
  "..x.x...",
  "..xx....",
  "...x....",
  "...x....",
];

const FAECHER = [
  "..xxxx..",
  ".xxxxxx.",
  "xxxxxxxx",
  "xxxxxxxx",
  ".xxxxxx.",
  "..xxxx..",
  "...xx...",
  "...xx...",
];

function hintergrund(ctx: CanvasRenderingContext2D, nacht: boolean) {
  const f = nacht
    ? { strahl: "rgba(127,183,255,0.06)", fels: "#1e2340", sand: "#2f3550", sand2: "#262b44", k1: "#5a3a6a", k2: "#6a4a3a", k3: "#3a4f6a", gras: "#24484a" }
    : { strahl: "rgba(255,255,255,0.12)", fels: "#557085", sand: "#ecd9a4", sand2: "#dcc58c", k1: "#ef7b8f", k2: "#f5a04a", k3: "#9b7be0", gras: "#3f9a6a" };
  // Lichtstrahlen von oben
  ctx.fillStyle = f.strahl;
  for (const x0 of [20, 70, 118]) {
    for (let y = 0; y < PH; y++) ctx.fillRect(Math.round(x0 + y * 0.25), y, 8 + Math.round(y * 0.1), 1);
  }
  flaeche(ctx, PB, PH, x => 66 + Math.sin(x / 9) * 3 + Math.sin(x / 4) * 1, f.fels);
  flaeche(ctx, PB, PH, x => 77 + Math.sin(x / 19) * 1, f.sand);
  flaeche(ctx, PB, PH, x => 84 + Math.sin(x / 15 + 1) * 1, f.sand2);
  sprite(ctx, FAECHER, { x: f.k3 }, 26, 69);
  sprite(ctx, KORALLE, { x: f.k1 }, 54, 70);
  sprite(ctx, KORALLE, { x: f.k2 }, 136, 70);
  sprite(ctx, FAECHER, { x: f.k1 }, 116, 69);
  // Hirnkoralle
  for (const [y, w] of [[73, 6], [74, 10], [75, 12], [76, 12], [77, 12]]) rechteck(ctx, 82 - w / 2, y, w, 1, f.k2);
  // Seegras
  ctx.fillStyle = f.gras;
  for (const x of [12, 95, 100]) {
    for (let y = 0; y < 14; y++) ctx.fillRect(x + Math.round(Math.sin(y / 3) * 1.2), 78 - y, 1, 1);
  }
}

function vordergrund(ctx: CanvasRenderingContext2D, nacht: boolean) {
  sprite(ctx, KORALLE, { x: nacht ? "#4a2f5a" : "#d9566e" }, 2, 84);
  sprite(ctx, FAECHER, { x: nacht ? "#3a3550" : "#c9874a" }, 150, 84);
}

export const RIFF_PIXEL: PixelSzene = {
  palette: PAL,
  himmel: { tag: ["#56c3df", "#0c5f8f"], nacht: ["#0b2448", "#030d1c"] },
  bogen: { rand: 0, scheitel: 0 },
  unterWasser: true,
  hintergrund,
  vordergrund,
  wolke: "#4a5a6a",
  tiere: {
    einsiedlerkrebs: [
      "..PPP.....",
      ".PNNPP.k.k",
      "PPNPPPrrrr",
      "PPPPPrrrrr",
      ".PPPrrrr..",
      "....r.r.r.",
    ],
    muraene: [
      "...........eeee.",
      "..........eekeee",
      ".........eeEe.ee",
      "....eeEeeee.....",
      "eeeeEe..........",
      "Ee..............",
    ],
    clownfisch: [
      "....oo....",
      "o..wooow..",
      "ooowoowokw",
      "o.owoowoo.",
      "...ow.o...",
    ],
    doktorfisch: [
      ".....bbb.....",
      "y..bbbbbbbb..",
      "yybBBBBbbbkb.",
      "yybbbBBBbbbbb",
      "y..bbbbbbbbb.",
      ".....bbbb....",
    ],
    seestern: [
      "...r...",
      "...r...",
      "rrrPrrr",
      ".rrrrr.",
      ".rr.rr.",
      "rR...Rr",
    ],
    qualle: [
      "..pppp..",
      ".pwpppp.",
      "pppppppp",
      "p.q.q.qp",
      ".q.p.q..",
      "..q.p.q.",
      ".q..p.q.",
      "..q...q.",
    ],
    schildkroete: [
      "...........g..",
      "....nnnnn..gg.",
      "..nNnNnNnn.gkg",
      ".nNnnNnnNnnggg",
      "gnnNnnNnnNng..",
      "g.nnnnnnnn....",
      "...g.....g....",
    ],
    oktopus: [
      "...rrrr...",
      "..rrrrrr..",
      "..rwkrwkr.",
      ".rrrrrrrr.",
      "..rrrrrr..",
      ".r.r.r.r..",
      "r..r.r..r.",
      "...r..r...",
    ],
    seepferdchen: [
      "..sss..",
      ".sskss",
      ".ss..ss",
      ".sS....",
      "ssS....",
      ".sS....",
      ".sS....",
      "..sS...",
      "...s...",
      ".s.s...",
      "..s....",
    ],
    mantarochen: [
      "m..........mm.",
      ".m.......mmmmm",
      "..mmmmmmmmmMmm",
      "...MMMMmmmm..m",
      "......MMm.....",
    ],
  },
};
