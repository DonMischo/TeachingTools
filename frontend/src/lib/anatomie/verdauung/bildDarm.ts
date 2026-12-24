/** Nahaufnahmen vom Darm (240 × 190): die Schlauchwand, Zwölffingerdarm, Zotten, Dickdarm und Enddarm im Längsschnitt. */
import { band, flaeche, klemme, licht, Maler, setze, straehnen, T, zellen, Z, zufall } from "../auge/formen";
import { lappen, muskel, rundung } from "../ohr/formenOhr";
import type { Rampenname } from "../stil";
import type { PixelBild } from "../typen";
import { klecks, pixel, type Form } from "./malen";
import { unterwegs, WEG_TAKTE, ZOTTEN } from "./stoffe";

export const NB = 240, NH = 190;
export const maler = () => new Maler(NB, NH, 1, 0, 0);

// ---------- Schlauchwand: Lichtung, Schleimhaut, Bindegewebe, Ring- und Längsmuskel ----------

/**
 * Ein Punkt der Darmwand. `d` = Abstand zur Mitte, `innen`/`aussen` = halbe Weite, s läuft längs.
 * `hell` = Licht auf dieser Seite der Wand.
 */
export function wand(organ: string, schleimhaut: Rampenname, d: number, innen: number, aussen: number, s: number, hell: number): true {
  const q = (d - innen) / Math.max(1, aussen - innen), t = d - innen, rand = aussen - d;
  if (rand < 1.4) return setze(organ, "sehne", 0.55 + hell, 4);
  if (q < 0.34) {
    if (t < 2.2) return setze("tunica-mucosa", schleimhaut, 0.92 + hell, 4);
    // Drüsenschläuche quer zur Wand
    const fuge = ((s + 2 * zufall(Math.floor(s / 5), 3)) % 5) < 1.3;
    return setze("tunica-mucosa", schleimhaut, (fuge ? 0.28 : 0.58) + hell + (zufall(Math.floor(s / 2), Math.floor(d / 2)) > 0.85 ? 0.2 : 0), 3);
  }
  if (q < 0.48) return setze("tunica-mucosa", "bindehaut", 0.72 + hell + 0.2 * straehnen(s, d, 2, 9, 5), 2);
  if (q < 0.76) {
    // Ringmuskel, quer getroffen: lauter runde Faserbündel
    zellen(s, d, 4.2);
    return setze("tunica-muscularis", "muskel", Z.d2 - Z.d1 < 0.9 ? 0.14 : 0.62 + hell - 0.09 * (Z.dx + Z.dy), 3);
  }
  // Längsmuskel: Fasern entlang des Schlauchs
  return setze("tunica-muscularis", "muskel", 0.4 + hell + 0.55 * straehnen(s, d, 1.6, 11, 9) - (q < 0.79 ? 0.3 : 0), 3);
}

// ---------- 4 Zwölffingerdarm ----------

