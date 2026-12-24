/**
 * Längsschnitt durch Auge und Augenhöhle (Blick nach links) als Pixelbild, und der Augapfel allein.
 * Alle Maße in Millimetern ab der Mitte des Augapfels: x nach hinten, y nach unten.
 */
import type { PixelBild } from "../typen";
import { band, klemme, licht, Maler, P, setze, straehnen, T, zellen, Z, zufall, type Punkt } from "./formen";
import { gesichtsSchnitt, hoehlenGrund, nervLinie, wimpernUndBraue } from "./hoehle";
import type { Rampenname } from "../stil";

export type AugeForm = {
  akkommodation: number;              // 0 = Fernsicht, Linse flach … 1 = ganz nah, Linse kugelig
  pupille: number;                    // Durchmesser in mm, 2 … 8
  laenge: number;                     // Länge des Augapfels in mm, normal 24, 21 … 27
  iris: "blau" | "braun" | "gruen";
};
export const AUGE_NORMAL: AugeForm = { akkommodation: 0, pupille: 4, laenge: 24, iris: "blau" };
export type Kasten = { breite: number; hoehe: number; pxProMm: number; mitteX: number; mitteY: number };

const R = 11.7, MX = 0.3;            // Lederhaut: äußerer Kreis
const HX = -4.4, HR = 7.8;           // Hornhaut
const LX = -6.9;                     // Ebene des Linsenrands
const SCHEIBE = 4.0, FLECK = 0;      // Höhe von blindem und gelbem Fleck

/** Hinter der Mitte wird der Augapfel gestreckt oder gestaucht. */
const streckung = (laenge: number) => (12 + laenge - 24) / 12;

function linsenMasse(a: number) {
  return { vorn: 1.6 + 1.1 * a, hinten: 2.1 + 0.5 * a, hoch: 4.6 - 0.6 * a };
}

export function masse(form: AugeForm) {
  const l = linsenMasse(form.akkommodation);
  return {
    hornhautX: HX - HR,
    linseX: LX,
    linseHalbeHoehe: l.hoch,
    netzhautX: 10.3 * streckung(form.laenge),
    pupilleX: Math.min(-9.0, LX - l.vorn - 0.35),
  };
}

