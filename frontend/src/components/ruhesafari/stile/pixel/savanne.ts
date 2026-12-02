/** Savanne im Pixel-Stil: eigene Sprites, 16-Farben-Palette. */
import type { PixelSzene } from "./typen";
import { PB, PH } from "./typen";
import { flaeche, rechteck, sprite, zufall } from "./werkzeug";

const PAL = {
  k: "#2b1a0e", y: "#e8b04a", Y: "#c08732", o: "#a8642a", w: "#f4f1ea", b: "#24201e",
  g: "#a3aab1", G: "#7d848b", i: "#f3ecd8", c: "#c9a36b", C: "#ead29e", p: "#e3a48a",
  B: "#3a3434", m: "#5a4128", s: "#8b6a45", S: "#5e4529",
  v: "#8a7666", h: "#9a90a6", H: "#7a6e80", r: "#c9a0a8",
};

const AKAZIE = [
  "...aaaaaaaaaaaa...",
  ".aaAAaaaaaAAaaaaa.",
  "aaaaaaaaaaaaaaaaaa",
  "..aa..t.t...aa....",
  "......t.t.........",
  ".......tt.........",
  ".......t..........",
  ".......t..........",
  ".......t..........",
];

function hintergrund(ctx: CanvasRenderingContext2D, nacht: boolean) {
  const f = nacht
    ? { berg: "#2b2c4d", schnee: "#4a4f78", huegel: "#34345a", ebene: "#3f3b58", band: "#38344f", nah: "#463f5c", a: "#2c3a3a", A: "#34474a", t: "#2a2238" }
    : { berg: "#b8a9c6", schnee: "#efe9f3", huegel: "#d3b98a", ebene: "#e3ba63", band: "#d6aa52", nah: "#e9c46e", a: "#6f8a3a", A: "#86a347", t: "#6b4a2b" };
  // Berg mit Schnee
  for (let y = 0; y < 22; y++) {
    const w = y * 1.9;
    rechteck(ctx, 40 - w, 32 + y, 2 * w + 1, 1, y < 4 ? f.schnee : f.berg);
  }
  flaeche(ctx, PB, PH, x => 52 + Math.sin(x / 13) * 2 + Math.sin(x / 5) * 0.6, f.huegel);
  flaeche(ctx, PB, PH, x => 57 + Math.sin(x / 21) * 1, f.ebene);
  flaeche(ctx, PB, PH, x => 67 + Math.sin(x / 17 + 1) * 1, f.band);
  flaeche(ctx, PB, PH, x => 79 + Math.sin(x / 23 + 2) * 1, f.nah);
  const pal = { a: f.a, A: f.A, t: f.t };
  sprite(ctx, AKAZIE, pal, 100, 48);
  sprite(ctx, AKAZIE, pal, 132, 55);
  sprite(ctx, AKAZIE, pal, 12, 60);
  const r = zufall(7);
  ctx.fillStyle = nacht ? "#4b415e" : "#c4963b";
  for (let n = 0; n < 50; n++) {
    const x = Math.floor(r() * PB);
    const y = 58 + Math.floor(r() * 30);
    ctx.fillRect(x, y, 1, 1);
    ctx.fillRect(x + 1, y - 1, 1, 1);
  }
}

function vordergrund(ctx: CanvasRenderingContext2D, nacht: boolean) {
  ctx.fillStyle = nacht ? "#55496a" : "#b0832f";
  for (const x of [6, 30, 55, 83, 110, 128, 150]) {
    ctx.fillRect(x, 86, 1, 4);
    ctx.fillRect(x - 1, 87, 1, 3);
    ctx.fillRect(x + 2, 85, 1, 5);
    ctx.fillRect(x + 3, 87, 1, 3);
  }
}

