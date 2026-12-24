/** Zeichnet das rechte Knie von der Seite: von außen mit Muskeln oder im Schnitt mit Knorpel, Menisken und Bändern. */
import { band, flaeche, glatt, klemme, licht, Maler, setze, straehnen, T, Z, zellen, zufall, type Punkt } from "../auge/formen";
import { lappen, rundung } from "../ohr/formenOhr";
import type { PixelBild } from "../typen";
import { bauch, faerbeMuskel, sehnenband, type Zieht } from "./arm";
import { K, kniescheibe, probe, stelle, type Knochenbild, type Knochenbilder, type Stellung } from "./knochen";
import { HOECKER, KREUZBAND, POL, schienbeinLage } from "./mechanik";

export type Ansicht = { schnitt: boolean; ohneBand?: boolean; zieht?: Zieht };

const MASS = { breite: 340, hoehe: 300, ppm: 1.6, x: 216, y: 142 };

/** Abstand jedes Punktes eines Schnittbildes vom Rand, in mm (einmal je Bild). */
const raender = new WeakMap<Knochenbild, Float32Array>();
function rand(bild: Knochenbild): Float32Array {
  let d = raender.get(bild);
  if (d) return d;
  const { breite: B, hoehe: H, ids, mm } = bild;
  d = Float32Array.from(ids, id => (id ? 1e3 : 0));
  const nimm = (k: number, n: number, w: number) => { if (d![n] + w < d![k]) d![k] = d![n] + w; };
  for (let j = 1; j < H - 1; j++) for (let i = 1; i < B - 1; i++) {
    const k = j * B + i;
    nimm(k, k - 1, mm); nimm(k, k - B, mm); nimm(k, k - B - 1, 1.4 * mm); nimm(k, k - B + 1, 1.4 * mm);
  }
  for (let j = H - 2; j > 0; j--) for (let i = B - 2; i > 0; i--) {
    const k = j * B + i;
    nimm(k, k + 1, mm); nimm(k, k + B, mm); nimm(k, k + B + 1, 1.4 * mm); nimm(k, k + B - 1, 1.4 * mm);
  }
  raender.set(bild, d);
  return d;
}

/** Punkt im Bild → Punkt im ungedrehten Knochen (Umkehrung von `stelle`), damit das Muster mitdreht. */
function imKnochen({ grad, du = 0, dv = 0, um = [0, 0] }: Stellung) {
  const w = grad * Math.PI / 180, c = Math.cos(w), s = Math.sin(w);
  return (u: number, v: number): Punkt => {
    const x = u - du - um[0], y = v - dv - um[1];
    return [x * c + y * s + um[0], y * c - x * s + um[1]];
  };
}

/** Knochen im Schnitt: dichte Rinde außen, innen Bälkchen und Hohlräume. `tiefe`: Grube hinter der Schnittebene. */
function malKnochen(bild: Knochenbild, stellung: Stellung, z: number, nurSchnitt = false) {
  const trifft = probe(bild, stellung), zurueck = imKnochen(stellung), d = rand(bild);
  return (u: number, v: number): boolean => {
    if (!trifft(u, v) || (nurSchnitt && !K.schnitt)) return false;
    if (!K.schnitt) return setze(K.teil, "knochen", K.hell * 0.82, z - 1);
    const [a, b] = zurueck(u, v);
    const tief = d[Math.floor(b / bild.mm + bild.ay) * bild.breite + Math.floor(a / bild.mm + bild.ax)];
    if (tief < 2.4) return setze(K.teil, "knochen", 0.8, z);
    zellen(a + 1.3 * Math.sin(b * 0.4), b * 0.8, 4.2);
    return setze(K.teil, "knochen", Z.d2 - Z.d1 < 0.75 ? 0.68 : Z.d1 < 1.5 ? 0.22 : 0.45, z);
  };
}

/** Knorpel: bläulich weiß, längs leicht gestreift. */
const knorpelBand = (teil: string, stoff: "knorpel" | "sehne", z: number, grund: number) =>
  () => setze(teil, stoff, grund + 0.4 * rundung() + 0.18 * straehnen(T.s, T.quer, 1.6, 9, 3), z);

