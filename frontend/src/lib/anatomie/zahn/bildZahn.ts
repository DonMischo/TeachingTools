/** Die Zähne im Längsschnitt zum Blatt »Zahn«: Backenzahn (mit den Stufen eines Lochs und der Füllung) und Schneidezahn. */
import { band, flaeche, glatt, klemme, Maler, setze, straehnen, T, zellen, Z } from "../auge/formen";
import type { Rampenname } from "../stil";
import type { PixelBild } from "../typen";

/** 0 gesund, 1 weißer Fleck, 2 Loch im Schmelz, 3 Loch im Zahnbein, 4 Zahnmark entzündet */
export type Stufe = 0 | 1 | 2 | 3 | 4 | "fuellung";

type Plan = {
  breite: number;
  /** Verschiebung des Ausschnitts in Bildpunkten */
  ab: [number, number];
  /** Umriss des ganzen Zahns, Grenze Schmelz/Zahnbein (nur Krone), Markhöhle, Wurzelkanäle [x, y, halbe Breite] */
  zahn: number[][]; dentin: number[][]; mark: number[][]; kanaele: number[][][];
  /** unter dieser Höhe liegt Zement statt Schmelz */
  hals: number;
  /** Mitte, von der die Schmelzprismen und Kanälchen der Krone ausgehen */
  mitte: [number, number];
  knochen: number[][]; fleisch: number[][][]; nachbarn: { zahn: number[][]; dentin: number[][]; mark: number[][] }[];
  /** Kieferkanal: längs (Band) oder quer (Kreis); Äste zu den Wurzelspitzen */
  kanal: "laengs" | "quer"; aeste: number[][][];
};

const BACKE: Plan = {
  breite: 260, ab: [0, -18], hals: 134, mitte: [130, 140],
  zahn: [[70, 134], [60, 110], [57, 82], [63, 54], [76, 36], [92, 28], [108, 36], [122, 48], [130, 50], [138, 46], [152, 34], [166, 30], [184, 40], [196, 58], [203, 84], [200, 112], [190, 134],
    [189, 162], [192, 190], [190, 222], [184, 250], [176, 262], [168, 254], [163, 228], [158, 202], [147, 180], [131, 168], [115, 180], [104, 204], [98, 232], [91, 256], [82, 264], [74, 254], [69, 222], [68, 190], [72, 162]],
  dentin: [[70, 134], [72, 112], [77, 86], [84, 68], [94, 60], [108, 68], [122, 76], [130, 77], [140, 74], [153, 64], [165, 60], [176, 68], [184, 86], [187, 112], [190, 134], [194, 270], [66, 270]],
  mark: [[92, 90], [100, 96], [110, 112], [130, 115], [150, 112], [162, 94], [168, 96], [163, 122], [166, 140], [172, 160], [160, 164], [148, 154], [130, 147], [112, 154], [100, 164], [90, 160], [96, 140], [98, 120]],
  kanaele: [[[97, 152, 9], [87, 178, 6], [83, 208, 4.5], [82, 236, 3.2], [82, 268, 2]], [[163, 152, 9], [174, 178, 6], [178, 208, 4.5], [177, 236, 3.2], [176, 266, 2]]],
  knochen: [[-9, 147], [30, 156], [52, 141], [68, 146], [100, 160], [131, 154], [160, 160], [192, 146], [210, 140], [232, 155], [270, 146], [270, 345], [-9, 345]],
  fleisch: [
    [[-9, 130], [20, 138], [34, 134], [46, 114], [56, 108], [62, 124], [72, 133], [76, 146], [62, 152], [50, 150], [30, 166], [-9, 158]],
    [[269, 130], [240, 137], [226, 132], [214, 112], [206, 108], [198, 124], [188, 133], [184, 146], [198, 152], [212, 148], [232, 165], [269, 156]],
  ],
  nachbarn: [
    { zahn: [[-20, 46], [4, 32], [22, 42], [38, 36], [48, 58], [50, 90], [40, 132], [36, 180], [28, 232], [18, 246], [8, 230], [2, 180], [-20, 134]],
      dentin: [[-20, 66], [6, 56], [22, 64], [36, 58], [40, 90], [40, 134], [44, 260], [-20, 260]], mark: [[4, 92, 3], [12, 120, 9], [18, 150, 7], [20, 190, 3.5], [18, 236, 1.5]] },
    { zahn: [[280, 44], [252, 30], [236, 42], [220, 38], [212, 60], [210, 92], [218, 132], [222, 182], [230, 232], [242, 248], [252, 230], [258, 182], [280, 134]],
      dentin: [[280, 66], [252, 54], [236, 64], [224, 60], [220, 92], [220, 134], [216, 260], [280, 260]], mark: [[256, 92, 3], [248, 120, 9], [242, 150, 7], [240, 190, 3.5], [242, 236, 1.5]] },
  ],
  kanal: "laengs",
  aeste: [[[72, 0], [80, 276], [82, 264]], [[164, 0], [174, 276], [176, 262]]],
};

