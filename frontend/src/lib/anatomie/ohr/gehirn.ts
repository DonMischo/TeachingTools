/**
 * Die Hörbahn auf einem Frontalschnitt durch Gehirn und Hirnstamm, von vorn gesehen:
 * Die rechte Seite des Menschen liegt links im Bild. Alle Maße in Bildpunkten, gespiegelt um x = 160.
 */
import { band, flaeche, klemme, licht, Maler, setze, straehnen, T, zellen, Z } from "../auge/formen";
import type { Rampenname } from "../stil";
import type { PixelBild } from "../typen";

type Weg = [number, number][];
const spiegel = (w: Weg): Weg => w.map(([x, y]) => [320 - x, y]);

// Hauptweg: Kern derselben Seite, dann über die Mitte; Nebenweg: bleibt auf der Seite des Ohrs
const HAUPT: Weg = [[22, 213], [62, 216], [112, 209], [147, 187], [160, 176], [172, 162], [174, 126], [203, 111], [247, 101]];
const NEBEN: Weg = [[22, 213], [62, 216], [112, 209], [147, 187], [148, 162], [146, 126], [117, 111], [73, 101]];

export const HOERBAHN: { name: string; punkte: Weg }[] = [
  { name: "rechtes Ohr, Hauptweg", punkte: HAUPT },
  { name: "rechtes Ohr, Nebenweg", punkte: NEBEN },
  { name: "linkes Ohr, Hauptweg", punkte: spiegel(HAUPT) },
  { name: "linkes Ohr, Nebenweg", punkte: spiegel(NEBEN) },
];

/** Umriss des Großhirns, linke Hälfte. */
const GROSSHIRN = [[161, 14], [144, 7], [120, 5], [96, 8], [72, 14], [52, 27], [38, 44], [29, 64], [27, 84], [36, 95], [27, 106], [28, 124], [37, 140], [54, 151], [76, 154], [96, 148], [108, 134], [116, 122], [134, 116], [161, 114]];
/** Furchen: von der Oberfläche nach innen. */
const FURCHEN: number[][][] = [
  [[159.5, 10], [159.5, 22], [159.5, 33]],
  [[134, 3], [131, 14], [136, 22]],
  [[98, 4], [103, 18], [97, 27], [100, 34]],
  [[62, 17], [72, 28], [70, 38], [78, 45]],
  [[35, 46], [48, 50], [54, 60]],
  [[24, 71], [40, 68], [50, 74], [62, 71]],
  [[22, 118], [36, 117], [46, 124], [58, 122]],
  [[40, 148], [48, 136], [46, 128]],
  [[82, 158], [80, 142], [88, 134]],
];
/** Die tiefe Seitenfurche trennt den Schläfenlappen ab. */
const SEITE = [[24, 93], [42, 95], [60, 91], [80, 93], [97, 88]];

