/** Die beiden Wandbild-Schemata (280 × 240, von vorn): weibliche und männliche Organe als Schnitt, dazu die Wege. */
import { band, flaeche, klemme, licht, Maler, setze, straehnen, T, zellen, Z } from "../auge/formen";
import type { Rampenname } from "../stil";
import { klecks, kopie } from "../verdauung/malen";
import type { PixelBild, Seite } from "../typen";

/** Weg für den wandernden Punkt; jede Station beginnt beim Wegpunkt mit dieser Nummer. */
type Weg = { punkte: number[][]; stationen: [number, string][] };

const laengen = (p: number[][]) => p.reduce<number[]>((l, q, i) => [...l, i ? l[i - 1] + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0], []);
/** Beim Anteil a (0 … 1) des Wegs ist man an Station … */
export function station({ punkte, stationen }: Weg, a: number): number {
  const l = laengen(punkte);
  return stationen.reduce((k, [ab], i) => (a * l[l.length - 1] >= l[ab] - 0.01 ? i : k), 0);
}
/** Anteil, bei dem Station k beginnt. */
export const beginn = ({ punkte, stationen }: Weg, k: number) => { const l = laengen(punkte); return l[stationen[k][0]] / l[l.length - 1]; };

/** Das Standbild mit dem wandernden Punkt; er zieht eine kurze Spur hinter sich her. */
export function mitPunkt(bild: PixelBild, { punkte }: Weg, a: number): PixelBild {
  const b = kopie(bild), l = laengen(punkte);
  const ort = (s: number) => {
    let i = 1;
    while (i < punkte.length - 1 && l[i] < s) i++;
    const t = klemme((s - l[i - 1]) / (l[i] - l[i - 1] || 1));
    return punkte[i - 1].map((v, j) => v + (punkte[i][j] - v) * t);
  };
  const s = a * l[l.length - 1];
  for (let k = 4; k >= 0; k--) {
    const [x, y] = ort(Math.max(0, s - k * 5));
    klecks(b, x, y, k ? 2.6 - k * 0.35 : 4.5, "pfortader");
  }
  return b;
}

/** Rundes Rohr oder Band, Licht von oben links. */
export function rohr(id: string, stoff: Rampenname, z: number, saat = 1): true {
  const h = licht(T.nx * T.v * 0.9, T.ny * T.v * 0.9, Math.sqrt(klemme(1 - 0.85 * T.v * T.v)));
  return setze(id, stoff, 0.14 + 0.72 * h + 0.2 * straehnen(T.s, T.quer, 2.4, 13, saat), z);
}
/** Gewölbte Fläche: zum Rand hin dunkler oder heller, je nach Seite. */
export const woelbung = (breit: number) => klemme(1 - T.rand / breit) * -(T.nx * -0.5 + T.ny * -0.6);

/** Die weiblichen Organe sitzen um so viel höher im Bild. */
const HOCH = 20;
const spiegel = (p: number[][]) => p.map(([x, ...r]) => [280 - x, ...r]);

// ---------------------------------------------------------------- weiblich

/** Eileiter der rechten Körperseite (im Bild links), von der Gebärmutter zum Trichter. */
const EILEITER = [[112, 66, 4.5], [92, 48, 5], [66, 37, 6], [44, 42, 7.5], [32, 60, 8.5], [34, 80, 9]];
const FRANSEN = [[[34, 76, 6], [22, 90, 3.5], [22, 108, 1.6]], [[36, 78, 6], [34, 94, 3], [36, 104, 1.6]], [[38, 76, 6], [48, 90, 3], [58, 96, 1.6]], [[32, 76, 6], [16, 82, 3], [12, 96, 1.6]]];

export const WEG_EIZELLE: Weg = {
  punkte: [[58, 120], [46, 108], [38, 92], ...[...EILEITER].reverse(), [126, 82], [140, 100], [140, 108]].map(([x, y]) => [x, y - HOCH]),
  stationen: [
    [0, "Eierstock: Beim Eisprung verlässt die Eizelle ihr Bläschen."],
    [2, "Trichter: Die Fransen holen die Eizelle in den Eileiter."],
    [4, "Eileiter: Hier kann sie befruchtet werden. Unbefruchtet löst sie sich auf."],
    [9, "Gebärmutter: Hier kommt nur eine befruchtete Eizelle an, als kleiner Keim."],
  ],
};

