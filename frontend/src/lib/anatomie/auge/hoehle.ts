/**
 * Alles rund um den Augapfel, das Schnitt und Außenansicht teilen: Knochen, Gehirn, Nebenhöhlen,
 * Fett, Sehnerv, Muskeln, Sehnenring, Lider, Haut, Wimpern und Augenbraue. So decken sich beide Bilder.
 */
import { band, flaeche, glatt, klemme, licht, Maler, setze, straehnen, T, zellen, Z, zufall } from "./formen";
import { nervFarbe } from "./schnitt";

/** Sehnerv vom Augapfel bis zur Spitze der Höhle: [x, y, halbe Breite mit Scheide]. */
export function nervLinie(dx: number): number[][] {
  return glatt([[9.6, 4.05, 0.9], [11.4, 4.2, 0.95], [13.2, 4.5, 2.1], [17, 3.9, 2.1], [22, 1.8, 2.1], [27, 0.7, 2.1], [33, 1.1, 2.1]], 6)
    .map(([x, y, w]) => [x + dx * klemme(1 - (x - 11) / 21), y, w]);
}

// Dach und Boden der Augenhöhle: dünne Knochenplatten, vorn der dicke Augenhöhlenrand
const DACH_UNTEN = [[-9.5, -14.6], [-6, -15.6], [0, -15.9], [8, -15.1], [16, -12.8], [24, -9.4], [33, -5.6]];
const BODEN_OBEN = [[-9.8, 16.6], [-4, 16.7], [3, 16.3], [10, 14.9], [18, 12.2], [26, 9.6], [33, 7.8]];
const PLATTE = 2.5;
const versetzt = (p: number[][], dy: number) => p.map(([x, y]) => [x, y + dy]);

const STIRNBEIN = [[-14.8, -20.5], [-14.9, -17.4], [-14.5, -15.5], [-13.4, -14.1], [-11.4, -13.6], ...DACH_UNTEN, [33, -8.1], [24, -11.9], [16, -15.3], [8, -17.6], [0, -18.4], [-2, -20.5]];
const OBERKIEFER = [[-11.8, 16.6], ...BODEN_OBEN, [33, 10.3], [26, 12.1], [18, 14.7], [10, 17.4], [7.5, 20.5], [-13.4, 20.5], [-13.2, 17.8]];
const HIRN = [[-2, -20.5], [34, -20.5], [34, -8], ...versetzt(DACH_UNTEN, -PLATTE).reverse().slice(0, 5)];
const KIEFERHOEHLE = [...versetzt(BODEN_OBEN, PLATTE).slice(2), [34, 10.3], [34, 21], [7.5, 21]];

function knochenFlaechen() {
  const stirn = flaeche(STIRNBEIN, false), kiefer = flaeche(OBERKIEFER, false), hirn = flaeche(HIRN, false), kh = flaeche(KIEFERHOEHLE, false);
  const keil = flaeche([[29.4, -6.6], [33, -8.4], [33, 10.2], [29.4, 8.8], [30.8, 5.2], [31.2, 1], [30.8, -3.4]]);
  const sinus = flaeche([[-11.9, -17.2], [-10.4, -18.8], [-7.4, -19.3], [-4.6, -18.6], [-4.3, -17.3], [-6.4, -16.8], [-8.6, -17], [-10.4, -16.2], [-11.7, -16.2]]);

  /** Obere Wand der Kieferhöhle an der Stelle x. */
  function wand(x: number) {
    let i = 1;
    while (i < BODEN_OBEN.length - 1 && BODEN_OBEN[i][0] < x) i++;
    const [x0, y0] = BODEN_OBEN[i - 1], [x1, y1] = BODEN_OBEN[i];
    return y0 + PLATTE + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }

  /** Luftraum mit rosa Schleimhaut am Rand; `tief` = Abstand unter der oberen Wand (0…1). */
  function hohlraum(teil: string, x: number, y: number, tief: number) {
    if (T.rand < 0.42) return setze(teil, "bindehaut", 0.58 - 0.25 * (T.nx + T.ny), 3);
    // im Schatten unter der oberen Wand dunkel, nach unten weich heller
    return setze(teil, "pupille", 0.68 + 0.34 * klemme(tief) + 0.2 * straehnen(x + y, x - y, 0.9, 1.6, 35), 2);
  }

  /** Stirnlappen: gewundene Furchen zwischen runden Windungen, darunter die helle harte Hirnhaut. */
  function gehirn(x: number, y: number) {
    if (T.ny > 0.35 && T.rand < 0.45) return setze("lobus-frontalis", "sehne", 0.7, 3);
    const welle = (a: number, b: number) => Math.sin(a * 0.95 + 2.1 * Math.sin(b * 0.55)) + Math.sin(b * 1.25 + 1.9 * Math.sin(a * 0.45 + 1));
    const f = welle(x, y), fuge = Math.abs(f);
    // zum Licht hin (oben links) wird jede Windung heller
    const hang = Math.abs(welle(x - 0.45, y - 0.45)) - fuge;
    let h = 0.6 - 0.28 * hang + 0.1 * straehnen(x + y, x - y, 0.3, 0.6, 37);
    if (fuge < 0.17) h = 0.08; else if (fuge < 0.42) h -= 0.12; else if (fuge > 1.3) h += 0.1;
    return setze("lobus-frontalis", "gehirn", h, 3);
  }

  return (x: number, y: number): boolean => {
    if (sinus(x, y)) return hohlraum("sinus-frontalis", x, y, (y + 18.8) / 2.2);
    if (stirn(x, y)) return knochenFarbe("os-frontale", x, y);
    if (kiefer(x, y)) return knochenFarbe("maxilla", x, y);
    if (keil(x, y)) return knochenFarbe("os-sphenoidale", x, y);
    if (hirn(x, y)) return gehirn(x, y);
    if (kh(x, y)) return hohlraum("sinus-maxillaris", x, y, (y - wand(x)) / 4.5);
    return false;
  };
}