export function zwoelffinger(): PixelBild {
  const darm = band([[74, -20, 52], [66, 50, 52], [66, 112, 52], [80, 160, 50], [118, 194, 46], [170, 206, 40]]);
  const pankreas = flaeche([[120, 38], [142, 22], [176, 40], [214, 34], [246, 40], [246, 116], [214, 132], [186, 160], [152, 168], [128, 140], [116, 110]]);
  const galle = band([[166, -6, 7], [160, 36, 6.5], [142, 74, 6], [124, 96, 5.5], [108, 107, 4.5]]);
  const saft = band([[246, 70, 4], [210, 84, 4.5], [170, 90, 5], [140, 104, 5], [110, 110, 4]]);
  const papille = flaeche([[108, 94], [100, 98], [88, 108], [96, 118], [110, 124], [118, 108]]);
  const m = maler();
  m.male((x, y) => {
    let d = 99, aussen = 0, s = 0, hell = 0, innen = 0;
    const imDarm = darm(x, y);
    if (imDarm) {
      d = Math.abs(T.quer); aussen = d + T.rand; s = T.s;
      hell = x < 66 ? 0.08 : -0.06;
      // Ringfalten ragen weit in die Lichtung
      const falte = Math.max(0, Math.sin(T.s / 6.5 + (T.v > 0 ? 0 : 1.7))) ** 3;
      innen = aussen - 17 - 9 * falte;
    }
    if (papille(x, y)) {
      if (Math.hypot(x - 92, y - 108) < 3.4) return setze("papilla-duodeni", "pupille", 0.5, 5);
      return setze("papilla-duodeni", "duenndarm", 0.95 - 0.03 * (y - 96) + 0.1 * straehnen(x, y, 2, 6, 3), 5);
    }
    if (galle(x, y)) return setze("ductus-choledochus", "galle", 0.2 + 0.7 * rundung() + (Math.abs(T.v) < 0.25 ? 0.15 : 0), 5);
    if (saft(x, y)) return setze("ductus-pancreaticus", "pankreas", 0.55 + 0.45 * rundung() + (Math.abs(T.v) < 0.3 ? 0.15 : 0), 5);
    if (imDarm) {
      if (d < innen) return setze("duodenum", "pupille", 0.4 + 0.5 * klemme(d / innen - 0.3), 1);
      return wand("duodenum", "duenndarm", d, innen, aussen, s, hell);
    }
    if (pankreas(x, y)) return lappen("pancreas", "pankreas", x, y, 10, 0.04, 2);
    return false;
  });
  return m.fertig();
}

/** Fetttropfen wandern hinab. Unter der Papille sind sie in immer mehr kleine verteilt, die Fläche bleibt gleich. */
export const TROPFEN = (y: number) => (y < 108 ? { teile: 1, r: 9 } : y < 140 ? { teile: 4, r: 4.5 } : { teile: 9, r: 3 });

/** Mitte der Lichtung auf der Höhe y: Unten biegt der Darm zur Seite. */
const MITTE = (y: number) => 66 + 0.0068 * Math.max(0, y - 112) ** 2;

export function zwoelffingerBewegt(b: PixelBild, t: number) {
  for (let k = 0; k < 4; k++) {
    const y = ((t * 1.3 + k * 52) % 200) - 8, x = MITTE(y) - 12 + 14 * (k % 2);
    const { teile, r } = TROPFEN(y);
    for (let i = 0; i < teile; i++) {
      // verteilt wie Kerne in einer Sonnenblume, damit nichts wie ein Gitter aussieht
      const w = i * 2.4 + k, weit = teile === 1 ? 0 : (teile === 4 ? 9 : 14) * Math.sqrt((i + 0.4) / teile);
      klecks(b, x + weit * Math.cos(w), y + weit * Math.sin(w), r, "fett");
    }
  }
  for (let k = 0; k < 10; k++) {
    const u = (t / 30 + k / 10) % 1;
    const y = 108 + 70 * u * u + 12 * (zufall(k, 4) - 0.5) * u;
    const x = 90 + (MITTE(y) + 36 * (zufall(k, 3) - 0.5) - 90) * Math.min(1, 1.8 * u);
    klecks(b, x, y, 2.4, k % 2 ? "galle" : "pankreas", k % 2 ? "kreis" : "raute");
  }
}

// ---------- 5 Dünndarm ----------

const { fuss: FUSS, hoch: HOCH, halb: HALB, mitten: MITTEN } = ZOTTEN;

