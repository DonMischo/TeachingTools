/** Wald im Pixel-Stil: eigene Sprites, 16-Farben-Palette. Ast für den Waldkauz bei y = 43. */
import type { PixelSzene } from "./typen";
import { PB, PH } from "./typen";
import { flaeche, kreis, rechteck, sprite, zufall } from "./werkzeug";

const PAL = {
  b: "#b9773b", B: "#8f5a2c", w: "#f3e8d6", k: "#111111", f: "#e2702a", F: "#c45a1c",
  d: "#2d1b12", r: "#c4572a", c: "#f2dcc0", h: "#6a5040", H: "#3e2c22", a: "#a88a68",
  A: "#7e6248", g: "#8f8f8a", R: "#e8743a", l: "#ccab7e", L: "#7a5a3a", o: "#8a6a46", O: "#c9a77a", y: "#e0b24a",
};

const TANNE = [
  "...x...",
  "..xxx..",
  "...x...",
  "..xxx..",
  ".xxxxx.",
  "..xxx..",
  ".xxxxx.",
  "xxxxxxx",
  "...s...",
];

function hintergrund(ctx: CanvasRenderingContext2D, nacht: boolean) {
  const f = nacht
    ? { berg: "#1c2440", fern: "#1b2b33", tanne: "#15272b", wiese: "#24402f", wiese2: "#1f3829", weg: "#3a3a40", stamm: "#2a2224", krone: "#1d3a2c", hell: "#24473a", blume: "#6d6a9a" }
    : { berg: "#9fb8c9", fern: "#6f9a74", tanne: "#3f6e4e", wiese: "#8cbf5a", wiese2: "#7aad4c", weg: "#d8c193", stamm: "#6b4a2b", krone: "#4f8a3c", hell: "#69a64a", blume: "#f2f0e6" };
  flaeche(ctx, PB, PH, x => 50 + Math.sin(x / 15) * 3, f.berg);
  flaeche(ctx, PB, PH, x => 55 + Math.sin(x / 11 + 1) * 2, f.fern);
  for (const [x, y] of [[50, 52], [62, 54], [74, 52], [120, 53], [132, 55], [145, 52], [102, 54]]) {
    sprite(ctx, TANNE, { x: f.tanne, s: f.stamm }, x, y);
  }
  flaeche(ctx, PB, PH, x => 63 + Math.sin(x / 25) * 1, f.wiese);
  flaeche(ctx, PB, PH, x => 76 + Math.sin(x / 19 + 2) * 1, f.wiese2);
  // Weg
  ctx.fillStyle = f.weg;
  for (let y = 63; y < PH; y++) {
    const w = 3 + (y - 63) * 0.5;
    ctx.fillRect(Math.round(82 + Math.sin(y / 6) * 3 - w / 2), y, Math.round(w), 1);
  }
  // großer Baum links mit Ast (y 43–44)
  rechteck(ctx, 7, 30, 7, 60, f.stamm);
  rechteck(ctx, 13, 43, 31, 2, f.stamm);
  kreis(ctx, 11, 20, 15, f.krone);
  kreis(ctx, 28, 25, 10, f.krone);
  kreis(ctx, 3, 30, 9, f.krone);
  kreis(ctx, 15, 15, 7, f.hell);
  kreis(ctx, 31, 22, 4, f.hell);
  // Laubbaum rechts
  rechteck(ctx, 140, 52, 3, 20, f.stamm);
  kreis(ctx, 141, 46, 9, f.krone);
  kreis(ctx, 135, 50, 6, f.krone);
  kreis(ctx, 147, 50, 6, f.krone);
  kreis(ctx, 139, 43, 4, f.hell);
  // Blumen und Pilz
  const r = zufall(11);
  for (let n = 0; n < 14; n++) {
    const x = Math.floor(r() * PB);
    const y = 70 + Math.floor(r() * 19);
    rechteck(ctx, x, y, 1, 1, f.blume);
  }
  rechteck(ctx, 104, 84, 1, 2, "#efe6d2");
  rechteck(ctx, 103, 83, 3, 1, "#d6463a");
  if (nacht) {
    for (const [x, y] of [[30, 55], [52, 62], [76, 58], [104, 66], [125, 56], [142, 64]]) rechteck(ctx, x, y, 1, 1, "#f7e27a");
  }
}