/** Band aus Sehnengewebe mit Fasern längs. */
const faser = (teil: string, z: number, hell = 0) => () => {
  const q = T.v * 2.4 + 7, fuge = q - Math.floor(q) < 0.24 ? -0.2 : 0;
  return setze(teil, "sehne", 0.16 + 0.56 * rundung() + 0.3 * straehnen(T.s, q, 1, 26, 7) + fuge + hell, z);
};

/**
 * Strang aus Fasern entlang [x, y, halbe Breite]. An den Enden hört jede Faser woanders auf (bis zu `anfang` und
 * `ende` mm früher): So wächst er in den Knochen hinein, statt wie ein Stab zu enden.
 */
function strang(punkte: number[][], anfang: number, ende: number) {
  const lage = band(punkte, false);
  return (u: number, v: number) => {
    if (!lage(u, v)) return false;
    const faden = Math.floor(T.quer / 0.8);
    return T.s > anfang * zufall(faden, 1) && T.l - T.s > ende * zufall(faden, 2);
  };
}

/** Von `a` um `mm` weiter weg von `b` */
const ueber = (a: Punkt, b: Punkt, mm: number): Punkt => {
  const l = Math.hypot(a[0] - b[0], a[1] - b[1]);
  return [a[0] + ((a[0] - b[0]) * mm) / l, a[1] + ((a[1] - b[1]) * mm) / l];
};

type Maske = (i: number, j: number) => boolean;
const kondylen = new WeakMap<Knochenbilder, Maske>();

/** Gelenkknorpel auf den Rollhügeln: ein Saum außen um den (unbewegten) Oberschenkelknochen. */
function femurKnorpel(k: Knochenbilder): Maske {
  let maske = kondylen.get(k);
  if (maske) return maske;
  const { breite: B, hoehe: H, ppm, x, y } = MASS;
  const a = probe(k["knie-femur-schnitt"], { grad: 0 }), b = probe(k["knie-femur"], { grad: 0 });
  const drin = new Uint8Array(B * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < B; i++) {
    const u = (i + 0.5 - x) / ppm, v = (j + 0.5 - y) / ppm;
    drin[j * B + i] = a(u, v) || b(u, v) ? 1 : 0;
  }
  const saum = new Uint8Array(B * H), r = 4.3;
  for (let j = 4; j < H - 4; j++) for (let i = 4; i < B - 4; i++) {
    const u = (i + 0.5 - x) / ppm, v = (j + 0.5 - y) / ppm;
    if (drin[j * B + i] || !(v > -6 || (u > 24 && v > -30))) continue;
    for (let n = -4; n <= 4 && !saum[j * B + i]; n++) for (let m = -4; m <= 4; m++) {
      if (m * m + n * n <= r * r && drin[(j + n) * B + i + m]) { saum[j * B + i] = 1; break; }
    }
  }
  maske = (i, j) => saum[j * B + i] === 1;
  kondylen.set(k, maske);
  return maske;
}

/** Vorderseite des Oberschenkelknochens: Abstand von der Achse je 10°, ab −10° (0° = vorn, 90° = unten) */
const GLEITBAHN = [35, 34, 32, 30, 28, 26, 24.5, 23.5, 23, 22.5, 22, 21.5];

/** Sehne des vorderen Schenkelmuskels: Sie legt sich um die Rollhügel und endet am oberen Rand der Kniescheibe. */
function quadrizepsSehne(scheibe: Stellung): number[][] {
  const oben = stelle(scheibe, 41, -4), bis = Math.atan2(oben[1], oben[0]) * 180 / Math.PI;
  const innen = Math.hypot(...oben);
  // auf den letzten 40° nähert sie sich dem Rand der Kniescheibe
  const bogen = GLEITBAHN.map((r, i) => [i * 10 - 10, r + 6.5]).filter(([w]) => w < bis - 8)
    .map(([w, r]) => [w, innen + (r - innen) * klemme((bis - w) / 40)])
    .map(([w, r]) => [r * Math.cos(w * Math.PI / 180), r * Math.sin(w * Math.PI / 180), 4.2]);
  return [[49, -74, 5], [45.5, -52, 5], ...bogen, [...oben, 5.5]];
}

