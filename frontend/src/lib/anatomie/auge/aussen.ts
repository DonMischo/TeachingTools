/**
 * Das Auge in der Augenhöhle von der Seite (Blick nach links, äußere Wand weggenommen):
 * Augapfel, alle äußeren Augenmuskeln und die Tränendrüse. Deckt sich mit `zeichneSchnitt`.
 */
import type { PixelBild } from "../typen";
import type { Rampenname } from "../stil";
import { band, flaeche, klemme, licht, Maler, setze, straehnen, T, zellen, Z } from "./formen";
import {
  hautFarbe, hoehlenGrund, LID_OBEN, LID_UNTEN, LIDHEBER, muskelFarbe, MUSKEL_OBEN, MUSKEL_UNTEN, STIRNHAUT, WANGENHAUT, wimpernUndBraue,
} from "./hoehle";
import type { AugeForm } from "./schnitt";

const R = 11.7, MX = 0.3, HX = -4.4, HR = 7.8;

/** Augapfel als Kugel mit klarer Hornhautkuppel, dahinter Regenbogenhaut und Pupille. */
function kugel(iris: Rampenname) {
  return (x: number, y: number): boolean => {
    const dx = x - MX, q = (dx * dx + y * y) / (R * R);
    const kuppel = x < -9.7 && Math.hypot(x - HX, y) <= HR;
    if (kuppel) {
      const ix = (x + 9.95) / 1.25, iy = y / 4.7;
      if ((ix * 2.3) ** 2 + (iy * 2.35) ** 2 <= 1) return setze("pupilla", "pupille", 0.3 - 0.3 * iy + (Math.hypot(x + 10.15, y + 1.1) < 0.2 ? 0.7 : 0), 4);
      if (ix * ix + iy * iy <= 1) {
        const faser = straehnen(Math.hypot(ix, iy) * 4, Math.atan2(iy, ix) * 4, 0.55, 2.5, 70);
        return setze("iris", iris, 0.42 + 0.24 * (ix + iy) + 0.6 * faser - (ix * ix + iy * iy > 0.78 ? 0.3 : 0), 4);
      }
      const nx = (x - HX) / HR, ny = y / HR;
      const glanz = Math.hypot(x + 11.35, y + 2.9) < 0.7 || Math.hypot(x + 11.0, y + 4.1) < 0.3;
      return setze("cornea", "hornhaut", glanz ? 1 : 0.2 + 0.75 * licht(nx * 0.7, ny, 0.6), 4);
    }
    if (q > 1) return false;
    const nx = dx / R, ny = y / R, nz = Math.sqrt(1 - q);
    const limbus = x < -8.9 && Math.hypot(x - HX, y) < HR + 0.5;
    return setze("sclera", "lederhaut", 0.04 + 0.92 * licht(nx, ny, nz) + 0.1 * straehnen(x + 0.5 * y * y / R, y, 0.3, 2.4, 2) - (limbus ? 0.2 : 0), 4);
  };
}

function muskeln() {
  const seite = band([[-4.0, 0, 4.4], [1, -0.2, 4.35], [6, -0.8, 3.8], [12, -1.6, 2.9], [20, -1.9, 2.1], [30, -0.5, 0.9]]);
  const oben = band(MUSKEL_OBEN.map(([x, y, w]) => [x, y, w * 1.2])), unten = band(MUSKEL_UNTEN.map(([x, y, w]) => [x, y, w * 1.2]));
  const heber = band(LIDHEBER);
  const schraegU = band([[-8.4, 16.4, 1.0], [-5, 14.3, 1.45], [-0.8, 11.2, 1.7], [2.8, 7.6, 1.6], [5.4, 3.6, 1.35], [7, 0, 0.9]]);
  const schraegO = band([[1.4, -13.0, 0.4], [2.0, -11.2, 0.6], [3.2, -9.0, 1.3], [4.8, -6.8, 2.3], [5.6, -5.2, 2.6]]);
  const druese = flaeche([[-9.6, -10.6], [-8.8, -12.4], [-6.6, -13.6], [-3.8, -13.7], [-2.2, -12.6], [-3.2, -11.2], [-4.8, -11.2], [-5.4, -9.8], [-7.2, -10.2], [-8.4, -9.4]]);
  return (x: number, y: number): boolean => {
    if (druese(x, y)) {
      zellen(x, y, 1.15);
      const fuge = Z.d2 - Z.d1 < 0.17;
      return setze("glandula-lacrimalis", "druese", fuge ? 0.18 : 0.56 - 0.42 * (Z.dx + Z.dy) + 0.2 * klemme(T.rand), 5);
    }
    if (x > -3.6 + 0.03 * y * y && seite(x, y)) return muskelFarbe("musculus-rectus-lateralis", 4.6, 4, 58);
    if (heber(x, y)) return muskelFarbe("musculus-levator-palpebrae-superioris", 6.5, 4, 54);
    if (oben(x, y)) return muskelFarbe("musculus-rectus-superior", 3, 3, 50);
    // der untere schräge Muskel kreuzt außen unter dem unteren geraden hindurch, er liegt also davor
    if (schraegU(x, y)) return muskelFarbe("musculus-obliquus-inferior", 0, 3, 62);
    if (unten(x, y)) return muskelFarbe("musculus-rectus-inferior", 3, 3, 52);
    // vom Schrägmuskel ist hier nur die fächerförmige Sehne zu sehen
    if (schraegO(x, y)) return setze("musculus-obliquus-superior", "sehne", 0.3 + 0.55 * licht(T.nx * T.v, T.ny * T.v, 0.7) + 0.45 * straehnen(T.s, T.quer / (0.35 + T.s / 9), 0.35, 4, 64), 3);
    return false;
  };
}

