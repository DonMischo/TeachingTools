/** Fantasie im Pixel-Stil: eigene Sprites, Riesenpilze, Kristalle, schwebende Inseln. */
import type { PixelSzene } from "./typen";
import { PB, PH } from "./typen";
import { flaeche, rechteck } from "./werkzeug";

const PAL = {
  w: "#ffffff", W: "#e4e0ea", k: "#222222", i: "#ecfdff", I: "#9fe6ff", f: "#ffe0c8", F: "#f2b84a",
  g: "#7ad08a", r: "#e2585e", R: "#f2ead8", p: "#f7a1b0", P: "#c8a0f0", y: "#f2d45a", c: "#a8e0ff",
  h: "#a8845a", H: "#d9a84a", o: "#ff7a3a", O: "#e2582a", d: "#4ab07a", D: "#2a7a52",
};

function pilz(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, b: number, stiel: string, hut: string, punkt: string) {
  rechteck(ctx, x - 1, y - h, 3, h, stiel);
  for (let j = 0; j < 4; j++) rechteck(ctx, x - b + j, y - h - j, 2 * (b - j) + 1, 1, hut);
  ctx.fillStyle = punkt;
  ctx.fillRect(x - b + 2, y - h - 1, 1, 1);
  ctx.fillRect(x + 1, y - h - 2, 1, 1);
  ctx.fillRect(x + b - 3, y - h - 1, 1, 1);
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

function insel(ctx: CanvasRenderingContext2D, x: number, y: number, b: number, f: { insel: string; gras: string }) {
  rechteck(ctx, x - b, y, 2 * b, 1, f.gras);
  for (let j = 1; j < b / 2; j++) rechteck(ctx, x - b + j * 2, y + j, 2 * (b - j * 2), 1, f.insel);
}

function hintergrund(ctx: CanvasRenderingContext2D, nacht: boolean) {
  const f = nacht
    ? { berg: "#3a2a5a", wiese: "#2e3a4a", wiese2: "#263040", insel: "#4a3a5a", gras: "#2e4a4a", stiel: "#9a92b0" }
    : { berg: "#c8b0e0", wiese: "#9ad48a", wiese2: "#86c47a", insel: "#a8846a", gras: "#7ac46a", stiel: "#f2ead8" };
  if (!nacht) {
    // Regenbogen im Schachbrett
    ["#ff6b6b", "#ffb347", "#ffe066", "#7ad97a", "#6bb7ff", "#a78bfa"].forEach((c, n) => {
      ctx.fillStyle = c;
      for (let x = 18; x < 142; x++) {
        const t = (x - 80) / 62;
        const y = Math.round(54 - Math.sqrt(Math.max(0, 1 - t * t)) * 44 + n);
        if ((x + n) % 2 === 0) ctx.fillRect(x, y, 1, 1);
      }
    });
  }
  insel(ctx, 30, 22, 10, f);
  insel(ctx, 124, 16, 8, f);
  flaeche(ctx, PB, PH, x => 52 + Math.sin(x / 11) * 3, f.berg);
  flaeche(ctx, PB, PH, x => 61 + Math.sin(x / 20), f.wiese);
  flaeche(ctx, PB, PH, x => 77 + Math.sin(x / 17 + 2), f.wiese2);
  kristall(ctx, 96, 66, 9, nacht ? "#7ad0ff" : "#9ad8ff");
  kristall(ctx, 46, 68, 6, nacht ? "#e08aff" : "#e0a8ff");
  pilz(ctx, 16, 74, 10, 9, f.stiel, nacht ? "#9a3a6a" : "#e2585e", nacht ? "#ffe9a8" : "#ffffff");
  pilz(ctx, 142, 72, 8, 7, f.stiel, nacht ? "#5a4aa0" : "#a07ae0", nacht ? "#c8f0ff" : "#ffffff");
  pilz(ctx, 70, 65, 4, 4, f.stiel, nacht ? "#9a3a6a" : "#f08a5a", "#ffffff");
  ctx.fillStyle = nacht ? "#c8a8f0" : "#ffffff";
  for (const [x, y] of [[38, 84], [56, 87], [88, 84], [106, 88], [124, 84], [64, 80]]) ctx.fillRect(x, y, 1, 1);
}

function vordergrund(ctx: CanvasRenderingContext2D, nacht: boolean) {
  kristall(ctx, 5, 91, 8, nacht ? "#7ad0ff" : "#9ad8ff");
  pilz(ctx, 155, 91, 4, 4, nacht ? "#9a92b0" : "#f2ead8", nacht ? "#9a3a6a" : "#e2585e", "#ffffff");
}

export const FANTASIE_PIXEL: PixelSzene = {
  palette: PAL,
  himmel: { tag: ["#b8c8f8", "#fbe4f2"], nacht: ["#120a30", "#3a2060"] },
  bogen: { rand: 52, scheitel: 12 },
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