/** Die Form des Augapfels als Frage je Punkt; `fein` = kleinste Schichtdicke (mm), `px` = ein Bildpunkt (mm). */
function augapfel(form: AugeForm, px: number) {
  const a = klemme(form.akkommodation), s = streckung(form.laenge);
  const l = linsenMasse(a), r = klemme(form.pupille / 2, 1, 4);
  const xp = masse(form).pupilleX;
  const irisStoff = `iris-${form.iris}` as Rampenname;
  const irisDick = 0.4 + 0.1 * (r - 1) / 3;
  const iris = band([[-9.3, 5.75, 0.3], [(xp - 9.3) / 2 - 0.12, (r + 5.75) / 2, irisDick], [xp, r + 0.25, irisDick * 0.9]]);
  const irisU = band([[-9.3, -5.75, 0.3], [(xp - 9.3) / 2 - 0.12, -(r + 5.75) / 2, irisDick], [xp, -(r + 0.25), irisDick * 0.9]]);
  const irisX = (y: number) => {
    const t = klemme((Math.abs(y) - r) / (5.75 - r));
    return xp + (-9.3 - xp) * t - 0.45 * t * (1 - t);
  };
  // innere Grenze des Ziliarkörpers, obere Hälfte gespiegelt
  const ziliarRand = [[-9.45, 5.7], [-9.0, 5.15 - 0.2 * a], [-8.4, 4.8 - 0.3 * a], [-7.6, 5.05 - 0.35 * a], [-6.9, 6.0 - 0.25 * a], [-6.2, 7.3], [-5.3, 8.9]];
  const ziliarY = (x: number) => {
    let i = 1;
    while (i < ziliarRand.length - 1 && ziliarRand[i][0] < x) i++;
    const [x0, y0] = ziliarRand[i - 1], [x1, y1] = ziliarRand[i];
    const falten = x > -9.0 && x < -6.7 ? 0.5 * Math.max(0, Math.sin((x + 9.0) * Math.PI * 2 / 0.66)) : 0;
    return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0) - falten;
  };
  const dickeN = Math.max(0.52, 2 * px), dickeA = Math.max(0.46, 2 * px);

  return (x: number, y: number): boolean => {
    const u = x > 0 ? x / s : x;
    const dx = u - MX, rr = Math.hypot(dx, y), rc = Math.hypot(x - HX, y);
    const nx = dx / (rr || 1), ny = y / (rr || 1);
    const winkel = Math.atan2(y, dx);                       // 0 = hinten
    const bogen = winkel * R;
    const schein = licht(nx * 0.7, ny * 0.7, 0.7);

    // Hornhaut
    if (rc <= HR && rc >= HR - 0.62 && x < -9.85) {
      const hx = (x - HX) / HR, hy = y / HR;
      const glanz = Math.hypot(x + 11.45, y + 3.0) < 0.75 ? 0.5 : 0;
      return setze("cornea", "hornhaut", 0.28 + 0.6 * licht(hx * 0.8, hy, 0.5) + glanz + 0.07 * straehnen(bogen, rc, 0.22, 3, 3), 5);
    }
    // Lederhaut mit Schlemm-Kanal
    const t = Math.max(3 * px, 0.6 + (Math.cos(winkel) > 0 ? 0.45 : 0.3) * Math.cos(winkel) ** 2);
    const inWand = rr <= R && rr > R - t;
    if (rr <= R && ((x + 9.68) / Math.max(0.27, 1.5 * px)) ** 2 + ((Math.abs(y) - 5.3) / Math.max(0.19, px)) ** 2 <= 1) {
      return setze("sinus-venosus-sclerae", "vene", 0.45, 3);
    }
    if (inWand && !(rc < HR && Math.abs(y) < 4.9)) {
      if (Math.abs(y - SCHEIBE) < 0.85 && u > 6) return setze("nervus-opticus", "nerv", 0.55 + 0.4 * straehnen(x, y, 0.28, 1.2, 5), 4);
      const tief = (R - rr) / t;
      return setze("sclera", "lederhaut", 0.32 + 0.5 * schein - 0.12 * tief + 0.34 * straehnen(bogen, rr, 0.24, 1.8, 2), 4);
    }
    const e = R - t - rr;                                   // Tiefe unter der Lederhaut
    if (e < 0) {
      // zwischen Hornhaut und Auge: vordere Kammer
      if (rc < HR - 0.62 && x < -9.0 && x < irisX(y)) return kammer("camera-anterior", x, y, r, xp);
      return false;
    }
    const ay = Math.abs(y);
    // Ader- und Netzhaut (ab der gezackten Grenze nach hinten)
    if (u > -5.35) {
      const scheibe = Math.abs(y - SCHEIBE) < 0.85 && u > 6;
      const gelb = !scheibe && u > 6 && Math.abs(y - FLECK) < 1.5;
      if (e < dickeA) {
        if (scheibe) return setze("nervus-opticus", "nerv", 0.5 + 0.4 * straehnen(x, y, 0.28, 1.2, 5), 3);
        zellen(bogen, e, 0.62);
        return setze("choroidea", "aderhaut", 0.45 + 0.2 * schein + (Z.d1 < 0.2 ? 0.34 : 0) - (Z.d1 > 0.36 ? 0.14 : 0), 2);
      }
      const dick = dickeN * (1 + (scheibe ? 0 : 0.4 * klemme(1 - ((y - FLECK) / 1.6) ** 2)));
      if (e < dickeA + dick) {
        const innen = (e - dickeA) / dick;                  // 0 = außen, 1 = zum Glaskörper
        if (scheibe) {
          const mulde = 0.45 * klemme(1 - ((y - SCHEIBE) / 0.6) ** 2);
          if (innen <= 1 - mulde) return setze("discus-nervi-optici", "linse", 0.62 + 0.3 * schein + 0.12 * straehnen(x, y, 0.3, 0.8, 8), 2);
          return glas(x, y);
        }
        if (gelb && Math.abs(y - FLECK) < 0.55) {
          const grube = 0.5 * klemme(1 - ((y - FLECK) / 0.62) ** 2);
          if (innen <= 1 - grube) return setze("fovea-centralis", "gelberfleck", 0.2 + 0.25 * innen, 2);
          return glas(x, y);
        }
        if (gelb) return setze("macula-lutea", "gelberfleck", 0.42 + 0.35 * schein + 0.2 * innen, 2);
        const zapfen = zufall(Math.floor(bogen / 0.3), 17) - 0.5;
        return setze("retina", "netzhaut", 0.4 + 0.3 * schein + (innen > 0.5 ? 0.2 : -0.08) + 0.22 * zapfen, 2);
      }
    }
    // Ziliarkörper und Ziliarmuskel
    if (x > -9.45 && x < -5.3 && ay > ziliarY(x)) {
      if (e < 0.75 + 0.5 * a && x > -9.15 - 0.2 * a && x < -6.45 - 0.4 * a && ay > ziliarY(x) + 0.3) {
        return setze("musculus-ciliaris", "muskel", 0.42 + 0.3 * schein + 0.55 * straehnen(x * 1.3, e, 0.22, 1.1, 6), 3);
      }
      return setze("corpus-ciliare", "ziliar", 0.42 + 0.3 * schein + 0.3 * straehnen(x + ay, x - ay, 0.3, 0.8, 9), 3);
    }
    // Linse
    const tx = (x - LX) / (x < LX ? l.vorn : l.hinten), ty = y / l.hoch;
    const q = Math.hypot(tx, ty);
    if (q <= 1) {
      const innen = Math.hypot((x - LX) / ((x < LX ? l.vorn : l.hinten) - px), y / (l.hoch - px));
      if (innen > 1) return setze("capsula-lentis", "linse", 0.12 + 0.2 * licht(tx, ty, 0.4), 4);
      const schale = Math.sin(q * 17) > 0.45 ? -0.2 : 0;
      const glanz = Math.hypot(tx + 0.4, ty + 0.45) < 0.17 ? 0.4 : 0;
      return setze("lens", "linse", 0.3 + 0.55 * licht(tx * 0.65, ty * 0.65, Math.sqrt(klemme(1 - 0.42 * q * q))) + schale + glanz, 3);
    }
    // Regenbogenhaut
    if (iris(x, y) || irisU(x, y)) {
      const faser = straehnen(T.s, T.quer + T.s * 0.2, 0.22, 0.9, 12);
      return setze("iris", irisStoff, 0.12 + 0.35 * licht(T.nx * T.v, T.ny * T.v, 0.7) + 0.5 * faser + (T.s > T.l * 0.8 ? 0.22 : 0), 4);
    }
    if (ay < r + 0.02 && Math.abs(x - xp) < Math.max(0.17, px)) return setze("pupilla", "pupille", 0.8, 2);
    if (ay < 6.2 && x < irisX(y)) return kammer("camera-anterior", x, y, r, xp);
    if (x < LX - 0.15 + 0.1 * (ay - l.hoch)) return kammer("camera-posterior", x, y, r, xp);
    return glas(x, y);
  };
}