export function zeichneWeiblich(): PixelBild {
  const aussen = flaeche([[140, 42], [166, 46], [182, 62], [180, 86], [166, 116], [159, 140], [160, 166], [150, 176], [130, 176], [120, 166], [121, 140], [114, 116], [100, 86], [98, 62], [114, 46]]);
  const schleimhaut = flaeche([[112, 64], [126, 67], [140, 69], [154, 67], [168, 64], [163, 78], [152, 100], [146, 124], [145, 162], [135, 162], [134, 124], [128, 100], [117, 78]]);
  const hoehle = flaeche([[122, 74], [140, 77], [158, 74], [149, 92], [142, 116], [141.5, 163], [138.5, 163], [138, 116], [131, 92]]);
  const scheide = band([[140, 150, 24], [140, 170, 29], [140, 196, 21], [140, 270, 19]]);
  const lichtung = band([[140, 180, 8], [138, 192, 6], [142, 208, 5], [139, 232, 6], [140, 270, 6]]);
  const bahn = [false, true].map(links => {
    const s = (p: number[][]) => (links ? spiegel(p) : p);
    return {
      seite: (links ? "links" : "rechts") as Seite,
      leiter: band(s(EILEITER)), innen: band(s(EILEITER.map(([x, y, w]) => [x, y, w * 0.32]))),
      fransen: FRANSEN.map(f => band(s(f))),
      stock: flaeche(s([[44, 120], [52, 107], [68, 103], [82, 110], [86, 123], [76, 136], [60, 139], [48, 133]])),
      halt: band(s([[82, 120, 3.6], [98, 106, 3], [110, 92, 4]])),
      aussenband: band(s([[47, 130, 3.2], [28, 140, 3.6], [8, 146, 4.5], [-8, 148, 5]])),
      blatt: flaeche(s([[106, 70], [88, 54], [64, 46], [44, 54], [44, 90], [52, 112], [70, 122], [92, 122], [112, 138], [120, 140], [112, 100]])),
    };
  });
  /** Bläschen im aufgeschnittenen Eierstock: [x, y, Halbmesser] */
  const blaeschen = [[58, 115, 3], [72, 112, 5.5], [78, 127, 2.5], [52, 126, 2], [62, 130, 2.8]];
  const m = new Maler(280, 240, 1, 0, -HOCH);
  m.male((x, y) => {
    for (const b of bahn) {
      if (b.innen(x, y)) return setze("tuba-uterina", "schilddruese", 0.02 + 0.12 * straehnen(T.s, T.quer, 1.4, 6, 3), 4);
      for (const f of b.fransen) if (f(x, y)) return rohr("tuba-uterina", "schilddruese", 3, 5);
      if (b.leiter(x, y)) {
        if (b.seite === "rechts" && x < 118 && b.stock(x, y)) return false;
        return rohr("tuba-uterina", "schilddruese", 4, 2);
      }
    }
    if (hoehle(x, y)) return setze(y > 134 ? "ostium-uteri" : "uterus", "pupille", 0.6, 2);
    if (schleimhaut(x, y)) {
      zellen(x, y, 4.2);
      return setze(y > 132 ? "cervix-uteri" : "endometrium", "bindehaut", 0.6 - 0.25 * woelbung(4) + (Z.d1 < 1 ? -0.3 : 0), 3);
    }
    if (aussen(x, y)) {
      // Muskelwand: Faserbündel, die rund um die Höhle laufen
      const w = Math.atan2(y - 96, x - 140), r = Math.hypot(x - 140, (y - 96) * 0.75);
      const hals = y > 134, faser = hals ? straehnen(y, x, 3, 10, 8) : straehnen(w * 40, r, 3.2, 17, 4);
      if (y > 168 && Math.abs(x - 140) < 3.2) return setze("ostium-uteri", "pupille", 0.55, 4);
      return setze(hals ? "cervix-uteri" : "uterus", "muskel", 0.55 - 0.5 * woelbung(11) + 0.42 * faser, 4);
    }
    const scheidewoelbung = Math.hypot((x - 140) / 24, (y - 171) / 13) < 1;
    if (lichtung(x, y) || (scheidewoelbung && y > 160)) return setze("vagina", "pupille", 0.66, 1);
    if (scheide(x, y)) {
      // Wand mit Querfalten zur Lichtung hin
      const innen = Math.abs(x - 140) < 11 + 1.6 * Math.sin(y / 3.1);
      return innen ? setze("vagina", "bindehaut", 0.52 + 0.3 * Math.sin(y / 3.1) - 0.12 * Math.sign(x - 140), 2)
        : rohr("vagina", "ziliar", 2, 6);
    }
    for (const b of bahn) {
      if (b.stock(x, y)) {
        const rand = T.rand, hell = woelbung(9);
        if (b.seite === "links") {
          zellen(x, y, 9);
          return setze("ovarium", "lunge", 0.72 - 0.55 * hell + (Z.d2 - Z.d1 < 1 ? -0.14 : 0.06 * (Z.h - 0.5)), 5);
        }
        for (const [bx, by, r] of blaeschen) {
          const d = Math.hypot(x - bx, y - by);
          if (d < r - 1.4) return d < 1 && r > 4 ? setze("ovocytus", "mark", 0.9, 6) : setze("folliculus-ovaricus", "kammerwasser", 0.62 + (x - bx + (y - by) < 0 ? -0.2 : 0.2), 4);
          if (d < r + 0.6) return setze("folliculus-ovaricus", "kern", 0.5, 5);
        }
        // Gelbkörper: gefältelter gelber Kranz
        const gx = x - 67, gy = y - 126, g = Math.hypot(gx, gy), w = Math.atan2(gy, gx);
        if (g < 8.5 + 1.2 * Math.sin(w * 7)) return setze("corpus-luteum", "gelberfleck", g < 2.6 ? 0.25 : 0.72 + 0.25 * Math.sin(w * 9 + g) - 0.02 * (gx + gy), 4);
        zellen(x, y, 3.4);
        return setze("ovarium", "lunge", rand < 2.4 ? 0.72 - 0.4 * hell : 0.55 + 0.18 * straehnen(x + y, x - y, 2, 8, 12) - (Z.d1 < 0.8 ? 0.25 : 0), 4);
      }
      if (b.halt(x, y)) return rohr("ligamentum-genitale", "sehne", 3, 9);
      if (b.aussenband(x, y)) return rohr("ligamentum-genitale", "sehne", 2, 11);
    }
    for (const b of bahn) if (b.blatt(x, y)) {
      // dünne Haut mit Falten, deutlich hinter den Organen
      return setze("ligamentum-genitale", "milz", 0.1 + 0.1 * Math.sin(x / 7 + y / 11) + 0.12 * straehnen(y, x, 3, 18, 13) - 0.14 * woelbung(5), 0);
    }
    return false;
  });
  const bild = m.fertig();
  return mitSeiten(bild, ["tuba-uterina", "ovarium"]);
}

