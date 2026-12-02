/** Urzeit im Pixel-Stil: eigene Sprites, Vulkan, Palmfarne, Teich. */
import type { PixelSzene } from "./typen";
import { PB, PH } from "./typen";
import { flaeche, kreis, rechteck } from "./werkzeug";

const PAL = {
  g: "#8aac54", G: "#6a8a3e", o: "#e0a85a", i: "#f3ecd8", k: "#222222", b: "#8cb0c6", B: "#6a8ca2",
  e: "#e07a3a", l: "#9cb05a", t: "#58b4b0", T: "#3a8a8a", a: "#a8965e", A: "#857548", p: "#c9824a",
  P: "#e8c48a", r: "#7a9a54", R: "#5a7a3e", u: "#3a6ab8",
  n: "#9a7a56", N: "#7a5a3a",
};

function palmfarn(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, stamm: string, wedel: string) {
  rechteck(ctx, x, y - h, 2, h, stamm);
  ctx.fillStyle = wedel;
  for (let i = 1; i <= 7; i++) {
    const dy = Math.round(i * i * 0.12);
    ctx.fillRect(x - i, y - h + dy - 1, 1, 1);
    ctx.fillRect(x + 1 + i, y - h + dy - 1, 1, 1);
  }
  for (let i = 1; i <= 4; i++) {
    ctx.fillRect(x - Math.round(i / 2), y - h - i, 1, 1);
    ctx.fillRect(x + 1 + Math.round(i / 2), y - h - i, 1, 1);
  }
}

function hintergrund(ctx: CanvasRenderingContext2D, nacht: boolean) {
  const f = nacht
    ? { vulkan: "#2a1c2e", glut: "#ff6a2a", rauch: "#3a3044", huegel: "#2a2638", ebene: "#2e3424", ebene2: "#262c1e", stamm: "#2e2620", wedel: "#1f3a24", wasser: "#1e2c48" }
    : { vulkan: "#7a5a5e", glut: "#ff7a2a", rauch: "#9a8e8a", huegel: "#b8a878", ebene: "#8aa456", ebene2: "#76924a", stamm: "#6b4a2b", wedel: "#4a8a3a", wasser: "#6ab0c8" };
  kreis(ctx, 54, 22, 4, f.rauch);
  kreis(ctx, 58, 16, 5, f.rauch);
  kreis(ctx, 54, 9, 6, f.rauch);
  for (let y = 30; y < 54; y++) {
    const b = 4 + (y - 30) * 1.1;
    rechteck(ctx, 56 - b, y, 2 * b, 1, y === 30 ? f.glut : f.vulkan);
  }
  ctx.fillStyle = f.glut;
  for (let y = 31; y < 40; y++) ctx.fillRect(54 + (y % 3 === 0 ? 1 : 0), y, 1, 1);
  flaeche(ctx, PB, PH, x => 52 + Math.sin(x / 17) * 2, f.huegel);
  flaeche(ctx, PB, PH, x => 58 + Math.sin(x / 23 + 1), f.ebene);
  for (let y = 63; y < 68; y++) {
    const b = 18 - Math.abs(y - 65) * 4;
    rechteck(ctx, 116 - b, y, 2 * b, 1, f.wasser);
  }
  flaeche(ctx, PB, PH, x => 76 + Math.sin(x / 19 + 2), f.ebene2);
  palmfarn(ctx, 140, 64, 12, f.stamm, f.wedel);
  palmfarn(ctx, 14, 70, 15, f.stamm, f.wedel);
  palmfarn(ctx, 96, 61, 8, f.stamm, f.wedel);
}

function vordergrund(ctx: CanvasRenderingContext2D, nacht: boolean) {
  ctx.fillStyle = nacht ? "#1d3a22" : "#3f8a36";
  for (const x0 of [3, 152]) {
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(x0 - i, 89 - Math.round(i * 0.8), 1, 1);
      ctx.fillRect(x0 + i, 89 - Math.round(i * 0.8), 1, 1);
      ctx.fillRect(x0, 89 - i, 1, 1);
    }
  }
}