/** Schwammknochen: ungleiche, längliche Poren, in der Mitte gehäuft; außen eine dichte Rinde. */
function knochenFarbe(teil: string, x: number, y: number): boolean {
  const kante = -(T.nx * -0.5 + T.ny * -0.6);                    // Kante zum Licht hin ist heller
  const rand = T.rand;
  const korn = straehnen(x + 0.4 * y, y, 0.3, 0.45, 31);
  if (rand < 0.55) return setze(teil, "knochen", 0.78 - 0.22 * kante + 0.1 * korn, 3);
  zellen(x * 0.62 + 0.45 * Math.sin(y * 2.3 + x * 0.7), y + 0.4 * Math.sin(x * 1.9), 0.82);
  const pore = Z.h < 0.82 ? (0.1 + 0.34 * ((Z.h * 7.3) % 1)) * klemme(rand - 0.35, 0.35, 1) : 0;
  if (Z.d1 < pore) return setze(teil, "knochen", Z.dy + Z.dx > 0.05 ? 0.38 : 0.16, 3);
  return setze(teil, "knochen", (Z.d2 - Z.d1 < 0.13 ? 0.76 : 0.62) + 0.1 * korn, 3);
}

function fettFarbe(x: number, y: number, dunkel: number): boolean {
  zellen(x + 0.25 * Math.sin(y * 1.7), y, 1.9);
  const rund = -0.5 * Z.dx - 0.6 * Z.dy;
  let h = 0.55 + 0.2 * rund + 0.12 * (Z.h - 0.5) - 0.005 * (x + 2 * y);
  if (Z.d2 - Z.d1 < 0.2) h = 0.2;
  else if (Math.hypot(Z.dx + 0.3, Z.dy + 0.36) < 0.17) h = 0.98;
  return setze("corpus-adiposum-orbitae", "fett", h - dunkel, 1);
}

/** Muskel als rundes Band: Fasern längs, Sehne (hell) in den ersten `sehne` mm. */
export function muskelFarbe(teil: string, sehne: number, z: number, saat: number): boolean {
  const rund = licht(T.nx * T.v * 0.95, T.ny * T.v * 0.95, Math.sqrt(klemme(1 - 0.9 * T.v * T.v)));
  const faser = straehnen(T.s, T.quer, 0.27, 2.6, saat);
  const istSehne = T.s < sehne + 1.6 * straehnen(0, T.quer, 0.3, 2, saat + 1);
  if (istSehne) return setze(teil, "sehne", 0.2 + 0.7 * rund + 0.3 * faser, z);
  return setze(teil, "muskel", 0.1 + 0.68 * rund + 0.48 * faser, z);
}