export function zottenbild(mit: boolean): PixelBild {
  const zotten = MITTEN.map((cx, k) => band([[cx, FUSS + 6, HALB + 1], [cx + (k % 2 ? 2 : -2), FUSS - HOCH / 2, HALB], [cx + (k % 3 - 1) * 3, FUSS - HOCH + HALB, HALB]]));
  const m = maler();
  m.male((x, y) => {
    if (mit) for (let k = 0; k < zotten.length; k++) {
      if (!zotten[k](x, y)) continue;
      const hell = -0.14 * T.v * (T.nx + T.ny > 0 ? 1 : -1), av = Math.abs(T.v), s = T.s;
      if (T.rand < 3.6 && y < FUSS) {
        // eine Lage Zellen mit Kernen, außen der feine Bürstensaum
        if (T.rand < 1) return setze("villus-intestinalis", "duenndarm", 0.96, 4);
        const zelle = (s + (T.v > 0 ? 2 : 0)) % 5;
        return setze("villus-intestinalis", "duenndarm", zelle < 1 ? 0.3 : (T.rand < 2.4 && zelle > 2 && zelle < 4 ? 0.1 : 0.68 + hell), 4);
      }
      // Lymphgefäß in der Mitte, Haargefäße als Netz außen herum
      if (av < 0.2 && s < T.l - 5 && s > 1) return setze("vasa-lymphatica", "lymphe", 0.9 - 2.4 * av, 5);
      const seite = T.v < 0 ? "arterie" : "vene";
      const laengs = Math.abs(av - 0.5 - 0.05 * Math.sin(s / 3)) < 0.1;
      const quer = (s + 5 * T.v + 40) % 11 < 1.5 && av > 0.2 && av < 0.55;
      if ((laengs || quer) && y < FUSS + 8) return setze("vas-capillare", seite, 0.66 - (quer ? 0.12 : 0) + hell, 5);
      return setze("villus-intestinalis", "bindehaut", 0.62 + hell + 0.2 * (zufall(Math.floor(x / 2), Math.floor(y / 2)) - 0.5), 3);
    }
    if (x < 4 || x >= NB - 4) return false;
    const grund = FUSS - 2 + (mit ? Math.sin(x / 2.5) : 0);
    if (y < grund) return false;
    if (y < grund + 5) {
      if (y < grund + 1) return setze("tunica-mucosa", "duenndarm", 0.96, 4);
      return setze("tunica-mucosa", "duenndarm", x % 5 < 1 ? 0.3 : y < grund + 3.5 && x % 5 > 2 && x % 5 < 4 ? 0.1 : 0.66, 3);
    }
    if (!mit && y < grund + 11) {
      const welle = y - grund - 8 - 1.6 * Math.sin(x / 7);
      if (Math.abs(welle) < 2) return setze("vas-capillare", x < NB / 2 ? "arterie" : "vene", 0.6 - 0.15 * welle, 3);
    }
    // Sammeladern unter der Schleimhaut
    const adern: [number, number, Rampenname, string][] = [[152, 3.5, "arterie", "vas-capillare"], [161, 4, "pfortader", "vas-capillare"], [170, 3, "lymphe", "vasa-lymphatica"]];
    for (const [ay, r, stoff, id] of adern) {
      const e = (y - ay - 1.2 * Math.sin(x / 23 + ay)) / r;
      if (Math.abs(e) < 1) return setze(id, stoff, 0.2 + 0.7 * licht(0, e * 0.9, Math.sqrt(1 - 0.8 * e * e)), 4);
    }
    if (y < 176) return setze("tunica-mucosa", "bindehaut", 0.62 + 0.3 * straehnen(x, y, 2, 14, 2), 2);
    zellen(x, y, 4.5);
    return setze("tunica-muscularis", "muskel", y > 186 ? 0.3 : Z.d2 - Z.d1 < 0.9 ? 0.16 : 0.6 - 0.09 * (Z.dx + Z.dy), 2);
  });
  return m.fertig(["villus-intestinalis", "tunica-mucosa"]);
}

/** Bausteine wie im Labor: Zucker (Sechseck), Aminosäuren (verschieden), Fettbausteine (Tropfen mit Schwanz). */
const BAUSTEINE: [Form, Rampenname][] = [["sechseck", "nerv"], ["quadrat", "vene"], ["dreieck", "arterie"], ["kreis", "knochen"]];