export const URZEIT_PIXEL: PixelSzene = {
  palette: PAL,
  himmel: { tag: ["#f2c88e", "#fbeccc"], nacht: ["#160c26", "#3a2040"] },
  bogen: { rand: 50, scheitel: 12 },
  hintergrund,
  vordergrund,
  wolke: "#7c7068",
  tiere: {
    compsognathus: [
      ".......ll.",
      "......llkl",
      "......ll..",
      "..lllll...",
      "llllll....",
      "l...G.G...",
      "....G.G...",
    ],
    spinosaurus: [
      "......eeee........",
      ".....eeeeee.......",
      "....eeeeeeee......",
      "....eeeeeeee......",
      "...nnnnnnnnnnn....",
      "..nnnnnnnnnnnnnnk.",
      ".nnnnnnnnnnnnnnnnn",
      "nnn.nnnnnnnn......",
      "nn...NNnNN........",
      "n....NN.NN........",
      ".....NN..NN.......",
      ".....NN..NN.......",
      "....NNN.NNN.......",
    ],
    triceratops: [
      "........oo.i.....",
      ".......ooo.i.....",
      ".......oogggg.i..",
      "..gggggggggkgggi.",
      ".ggggggggggggggk.",
      "gggggggggggggg...",
      "Gggggggggggg.....",
      ".GG.gg...GG.gg...",
      ".GG.gg...GG.gg...",
      ".GG.gg...GG.gg...",
    ],
    brachiosaurus: [
      "...............bbb",
      "..............bbkb",
      "..............bb..",
      ".............bb...",
      ".............bb...",
      "............bb....",
      "............bb....",
      "...........bb.....",
      "...........bb.....",
      "..........bbb.....",
      "..........bbb.....",
      ".........bbb......",
      ".........bbb......",
      "........bbbb......",
      "........bbbb......",
      ".....bbbbbbb......",
      "...bbbbbbbbbb.....",
      "..bbBbbbBbbbb.....",
      ".bbbbbbbbbbbb.....",
      "bbbbbbbbbbbbb.....",
      "B.bbbbbbbbbb......",
      "..BB.bb..BB.bb....",
      "..BB.bb..BB.bb....",
      "..BB.bb..BB.bb....",
      "..BB.bb..BB.bb....",
      "..BB.bb..BB.bb....",
    ],
    stegosaurus: [
      "......e.........",
      "....e.ee.e......",
      "...eeeeeeee.....",
      "..eellllllle....",
      ".lllllllllllll..",
      "llllllllllllllkl",
      "llllllllllllll..",
      "i.llllllllll....",
      ".GG.ll...GG.ll..",
      ".GG.ll...GG.ll..",
      ".GG.ll...GG.ll..",
    ],
    parasaurolophus: [
      ".oooo.........",
      "...oooott.....",
      "......ttttt...",
      "......ttkttt..",
      ".......ttt....",
      "......tt......",
      ".....ttt......",
      "..ttttttt.....",
      ".tttttttTT....",
      "ttttttttt.....",
      "T.ttttttt.....",
      "....TT.TT.....",
      "....TT..TT....",
      "....TT..TT....",
      "...TTT.TTT....",
    ],
    ankylosaurus: [
      "....AaAaAa....",
      "..aAaAaAaAaA..",
      ".AaAaAaAaAaAaa",
      "aaaaaaaaaaaaka",
      "Aa.aaaaaaaaaa.",
      "...AA....AA...",
      "...AA....AA...",
    ],
    pteranodon: [
      "...........ee....",
      "..........ppkPPP.",
      "pp.......ppp.....",
      ".ppp...pppppp....",
      "..pppppppp.pppp..",
      "...........ppppp.",
    ],
    trex: [
      "..........rrrrr.",
      ".........rrrkrrr",
      ".........rrrrrrr",
      ".........rriiii.",
      ".........rrrrr..",
      "........rrrr....",
      ".......rrrrr.R..",
      "....rrrrrrrrR...",
      "..rrrrrrrrrr....",
      ".rrrrrrrrrrr....",
      "rrr.rrrrrrr.....",
      "rr...RRrRR......",
      "r....RR.RR......",
      ".....RR..RR.....",
      ".....RR..RR.....",
      ".....RR..RR.....",
      "....RRR.RRR.....",
    ],
    archaeopteryx: [
      "..u....uu..",
      ".uuu..uukuk",
      "..uuuuuuu..",
      ".e.uuuuu...",
      "e...u......",
    ],
  },
};