// Lider: außen die Hautfalte, innen liegen sie dem Augapfel an (Kreise von Leder- und Hornhaut)
export const LID_OBEN = [[-12.2, -11.8], [-12.4, -10.2], [-13.2, -8.4], [-13.85, -6.4], [-13.85, -4.9], [-13.4, -4.15], [-12.3, -3.85], [-11.35, -4.35], [-11.0, -5.5], [-10.4, -7], [-9.55, -8.4], [-9.0, -9.3], [-10.2, -10.6], [-11.4, -11.6]];
export const LID_UNTEN = [[-11.4, 12], [-10.2, 10.6], [-9.1, 9.3], [-9.7, 8.4], [-10.4, 7.1], [-11.05, 5.6], [-11.6, 4.85], [-12.4, 4.6], [-13.1, 5.0], [-13.55, 5.9], [-13.5, 7.2], [-12.9, 9], [-12.2, 10.8], [-12.2, 12.4]];
export const STIRNHAUT = [[-15.6, -20.5], [-16.3, -17.6], [-16.2, -15.6], [-14.8, -13.7], [-12.8, -12.7], [-12.1, -11.4], [-10.4, -11.8], [-11.2, -13.2], [-13, -14.4], [-14, -15.8], [-14.3, -17.5], [-13.8, -20.5]];
export const WANGENHAUT = [[-12.1, 11.8], [-12.5, 12.8], [-13.3, 14.4], [-14.3, 16.2], [-14.9, 18.2], [-15.1, 20.5], [-12.9, 20.5], [-12.7, 18.2], [-12, 16.2], [-11, 14.2], [-10.2, 12]];

export function hautFarbe(teil: string, x: number, y: number, extra = 0): boolean {
  const kante = klemme(1 - T.rand / 1.3) * (T.nx * -0.5 + T.ny * -0.6);
  zellen(x, y, 0.62);
  const poren = Z.d1 < 0.14 ? -0.16 : Z.d2 - Z.d1 < 0.09 ? 0.1 : 0;
  return setze(teil, "haut", 0.55 + 0.34 * kante + poren + 0.07 * (Z.h - 0.5) + extra, 4);
}