function kammer(teil: string, x: number, y: number, r: number, xp: number): boolean {
  const hell = 0.45 - 0.035 * (y + (x - xp)) + (teil === "camera-posterior" ? -0.2 : 0.12);
  return setze(teil, "kammerwasser", hell + 0.12 * straehnen(x + y, x - y, 0.5, 2.4, 21), 1);
}

function glas(x: number, y: number): boolean {
  const nx = (x - MX) / 11, ny = y / 11;
  const schimmer = 0.025 * Math.sin((x - y) * 1.1 + Math.sin((x + y) * 0.33) * 2);
  // breiteres Raster als bei den anderen Geweben, damit die große Kugel ohne Stufen rund wirkt
  const raster = (((P.i + 2 * P.j) % 5) / 5 - 0.4) * 0.13;
  return setze("corpus-vitreum", "glaskoerper", 0.64 - 0.21 * (nx + ny) - 0.1 * (nx * nx + ny * ny) ** 2 + schimmer + raster, 1);
}

/** Zonulafasern, Äderchen: nach den Flächen als Linien. */
function feinheiten(m: Maler, form: AugeForm) {
  const px = 1 / m.pxProMm;
  const a = klemme(form.akkommodation), l = linsenMasse(a), s = streckung(form.laenge);
  const faeden: [Punkt, Punkt][] = [
    [[LX - 0.75, l.hoch * 0.93], [-8.55, 4.95 - 0.3 * a]],
    [[LX - 0.15, l.hoch], [-8.15, 4.95 - 0.3 * a]],
    [[LX + 0.45, l.hoch * 0.95], [-7.65, 5.15 - 0.35 * a]],
    [[LX - 0.45, l.hoch * 0.97], [-7.0, 5.95 - 0.25 * a]],
    [[LX + 0.65, l.hoch * 0.9], [-7.0, 5.95 - 0.25 * a]],
  ];
  for (const vz of [-1, 1]) faeden.forEach(([p, q], k) => {
    const dx = q[0] - p[0], dy = q[1] - p[1], n = Math.hypot(dx, dy) || 1;
    const bahn: number[][] = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6, w = 0.24 * a * Math.sin(t * Math.PI * 2 + k);
      bahn.push([p[0] + dx * t - (dy / n) * w, vz * (p[1] + dy * t + (dx / n) * w)]);
    }
    m.linie(bahn, "zonula-ciliaris", "knochen", k % 2 ? 0.25 : 0, { auf: ["camera-posterior", "corpus-vitreum", "corpus-ciliare"] });
  });
  // Äste der Netzhautgefäße: einen Bildpunkt über der Innenseite der Netzhaut, nicht über die Sehgrube
  const auf = ["corpus-vitreum", "discus-nervi-optici"];
  const wand = (von: number, bis: number, ab: number) => Array.from({ length: 13 }, (_, i) => {
    const y = von + ((bis - von) * i) / 12;
    let w = Math.asin(y / 9.8), r = 9.8;
    for (let k = 0; k < 3; k++) {
      const t = 0.6 + 0.45 * Math.cos(w) ** 2;
      r = R - t - Math.max(0.46, 2 * px) - Math.max(0.52, 2 * px) - ab;
      w = Math.asin(y / r);
    }
    return [(MX + r * Math.cos(w)) * s, y];
  });
  for (const [von, bis] of [[3.6, 1.9], [4.4, 7.4]]) {
    m.linie(wand(von, bis, 0.6 * px), "arteria-centralis-retinae", "arterie", 0.55, { auf });
    m.linie(wand(von, bis + (von - bis) * 0.25, 1.7 * px), "vena-centralis-retinae", "vene", 0.55, { auf });
  }
}