/** Paarige Teile bekommen je Körperseite eine eigene Nummer: Seine rechte Seite liegt im Bild links. */
function mitSeiten(bild: PixelBild, paarig: string[]): PixelBild {
  const teile = [...bild.teile], neu = new Map<number, number>();
  for (let i = 0; i < bild.ids.length; i++) {
    const n = bild.ids[i];
    if (!n || !paarig.includes(bild.teile[n - 1].teil) || i % bild.breite < bild.breite / 2) continue;
    let m = neu.get(n);
    if (!m) {
      teile[n - 1] = { teil: bild.teile[n - 1].teil, seite: "rechts" };
      neu.set(n, m = teile.push({ teil: bild.teile[n - 1].teil, seite: "links" }));
    }
    bild.ids[i] = m;
  }
  return { ...bild, teile };
}

// ---------------------------------------------------------------- männlich

/** Samenleiter der rechten Körperseite: vom Schwanz des Nebenhodens hinauf, hinter der Blase zur Vorsteherdrüse. */
const LEITER = [[58, 222], [72, 221], [86, 206], [93, 176], [90, 130], [82, 86], [84, 42], [100, 22], [118, 26], [126, 46], [128, 70], [133, 90], [139, 99]];
const NEBEN = [[66, 154, 9], [48, 152, 8], [34, 166, 6], [31, 190, 5], [38, 210, 4.5], [48, 221, 4], [58, 222, 3]];
/** Bis hierher liegt der Samenleiter vor der Blase, ab hier dahinter (gestrichelt). */
const VOR_DER_BLASE = 9;