/** Ein Baustein; die Fettsäure (letzte Art) hat einen gezackten Schwanz. */
function steinchen(b: PixelBild, x: number, y: number, art: number, r: number) {
  const [form, rampe] = BAUSTEINE[art];
  if (art === 3) for (let k = 2; k < 10; k++) {
    pixel(b, x + k, y + (k % 4 < 2 ? 0 : 1), "fett", 4);
    pixel(b, x + k, y + (k % 4 < 2 ? 1 : 2), "fett", 1);
  }
  const klein = art === 3 ? r - 0.8 : r;
  // Ein heller Hof, damit Blau und Rot auch vor den Adern zu sehen sind.
  klecks(b, x, y, klein + 1.3, "zahn", form);
  klecks(b, x, y, klein, rampe, form);
}

/** Weg eines Bausteins: aus dem Darm an die Wand, hinein und mit dem Blut oder der Lymphe fort. */
function baustein(b: PixelBild, k: number, u: number, mit: boolean) {
  const art = k % BAUSTEINE.length, fett = art === 3;
  const z = Math.floor(zufall(k, 1) * MITTEN.length);
  const seite = zufall(k, 2) < 0.5 ? -1 : 1;
  // Ziel an der Oberfläche: seitlich an einer Zotte oder auf der glatten Wand
  const zy = mit ? FUSS - HOCH + 8 + zufall(k, 3) * (HOCH - 18) : FUSS - 2;
  const zx = mit ? MITTEN[z] + seite * (HALB + 1) : 14 + zufall(k, 4) * 212;
  const innenX = !mit ? zx : fett ? MITTEN[z] : MITTEN[z] + seite * HALB * 0.5;
  const ziel: [number, number][] = [
    [zx + seite * 9, mit ? Math.max(4, zy - 48) : 70 + 30 * zufall(k, 5)],
    [zx, zy],
    [innenX, mit ? zy + 4 : FUSS + 8],
    [innenX, fett ? 170 : 161],
    [innenX + (fett ? -46 : 46), fett ? 170 : 161],
  ];
  const zeiten = [0, 0.34, 0.45, 0.78, 1];
  let i = 0;
  while (i < 3 && u > zeiten[i + 1]) i++;
  const v = (u - zeiten[i]) / (zeiten[i + 1] - zeiten[i]);
  const wackel = i === 0 ? 3 * Math.sin(u * 40 + k) * (1 - v) : 0;
  steinchen(b, ziel[i][0] + (ziel[i + 1][0] - ziel[i][0]) * v + wackel, ziel[i][1] + (ziel[i + 1][1] - ziel[i][1]) * v, art, i < 2 ? 3.4 : 2.5);
}

export function zottenBewegt(b: PixelBild, t: number, mit: boolean) {
  // so viele Bausteine unterwegs, wie die Oberfläche aufnimmt
  const n = unterwegs(mit);
  for (let k = 0; k < n; k++) baustein(b, k, (t / WEG_TAKTE + k / n) % 1, mit);
  // die übrigen warten im Darm
  for (let k = 0; k < 14; k++) {
    steinchen(b, 12 + 216 * zufall(k, 21) + 3 * Math.sin(t / 8 + k), (mit ? 8 + 32 * zufall(k, 22) : 12 + 100 * zufall(k, 22)) + 2 * Math.cos(t / 9 + k), k % 4, 3.6);
  }
}

// ---------- 6 und 7: Dickdarm und Enddarm ----------

/** Außenweite mit den Ausbuchtungen (Haustren). */
const haustren = (a: number) => Math.abs(Math.sin((a * Math.PI) / 58 + 0.4)) ** 0.45;