/** Teile, die nur durch ihre Farbe abgesetzt sind. */
const OHNE_UMRISS = ["iris", "macula-lutea", "fovea-centralis", "tunica-conjunctiva"];

export function zeichneAugapfel(form: AugeForm, kasten: Kasten): PixelBild {
  const m = new Maler(kasten.breite, kasten.hoehe, kasten.pxProMm, kasten.mitteX, kasten.mitteY);
  const px = 1 / kasten.pxProMm, auge = augapfel(form, px);
  const s = streckung(form.laenge);
  const nerv = band(nervLinie(form.laenge - 24).filter(p => p[0] < 17.6 + form.laenge - 24), false);
  m.male((x, y) => {
    if (auge(x, y)) return true;
    if (x > 6 && x < 17 * s + 0.5 && nerv(x, y)) return nervFarbe();
    return false;
  });
  feinheiten(m, form);
  return m.fertig(["corpus-ciliare", "musculus-ciliaris"], OHNE_UMRISS);
}

/** Sehnerv mit Scheide; setzt voraus, dass gerade ein Band des Nervs getroffen wurde. */
export function nervFarbe(): boolean {
  const rund = licht(T.nx * T.v, T.ny * T.v, Math.sqrt(klemme(1 - T.v * T.v)));
  if (Math.abs(T.quer) > 1.55) return setze("vagina-nervi-optici", "sehne", 0.2 + 0.7 * rund + 0.25 * straehnen(T.s, T.quer, 0.25, 2, 14), 3);
  const buendel = Math.floor((T.quer + 5) / 0.48);
  const fuge = (T.quer + 5) / 0.48 - buendel < 0.3 ? -0.2 : 0.08;
  return setze("nervus-opticus", "nerv", 0.2 + 0.6 * rund + fuge + 0.25 * straehnen(T.s, T.quer, 0.48, 1.4, 15), 3);
}

export function zeichneSchnitt(form: AugeForm = AUGE_NORMAL): PixelBild {
  const m = new Maler(320, 240, 6.25, 118, 124);
  const auge = augapfel(form, 0.16);
  const gesicht = gesichtsSchnitt();
  const grund = hoehlenGrund(form.laenge - 24);
  m.male((x, y) => auge(x, y) || gesicht(x, y) || grund.muskelnSchnitt(x, y) || grund.tiefe(x, y, 0));
  feinheiten(m, form);
  grund.gefaesse(m);
  wimpernUndBraue(m);
  return m.fertig(["cutis", "palpebra-superior", "palpebra-inferior", "corpus-ciliare", "musculus-ciliaris"], OHNE_UMRISS);
}