// Lidränder von der Seite: vorn wie im Schnitt, hinten treffen sie sich im äußeren Lidwinkel
const RAND_OBEN = [[-13.4, -4.15], [-11.5, -3.95], [-9.2, -2.8], [-7.4, -1.2], [-6.1, 0.4]];
const RAND_UNTEN = [[-13.1, 5.0], [-11.4, 4.7], [-9.3, 3.6], [-7.4, 2.0], [-6.1, 0.4]];

/** Ungeschnittene Haut: Stirn, Lider, Wange. */
function haut() {
  const stirn = flaeche(STIRNHAUT), wange = flaeche(WANGENHAUT);
  // vom Brauenrand über die Vorderkante zum Lidrand, weiter zum Lidwinkel und hinten zurück
  const oben = flaeche([...LID_OBEN.slice(0, 5), ...RAND_OBEN, [-6.2, -2], [-7.2, -6.5], [-9, -10], [-11.2, -12]], false);
  const unten = flaeche([...LID_UNTEN.slice(9), [-10, 11.6], [-7.8, 8.6], [-6.3, 3.5], ...[...RAND_UNTEN].reverse()], false);
  const falte = band([[-12.4, -10.3, 0.22], [-11.9, -8.4, 0.25], [-10.2, -6.6, 0.2], [-8, -4.4, 0.12]]);
  return (x: number, y: number): boolean => {
    if (x > -6) return false;
    if (oben(x, y)) return hautFarbe("palpebra-superior", x, y, falte(x, y) ? -0.35 : -0.022 * (x + 12));
    if (unten(x, y)) return hautFarbe("palpebra-inferior", x, y, -0.03 * (x + 12));
    if (stirn(x, y) || wange(x, y)) return hautFarbe("cutis", x, y);
    return false;
  };
}

export function zeichneAussen(iris: AugeForm["iris"] = "blau"): PixelBild {
  const m = new Maler(320, 240, 6.25, 118, 124);
  const h = haut(), mu = muskeln(), auge = kugel(`iris-${iris}` as Rampenname), grund = hoehlenGrund(0);
  m.male((x, y) => h(x, y) || mu(x, y) || auge(x, y) || grund.tiefe(x, y, 0.2));

  // feine rote Äderchen auf der Lederhaut
  for (const weg of [
    [[9.5, 5.5], [7, 6.2], [5, 7.8], [2.5, 8.2]], [[7, 6.2], [6.5, 8.4], [4.8, 10]],
    [[-9, -5.6], [-7.4, -6.4], [-5.8, -6.2], [-4.2, -7.4]], [[-5.8, -6.2], [-4.8, -5.2]],
    [[-9.1, 5.4], [-7.6, 6.6], [-5.4, 6.4], [-3.8, 7.6]], [[-5.4, 6.4], [-4.6, 5.3]],
    [[10.5, -3], [8.6, -4.6], [8, -7], [6.4, -8]],
  ]) m.faerbeLinie(weg, "bindehaut", 0.3, "sclera");

  // Lidränder als dunkle Wimpernlinie
  for (const [rand, vz] of [[RAND_OBEN, 1], [RAND_UNTEN, -1]] as const) {
    m.linie(rand, "cilia", "haar", 0.1);
    m.linie(rand.map(([x, y]) => [x, y + 0.16 * vz]), "cilia", "haar", 0.45);
  }
  wimpernUndBraue(m);
  return m.fertig(["cutis", "palpebra-superior", "palpebra-inferior"], ["iris"]);
}
