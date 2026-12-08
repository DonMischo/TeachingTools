/**
 * Fantasie im Pixel-Stil, selbst gezeichnet; Aufbau wie im Vektor-Stil (nach einer
 * Bildvorlage der Lehrkraft): Schneeberge, Gletscher, Schloss, Wasserfall, Wüste,
 * Vulkan, lila Felsen mit Höhle und Kristallen.
 */
import type { PixelSzene } from "./typen";
import { PB, PH } from "./typen";
import { flaeche, kreis, rechteck } from "./werkzeug";

const PAL = {
  w: "#ffffff", W: "#e4e0ea", k: "#222222", i: "#ecfdff", I: "#9fe6ff", f: "#ffe0c8", F: "#f2b84a",
  g: "#7ad08a", r: "#e2585e", R: "#f2ead8", p: "#f7a1b0", P: "#c8a0f0", y: "#f2d45a", c: "#a8e0ff",
  h: "#a8845a", H: "#d9a84a", o: "#ff7a3a", O: "#e2582a", d: "#4ab07a", D: "#2a7a52",
};

/** Dreiecksberg mit Schneekappe */
function berg(ctx: CanvasRenderingContext2D, x: number, spitze: number, basis: number, halb: number, farbe: string, schnee: string) {
  for (let y = spitze; y < basis; y++) {
    const b = ((y - spitze) / (basis - spitze)) * halb;
    rechteck(ctx, x - b, y, 2 * b + 1, 1, y < spitze + 4 ? schnee : farbe);
  }
}

function kristall(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, farbe: string) {
  ctx.fillStyle = farbe;
  for (let j = 0; j < h; j++) {
    const b = j < h / 3 ? Math.round(j * 0.7) : Math.max(1, Math.round((h - j) * 0.35));
    ctx.fillRect(x - b, y - h + j, 2 * b + 1, 1);
  }
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x, y - h + 2, 1, Math.round(h / 2));
}

function tanne(ctx: CanvasRenderingContext2D, x: number, y: number, farbe: string) {
  for (let j = 0; j < 7; j++) rechteck(ctx, x - Math.floor(j / 2), y - 7 + j, 2 * Math.floor(j / 2) + 1, 1, farbe);
  rechteck(ctx, x, y, 1, 1, "#5a3e2a");
}

function wolke(ctx: CanvasRenderingContext2D, x: number, y: number, farbe: string) {
  kreis(ctx, x, y, 3, farbe);
  kreis(ctx, x + 4, y - 1, 4, farbe);
  kreis(ctx, x + 8, y, 3, farbe);
  rechteck(ctx, x - 2, y, 13, 3, farbe);
}

