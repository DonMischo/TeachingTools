/** Arktis im Pixel-Stil: eigene Sprites. Meer y 50–56, Packeis darunter, nachts Polarlicht. */
import type { PixelSzene } from "./typen";
import { PB, PH } from "./typen";
import { flaeche, rechteck } from "./werkzeug";

const PAL = {
  w: "#f3f1ea", W: "#cfcdc6", k: "#1b1f24", g: "#a8b2bc", G: "#7f8a95", b: "#8c7458", B: "#6b5640",
  a: "#c9b48e", r: "#a8765a", R: "#8a5e44", c: "#c99a7e", i: "#f3ecd8", y: "#f2c230", s: "#9fd0ea",
  l: "#b9875a", L: "#4a3426", m: "#4a3a2e", M: "#c9b89c",
};

function hintergrund(ctx: CanvasRenderingContext2D, nacht: boolean) {
  const f = nacht
    ? { berg: "#2a3a5c", schnee: "#3a4c70", meer: "#0f2a44", scholle: "#5a6e8c", eis: "#9fb0c8", eis2: "#7f92ae", spalte: "#6a7c98" }
    : { berg: "#c4d8ea", schnee: "#e6f0f8", meer: "#3f7ea8", scholle: "#eef5fa", eis: "#f6fafc", eis2: "#dbe8f2", spalte: "#b8cfe2" };
  if (nacht) {
    // Polarlicht: zwei wellige Bänder im Schachbrett
    for (let x = 0; x < PB; x++) {
      const y1 = Math.round(18 + Math.sin(x / 14) * 5);
      const y2 = Math.round(26 + Math.sin(x / 19 + 2) * 4);
      for (let d = 0; d < 5; d++) if ((x + d) % 2 === 0) rechteck(ctx, x, y1 + d, 1, 1, "#4fd49a");
      for (let d = 0; d < 3; d++) if ((x + d) % 2 === 1) rechteck(ctx, x, y2 + d, 1, 1, "#7a6ad8");
    }
  }
  for (const [mx, top, w] of [[14, 40, 14], [36, 36, 16], [118, 38, 18], [140, 42, 12]]) {
    for (let y = top; y < 50; y++) {
      const b = ((y - top) / (50 - top)) * w;
      rechteck(ctx, mx - b, y, 2 * b + 1, 1, y < top + 2 ? f.schnee : f.berg);
    }
  }
  rechteck(ctx, 0, 50, PB, 7, f.meer);
  rechteck(ctx, 20, 53, 12, 1, f.scholle);
  rechteck(ctx, 76, 52, 8, 1, f.scholle);
  rechteck(ctx, 128, 54, 14, 1, f.scholle);
  flaeche(ctx, PB, PH, x => 56 + Math.sin(x / 20) * 1, f.eis);
  flaeche(ctx, PB, PH, x => 70 + Math.sin(x / 16 + 1) * 1.5, f.eis2);
  flaeche(ctx, PB, PH, x => 80 + Math.sin(x / 22 + 2) * 1, f.eis);
  ctx.fillStyle = f.spalte;
  for (const [x, y, l] of [[18, 64, 8], [90, 62, 10], [130, 74, 9], [46, 76, 5]]) ctx.fillRect(x, y, l, 1);
  ctx.fillStyle = f.eis2;
  for (let i = 0; i < 6; i++) ctx.fillRect(108 + i, 60 - Math.min(i, 5 - i), 1, Math.min(i, 5 - i) + 1);
}

function vordergrund(ctx: CanvasRenderingContext2D, nacht: boolean) {
  ctx.fillStyle = nacht ? "#b4c4da" : "#ffffff";
  for (let x = 0; x < 30; x++) ctx.fillRect(x, 86 + Math.round(Math.abs(x - 12) / 6), 1, 4);
  for (let x = 134; x < PB; x++) ctx.fillRect(x, 86 + Math.round(Math.abs(x - 150) / 6), 1, 4);
}

export const ARKTIS_PIXEL: PixelSzene = {
  palette: PAL,
  himmel: { tag: ["#9fd0f0", "#eaf5fb"], nacht: ["#061226", "#1c2a52"] },
  bogen: { rand: 50, scheitel: 14 },
  hintergrund,
  vordergrund,
  wolke: "#8a94a4",
  tiere: {
    lemming: [
      "...LL..",
      ".llllkl",
      "llllll.",
      ".W..W..",
    ],
    moschusochse: [
      "...mmmmmm......",
      ".mmmmmmmmmmMMM.",
      "mmmmmmmmmmmmkMm",
      "mmmmmmmmmmmmmm.",
      "mmmmmmmmmmmmm..",
      "mmmmmmmmmmmm...",
      ".WW.WW...WW.WW.",
      ".WW.WW...WW.WW.",
    ],
    eisbaer: [
      "............Ww......",
      "....wwwwww.wwwww....",
      "..wwwwwwwwwwwwkwww..",
      ".wwwwwwwwwwwwwwwwwk.",
      "Wwwwwwwwwwwwwwwwww..",
      "WwwwwwwwwwwwwwW.....",
      ".WwwwwwwwwwwwW......",
      ".Ww.ww....Ww.ww.....",
      ".Ww.ww....Ww.ww.....",
      ".WW.WW....WW.WW.....",
    ],
    polarfuchs: [
      "..........W.W...",
      "..........wwww..",
      "..........wkwwwk",
      "..........wwwww.",
      ".w.wwwwwwwwwW...",
      "wwwwwwwwwwwww...",
      "wW..wwwwwwww....",
      "W....W.W...W.W..",
      ".....W.W...W.W..",
    ],
    schneehase: [
      "......kk.",
      "......wW.",
      "......wW.",
      ".....wwww",
      ".....wkww",
      "..wwwwww.",
      "wwwwwwww.",
      ".wwwwwwW.",
      ".WW....W.",
    ],
    robbe: [
      ".........gg..",
      "....gggggggkg",
      "..gGggGgggggg",
      "Gggggggggggk.",
      "G.GGGGGGGGGG.",
    ],
    rentier: [
      "..........a.a.a.",
      "...........a.a..",
      "...........a.a..",
      "...........bbb..",
      "...........bkbbk",
      "..........bbbb..",
      ".........bbii...",
      "........bbbi....",
      ".ibbbbbbbbb.....",
      "iibbbbbbbbb.....",
      ".bbbbbbbbb......",
      "..bbbbbbbbb.....",
      "..B.b....B.b....",
      "..B.b....B.b....",
      "..B.b....B.b....",
      "..k.k....k.k....",
    ],
    walross: [
      "........rrrr..",
      "....rrrrrrrkr.",
      ".rrrRrrrrrrrrr",
      "RrrrrrrrrrrccR",
      "Rrrrrrrrrrrcic",
      ".R.RRRRRRR.i.i",
      "...........i.i",
    ],
    schneeeule: [
      "..wwww..",
      ".wwwwww.",
      "wykwwykw",
      "wwwGGwww",
      ".wwkwww.",
      "wwwwwkww",
      "wkwwwwww",
      ".wwwwww.",
      "..k..k..",
    ],
    narwal: [
      "............i",
      "..........ii.",
      "..ggggggggi..",
      "GgGggGgggk...",
      "ssssssssssss.",
    ],
  },
};