export function dickdarm(): PixelBild {
  const m = maler();
  m.male((x, y) => {
    const d = Math.abs(y - 95), h = haustren(x), aussen = 63 + 19 * h;
    if (d >= aussen) return false;
    const innen = aussen - 24 + 6 * (1 - h) ** 3;
    const hell = y < 95 ? 0.07 : -0.09;
    if (d >= innen) {
      // Tänie: verdickter Längsmuskelstreifen
      if (d > aussen - 6 && d < aussen - 1.4) return setze("taeniae-coli", "darm", 0.6 + hell + 0.55 * straehnen(x, y, 1.6, 12, 8), 3);
      return wand("intestinum-crassum", "darm", d, innen, aussen, x, hell);
    }
    // Inhalt: links flüssig, rechts fest
    const fest = klemme((x - 50) / 160), form = (y - 95) / innen;
    const breite = 1 - 0.42 * fest - 0.06 * fest * Math.sin(x / 7);
    if (Math.abs(form) > breite) return setze("intestinum-crassum", "pupille", 0.55, 1);
    zellen(x + 2 * Math.sin(y / 7), y, 11);
    // Die Übergänge verzahnen sich, damit es keine Kanten gibt.
    const stand = fest + 0.16 * Math.sin(y / 9 + x / 31) + 0.22 * (Z.h - 0.5);
    if (stand < 0.33) return setze("intestinum-crassum", "harnleiter", 0.62 - 0.2 * fest + 0.25 * straehnen(x, y + 5 * Math.sin(x / 17), 3, 24, 4), 1);
    const klumpen = Z.d2 - Z.d1 < 1.5 ? -0.2 : -0.04 * (Z.dx + Z.dy);
    return setze("intestinum-crassum", stand < 0.6 ? "kleinhirn" : "leber", (stand < 0.6 ? 0.42 : 0.66) + klumpen + 0.1 * (Z.h - 0.5), 2);
  });
  return m.fertig();
}

export function enddarm(): PixelBild {
  const m = maler();
  const schliesser = [band([[99, 160, 7], [101, 186, 8]]), band([[141, 160, 7], [139, 186, 8]])];
  m.male((x, y) => {
    for (const s of schliesser) if (s(x, y)) return muskel("musculus-sphincter-ani-externus", "muskel", 5, 5);
    const d = Math.abs(x - 120);
    // weite Ampulle oben, enger Kanal unten
    const eng = klemme((y - 128) / 36), aussen = 66 + 6 * Math.sin((y * Math.PI) / 70) - 44 * eng * eng * (3 - 2 * eng);
    if (d >= aussen) return false;
    const innen = Math.max(1, aussen - 21 - 1.6 * Math.sin(y / 5) - 1.5 * eng);
    const hell = x < 120 ? 0.08 : -0.1;
    if (d >= innen) return wand("rectum", "darm", d, innen, aussen, y, hell);
    zellen(x + 2 * Math.sin(y / 7), y, 14);
    const stuhl = y < 124 - 10 * (d / innen) ** 2 && y > 30 + 6 * Math.sin(x / 9) && d < innen - 3;
    if (!stuhl) return setze("rectum", "pupille", 0.55, 1);
    return setze("rectum", "leber", 0.62 + (Z.d2 - Z.d1 < 1.5 ? -0.2 : -0.035 * (Z.dx + Z.dy)) + 0.1 * (Z.h - 0.5), 2);
  });
  return m.fertig();
}

export function dickdarmBewegt(b: PixelBild, t: number) {
  // Wasser wandert in die Wand, links am meisten
  for (let k = 0; k < 16; k++) {
    const x = 10 + 200 * zufall(k, 31) ** 1.4, u = (t / 32 + zufall(k, 32)) % 1, seite = k % 2 ? 1 : -1;
    klecks(b, x, 95 + seite * (12 + 58 * u), 2.6 - u, "liquor", "kreis", 3.2 - u);
  }
  // Bakterien: kleine Stäbchen und Kügelchen, die zappeln
  for (let k = 0; k < 26; k++) {
    const x = 12 + 216 * zufall(k, 33) + 2 * Math.sin(t / 5 + k), y = 95 + (zufall(k, 34) - 0.5) * 58 + 2 * Math.cos(t / 6 + k * 2);
    const rampe: Rampenname = k % 2 ? "lymphe" : "labyrinth";
    if (k % 3) klecks(b, x, y, 3.2, rampe, "kreis", 1.6);
    else klecks(b, x, y, 2, rampe);
  }
}
