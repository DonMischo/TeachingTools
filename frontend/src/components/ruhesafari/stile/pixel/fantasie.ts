/**
 * Fantasie im Pixel-Stil: feinere Bühne (480 × 270). Die Landschaft ist eine Pixel-Art-
 * Fassung des Blender-Renders (48 Farben, harte Kanten); Fabelwesen als Sprites, 3-fach.
 */
import type { PixelSzene } from "./typen";
import type { AnimFigur } from "./animiert";
import WOLPERTINGER from "@/lib/pixel/wolpertinger.json";

const PAL = {
  w: "#ffffff", W: "#e4e0ea", k: "#222222", i: "#ecfdff", I: "#9fe6ff", f: "#ffe0c8", F: "#f2b84a",
  g: "#7ad08a", r: "#e2585e", R: "#f2ead8", p: "#f7a1b0", P: "#c8a0f0", y: "#f2d45a", c: "#a8e0ff",
  h: "#a8845a", H: "#d9a84a", o: "#ff7a3a", O: "#e2582a", d: "#4ab07a", D: "#2a7a52",
};

export const FANTASIE_PIXEL: PixelSzene = {
  palette: PAL,
  himmel: { tag: ["#7ab4ec", "#d4e8fb"], nacht: ["#0e1638", "#2e2a5e"] },
  bogen: { rand: 43, scheitel: 11 },
  // feinere Pixelbühne: 480 × 270; Landschaft ist die Pixel-Art-Fassung des Blender-Renders
  // (scripts/ruhesafari/pixel_hintergrund.py, Breite 480, 48 Farben)
  aufloesung: 3,
  // aus einem Tilesheet aufbereitet (scripts/ruhesafari/sprite_aufbereiten.py): sitzen, hüpfen, fliegen, ruhen
  animiert: { wolpertinger: WOLPERTINGER as AnimFigur },
  // Fabelwesen aus dem Pixel-Studio (lib/pixel/kreaturen): Tier-id → Bogen; der Kobold ist ein Heinzelmännchen
  boegen: { irrlicht: "irrlicht", fee: "fee", mondhase: "mondhase", einhorn: "einhorn", phoenix: "phoenix", basilisk: "basilisk", drache: "drache", kobold: "heinzelmaennchen" },
  bild: { tag: "/ruhesafari/fantasie-pixel-tag.png", nacht: "/ruhesafari/fantasie-pixel-nacht.png" },
  wolke: "#7a7090",
  tiere: {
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
    kristallschnecke: [
      "...cc.....",
      "..cccc..gk",
      ".cIcccc.g.",
      ".ccccIc.g.",
      "gggggggggg",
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
  },
};
