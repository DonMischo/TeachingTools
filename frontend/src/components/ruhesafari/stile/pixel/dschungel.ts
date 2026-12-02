/** Dschungel im Pixel-Stil: eigene Sprites. Ast-Oberkante bei y = 38 (0.42 von 90). */
import type { PixelSzene } from "./typen";
import { PB, PH } from "./typen";
import { flaeche, kreis, rechteck } from "./werkzeug";

const PAL = {
  k: "#1d1d22", w: "#fbf3d0", o: "#f59a2a", O: "#e2572e", b: "#3a86f0", B: "#14182a", s: "#9a8466",
  S: "#4a3a28", c: "#e8dcc4", t: "#5a4f48", T: "#3a3430", r: "#e2382e", y: "#f2c230", m: "#7a5434",
  j: "#e2a83e", J: "#2b2015", h: "#b8bcc4", H: "#4a4e56",
  g: "#6ab45a", G: "#3a7a30",
};

function hintergrund(ctx: CanvasRenderingContext2D, nacht: boolean) {
  const f = nacht
    ? { fern: "#13302a", mitte: "#173a2e", stamm: "#2a2420", ast: "#33291f", boden: "#1a2e1f", boden2: "#15261a", liane: "#1f4430", blatt: "#24573c" }
    : { fern: "#7fb88e", mitte: "#4f9a62", stamm: "#6b4a2b", ast: "#7a5532", boden: "#4e7d3a", boden2: "#3f6a30", liane: "#3c7a3a", blatt: "#45a85c" };
  for (const [x, y] of [[0, 34], [26, 40], [52, 32], [78, 40], [104, 34], [130, 38], [156, 32]]) kreis(ctx, x, y, 18, f.fern);
  rechteck(ctx, 14, 0, 7, PH, f.stamm);
  rechteck(ctx, 118, 0, 8, PH, f.stamm);
  rechteck(ctx, 70, 0, 4, 76, f.stamm);
  for (const [x, y] of [[10, 10], [42, 14], [90, 10], [138, 14]]) kreis(ctx, x, y, 20, f.mitte);
  // der lange Ast
  for (let x = 0; x < PB; x++) rechteck(ctx, x, 38 + Math.round(Math.sin(x / 40)), 1, 3, f.ast);
  ctx.fillStyle = f.liane;
  for (const x0 of [33, 98, 144]) for (let y = 41; y < 72; y++) ctx.fillRect(x0 + Math.round(Math.sin(y / 5) * 1.5), y, 1, 1);
  flaeche(ctx, PB, PH, x => 76 + Math.sin(x / 18) * 1.5, f.boden);
  flaeche(ctx, PB, PH, x => 84 + Math.sin(x / 14 + 1), f.boden2);
  for (const [x, y] of [[4, 37], [56, 38], [112, 39], [152, 37]]) {
    rechteck(ctx, x, y - 2, 5, 2, f.blatt);
    rechteck(ctx, x + 1, y - 3, 3, 1, f.blatt);
  }
  if (nacht) for (const [x, y] of [[22, 56], [44, 66], [76, 60], [104, 70], [126, 58], [146, 66]]) rechteck(ctx, x, y, 1, 1, "#c8f77a");
}

function vordergrund(ctx: CanvasRenderingContext2D, nacht: boolean) {
  ctx.fillStyle = nacht ? "#163a28" : "#2a7a40";
  for (let i = 0; i < 12; i++) {
    ctx.fillRect(i, 90 - i, 3, 1);
    ctx.fillRect(PB - 3 - i, 90 - i, 3, 1);
  }
}

export const DSCHUNGEL_PIXEL: PixelSzene = {
  palette: PAL,
  himmel: { tag: ["#a8dcc4", "#eaf6dc"], nacht: ["#071a16", "#1c3a30"] },
  bogen: { rand: 36, scheitel: 9 },
  hintergrund,
  vordergrund,
  wolke: "#6c7a72",
  fuss: { ara: 5, kapuziner: 3, harpyie: 2 },
  tiere: {
    leguan: [
      "....GGGG....",
      "...gggggggkg",
      "Gggggggggyg.",
      "...g....g...",
    ],
    boa: [
      ".......ssss.",
      "......scsyks",
      "ssscsscss...",
      "scsscsscs...",
      "sscssscss...",
      ".ssssssss...",
    ],
    tukan: [
      "..kkk.....",
      ".kkbkoooo.",
      ".kkkkOOOOo",
      ".kwwk.....",
      ".kwwkk....",
      ".kkwkk....",
      "..kkkk....",
      "..kkk.....",
      "...y.y....",
    ],
    faultier: [
      "...ssss..",
      "..sccccs.",
      "..cSkSkc.",
      "..sccccs.",
      ".sssssss.",
      "sssssssss",
      "sssssssss",
      ".sssssss.",
      ".S.S..S.S",
    ],
    frosch: [
      ".b..b.",
      "bkbbkb",
      "bbBbbb",
      "b.BB.b",
    ],
    tapir: [
      "..........T....",
      "...ttttttttt...",
      ".tttttttttttkt.",
      "ttttttttttttttT",
      "tttttttttttt..T",
      ".tttttttttt....",
      ".TT.tt..TT.tt..",
      ".TT.tt..TT.tt..",
      ".TT.tt..TT.tt..",
    ],
    ara: [
      "...rrr..",
      "..rwkrk.",
      "..rwrrkk",
      "..rrrr..",
      ".yrrrr..",
      ".ybrrr..",
      ".bbrrr..",
      "..brr...",
      "...kk...",
      "...rb...",
      "...rb...",
      "...rr...",
      "....r...",
      "....b...",
    ],
    kapuziner: [
      "...mmm...",
      "..mcccm..",
      "..ckcck..",
      "..mcccm..",
      "...mmm...",
      "..mmcmm..",
      ".mmcccmm.",
      "..mmcmm..",
      "..m...m..",
      "..m......",
      ".m.......",
      "..m......",
    ],
    jaguar: [
      "............j.j.",
      "...........jjjj.",
      "...........jkjjc",
      "...........jjjcc",
      ".jJjjJjjJjjjj...",
      "jjjJjjjJjjjJj...",
      "J.cccccccccj....",
      "j..j.j.....j.j..",
      "...j.j.....j.j..",
      "...J.J.....J.J..",
    ],
    harpyie: [
      ".H.H.H....",
      "..hhhh....",
      ".hhhkhH...",
      ".hhhhhHH..",
      ".HHHHHH...",
      "HHwwwwHH..",
      "HwwwwwwH..",
      "HwwwwwwH..",
      ".wwwwww...",
      "..y..y....",
      "..HHHH....",
      "..H..H....",
    ],
  },
};