function hintergrund(ctx: CanvasRenderingContext2D, nacht: boolean) {
  const f = nacht
    ? {
      berg: "#3a4a78", berg2: "#2e3a64", schnee: "#9aa8d0", eis: "#5a7aa8", eis2: "#45649a", tanne: "#1f3a3a",
      schloss: "#8a86b8", dach: "#4a3a8a", fenster: "#ffe27a", huegel: "#2f4a4a", wolke: "#4a4a7a",
      fels: "#5a4a5a", ebene: "#2e5a42", stamm: "#3a2a24", krone: "#21503a", wasser: "#2a4a8a", fall: "#a8c8f0",
      sand: "#7a6a5a", sand2: "#6a5a4a", mesa: "#7a4a3a", kaktus: "#2e5a3a", vulkan: "#3a2a4a", lava: "#ff6a2a",
      rauch: "#4a405a", wiese: "#2e4a3a", wiese2: "#28402f", lila: "#3a2a54", hoehle: "#140c20",
    }
    : {
      berg: "#b4c0e8", berg2: "#9aa8d8", schnee: "#f4f6ff", eis: "#c8e4f8", eis2: "#9ec8ec", tanne: "#3a6e5e",
      schloss: "#ece6f6", dach: "#8a78c8", fenster: "#8a78c8", huegel: "#7ab47a", wolke: "#f2f4ff",
      fels: "#9a7a6a", ebene: "#7ac46a", stamm: "#7a5236", krone: "#4e9a4e", wasser: "#4a90d8", fall: "#e8f6ff",
      sand: "#ecc88a", sand2: "#dcb070", mesa: "#c87a4e", kaktus: "#4a9a5a", vulkan: "#8a6a8a", lava: "#ff6a3a",
      rauch: "#8a7a92", wiese: "#9ad47a", wiese2: "#86c468", lila: "#8a74a8", hoehle: "#3a2a4a",
    };
  wolke(ctx, 38, 9, f.wolke);
  wolke(ctx, 122, 7, f.wolke);

  // Vulkan rechts hinten
  kreis(ctx, 148, 15, 4, f.rauch);
  kreis(ctx, 153, 9, 5, f.rauch);
  kreis(ctx, 157, 3, 6, f.rauch);
  for (let y = 20; y < 47; y++) {
    const l = Math.round(143 - (y - 20) * 0.95);
    const r = Math.round(150 + (y - 20) * 0.6);
    rechteck(ctx, l, y, r - l, 1, y === 20 ? f.lava : f.vulkan);
  }
  ctx.fillStyle = f.lava;
  for (let y = 21; y < 36; y++) ctx.fillRect(145 + (y % 4 === 0 ? -1 : 0) - Math.floor((y - 21) / 5), y, 1, 1);

  // Schneeberge links
  berg(ctx, 15, 7, 47, 22, f.berg, f.schnee);
  berg(ctx, 33, 13, 47, 17, f.berg, f.schnee);
  berg(ctx, 47, 25, 47, 12, f.berg2, f.schnee);

  // Schloss auf dem Hügel
  for (let y = 34; y < 49; y++) {
    const b = Math.round(Math.sqrt(Math.max(0, 1 - ((y - 41) / 8) ** 2)) * 23);
    rechteck(ctx, 86 - b, y, 2 * b, 1, f.huegel);
  }
  rechteck(ctx, 80, 26, 12, 11, f.schloss);
  rechteck(ctx, 77, 30, 3, 8, f.schloss);
  rechteck(ctx, 92, 30, 3, 8, f.schloss);
  rechteck(ctx, 84, 19, 4, 9, f.schloss);
  ctx.fillStyle = f.dach;
  for (let j = 0; j < 5; j++) ctx.fillRect(86 - Math.floor(j / 2), 14 + j, 2 * Math.floor(j / 2) + 1, 1);
  for (const x0 of [78, 93]) for (let j = 0; j < 4; j++) ctx.fillRect(x0 - Math.floor(j / 2), 26 + j, 2 * Math.floor(j / 2) + 1, 1);
  ctx.fillStyle = f.fenster;
  for (const [x, y] of [[85, 22], [82, 30], [89, 30], [78, 33], [93, 33]]) ctx.fillRect(x, y, 1, 2);
  wolke(ctx, 64, 41, f.wolke);
  wolke(ctx, 101, 42, f.wolke);

  // Wüste rechts mit Felsnadeln, Bogen, Kakteen
  for (let x = 98; x < PB; x++) {
    const oben = Math.round(46 + Math.sin(x / 9) * 1.5);
    rechteck(ctx, x, oben, 1, 64 - oben, f.sand);
    rechteck(ctx, x, 56, 1, 8, f.sand2);
  }
  rechteck(ctx, 118, 33, 6, 14, f.mesa);
  rechteck(ctx, 125, 38, 4, 9, f.mesa);
  for (let x = 137; x <= 151; x++) {
    const d = Math.abs(x - 144);
    rechteck(ctx, x, 44 + Math.round(d * d * 0.06), 1, 2, f.mesa);
  }
  rechteck(ctx, 137, 45, 2, 7, f.mesa);
  rechteck(ctx, 150, 45, 2, 7, f.mesa);
  for (const [x, y] of [[114, 56], [154, 60]]) {
    rechteck(ctx, x, y - 6, 1, 6, f.kaktus);
    rechteck(ctx, x - 1, y - 4, 1, 2, f.kaktus);
    rechteck(ctx, x + 1, y - 5, 1, 2, f.kaktus);
  }

  // Gletscher links mit Tannen
  rechteck(ctx, 0, 44, 40, 22, f.eis);
  ctx.fillStyle = f.eis2;
  for (const x of [6, 13, 20, 27, 34]) ctx.fillRect(x, 47, 1, 18);
  rechteck(ctx, 0, 44, 40, 2, f.schnee);
  tanne(ctx, 9, 44, f.tanne);
  tanne(ctx, 17, 45, f.tanne);
  tanne(ctx, 30, 45, f.tanne);

  // Hochebene mit Bäumen und Wasserfall
  for (let x = 42; x < 98; x++) {
    const oben = Math.round(48 - Math.sin((x - 42) / 56 * Math.PI) * 2);
    rechteck(ctx, x, oben, 1, 61 - oben, f.fels);
    rechteck(ctx, x, oben, 1, 2, f.ebene);
  }
  for (const [x, y, r] of [[52, 41, 4], [64, 39, 5], [76, 41, 4]]) {
    rechteck(ctx, x, y + r - 1, 1, 6, f.stamm);
    kreis(ctx, x, y, r, f.krone);
  }
  rechteck(ctx, 88, 48, 5, 17, f.fall);
  // Wasserfall: senkrechte Streifen
  rechteck(ctx, 89, 49, 1, 15, f.wasser);
  rechteck(ctx, 91, 51, 1, 13, f.wasser);

  // Wiese, Seen
  flaeche(ctx, PB, PH, x => 60 + Math.sin(x / 25) * 1, f.wiese);
  for (let y = 61; y < 68; y++) {
    const b = Math.round(Math.sqrt(Math.max(0, 1 - ((y - 64) / 3.5) ** 2)) * 19);
    rechteck(ctx, 90 - b, y, 2 * b, 1, f.wasser);
  }
  for (let y = 64; y < 72; y++) rechteck(ctx, 0, y, Math.round(32 - (y - 64) * 1.8), 1, f.wasser);
  flaeche(ctx, PB, PH, x => 76 + Math.sin(x / 17 + 2), f.wiese2);

  // lila Felsen mit Höhle rechts vorne
  for (let x = 126; x < PB; x++) {
    const oben = Math.round(65 + Math.max(0, 140 - x) * 1.4 - Math.min(0, 140 - x) * 0.1);
    rechteck(ctx, x, oben, 1, PH - oben, f.lila);
  }
  for (let y = 70; y < 78; y++) {
    const b = Math.round(Math.sqrt(Math.max(0, 1 - ((y - 77) / 7) ** 2)) * 7);
    rechteck(ctx, 147 - b, y, 2 * b, 1, f.hoehle);
  }
}