export const WEG_SPERMIEN: Weg = {
  punkte: [[64, 188], [68, 170], ...NEBEN.map(([x, y]) => [x, y]), ...LEITER.slice(1).map(p => [p[0], p[1]]), [140, 110], [140, 160], [140, 238]],
  stationen: [
    [0, "Hoden: Hier entstehen die Spermien. Das dauert etwa 10 Wochen."],
    [2, "Nebenhoden: Hier reifen sie und werden gespeichert."],
    [9, "Samenleiter: Er führt hinauf und hinter die Harnblase."],
    [19, "Bläschendrüse und Vorsteherdrüse geben Flüssigkeit dazu."],
    [21, "Harnröhre: Durch sie verlassen die Spermien den Körper."],
  ],
};

export function zeichneMaennlich(): PixelBild {
  const blase = flaeche([[140, 26], [166, 31], [180, 50], [174, 72], [157, 84], [144, 91], [136, 91], [123, 84], [106, 72], [100, 50], [114, 31]]);
  const harn = flaeche([[140, 36], [160, 40], [170, 53], [164, 68], [150, 78], [140, 84], [130, 78], [116, 68], [110, 53], [120, 40]]);
  const prostata = flaeche([[140, 89], [158, 91], [167, 100], [162, 113], [150, 121], [140, 123], [130, 121], [118, 113], [113, 100], [122, 91]]);
  const roehre = band([[140, 82, 5], [140, 100, 5], [140, 160, 5], [140, 250, 5]]);
  const lichtung = band([[140, 78, 2], [140, 160, 1.6], [140, 250, 1.6]]);
  const paar = [false, true].map(links => {
    const s = (p: number[][]) => (links ? spiegel(p) : p);
    return {
      seite: (links ? "links" : "rechts") as Seite,
      vorn: band(s(LEITER.slice(0, VOR_DER_BLASE).map(p => [...p, 3.6]))),
      hinten: band(s(LEITER.slice(VOR_DER_BLASE - 1).map(p => [...p, 3.4]))),
      schwell: band(s([[118, 126, 3], [126, 140, 8], [128, 160, 9.5], [128, 250, 9.5]])),
      druese: band(s([[131, 96, 3], [120, 90, 6], [108, 84, 8], [101, 74, 6]])),
      neben: band(s(NEBEN)),
      hoden: flaeche(s([[64, 160], [80, 168], [86, 188], [80, 208], [64, 217], [48, 209], [41, 190], [46, 169]])),
    };
  });
  const m = new Maler(280, 240, 1, 0, 0);
  m.male((x, y) => {
    if (lichtung(x, y) && y > 86) return setze("urethra", "pupille", 0.65, 6);
    if (prostata(x, y)) {
      if (roehre(x, y)) return rohr("urethra", "harnleiter", 6, 4);
      zellen(x, y, 6);
      return setze("prostata", "speicheldruese", 0.58 - 0.45 * woelbung(8) + (Z.d1 < 1.1 ? -0.35 : Z.d2 - Z.d1 < 0.8 ? -0.18 : 0.08), 5);
    }
    if (harn(x, y)) return setze("vesica-urinaria", "harnleiter", 0.3 + 0.3 * klemme((y - 40) / 44) + 0.14 * klemme(1 - T.rand / 4) * (T.ny > 0 ? 1 : -1), 3);
    if (blase(x, y)) return setze("vesica-urinaria", "blase", 0.55 - 0.5 * woelbung(8) + 0.3 * straehnen(Math.atan2(y - 55, x - 140) * 36, Math.hypot(x - 140, y - 55), 2.6, 12, 7), 4);
    for (const p of paar) if (p.vorn(x, y)) return rohr("ductus-deferens", "sehne", 5, 3);
    for (const p of paar) {
      if (p.hinten(x, y)) return rohr("ductus-deferens", "sehne", 2, 3);
      if (p.druese(x, y)) {
        zellen(x, y, 6.5);
        return setze("glandula-vesiculosa", "pankreas", 0.55 - 0.3 * T.v * (p.seite === "rechts" ? 1 : -1) - 0.1 * (Z.dx + Z.dy) + (Z.d2 - Z.d1 < 1 ? -0.35 : 0), 2);
      }
    }
    if (roehre(x, y)) return rohr("urethra", "harnleiter", 3, 4);
    for (const p of paar) {
      if (p.schwell(x, y)) {
        const rand = T.rand;
        if (rand < 2.2) return setze("corpus-cavernosum", "sehne", 0.5 - 0.4 * woelbung(3), 2);
        zellen(x, y * 0.8, 4.6);
        return setze("corpus-cavernosum", "milz", Z.d2 - Z.d1 < 0.9 ? 0.72 : 0.22 + 0.14 * Z.h, 2);
      }
      if (p.neben(x, y)) {
        const gang = Math.sin(T.s * 1.25 + 2.2 * Math.sin(T.quer * 0.9));
        return setze("epididymis", "fett", 0.5 - 0.3 * T.v * (T.nx + T.ny > 0 ? 1 : -1) + (gang > 0.55 ? -0.32 : 0.12), 4);
      }
      if (p.hoden(x, y)) {
        const rand = T.rand, hell = woelbung(16);
        const ader = Math.abs(Math.sin((y + 9 * Math.sin(x / 7)) / 6)) < 0.09 && x > 200 && x < 232 - (y % 13);
        if (p.seite === "links") return setze("testis", "lederhaut", 0.56 - 0.75 * hell + 0.06 * straehnen(x + y, x - y, 3, 14, 5) - (ader ? 0.22 : 0), 3);
        if (rand < 3) return setze("testis", "lederhaut", 0.66 - 0.55 * hell, 3);
        // Schnitt: Läppchen laufen auf den Netzkörper an der Außenseite zu, darin gewundene Kanälchen
        const dx = x - 45, dy = y - 188, w = Math.atan2(dy, dx), r = Math.hypot(dx, dy);
        const wand = Math.abs((((w * 4.6) % 1) + 1) % 1 - 0.5) > 0.43 && r > 9;
        if (r < 8.5) return setze("testis", "lederhaut", Math.sin(x * 1.3) * Math.sin(y * 1.1) > 0.2 ? 0.2 : 0.66, 4);
        const knaeuel = Math.sin(r * 1.15 + 2.4 * Math.sin(w * 17 + r * 0.33));
        return setze("testis", "speicheldruese", wand ? 0.95 : knaeuel > 0.3 ? 0.72 : knaeuel < -0.55 ? 0.12 : 0.36, 3);
      }
    }
    return false;
  });
  // Hodensack: nur eine dünne doppelte Umrisslinie, hinter allem anderen
  const sack = [[126, 146], [98, 142], [60, 134], [30, 148], [18, 184], [24, 214], [52, 233], [96, 234], [140, 226]];
  for (const [mitte, enger] of [[0, 1], [1, 0.955]]) {
    for (const p of [sack, spiegel(sack)]) m.linie(p.map(([x, y]) => [140 + (x - 140) * enger, y - 2 * mitte * Math.sign(y - 186)]), "scrotum", "lunge", mitte ? 0.55 : 0.8, { auf: ["", "scrotum"] });
  }
  // hinter der Blase: gestrichelt auf der Blasenwand
  for (const p of [LEITER, spiegel(LEITER)]) {
    const verdeckt = p.slice(VOR_DER_BLASE - 1, VOR_DER_BLASE + 3);
    for (let k = 0; k < verdeckt.length - 1; k++) {
      const [a, b] = [verdeckt[k], verdeckt[k + 1]];
      for (let t = 0; t < 1; t += 0.34) m.linie([[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], [a[0] + (b[0] - a[0]) * (t + 0.17), a[1] + (b[1] - a[1]) * (t + 0.17)]], "ductus-deferens", "sehne", 0.95, { auf: ["vesica-urinaria"] });
    }
  }
  return mitSeiten(m.fertig(), ["ductus-deferens", "glandula-vesiculosa", "epididymis", "testis", "corpus-cavernosum"]);
}