const SCHNEIDE: Plan = {
  breite: 180, ab: [-12, -6], hals: 138, mitte: [104, 140],
  zahn: [[72, 138], [64, 116], [65, 84], [75, 52], [89, 30], [97, 22], [103, 28], [107, 52], [108, 78], [113, 98], [126, 116], [134, 128], [128, 140],
    [125, 170], [120, 210], [112, 244], [103, 264], [95, 258], [86, 228], [78, 190], [73, 160]],
  dentin: [[72, 138], [74, 112], [78, 86], [86, 60], [96, 46], [100, 62], [101, 82], [108, 104], [121, 121], [128, 140], [132, 280], [66, 280]],
  mark: [[97, 68], [101, 90], [108, 112], [113, 136], [111, 156], [93, 156], [90, 134], [93, 106]],
  kanaele: [[[102, 148, 9], [101, 186, 6], [101, 222, 3.6], [101, 268, 2]]],
  knochen: [[46, 146], [73, 148], [100, 158], [127, 146], [150, 156], [164, 190], [170, 250], [166, 292], [140, 314], [96, 318], [52, 310], [30, 286], [30, 240], [46, 190]],
  fleisch: [
    [[73, 134], [66, 130], [50, 142], [38, 180], [26, 232], [15, 290], [12, 334], [30, 334], [34, 290], [47, 214], [62, 164], [78, 148]],
    [[128, 134], [138, 130], [154, 148], [170, 184], [188, 248], [192, 292], [194, 334], [176, 334], [170, 280], [154, 208], [138, 164], [124, 148]],
  ],
  nachbarn: [],
  kanal: "quer",
  aeste: [[[100, 0], [100, 276], [102, 264]]],
};

/** Die Höhlen der Stufen 2 bis 4 im Backenzahn: unter dem Schmelz breiter als an der Öffnung. */
const HOEHLEN: Record<2 | 3 | 4, number[][]> = {
  2: [[120, 40], [141, 40], [138, 58], [131, 68], [124, 59]],
  3: [[121, 40], [141, 40], [137, 66], [153, 80], [151, 93], [133, 98], [112, 92], [108, 79], [124, 66]],
  4: [[115, 36], [146, 36], [143, 64], [164, 78], [163, 96], [146, 106], [131, 117], [116, 108], [98, 96], [97, 82], [119, 60]],
};

export const zeichneBackenzahn = (stufe: Stufe = 0) => zeichne(BACKE, stufe);
export const zeichneSchneidezahn = () => zeichne(SCHNEIDE, 0);