function vordergrund(ctx: CanvasRenderingContext2D, nacht: boolean) {
  ctx.fillStyle = nacht ? "#1a3324" : "#4f8f3a";
  for (const x of [4, 56, 154]) {
    for (let i = 0; i < 7; i++) {
      ctx.fillRect(x - i, 89 - Math.round(i * 0.6), 1, 1);
      ctx.fillRect(x + i, 89 - Math.round(i * 0.6), 1, 1);
      ctx.fillRect(x, 89 - i, 1, 1);
    }
  }
}

export const WALD_PIXEL: PixelSzene = {
  palette: PAL,
  himmel: { tag: ["#a6d6f0", "#eaf4d8"], nacht: ["#0d1530", "#2a3456"] },
  bogen: { rand: 50, scheitel: 10 },
  hintergrund,
  vordergrund,
  wolke: "#6d7480",
  tiere: {
    rotkehlchen: [
      "...hh.",
      "..hhkk",
      "hhRRh.",
      ".hRRh.",
      "..k.k.",
    ],
    wildschwein: [
      "...HHHHH.......",
      ".hhhhhhhhhH.H..",
      "hhhhhhhhhhhhh..",
      "hhhhhhhhhhhkhhh",
      "hhhhhhhhhhhhhhw",
      ".hhhhhhhhhhhh..",
      ".HH.hh...HH.hh.",
      ".HH.hh...HH.hh.",
    ],
    reh: [
      "...........B.B..",
      "...........bbb..",
      "...........bkbbk",
      "..........bbbb..",
      ".........bbb....",
      "........bbb.....",
      ".wbbbbbbbbb.....",
      "wwbbbbbbbbb.....",
      ".bbbbbbbbb......",
      "..bccccccb......",
      "..B.b....B.b....",
      "..B.b....B.b....",
      "..B.b....B.b....",
      "..d.d....d.d....",
    ],
    fuchs: [
      "..........F.F...",
      "..........ffff..",
      "..........fkfffk",
      "..........fwwww.",
      ".f.fffffffffw...",
      "fffffffffffff...",
      "ff..ffffffff....",
      "w....d.d...d.d..",
      ".....d.d...d.d..",
    ],
    eichhoernchen: [
      ".rr......",
      "rrrr..r..",
      "rr.r.rrr.",
      "rr...rkrr",
      "rr..rrr..",
      ".rr.rcr..",
      ".rrrrcc..",
      "..rrrcr..",
      "...rr.rr.",
    ],
    igel: [
      "...HhHh...",
      ".HhHhHhH..",
      "HhHhHhHhcc",
      "hHhHhHhckc",
      "HhHhHhHcccc",
      ".H....H...",
    ],
    hase: [
      "......aa.",
      "......aA.",
      "......aA.",
      ".....aaaa",
      ".....akaa",
      "..aaaaaa.",
      "waaaaaaa.",
      ".aaaaaaA.",
      ".AA....A.",
    ],
    dachs: [
      "..........w...",
      "..ggggggggkwk.",
      ".gggggggggwkww",
      "ggggggggggkwwk",
      "g.ggggggggg...",
      "..kk....kk....",
    ],
    luchs: [
      "...........k.k..",
      "...........l.l..",
      "...........llll.",
      "...........lkllL",
      "...........cllc.",
      ".lLllLllLlllc...",
      "klllllLlllll....",
      "..lLlllllLl.....",
      "..l.l.....l.l...",
      "..l.l.....l.l...",
      "..L.L.....L.L...",
    ],
    waldkauz: [
      "..oooo..",
      ".oOOOOo.",
      "oOkOOkOo",
      "oOOOyOOo",
      ".oooooo.",
      "oowooooo",
      "oooowooo",
      ".oooooo.",
      "..y..y..",
    ],
  },
};