function muskeln(grad: number, zieht: Zieht | undefined, tibia: Stellung, scheibe: Stellung, schnitt: boolean) {
  const vorn = zieht === "strecker" ? 0.1 : -0.04, hinten = zieht === "beuger" ? 0.1 : -0.04;
  // Außen zieht der zweiköpfige Muskel zum Wadenbein. Im Schnitt ist diese Seite weg, dort setzt der halbhäutige am Schienbein an.
  const RF = "musculus-rectus-femoris", H = schnitt ? "musculus-semimembranosus" : "musculus-biceps-femoris";
  const ansatz = schnitt ? stelle(tibia, -17, 41) : stelle(tibia, -15, 37), anfang: Punkt = [-24, -150];
  // Je näher der Ansatz kommt, desto kürzer und dicker wird der Bauch.
  const l = Math.hypot(anfang[0] - ansatz[0], anfang[1] - ansatz[1]);
  const ende = ueber(ansatz, anfang, -62);
  const dick = 15 * Math.sqrt(Math.max(1, 127 / (l - 62)));
  const q = (teil: string, stoff: "muskel" | "sehne", lage: (x: number, y: number) => boolean, heller: number, z: number) => ({ teil, stoff, lage, heller, z });
  return {
    vorn: [
      q(RF, "muskel", bauch([50, -150], [45, -52], 15, 3, 4), vorn, 5),
      q("tendo-quadricipitis", "sehne", strang(glatt(quadrizepsSehne(scheibe)), 0, 5), vorn, 4),
    ],
    hinten: [
      q(H, "muskel", bauch(anfang, ende, dick, -6, 4), hinten, 5),
      q(H, "sehne", strang([[...ueber(ende, ansatz, 14), 4.4], [...ende, 4.2], [...ansatz, 3.6], [...ueber(ansatz, ende, 3), 4]], 0, 1), hinten, 5),
    ],
  };
}

const maleTeil = (s: Parameters<typeof faerbeMuskel>[0]) => (s.stoff === "sehne" ? faser(s.teil, s.z, s.heller)() : faerbeMuskel(s));