function vordergrund(ctx: CanvasRenderingContext2D, nacht: boolean) {
  kristall(ctx, 148, 90, 12, nacht ? "#c08aff" : "#b48af0");
  kristall(ctx, 138, 91, 7, nacht ? "#c08aff" : "#c8a0f8");
  ctx.fillStyle = nacht ? "#2a4a3a" : "#5a9a4a";
  for (const x0 of [5, 68]) {
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(x0 - i, 89 - Math.round(i * 0.8), 1, 1);
      ctx.fillRect(x0 + i, 89 - Math.round(i * 0.8), 1, 1);
      ctx.fillRect(x0, 89 - i, 1, 1);
    }
  }
}

export const FANTASIE_PIXEL: PixelSzene = {
  palette: PAL,
  himmel: { tag: ["#7ab4ec", "#d4e8fb"], nacht: ["#0e1638", "#2e2a5e"] },
  bogen: { rand: 43, scheitel: 11 },
  hintergrund,
  vordergrund,
  wolke: "#7a7090",
  tiere: {
    irrlicht: [
      "..I..",
      ".IiI.",
      "IkikI",
      "IiiiI",
      ".IiI.",
      "..I..",
    ],
    fee: [
      "c..FFF..c",
      "cc.fkf.cc",
      "ccc.f.ccc",
      ".c.ggg.c.",
      "...ggg...",
      "..ggggg..",
      "..g...g..",
    ],
    pilzwichtel: [
      "..rrrr..",
      ".rwrrrw.",
      "rrrrwrrr",
      "..RRRR..",
      "..kRRk..",
      "..RRRR..",
      "...RR...",
      "..k..k..",
    ],
    mondhase: [
      "......Wp.",
      "......Wp.",
      ".....WWWW",
      ".....WkWW",
      "..WWWWWW.",
      "wwwwwwww.",
      ".wwwwwwW.",
      ".WW....W.",
    ],
    kristallschnecke: [
      "...cc.....",
      "..cccc..gk",
      ".cIcccc.g.",
      ".ccccIc.g.",
      "gggggggggg",
    ],
    einhorn: [
      "............y...",
      "...........yy...",
      "...........WWW..",
      "..........PWkWW.",
      ".........PPWWWWp",
      ".........PWW....",
      "........PWWW....",
      ".PwwwwwwwwWW....",
      "PPwwwwwwwwww....",
      "P.wwwwwwwwww....",
      "...W.w....W.w...",
      "...W.w....W.w...",
      "...W.w....W.w...",
      "...P.P....P.P...",
    ],
    greif: [
      ".hh.......wwww..",
      "hhhh.....wwkwyy.",
      ".hhhh...wwwww...",
      "..hhhh..www.....",
      "...HHHHHHHHH....",
      "HHHHHHHHHHHH....",
      "H.HHHHHHHHHH....",
      "...H.H....y.y...",
      "...H.H....y.y...",
      "...h.h....y.y...",
    ],
    wolpertinger: [
      ".....h.h..",
      "......hh..",
      ".....HHHH.",
      "P...HHkHyy",
      "PP.HHHHH..",
      ".HHHHHHH..",
      "HHHHHHH...",
      ".y....y...",
    ],
    phoenix: [
      "......y.......",
      ".....yoy......",
      "oo...oko....oo",
      ".ooo.ooo..ooo.",
      "..oooOOOooo...",
      "....OOOO......",
      "...O.OO.O.....",
      "..O..O...O....",
    ],
    kobold: [
      "...r....",
      "...rr...",
      "..rrrr..",
      ".grrrrg.",
      "..gkgk..",
      "..gggg..",
      "..hhhh..",
      "..hhhh..",
      "..k..k..",
    ],
    feendrache: [
      "..cc.cc...",
      "...ccc....",
      "P..PPPPkPy",
      ".PPPPPPP.y",
      "....P.P...",
    ],
    laternenfrosch: [
      ".g..g.",
      "gkggkg",
      "ggyygg",
      "g.yy.g",
    ],
    wolkenschaf: [
      "..ww.ww...",
      ".wwwwwwwkk",
      "wwwwwwwkwk",
      "wwwwwwwwkk",
      ".wwwwwww..",
      "..k...k...",
    ],
    moosling: [
      ".g....g.",
      "..dddd..",
      ".dgdddg.",
      "ddwkdwkd",
      "dgdddddd",
      "dddgdddg",
    ],
    elwedritsche: [
      "......R.R.",
      ".......RR.",
      "......hhh.",
      "H.....hkhoo",
      "HHhhhhhhh..",
      ".HhHHhhh...",
      "..hhhhhh...",
      "...o..o....",
    ],
    basilisk: [
      "..........yyy",
      "..........ddd",
      ".r.r.r...ddyd",
      "ddddddd.dddd.",
      "DdddddddddD..",
      "D..D....D....",
    ],
    gartenschildkroete: [
      ".....dd.......",
      "....dddd......",
      ".....h........",
      "..ggrggrgg....",
      ".hhHhhHhhhh...",
      "hhHhhHhhHhhgg.",
      "hhhhhhhhhhhgkg",
      ".g..g....g.g..",
    ],
    sternenhirsch: [
      "..........c.c.c.",
      "...........c.c..",
      "...........c.c..",
      "...........PPP..",
      "...........PyPPk",
      "..........PPPP..",
      ".........PPP....",
      "........PPPP....",
      ".PPyPPPPPPP.....",
      "PPPPPyPPPyP.....",
      ".PPyPPPPPP......",
      "..PPPPPPPPP.....",
      "..P.P....P.P....",
      "..P.P....P.P....",
      "..P.P....P.P....",
      "..k.k....k.k....",
    ],
    himmelswal: [
      ".........w.w......",
      "..........w.......",
      "......IIIIIII.....",
      "c...IIIIIIIIIII...",
      "cc.IIIIIIIIIIkII..",
      ".ccIIIIIIIIIIIIII.",
      "cc.IIIwwwwwwwwwI..",
      "c....wwcwwwwww....",
      "......cc..........",
    ],
    drache: [
      ".D......D...........",
      ".DD....DDD..........",
      "..DDD.DDDDD....yy...",
      "...DDDDDDDD...dddd..",
      "....DDDDDD...ddkddd.",
      ".....ddddddddddd....",
      "...ddddddddddd......",
      "..dddddddddddd......",
      ".ddddyyyyyyddd......",
      "dd..dd....dd.dd.....",
      "d...dd....dd.dd.....",
      "d...DD....DD.DD.....",
    ],
  },
};