export const SAVANNE_PIXEL: PixelSzene = {
  palette: PAL,
  himmel: { tag: ["#8fc8e8", "#fbe7bf"], nacht: ["#0f1838", "#3b3466"] },
  bogen: { rand: 52, scheitel: 12 },
  hintergrund,
  vordergrund,
  wolke: "#7d7f8c",
  tiere: {
    warzenschwein: [
      "..bbbbbb......",
      ".vvvvvvvvvv...",
      "vvvvvvvvvvvvk.",
      "vvvvvvvvvvvvvi",
      "vvvvvvvvvvvvvv",
      ".vvvvvvvvvvv..",
      ".vv.vv..vv.vv.",
      ".vv.vv..vv.vv.",
    ],
    flusspferd: [
      "...........HH...",
      "..hhhhhhhhhhhh..",
      ".hhhhhhhhhhhkhh.",
      "hhhhhhhhhhhhhhrr",
      "hhhhhhhhhhhhhrrr",
      "hhhhhhhhhhhhhh..",
      ".hrrrrrrrrrrh...",
      ".HH.hh...HH.hh..",
      ".HH.hh...HH.hh..",
    ],
    giraffe: [
      "...........k.k..",
      "...........kyk..",
      "..........yyyyy.",
      "..........ykyyyY",
      "..........yyyyYY",
      ".........oyy....",
      ".........oyo....",
      "........oyy.....",
      "........oyy.....",
      ".......oyoy.....",
      ".......oyy......",
      "......oyyy......",
      "......oyoy......",
      ".....oyyy.......",
      ".yyyyyyyyy......",
      "oyoyyyoyyyy.....",
      "oyyyoyyyoyy.....",
      ".yyoyyyyyyy.....",
      "..yyyyoyyy......",
      "..Yy.....Yy.....",
      "..Yy.....Yy.....",
      "..Y.y....Y.y....",
      "..Y.y....Y.y....",
      "..Y.y....Y.y....",
      "..Y.y....Y.y....",
      "..k.k....k.k....",
    ],
    zebra: [
      "...........bb...",
      "..........bwwb..",
      "..........wwkwb.",
      "..........bwwwbb",
      ".........wbww.bk",
      ".wbwbwbwbwbww...",
      "bwbwbwbwbwbw....",
      "bwbwbwbwbwbw....",
      ".wbwbwbwbwb.....",
      ".w.b.....w.b....",
      ".b.w.....b.w....",
      ".w.b.....w.b....",
      ".b.b.....b.b....",
    ],
    elefant: [
      "..........GGggg...",
      ".........Gggggggg.",
      "...gggggGGgggkggg.",
      ".ggggggggGgggggggi",
      "gggggggggGggggg.gi",
      "gggggggggGGggg..g.",
      "ggggggggggggg...g.",
      "ggggggggggggg...g.",
      ".gggggggggggg...gg",
      ".GG.gg....GG.gg...",
      ".GG.gg....GG.gg...",
      ".GG.gg....GG.gg...",
      ".ii.ii....ii.ii...",
    ],
    erdmaennchen: [
      "..ccc..",
      ".cmkcC.",
      ".ccccc.",
      "..cCc..",
      "..cCcc.",
      ".ccCcc.",
      "..cCc..",
      "..cCc..",
      "..cCc..",
      ".ccCc..",
      "cc.c.c.",
    ],
    strauss: [
      "........ppp.",
      ".......pkpyy",
      ".......pp...",
      ".......p....",
      ".......p....",
      ".......p....",
      "......p.....",
      "......p.....",
      "..wBBBBp....",
      ".wBBBBBBB...",
      "wwBBBBBBB...",
      ".wBBBBBB....",
      "...BBBB.....",
      "....p.p.....",
      "....p..p....",
      "....p..p....",
      "...p...p....",
      "..pp..pp....",
    ],
    nashorn: [
      "............i...",
      "..........G.ii..",
      "...gggggggggggi.",
      ".gggggggggggkggg",
      "gggggggggggggggg",
      "Ggggggggggggg...",
      ".ggggggggggg....",
      ".GG.gg...GG.gg..",
      ".GG.gg...GG.gg..",
      ".ii.ii...ii.ii..",
    ],
    gepard: [
      "............y.y.",
      "...........yyyy.",
      "...........ykyyC",
      "...........yyyCC",
      ".ykyykyykyyyk...",
      "yyyykyyykyyyy...",
      "kyCCCCCCCCyy....",
      "y..y.y.....y.y..",
      "...y.y.....y.y..",
      "...y.y.....y.y..",
      "...k.k.....k.k..",
    ],
    schuppentier: [
      ".....sSsSs.....",
      "...sSsSsSsSs...",
      "..SsSsSsSsSsCC.",
      ".sSsSsSsSsSsCkC",
      "sSsSsSsSsSsSCCC",
      "Ss..S.....S....",
    ],
  },
};