export function zeichneGehirn(): PixelBild {
  const m = new Maler(320, 240, 1, 0, 0);
  const grosshirn = flaeche(GROSSHIRN, false);
  const furchen = FURCHEN.map(f => band(f.map(([x, y]) => [x, y, 9])));
  const seite = band(SEITE.map(([x, y]) => [x, y, 11]));
  const seiteY = (x: number) => {
    let i = 1;
    while (i < SEITE.length - 1 && SEITE[i][0] < x) i++;
    const [x0, y0] = SEITE[i - 1], [x1, y1] = SEITE[i];
    return y0 + (y1 - y0) * klemme((x - x0) / (x1 - x0));
  };

  const kammer = flaeche([[157, 56], [147, 49], [133, 49], [122, 58], [114, 70], [124, 68], [136, 63], [146, 66], [153, 76], [157, 78]]);
  const thalamus = flaeche([[157, 85], [146, 80], [130, 83], [121, 94], [124, 106], [137, 112], [150, 112], [157, 106]]);
  const knie = flaeche([[110, 108], [116, 104], [124, 106], [126, 113], [119, 118], [111, 115]]);
  const mittel = flaeche([[161, 113], [140, 113], [133, 122], [137, 133], [142, 140], [161, 140]], false);
  const huegel = flaeche([[141, 123], [147, 119], [154, 122], [154, 130], [147, 134], [141, 130]]);
  const bruecke = flaeche([[161, 139], [141, 139], [128, 147], [122, 159], [126, 171], [140, 180], [161, 181]], false);
  const olive = flaeche([[142, 159], [148, 155], [154, 159], [153, 167], [146, 169], [141, 165]]);
  const mark = flaeche([[161, 180], [142, 178], [139, 188], [146, 200], [149, 220], [151, 236], [161, 238]], false);
  const kerne = flaeche([[142, 183], [149, 181], [153, 186], [151, 192], [144, 193], [140, 188]]);
  const klein = flaeche([[138, 160], [122, 154], [96, 153], [70, 162], [58, 176], [63, 193], [82, 204], [106, 204], [128, 193], [141, 176]]);
  const nerv = band([[147, 188, 3.5], [133, 201, 4], [112, 209, 4.5], [86, 215, 4.5], [60, 216, 4.5], [30, 214, 4.5]]);

  /** Kern oder Schaltstelle: runder Körper mit körnigen Nervenzellen. */
  const station = (teil: string, stoff: Rampenname, x: number, y: number, licht_: number) => {
    zellen(x, y, 3.4);
    return setze(teil, stoff, 0.62 - 0.3 * licht_ * klemme(1 - T.rand / 4) + (Z.d1 < 0.9 ? -0.2 : 0), 5);
  };
  /** Licht von oben links, auch auf der gespiegelten Hälfte. */
  const zumLicht = (links: boolean) => (links ? T.nx : -T.nx) * 0.6 + T.ny * 0.75;
  const koernig = (teil: string, stoff: Rampenname, x: number, y: number, grund: number, z: number, links: boolean, weit = 8) => {
    zellen(x, y, 4.2);
    const korn = Z.d1 < 1 ? -0.14 : Z.d2 - Z.d1 < 0.7 ? 0.1 : 0;
    return setze(teil, stoff, grund - 0.3 * zumLicht(links) * klemme(1 - T.rand / weit) + korn, z);
  };

  function rinde(teil: string, stoff: Rampenname, x: number, y: number, rand: number, tief: number) {
    zellen(x, y, 3.6);
    const korn = Z.d1 < 1 ? -0.14 : Z.d2 - Z.d1 < 0.6 ? 0.1 : 0;
    // Windungen: zur Furche und zum Rand hin dunkler, auf der Kuppe hell
    const kuppe = 0.34 * klemme(Math.min(rand, tief) / 8);
    return setze(teil, stoff, 0.3 + kuppe + korn - 0.0009 * (x + y - 200), 3);
  }

  m.male((x, y) => {
    const links = x < 160, u = links ? x : 320 - x;

    // Schnecke am Ende des Hörnervs
    const rs = Math.hypot(u - 22, y - 214);
    if (rs < 15) {
      const w = Math.atan2(y - 214, u - 22);
      const gang = (((rs - (w / (2 * Math.PI)) * 5.4) % 5.4) + 5.4) % 5.4;
      const rund = -((links ? 1 : -1) * (u - 22) * 0.5 + (y - 214) * 0.6) / 15;
      return setze("cochlea", "knochen", gang < 1.5 ? 0.05 : 0.55 + 0.4 * rund + (gang < 3 ? 0.18 : 0), 4);
    }
    if (kerne(u, y)) return station("nuclei-cochleares", "muskel", x, y, zumLicht(links));
    if (olive(u, y)) return station("nucleus-olivaris-superior", "iris-gruen", x, y, zumLicht(links));
    if (huegel(u, y)) return station("colliculus-inferior", "iris-blau", x, y, zumLicht(links));
    if (knie(u, y)) return station("corpus-geniculatum-mediale", "netzhaut", x, y, zumLicht(links));
    // Nervenfasern: quer in der Brücke, längs im verlängerten Mark
    if (mark(u, y)) return setze("medulla-oblongata", "haut", 0.66 - 0.3 * zumLicht(links) * klemme(1 - T.rand / 7) + 0.3 * straehnen(y, x, 2, 9, 51), 4);
    if (bruecke(u, y)) return setze("pons", "druese", 0.62 - 0.3 * zumLicht(links) * klemme(1 - T.rand / 9) + 0.34 * straehnen(x, y + 2 * Math.sin(u / 7), 2, 8, 53), 4);
    if (mittel(u, y)) return koernig("mesencephalon", "haut", x, y, 0.58, 4, links);
    if (nerv(u, y)) return setze("nervus-cochlearis", "nerv", 0.25 + 0.5 * licht(T.nx * T.v * (links ? 1 : -1), T.ny * T.v, 0.6) + 0.34 * straehnen(T.s, T.quer, 2, 10, links ? 3 : 4), 4);
    if (u > 157.5 && y > 81 && y < 112) return fluessig(x, y);
    if (thalamus(u, y)) return koernig("thalamus", "bindehaut", x, y, 0.58, 4, links, 10);

    if (klein(u, y)) {
      // Kleinhirn: feine Blätter, darin der verzweigte helle Lebensbaum
      const rand = T.rand;
      const r = Math.hypot(u - 134, (y - 163) * 1.3), w = Math.atan2((y - 163) * 1.3, 134 - u);
      const ast = Math.abs(Math.sin(w * 6.5 + Math.sin(r * 0.16)));
      if (rand > 7 && (r < 24 || ast < (rand > 14 ? 0.42 : 0.2))) return setze("cerebellum", "sehne", 0.72 + 0.2 * straehnen(r, w * 40, 2, 7, 55), 2);
      const blatt = (((r + 1.6 * Math.sin(w * 9)) % 5) + 5) % 5;
      return setze("cerebellum", "gehirn", (blatt < 1.3 ? 0.08 : 0.72 - 0.07 * blatt) - 0.0012 * (x - 90 + y - 170), 2);
    }

    if (!grosshirn(u, y)) return false;
    // Mittellinie und Unterseite zur Mitte hin sind keine Oberfläche: dort läuft die Rinde aus
    const rand = y > 40 && u > 150 ? 99 : T.rand + (y > 90 ? Math.max(0, u - 100) * 0.6 : 0);
    if (kammer(u, y)) return fluessig(x, y);
    // Balken: weiße Fasern verbinden beide Hälften
    if (u > 134 && y > 37 + (160 - u) * 0.12 && y < 51 + (160 - u) * 0.25) return setze("substantia-alba", "sehne", 0.8 + 0.24 * straehnen(y, x, 2, 9, 60), 2);
    let tief = 99;
    for (const f of furchen) if (f(u, y)) tief = Math.min(tief, Math.abs(T.quer));
    const quer = seite(u, y) ? Math.abs(T.quer) : 99;
    tief = Math.min(tief, quer);
    const schlaefe = u < 110 && y > seiteY(u);
    const teil = schlaefe ? "lobus-temporalis" : "cortex-cerebri";
    if (tief < 1.3 && u < 158.5) return setze(teil, "gehirn", 0, 1);
    if (u > 158.5 && y < 34) return setze("cortex-cerebri", "gehirn", 0, 1);
    // Hörrinde: die Oberseite des Schläfenlappens in der Seitenfurche, mit zwei Querwindungen
    const mitte = (u - 74) / 25;
    if (schlaefe && Math.abs(mitte) < 1) {
      const dick = 13 * Math.sqrt(1 - mitte ** 4) + 2 * Math.cos((u - 74) * 0.42);
      const t = (y - seiteY(u)) / dick;
      if (t < 1) {
        zellen(x, y, 3.6);
        const korn = Z.d1 < 1 ? -0.14 : Z.d2 - Z.d1 < 0.6 ? 0.1 : 0;
        const kuppe = 0.3 * Math.cos((u - 74) * 0.42);
        return setze("cortex-auditivus", "gelberfleck", 0.62 + kuppe - 0.35 * klemme(t * 2 - 1) + korn, 3);
      }
    }
    if (rand < 11 || tief < 9 || u < 54) return rinde(teil, "gehirn", x, y, rand, tief);
    const faser = straehnen(Math.hypot(u - 140, y - 105), Math.atan2(y - 105, u - 140) * 60, 2.4, 13, 57);
    return setze("substantia-alba", "sehne", 0.74 + 0.26 * faser - 0.0008 * (x + y - 200) - (rand < 12.5 || tief < 10.5 ? 0.2 : 0), 2);
  });

  function fluessig(x: number, y: number) {
    return setze("ventriculi-cerebri", "kammerwasser", 0.34 + 0.2 * klemme((y - 50) / 30) + 0.14 * straehnen(x + y, x - y, 3, 9, 59), 1);
  }

  return m.fertig();
}