/** Lider und Bindehaut im Schnitt, dazu die Haut von Stirn und Wange. */
export function gesichtsSchnitt() {
  const oben = flaeche(LID_OBEN, false), unten = flaeche(LID_UNTEN, false);
  const stirn = flaeche(STIRNHAUT), wange = flaeche(WANGENHAUT);
  // Bindehaut: zwei dünne Blätter mit dunklem Spalt, verbunden in der Umschlagfalte
  const blatt = (vz: number, r: number, von: number, bis: number, w: number) => {
    const p: number[][] = [];
    for (let k = 0; k <= 8; k++) {
      const b = ((von + ((bis - von) * k) / 8) * Math.PI) / 180;
      p.push([0.3 + r * Math.cos(b), -vz * r * Math.sin(b), w]);
    }
    return band(p, false);
  };
  const binde = [1, -1].flatMap(vz => [blatt(vz, 11.88, 127, 153.5, 0.19), blatt(vz, 12.42, 127, 153, 0.19)]);
  const spalt = [1, -1].map(vz => blatt(vz, 12.15, 128.5, 154, 0.1));
  const falte = [1, -1].map(vz => band([11.88, 12.15, 12.42].map((r, k) => {
    const b = ((127 - (k === 1 ? 2.6 : 0)) * Math.PI) / 180;
    return [0.3 + r * Math.cos(b), -vz * r * Math.sin(b), 0.2];
  })));
  // vorn folgt das innere Blatt dem Lidrand über die Hornhaut
  const rand = [
    band([[-10.85, -6.45, 0.19], [-11.15, -5.3, 0.19], [-11.45, -4.45, 0.18]]),
    band([[-10.85, 6.45, 0.19], [-11.2, 5.5, 0.19], [-11.6, 4.95, 0.18]]),
  ];
  const ringmuskel = [
    band([[-11.7, -11.4, 0.4], [-12.1, -9.8, 0.45], [-12.85, -8, 0.45], [-13.2, -6.2, 0.45], [-13.0, -5.0, 0.35]]),
    band([[-12.85, 6.1, 0.4], [-12.6, 7.6, 0.45], [-12.05, 9.4, 0.45], [-11.45, 11.2, 0.45]]),
  ];
  const platte = [
    band([[-11.85, -4.8, 0.4], [-11.8, -6.0, 0.58], [-11.15, -7.6, 0.56], [-10.25, -8.9, 0.32]]),
    band([[-11.95, 5.5, 0.4], [-11.65, 6.7, 0.5], [-11.0, 8.0, 0.46], [-10.25, 9.0, 0.28]]),
  ];
  const heber = band(LIDHEBER);
  return (x: number, y: number): boolean => {
    if (x > -5.5) return false;
    const bindeHell = () => setze("tunica-conjunctiva", "bindehaut", 0.42 + 0.22 * licht(T.nx * T.v, T.ny * T.v, 0.6) + 0.14 * straehnen(T.s, T.quer, 0.2, 0.7, 40), 4);
    if (binde.some(b => b(x, y)) || falte[0](x, y) || falte[1](x, y) || rand[0](x, y) || rand[1](x, y)) return bindeHell();
    if (spalt[0](x, y) || spalt[1](x, y)) return setze("tunica-conjunctiva", "aderhaut", 0.2, 2);
    for (let k = 0; k < 2; k++) {
      const lid = k ? unten : oben, teil = k ? "palpebra-inferior" : "palpebra-superior";
      if (platte[k](x, y)) {
        const druese = Math.sin(T.s * 7.5) > 0.2 && Math.abs(T.v) < 0.55;
        return setze("tarsus", druese ? "fett" : "sehne", druese ? 0.55 : 0.35 + 0.4 * licht(T.nx * T.v, T.ny * T.v, 0.7), 5);
      }
      // die Sehne des Lidhebers zieht in das Oberlid bis zur Lidplatte
      if (!k && heber(x, y)) return muskelFarbe("musculus-levator-palpebrae-superioris", 6.5, 4, 54);
      if (ringmuskel[k](x, y)) {
        // Fasern laufen quer zum Schnitt: man sieht runde Bündel
        zellen(x, y, 0.56);
        return setze("musculus-orbicularis-oculi", "muskel", Z.d2 - Z.d1 < 0.12 ? 0.2 : 0.62 - 0.6 * (Z.dx + Z.dy), 5);
      }
      if (lid(x, y)) return hautFarbe(teil, x, y);
    }
    if (stirn(x, y) || wange(x, y)) return hautFarbe("cutis", x, y);
    return false;
  };
}

export const MUSKEL_OBEN = [[-4.6, -11.15, 0.35], [-1, -11.85, 0.6], [4, -11.65, 1.0], [10, -10.35, 1.2], [17, -8.0, 1.15], [24, -4.6, 0.95], [30, -1.6, 0.6]];
export const MUSKEL_UNTEN = [[-5.0, 11.15, 0.35], [-1, 12.0, 0.6], [4, 12.25, 1.05], [10, 11.8, 1.2], [17, 9.9, 1.1], [24, 6.6, 0.9], [30, 3.8, 0.6]];
export const LIDHEBER = [[-10.4, -8.9, 0.22], [-10.9, -10.2, 0.25], [-9.9, -11.9, 0.3], [-6.5, -13.5, 0.5], [-1, -14.2, 0.7], [4, -13.95, 0.75], [10, -12.95, 0.8], [17, -10.75, 0.8], [24, -7.4, 0.7], [30, -3.2, 0.5]];