export function zeichneKnie(k: Knochenbilder, grad: number, { schnitt, ohneBand = false, zieht }: Ansicht): PixelBild {
  const m = new Maler(MASS.breite, MASS.hoehe, MASS.ppm, MASS.x, MASS.y);
  const tibia = schienbeinLage(grad, ohneBand), scheibe = kniescheibe(grad);
  const T0 = (u: number, v: number) => stelle(tibia, u, v);
  const { vorn, hinten } = muskeln(grad, zieht, tibia, scheibe, schnitt);
  const pol = stelle(scheibe, POL[0] + 1, POL[1] - 3), hoeckerOrt = stelle(tibia, ...HOECKER);
  const kniescheibenband = strang([[...pol, 5.4], [(pol[0] + hoeckerOrt[0]) / 2, (pol[1] + hoeckerOrt[1]) / 2, 4.4], [...hoeckerOrt, 4.6], [...ueber(hoeckerOrt, pol, 5), 5.6]], 3, 6);
  // Der Unterschenkel endet an einer gezeichneten Bruchlinie und nicht am Bildrand.
  const zurueck = imKnochen(tibia), bruch = (w: number) => 3 * Math.sin(w / 4) + 1.5 * Math.sin(w / 1.7);
  const abgeschnitten = (u: number, v: number) => { const [a, b] = zurueck(u, v); return b > 124 + bruch(a); };
  const bandFarbe = faser("ligamentum-patellae", 4, 0.02);

  if (!schnitt) {
    const femur = probe(k["knie-femur"], { grad: 0 }), unter = probe(k["knie-tibia"], tibia), patella = probe(k["knie-patella"], scheibe);
    const knochen = (z: number) => setze(K.teil, "knochen", K.hell, z);
    // Von außen ist im Gelenkspalt der Rand des Außenmeniskus zu sehen.
    const spalt = band([[...T0(-15, 23), 3.5], [...T0(6, 20.5), 4], [...T0(27, 18), 3.5]]);
    m.male((u, v) => {
      for (const s of hinten) if (s.lage(u, v)) return maleTeil(s);
      if (femur(u, v)) return knochen(3);
      if (kniescheibenband(u, v)) return bandFarbe();
      for (const s of vorn) if (s.lage(u, v)) return maleTeil(s);
      if (patella(u, v)) return knochen(3);
      if (unter(u, v) && !abgeschnitten(u, v)) return knochen(2);
      return spalt(u, v) && setze("meniscus", "zahn", 0.1 + 0.4 * rundung(), 1);
    });
    return m.fertig(["patella", "tibia", "ligamentum-patellae", "tendo-quadricipitis"]);
  }

  // Der Schnitt durch den Oberschenkelknochen läuft oben aus dem Schaft heraus: darüber den ganzen Knochen zeigen.
  const femurSchnitt = malKnochen(k["knie-femur-schnitt"], { grad: 0 }, 3, true), femurDahinter = probe(k["knie-femur-schnitt"], { grad: 0 }), femurGanz = probe(k["knie-femur"], { grad: 0 });
  const tibiaSchnitt = malKnochen(k["knie-tibia-schnitt"], tibia, 3);
  const patella = malKnochen(k["knie-patella-schnitt"], scheibe, 4);
  const saum = femurKnorpel(k);

  // Grube zwischen den Rollhügeln: Hier sieht man in die Tiefe, und hier setzen die Kreuzbänder an.
  const grube = flaeche([[-9, 14], [-6, -5], [2, -9], [10, -3], [14, 14]]);
  const kreuz = (welches: "vorn" | "hinten") => {
    const { schienbein, schenkel } = KREUZBAND[welches], unten = T0(...schienbein);
    const mitte = [(unten[0] + schenkel[0]) / 2, (unten[1] + schenkel[1]) / 2];
    return strang([[...ueber(unten, schenkel, 4), 6.5], [...unten, 5], [...mitte, 3.4], [...schenkel, 4.4], [...ueber(schenkel, unten, 4), 6]], 4, 4);
  };
  const vkb = kreuz("vorn"), hkb = kreuz("hinten");
  const vkbFarbe = faser("ligamentum-cruciatum-anterius", 4, 0.1), hkbFarbe = faser("ligamentum-cruciatum-posterius", 4, -0.22);

  const platte = band(([[-15, 29], [-8, 22.5], [2, 19.5], [16, 20], [30, 19.5], [36, 23]] as Punkt[]).map(p => [...T0(...p), 2.4]), false);
  const tibiaKnorpel = knorpelBand("cartilago-articularis", "knorpel", 3, 0.36);
  const scheibenKnorpel = band(([[38, -5], [33, 6], [31, 17], [32.5, 25]] as Punkt[]).map(p => [...stelle(scheibe, ...p), 2.2]), false);
  // Menisken: im Schnitt Keile, außen dick; beim Beugen rutschen sie auf dem Schienbein etwas nach hinten.
  const zurueckAuf = grad * 0.035;
  const keil = (p: Punkt[]) => flaeche(p.map(([u, v]) => T0(u - zurueckAuf, v)), false);
  const meniskusVorn = keil([[13, 18.5], [18, 15.5], [24, 11], [29, 8.5], [33, 11], [33, 19.5], [24, 18.5]]);
  // Der Hinterrand wird beim Beugen zwischen den Knochen flach gedrückt.
  const platt = 1 - grad / 260;
  const meniskusHinten = keil(([[0, 18], [-6, 15.5], [-11, 11], [-16, 9], [-21, 12], [-20, 25], [-14, 24], [-7, 20]] as Punkt[]).map(([u, v]) => [u, 24 + (v - 24) * platt]));
  // Was am Schienbein sitzt, darf nicht vor dem Kniescheibenband herausschauen.
  const vorDemBand = (u: number, v: number) => (hoeckerOrt[0] - pol[0]) * (v - pol[1]) - (hoeckerOrt[1] - pol[1]) * (u - pol[0]) < 0;
  const meniskus = () => setze("meniscus", "zahn", 0.3 + 0.35 * klemme(T.rand / 3) + 0.3 * straehnen(T.rand * 2, T.nx * 9, 1.1, 8, 21), 4);

  const unten = stelle(scheibe, 33, 27), hoecker = T0(32, 58);
  const fett = flaeche([unten, [(unten[0] + hoecker[0]) / 2, (unten[1] + hoecker[1]) / 2], hoecker, T0(30, 44), T0(27, 25), stelle(scheibe, 26, 27)]);
  const hoehle = flaeche([[37, -44], [34, -22], [43, -4], stelle(scheibe, 36, 10), stelle(scheibe, 33, 26), T0(36, 24), T0(14, 26), T0(-19, 29), [-25, 8], [-25, -6], [-18, -18], [-4, -10], [20, -16]]);
  const kapsel = sehnenband([[-23, -10], [-28, 0], [-27, 10], T0(-21, 27), T0(-18, 37)], 1.6);
  const kehle = flaeche([[14, -52], [-2, -36], [-14, -20], [-22, 4], [-31, 2], [-33, -16], [-22, -40], [-6, -58], [8, -66]]);

  m.male((u, v, i, j) => {
    if (patella(u, v)) return true;
    if (scheibenKnorpel(u, v)) return knorpelBand("cartilago-articularis", "knorpel", 4, 0.4)();
    if (kniescheibenband(u, v)) return bandFarbe();
    for (const s of vorn) if (s.lage(u, v)) return maleTeil(s);
    if (!ohneBand && vkb(u, v)) return vkbFarbe();
    if (hkb(u, v)) return hkbFarbe();
    const innen = grube(u, v);
    if ((meniskusVorn(u, v) && !vorDemBand(u, v)) || meniskusHinten(u, v)) return meniskus();
    if (fett(u, v)) return lappen("corpus-adiposum-infrapatellare", "fett", u, v, 4, 0.06);
    // oberhalb der Bruchlinie der ganze Knochen
    if (v < -66 + bruch(u)) { if (femurGanz(u, v)) return setze(K.teil, "knochen", K.hell, 3); }
    else if (femurSchnitt(u, v)) return innen ? setze("femur", "knochen", 0.12 + 0.22 * klemme(1 - T.rand / 5), 2) : true;
    if (!abgeschnitten(u, v) && tibiaSchnitt(u, v)) return true;
    if (platte(u, v) && !vorDemBand(u, v)) return tibiaKnorpel();
    if (saum(i, j)) return setze("cartilago-articularis", "knorpel", 0.62 + 0.3 * licht(-u / 40, -v / 40, 0.6), 3);
    if (femurDahinter(u, v)) return setze(K.teil, "knochen", K.hell * 0.7, 1);
    for (const s of hinten) if (s.lage(u, v)) return maleTeil(s);
    if (innen || (hoehle(u, v) && !(v > 0 && vorDemBand(u, v)))) return setze("capsula-articularis", "glaskoerper", 0.04 + 0.16 * klemme(1 - T.rand / 4) + 0.08 * straehnen(u + v, u - v, 3, 9, 4), 1);
    if (kapsel(u, v)) return faser("capsula-articularis", 2, -0.2)();
    return kehle(u, v) && lappen("corpus-adiposum-popliteum", "fett", u, v, 5, 0.42);
  });
  // Bänder wachsen in den Knochen ein: dort kein dunkler Umriss
  return m.fertig(["femur", "tibia", "patella", "ligamentum-cruciatum-anterius", "ligamentum-cruciatum-posterius", "ligamentum-patellae", "tendo-quadricipitis"]);
}