function zeichne(p: Plan, stufe: Stufe): PixelBild {
  const zahn = flaeche(p.zahn), dentin = flaeche(p.dentin), mark = flaeche(p.mark);
  const rand = band([...p.zahn, p.zahn[0]].map(([x, y]) => [x, y, 17]));
  const kanaele = p.kanaele.map(k => band(k));
  const knochen = flaeche(p.knochen), fleisch = p.fleisch.map(f => flaeche(f));
  const nachbarn = p.nachbarn.map(n => ({ zahn: flaeche(n.zahn), dentin: flaeche(n.dentin), mark: band(n.mark) }));
  const nummer = stufe === "fuellung" ? 3 : stufe;
  const form = nummer >= 2 ? HOEHLEN[nummer as 2 | 3 | 4] : null;
  const hoehle = form && flaeche(form), saum = form && band([...form, form[0]].map(([x, y]) => [x, y, 7]));
  const fleck = flaeche([[117, 52], [130, 53], [143, 49], [141, 64], [131, 74], [121, 66]]);

  // Gefäße und Nerv: unten im Kieferkanal und als feine Äste bis in die Wurzelspitzen
  const rohre: { id: string; stoff: Rampenname; f: (x: number, y: number) => boolean }[] = [];
  const bahnen = [["nervus-alveolaris-inferior", "nerv", -10, -2.6], ["arteria-alveolaris-inferior", "arterie", 1, 0], ["vena-alveolaris-inferior", "vene", 11, 2.6]] as const;
  for (const [id, stoff, dy, dx] of bahnen) {
    rohre.push(p.kanal === "laengs"
      ? { id, stoff, f: band([[-9, 294 + dy, 5], [70, 290 + dy, 5], [140, 296 + dy, 5], [210, 291 + dy, 5], [270, 294 + dy, 5]]) }
      : { id, stoff, f: band([[100 + dx * 3.4 - 0.2, 290 + (dx ? 4 : -5), 6], [100 + dx * 3.4, 290 + (dx ? 4 : -5), 6]], false) });
    for (const a of p.aeste) rohre.push({ id, stoff, f: band(a.map(([x, y], i) => [x + dx * (i < 2 ? 1 : 0.5), i ? y : p.kanal === "laengs" ? 290 + dy : dx ? 294 : 285, i ? 1.3 : 1.7])) });
  }
  const kanalHof = p.kanal === "laengs"
    ? band([[-9, 294, 19], [70, 291, 19], [140, 296, 19], [210, 292, 19], [270, 294, 19]])
    : band([[99.8, 290, 20], [100.2, 290, 20]], false);

  // Im Zahn: Nerv, Schlagader und Vene als dünne Fäden durch Kanal und Markhöhle
  const faeden = p.kanaele.flatMap(k => ([["nerv", -2.2], ["arterie", 0], ["vene", 2.2]] as const).map(([stoff, dx]) => ({
    stoff, punkte: glatt([...k].reverse().map(([x, y, w]) => [x + dx * Math.min(1, w / 4), y]).concat([[p.mitte[0] + (k[0][0] - p.mitte[0]) * 0.45 + dx * 2.5, p.mitte[1] - 14 + dx], [p.mitte[0] + (k[0][0] - p.mitte[0]) * 0.8 + dx * 2, p.mitte[1] - 38 + Math.abs(dx) * 2]])),
  })));

  const m = new Maler(p.breite, 320, 1, ...p.ab);
  /** Schmelz: Prismen strahlen nach außen, dazu feine Wachstumslinien */
  const schmelz = (x: number, y: number, tief: number, licht: number) => {
    const w = Math.atan2(y - p.mitte[1], x - p.mitte[0]), r = Math.hypot(x - p.mitte[0], y - p.mitte[1]);
    const prisma = straehnen(r, w * 75, 1.6, 14, 3);
    const linie = (r + 5 * Math.sin(w * 3)) % 9 < 1 ? -0.1 : 0;
    return setze("enamelum", "lederhaut", 0.66 + licht + 0.3 * prisma + linie - (tief < 2.5 ? 0.2 : 0), 3);
  };
  /** Zahnbein: feine, leicht geschwungene Kanälchen von der Markhöhle nach außen */
  const zahnbein = (x: number, y: number, licht: number) => {
    let lage: number;
    if (y < p.hals + 14) lage = Math.atan2(y - p.mitte[1], x - p.mitte[0]) * 17 + Math.sin(Math.hypot(x - p.mitte[0], y - p.mitte[1]) / 7) * 0.45;
    else lage = (y + 2.5 * Math.sin(x / 7)) / 5;
    const rohr = lage - Math.floor(lage) < 0.24 ? -0.19 : 0;
    return setze("dentinum", "blase", 0.63 + licht + rohr + 0.1 * straehnen(x + y, x - y, 3, 9, 8), 3);
  };

  m.male((x, y) => {
    // Licht von oben links über die ganze Schnittfläche
    const licht = 0.16 * klemme((p.mitte[0] - x) / 90 + (150 - y) / 260, -1, 1);
    if (zahn(x, y)) {
      const tief = T.rand;
      if (hoehle?.(x, y)) {
        if (stufe !== "fuellung") return false;
        zellen(x, y, 4);
        return setze("fuellung", "knorpel", 0.55 + licht + 0.3 * (Z.h - 0.5) + (Z.d1 < 1 ? 0.25 : 0) - (T.rand < 2 ? 0.2 : 0), 4);
      }
      const braun = stufe !== "fuellung" && saum?.(x, y) ? 1 - Math.abs(T.quer) / 7 : 0;
      const krone = y < p.hals && !dentin(x, y);
      const innen = T.rand;
      if (mark(x, y)) {
        const wund = stufe === 4 ? klemme(1.2 - Math.hypot(x - 128, y - 112) / 38) : 0;
        zellen(x, y, 4.5);
        const h = 0.62 - (T.rand < 2 ? 0.28 : 0) + 0.2 * (Z.h - 0.5) + (Z.d1 < 1 ? -0.2 : 0);
        return wund > 0.15 + 0.5 * Z.h * (1 - wund) ? setze("pulpa-dentis", "ziliar", h - 0.08, 3) : setze("pulpa-dentis", "bindehaut", h, 3);
      }
      for (const k of kanaele) if (k(x, y)) {
        const wand = Math.abs(T.v) > 0.72 && y > 158;
        return setze("canalis-radicis-dentis", wand ? "zunge" : "bindehaut", (wand ? 0.3 : 0.62) - 0.12 * T.v, 3);
      }
      if (y >= p.hals - 2 && tief < 4.5 + (y - p.hals) / 40) return setze("cementum", "darm", 0.34 + licht + 0.3 * straehnen(y, x, 2, 4, 5), 3);
      if (krone) {
        if (stufe === 1 && fleck(x, y) && tief > 2.5) return setze("enamelum", "mark", 0.96 - (T.rand < 2 ? 0.18 : 0) - 0.14 * straehnen(x, y, 2, 3, 12), 3);
        if (braun > 0.25) return setze("enamelum", "speicheldruese", 0.38 - 0.3 * braun + 0.2 * straehnen(x, y, 2, 3, 2), 3);
        return schmelz(x, y, innen, licht);
      }
      if (braun > 0.2) return setze("dentinum", "speicheldruese", 0.5 - 0.4 * braun + 0.25 * straehnen(x, y, 2, 3, 4), 3);
      return zahnbein(x, y, licht);
    }
    for (const n of nachbarn) if (n.zahn(x, y)) {
      const tief = T.rand;
      if (y < p.hals && !n.dentin(x, y)) return setze("enamelum", "lederhaut", 0.52 + 0.28 * straehnen(y, x, 1.6, 12, 6) - (tief < 2.5 ? 0.15 : 0), 3);
      if (y >= p.hals - 2 && tief < 4.5) return setze("cementum", "darm", 0.3, 3);
      if (n.mark(x, y)) return setze("pulpa-dentis", "bindehaut", 0.52 - 0.14 * T.v, 3);
      const lage = (y + 3 * Math.sin(x / 6) + x * 0.35) / 6;
      return setze("dentinum", "blase", 0.5 + 0.14 * straehnen(x + y, x - y, 3, 9, 8) - (lage - Math.floor(lage) < 0.2 ? 0.1 : 0), 3);
    }
    for (const r of rohre) if (r.f(x, y)) return setze(r.id, r.stoff, 0.62 - 0.34 * T.v * (T.ny + T.nx > 0 ? 1 : -1) - 0.2 * T.v * T.v, 5);
    for (const f of fleisch) if (f(x, y)) {
      const rd = T.rand, nx = T.nx, ny = T.ny;
      zellen(x, y, 4);
      const haut = rd < 4 ? 0.16 : 0;
      return setze("gingiva", "zunge", 0.46 + haut - 0.3 * klemme(1 - rd / 9) * (nx * 0.5 + ny * 0.6) + 0.22 * (Z.h - 0.5) + (Z.d1 < 0.9 ? 0.16 : 0), 4);
    }
    if (!knochen(x, y)) return false;
    const aussen = T.rand;
    // am Zahn entlang: Wurzelhaut mit Fasern, dann die dichte Wand des Zahnfachs
    let nah = rand(x, y) ? Math.abs(T.quer) : 99;
    const nx = T.nx, ny = T.ny, s = T.s;
    for (const n of nachbarn) if (nah > 10 && (n.zahn(x - 7, y) || n.zahn(x + 7, y))) nah = 9;
    if (nah < 6) {
      const faser = (s + 3 * Math.abs(T.quer)) % 4 < 1.6;
      return setze("periodontium", "sehne", faser ? 0.78 : 0.3, 2);
    }
    if (nah < 11) return setze("mandibula", "knochen", 0.74 - 0.14 * (nx + ny) * (nah < 8 ? 1 : -1) + 0.16 * straehnen(s, nah, 2, 6, 9), 2);
    if (kanalHof(x, y)) {
      if (Math.abs(T.v) < 0.76) return setze("mandibula", "knochen", 0.12 + 0.1 * straehnen(x, y, 2, 7, 4), 1);
      return setze("mandibula", "knochen", 0.78 - 0.14 * T.v * (T.ny > 0 ? 1 : -1), 2);
    }
    if (aussen < 8) return setze("mandibula", "knochen", 0.66 + 0.2 * straehnen(x + y, x - y, 2, 7, 11) - (aussen < 2 ? 0.2 : 0), 2);
    zellen(x + 2 * Math.sin(y / 7), y + 2 * Math.sin(x / 9), 11);
    if (Z.d2 - Z.d1 > 3.4) return setze("mandibula", "knochen", 0.14 + 0.22 * klemme((Z.dx + Z.dy) / 8 + 0.5), 1);
    return setze("mandibula", "knochen", 0.68 + 0.2 * straehnen(x, y, 2, 4, 13) + (Z.d2 - Z.d1 > 2 ? 0.16 : 0), 2);
  });
  for (const f of faeden) m.faerbeLinie(f.punkte, f.stoff, f.stoff === "nerv" ? 0.75 : 0.6, "canalis-radicis-dentis");
  for (const f of faeden) m.faerbeLinie(f.punkte, f.stoff, f.stoff === "nerv" ? 0.75 : 0.6, "pulpa-dentis");
  return m.fertig(["pulpa-dentis", "canalis-radicis-dentis"], ["periodontium"]);
}