export function hoehlenGrund(dx: number) {
  const oben = band(MUSKEL_OBEN), unten = band(MUSKEL_UNTEN), heber = band(LIDHEBER);
  const nerv = band(nervLinie(dx), false);
  const knochen = knochenFlaechen();
  const augenhoehle = flaeche([...DACH_UNTEN, [33, 8], ...[...BODEN_OBEN].reverse(), [-13, 17], [-12.6, 12], [-9, 9], [-9, -9], [-12.2, -12.2], [-13, -14.3]], false);

  function ringFarbe(x: number, y: number): boolean {
    for (const cy of [-1.75, 3.95]) {
      const nx = (x - 29.9) / 1.45, ny = (y - cy) / 1.05, q = nx * nx + ny * ny;
      if (q <= 1) return setze("anulus-tendineus-communis", "sehne", 0.15 + 0.7 * licht(nx * 0.8, ny * 0.8, Math.sqrt(1 - q * 0.6)) + 0.25 * straehnen(y, x, 0.3, 0.8, 33), 4);
    }
    return false;
  }

  /** Was hinter allem liegt: Ring, Sehnerv, Knochen, Fett. `dunkel` rückt das Fett nach hinten. */
  function tiefe(x: number, y: number, dunkel: number): boolean {
    if (ringFarbe(x, y)) return true;
    if (x > 8 && nerv(x, y)) return nervFarbe();
    if (knochen(x, y)) return true;
    if (augenhoehle(x, y)) return fettFarbe(x, y, dunkel);
    return false;
  }

  return {
    tiefe,
    muskelnSchnitt(x: number, y: number): boolean {
      // Unterer schräger Muskel, quer getroffen
      const nx = (x + 1) / 2.1, ny = (y - 14.35) / 1.15, q = nx * nx + ny * ny;
      if (q <= 1) {
        zellen(x, y, 0.65);
        const rund = licht(nx * 0.8, ny * 0.8, Math.sqrt(1 - q * 0.7));
        return setze("musculus-obliquus-inferior", "muskel", (Z.d2 - Z.d1 < 0.12 ? 0.1 : 0.2) + 0.65 * rund - 0.4 * (Z.dx + Z.dy), 3);
      }
      if (oben(x, y)) return muskelFarbe("musculus-rectus-superior", 3, 3, 50);
      if (unten(x, y)) return muskelFarbe("musculus-rectus-inferior", 3, 3, 52);
      if (heber(x, y)) return muskelFarbe("musculus-levator-palpebrae-superioris", 6.5, 3, 54);
      return false;
    },
    /** Zentralarterie und -vene: von unten in den Sehnerv und in ihm zum Auge. */
    gefaesse(m: Maler) {
      const weg = [[22.6 + dx * 0.4, 6.8], [21.2 + dx * 0.5, 4.4], [19.5 + dx * 0.6, 2.8], [16 + dx * 0.8, 4.1], [13 + dx, 4.45], [11 + dx, 4.15], [9.8 + dx, 3.95]];
      const auf = ["nervus-opticus", "vagina-nervi-optici", "discus-nervi-optici", "corpus-adiposum-orbitae"];
      m.linie(weg, "arteria-centralis-retinae", "arterie", 0.6, { auf, dy: -1 });
      m.linie(weg, "vena-centralis-retinae", "vene", 0.6, { auf });
    },
  };
}

/** Wimpern an beiden Lidrändern und die Augenbraue. */
export function wimpernUndBraue(m: Maler) {
  for (let k = 0; k < 4; k++) {
    const ox = -13.75 + k * 0.42, oy = -4.4 + k * 0.17;
    m.linie([[ox, oy], [ox - 1.3, oy + 0.75 - k * 0.08], [ox - 2.5, oy + 0.45], [ox - 3.3 + k * 0.2, oy - 0.7]], "cilia", "haar", k % 2 ? 0.45 : 0.1);
  }
  for (let k = 0; k < 3; k++) {
    const ux = -13.25 + k * 0.45, uy = 5.25 - k * 0.17;
    m.linie([[ux, uy], [ux - 1.1, uy + 0.15], [ux - 1.9, uy + 0.75], [ux - 2.3, uy + 1.6]], "cilia", "haar", k % 2 ? 0.45 : 0.1);
  }
  // Braue: ein schmaler Haaransatz auf der Haut, darüber kurze, schräg anliegende Härchen
  const ansatz = band([[-16.1, -18.0, 0.12], [-16.2, -16.6, 0.32], [-15.8, -15.1, 0.32], [-15.0, -14.1, 0.12]]);
  m.male((x, y) => ansatz(x, y) && setze("supercilium", "haar", 0.45 + 0.8 * straehnen(x - y, x + y, 0.22, 0.7, 60), 5));
  for (let k = 0; k < 17; k++) {
    const t = k / 16, x = -16.2 - 0.4 * Math.sin(t * 2.6) + 1.4 * t * t * t, y = -18.0 + t * 4.1;
    const l = 1.1 + 0.8 * zufall(k, 3);
    m.linie([[x + 0.2, y + 0.15], [x - 0.3 * l, y - 0.3 * l], [x - 0.5 * l, y - 0.8 * l]], "supercilium", "haar", 0.05 + 0.7 * zufall(k, 5));
  }
}
