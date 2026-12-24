/**
 * Die Nahaufnahmen zum Weg der Nahrung (240 × 190): Mund von der Seite, Speiseröhre und Magen, dazu der Darm aus
 * bildDarm.ts. `standbild` zeichnet, was je Stellung steht, `bewegt` setzt Bissen, Säfte und Bausteine darauf.
 * Und der Bissen im Übersichtsbild.
 */
import { band, flaeche, klemme, setze, straehnen, T, zellen, Z, zufall } from "../auge/formen";
import { lappen, rundung } from "../ohr/formenOhr";
import type { PixelBild } from "../typen";
import { dickdarm, dickdarmBewegt, enddarm, maler, wand, zottenbild, zottenBewegt, zwoelffinger, zwoelffingerBewegt } from "./bildDarm";
import { klecks, kopie, pixel } from "./malen";
import type { StationId } from "./weg";

/** So viele Stellungen haben Mund, Speiseröhre und Magen. */
export const PHASEN = 12;
/** Takte je Stellung: Kauen rasch, Speiseröhre und Magen gemächlicher. */
const TEMPO: Partial<Record<StationId, number>> = { mund: 1, speiseroehre: 2, magen: 2 };
export const phase = (id: StationId, t: number) => (TEMPO[id] ? Math.floor(t / TEMPO[id]) % PHASEN : 0);

// ---------- 1 Mund ----------

const GELENK = [160, 50];
/** Der Unterkiefer dreht um das Kiefergelenk: So weit ist er an der Stelle x gesenkt. */
const senke = (x: number, auf: number) => auf * klemme((GELENK[0] - x) / 95);
const kieferWeite = (f: number) => 15 * (0.5 - 0.5 * Math.cos((2 * Math.PI * f) / PHASEN));

const ZAEHNE_SEITE = [
  ["incisivus-medialis", 44, 9], ["incisivus-lateralis", 53, 9], ["caninus", 62, 10], ["premolaris-primus", 73, 12],
  ["premolaris-secundus", 86, 12], ["molaris-primus", 99, 18], ["molaris-secundus", 118, 17],
] as const;

/** Krone eines Zahns, Kauseite bei y = 0, Zahnfleisch bei y = −hoch. */
function krone(art: string, x: number, b: number) {
  const hoch = art.startsWith("molaris") ? 17 : art.startsWith("premolaris") ? 18 : 20;
  const unten = art === "caninus" ? [[x + b - 1, -5], [x + b / 2, 2], [x + 1, -5]]
    : art.startsWith("molaris") ? [[x + b - 1, -1], [x + b * 0.72, 1], [x + b / 2, -3], [x + b * 0.28, 1], [x + 1, -1]]
    : art.startsWith("premolaris") ? [[x + b - 1, -2], [x + b * 0.7, 0.5], [x + b / 2, -2.5], [x + b * 0.3, 0.5], [x + 1, -2]]
    : [[x + b - 1.5, 0], [x + 1.5, 0]];
  return flaeche([[x + 1.5, -hoch], [x + b - 1.5, -hoch], [x + b, -hoch * 0.4], ...unten, [x, -hoch * 0.4]], false);
}

const KAUEBENE = 92;

/** Wölbung einer Zahnkrone: u quer (0 … 1), `tief` = Abstand von der Kaukante. */
function zahnHell(u: number, tief: number, art: string) {
  const furche = art.startsWith("molaris") && Math.abs(u - 0.5) < 0.05 && tief < 11 ? -0.35 : 0;
  return 0.86 - 1.5 * (u - 0.32) ** 2 - (u > 0.76 ? 0.22 : 0) - (tief > 12 ? 0.25 : 0) + furche;
}

let kopfFeld: Float32Array | null = null;
/** Helligkeit des Kopfumrisses je Bildpunkt, −1 außerhalb. Er steht still und wird darum nur einmal berechnet. */
function kopfHell(i: number, j: number) {
  if (!kopfFeld) {
    // von der Stirn über Nase, Lippen und Kinn zum Hals
    const kopf = flaeche([[60, -8], [42, 14], [32, 28], [12, 46], [13, 52], [28, 56], [27, 66], [35, 76], [40, 86], [38, 96], [30, 106], [33, 118], [27, 134], [36, 152], [64, 160], [100, 166], [112, 180], [112, 200], [222, 200], [228, 120], [232, 60], [220, 14], [200, -8]]);
    kopfFeld = Float32Array.from({ length: 240 * 190 }, (_, k) => (!kopf((k % 240) + 0.5, Math.floor(k / 240) + 0.5) ? -1
      : T.rand < 3 ? 0.55 - 0.35 * klemme(T.nx + T.ny) : 0.04 + 0.12 * klemme(1 - T.rand / 16)));
  }
  return i < 240 && j < 190 ? kopfFeld[j * 240 + i] : -1;
}

function mund(f: number): PixelBild {
  const auf = kieferWeite(f), schub = 3 * Math.sin((2 * Math.PI * f) / PHASEN);
  const oben = ZAEHNE_SEITE.map(([art, x, b]) => [art, krone(art, x, b), x, b] as const);
  const oberkiefer = flaeche([[38, 50], [66, 42], [112, 40], [138, 46], [146, 66], [138, 74], [44, 76], [36, 66]]);
  const unterkiefer = flaeche([[40, 116], [62, 112], [134, 112], [146, 96], [149, 58], [156, 47], [167, 49], [166, 64], [163, 118], [152, 134], [110, 142], [62, 143], [44, 136]]);
  const rachen = band([[134, 66, 8], [164, 84, 13], [180, 114, 14], [184, 150, 12], [186, 196, 11]]);
  const zunge = band([[50, 108, 5], [70 + schub, 101, 11], [104 + schub, 99 - schub, 15], [140 + schub, 100, 14], [160, 118, 13], [168, 138, 9]]);
  const ohr = flaeche([[180, 24], [192, 18], [205, 26], [207, 44], [199, 60], [190, 68], [182, 62], [181, 46], [177, 34]]);
  const parotis = flaeche([[158, 58], [180, 54], [192, 72], [188, 98], [172, 112], [160, 100], [154, 76]]);
  const ohrgang = band([[162, 74, 2.6], [148, 66, 2.4], [132, 66, 2.2], [122, 73, 2]]);
  const unterzunge = flaeche([[58, 122], [76, 118], [98, 122], [104, 132], [84, 136], [62, 132]]);
  const unterzungengang = band([[66, 124, 2], [56, 114, 1.8], [54, 106, 1.6]]);

  const m = maler();
  m.male((x, y) => {
    const yu = y - senke(x, auf);
    // obere Zahnreihe samt Zahnfleisch, vor allem anderen
    for (const [art, zahn, zx, b] of oben) {
      if (zahn(x, y - KAUEBENE)) {
        return setze(`dens-${art}-superior`, "zahn", zahnHell((x - zx) / b, KAUEBENE - y, art), 5);
      }
    }
    for (const [art, zahn, zx, b] of oben) {
      if (zahn(x, KAUEBENE - yu)) return setze(`dens-${art}-inferior`, "zahn", zahnHell((x - zx) / b, yu - KAUEBENE, art) - 0.05, 5);
    }
    if (y >= 68 && y < 76 + 1.6 * Math.sin(x / 2.2) && x >= 43 && x < 137) return setze("gingiva", "zunge", 0.72 - (y - 68) / 30, 4);
    if (yu >= 108 - 1.6 * Math.sin(x / 2.2) && yu < 117 && x >= 43 && x < 137) return setze("gingiva", "zunge", 0.66 - (yu - 108) / 30, 4);
    if (ohr(x, y)) {
      const mulde = Math.hypot((x - 191) / 1.2, (y - 42) / 1.8);
      return setze("haut-mund", "haut", mulde < 8 ? 0.2 + 0.05 * mulde : 0.62 - 0.45 * klemme(1 - T.rand / 4) * (T.nx + T.ny), 3);
    }
    if (ohrgang(x, y)) return setze("glandula-parotidea", "speicheldruese", 0.35 + 0.65 * rundung(), 5);
    if (parotis(x, y)) return lappen("glandula-parotidea", "speicheldruese", x, y, 7, 0.02, 4);
    if (unterzungengang(x, yu)) return setze("glandula-sublingualis", "speicheldruese", 0.35 + 0.65 * rundung(), 5);
    if (unterzunge(x, yu)) return lappen("glandula-sublingualis", "speicheldruese", x, yu, 6, 0.05, 4);
    if (oberkiefer(x, y)) {
      zellen(x, y, 6);
      return setze("maxilla", "knochen", (T.rand < 3 ? 0.8 - 0.3 * klemme(T.nx + T.ny) : Z.d1 < 1.2 ? 0.45 : 0.62), 3);
    }
    if (unterkiefer(x, yu)) {
      zellen(x, yu, 6);
      return setze("mandibula", "knochen", (T.rand < 3 ? 0.76 - 0.3 * klemme(T.nx + T.ny) : Z.d1 < 1.2 ? 0.4 : 0.56), 3);
    }
    if (zunge(x, yu + 2)) {
      const papillen = T.v < -0.55 && zufall(Math.floor(x / 2), Math.floor(y / 2)) > 0.6 ? 0.18 : 0;
      return setze("lingua", "zunge", 0.18 + 0.6 * rundung(0.8) + papillen + 0.25 * straehnen(x + y * 0.6, y - x * 0.3, 2, 9, 4), 2);
    }
    if (rachen(x, y)) {
      if (Math.abs(T.v) < 0.55) return setze("pharynx", "pupille", 0.55 + 0.4 * Math.abs(T.v), 1);
      return setze("pharynx", "speiseroehre", 0.3 + 0.5 * rundung(0.6) + 0.2 * straehnen(T.s, T.quer, 2, 8, 6), 2);
    }
    // Mundhöhle zwischen den Kiefern
    if (x > 42 && x < 150 && y > 60 && yu < 116) return setze("mundhoehle", "pupille", 0.35 + 0.3 * klemme((y - 80) / 40), 1);
    const hinten = kopfHell(Math.floor(x), Math.floor(yu > 86 ? yu : y));
    if (hinten >= 0) return setze("kopfumriss", "haut", hinten, 0);
    return false;
  });
  const bild = m.fertig();
  // Die Haut und die Mundhöhle sind keine eigenen Teile: nicht antippbar.
  for (const id of ["haut-mund", "mundhoehle", "kopfumriss"]) {
    const nr = bild.teile.findIndex(t => t.teil === id) + 1;
    if (nr) bild.ids.forEach((n, i) => { if (n === nr) bild.ids[i] = 0; });
  }
  return bild;
}

/** Bissen zwischen den Backenzähnen, Speichel aus beiden Gängen. */
function mundBewegt(b: PixelBild, t: number) {
  const f = phase("mund", t), auf = kieferWeite(f);
  const mitte = KAUEBENE + senke(112, auf) / 2, hoch = klemme(senke(112, auf) / 2 + 3, 3, 9);
  klecks(b, 112, mitte, 17 - hoch * 0.6, "speicheldruese", "kreis", hoch);
  for (let k = 0; k < 16; k++) {
    const x = 100 + 24 * zufall(k, 1), y = mitte + (zufall(k, 2) - 0.5) * hoch * 1.5;
    pixel(b, x, y, k % 3 ? "fett" : "leber", k % 3 ? 2 : 3);
  }
  // Krümel, die schon abgebissen sind
  for (const [x, dy] of [[84, 1], [90, 3], [137, 2]]) klecks(b, x, KAUEBENE + senke(x, auf) - 1 - (dy > 2 ? 1 : 0), 2, "speicheldruese");
  for (let k = 0; k < 3; k++) {
    const u = ((t / 16 + k / 3) % 1);
    klecks(b, 122 - 6 * u, 75 + (mitte - 75) * u, 2.2, "liquor");
    const yStart = 106 + senke(54, auf);
    klecks(b, 54 + 44 * u, yStart + (mitte - yStart) * u - 6 * Math.sin(Math.PI * u), 2.2, "liquor");
  }
}

// ---------- 2 Speiseröhre ----------

const BISSEN_Y = (f: number) => 34 + (f * 118) / (PHASEN - 1);

/** Halbe Weite der Lichtung: eng in Ruhe, weit am Bissen, zugeschnürt dahinter (mundwärts). */
export function weite(y: number, bissen: number) {
  const ruhe = 5 + 2.4 * Math.sin(y / 3.1) * Math.sin(y / 7);
  const bauch = Math.exp(-(((y - bissen) / 15) ** 2)), ring = Math.exp(-(((y - bissen + 26) / 9) ** 2));
  return klemme(ruhe * (1 - ring) + (21 - ruhe) * bauch + 0.8 * ring, 0.8, 23);
}

function speiseroehre(f: number): PixelBild {
  const yb = BISSEN_Y(f);
  const m = maler();
  m.male((x, y) => {
    const d = Math.abs(x - 120), innen = weite(y, yb), ring = Math.exp(-(((y - yb + 26) / 9) ** 2));
    // unten weitet sich die Röhre in den Magen
    const unten = klemme((y - 168) / 22) ** 2;
    const aussen = 36 + 0.75 * (innen - 6) - 2 * ring + 34 * unten;
    const lw = innen + 30 * unten;
    if (d >= aussen) return false;
    const hell = (x < 120 ? 0.08 : -0.1) - 0.14 * klemme((d - aussen + 9) / 9);
    if (d < lw) return setze("oesophagus", "pupille", 0.35 + 0.55 * klemme(d / lw), 1);
    wand("oesophagus", "speiseroehre", d, lw, aussen, y, hell);
    // Der Ring: Ringmuskel zusammengezogen, dicker und kräftiger gefärbt
    if (ring > 0.5 && d > lw + 7 && d < aussen - 7) {
      zellen(d, y, 4.2);
      return setze("tunica-muscularis", "arterie", Z.d2 - Z.d1 < 0.9 ? 0.1 : 0.55 + hell - 0.09 * (Z.dx + Z.dy), 4);
    }
    return true;
  });
  return m.fertig();
}

function speiseBewegt(b: PixelBild, t: number) {
  const yb = BISSEN_Y(phase("speiseroehre", t));
  klecks(b, 120, yb, weite(yb, yb) - 2, "speicheldruese", "kreis", 17);
  for (let k = 0; k < 22; k++) pixel(b, 108 + 24 * zufall(k, 5), yb - 11 + 22 * zufall(k, 6), k % 3 ? "fett" : "leber", k % 3 ? 2 : 3);
  // Pfeile: wohin sich der Ring bewegt
  const ay = yb - 26;
  for (const x of [72, 168]) {
    for (let k = 0; k < 12; k++) { pixel(b, x, ay - 6 + k, "zahn", 4); pixel(b, x + 1, ay - 6 + k, "zahn", 4); }
    for (let k = 0; k < 5; k++) for (let dx = -k; dx <= k + 1; dx++) pixel(b, x + dx, ay + 10 - k, "zahn", 5);
  }
}

// ---------- 3 Magen ----------

const SPIEGEL = 74;
/** Mitte und halbe Außenweite des Magens, vom Grund bis zum Pförtner. */
const MAGEN = [[168, 46, 28], [186, 76, 44], [176, 118, 45], [140, 142, 37], [106, 144, 28], [84, 130, 19], [72, 122, 17]];
export const pfoertnerOffen = (f: number) => f >= 9;

function magen(f: number): PixelBild {
  const sack = band(MAGEN);
  const rohr = band([[96, -6, 14], [118, 16, 13], [138, 40, 13], [156, 62, 14]]);
  const darm = band([[76, 124, 14], [56, 108, 17], [34, 110, 17], [22, 132, 16], [20, 170, 15], [21, 198, 15]]);
  const m = maler();
  m.male((x, y) => {
    // Lichtung: Magen, Speiseröhre und Darm zusammen
    // Werte festhalten: Jede weitere Form überschreibt T.
    let inS = false, dS = 0, innenS = 0, aussenS = 0, s = 0, hellS = 0;
    if (sack(x, y)) {
      const d = Math.abs(T.quer), aussen = d + T.rand, L = T.l;
      // zwei Knetwellen, die vom Magenkörper zum Pförtner laufen
      let welle = 0;
      for (const k of [0, 0.5]) {
        const w = 66 + (L - 78) * ((f / PHASEN + k) % 1);
        welle = Math.max(welle, Math.exp(-(((T.s - w) / 15) ** 2)));
      }
      const zu = klemme((T.s - (L - 13)) / 6);
      let innen = aussen - 13 - welle * Math.min(14, aussen * 0.4) + 0.7 * Math.sin(T.s / 4.5);
      innen = innen * (1 - zu) + (pfoertnerOffen(f) ? 5 : 0.6) * zu;
      inS = true; dS = d; innenS = Math.max(0.6, innen); aussenS = aussen; s = T.s;
      hellS = 0.16 * T.v * (T.nx * -0.5 + T.ny * -0.6 > 0 ? 1 : -1) * (T.v > 0 ? 1 : -1);
      if (d < innenS) return inhalt(x, y, d / innenS);
    }
    let dRohr = 99, aRohr = 0, sRohr = 0, wRohr = 0;
    if (rohr(x, y)) {
      dRohr = Math.abs(T.quer); aRohr = dRohr + T.rand; sRohr = T.s; wRohr = 3.8 + 0.7 * Math.sin(T.s / 5);
      if (dRohr < wRohr) return setze("oesophagus", "pupille", 0.6, 1);
    }
    let dD = 99, aD = 0, sD = 0;
    if (darm(x, y)) {
      dD = Math.abs(T.quer); aD = dD + T.rand; sD = T.s;
      if (dD < 6.5 + 1.5 * Math.sin(T.s / 3)) return setze("duodenum", "pupille", 0.65, 1);
    }
    // Pförtner: dicker Ringmuskel am Ausgang
    const pd = Math.hypot(x - 75, y - 124), offen = pfoertnerOffen(f) ? 5 : 0.8;
    if (pd < 25 && x > 68 && x < 84 && (inS || dD < 90)) {
      const quer = Math.abs((x - 75) * -0.55 + (y - 124) * 0.83);
      if (quer > offen && quer < 19 && Math.abs((x - 75) * 0.83 + (y - 124) * 0.55) < 6) {
        zellen(x, y, 4);
        return setze("pylorus", "arterie", Z.d2 - Z.d1 < 0.9 ? 0.12 : 0.62 - 0.09 * (Z.dx + Z.dy), 5);
      }
    }
    if (inS) {
      // Schleimschicht zwischen Saft und Schleimhaut
      if (dS - innenS < 2.6) return setze("tunica-mucosa", "glaskoerper", 0.78 - 0.04 * (dS - innenS), 4);
      return wand("gaster", "magen", dS, innenS, aussenS, s, hellS);
    }
    if (dRohr < 99) return wand("oesophagus", "speiseroehre", dRohr, wRohr, aRohr, sRohr, x < 125 ? 0.05 : -0.08);
    if (dD < 99) return wand("duodenum", "duenndarm", dD, 6.5 + 1.5 * Math.sin(sD / 3), aD, sD, y < 120 ? 0.06 : -0.08);
    return false;
  });
  /** Magensaft mit Speisebrei unten, Luft oben im Magengrund. */
  function inhalt(x: number, y: number, nah: number) {
    const spiegel = SPIEGEL + 2 * Math.sin(x / 9 + (f * 2 * Math.PI) / PHASEN);
    if (y < spiegel) return setze("gaster", "pupille", 0.35 + 0.5 * klemme(nah * nah), 1);
    if (y < spiegel + 2) return setze("gaster", "harnleiter", 0.95, 1);
    const w = (f * 2 * Math.PI) / PHASEN;
    const schliere = Math.sin((x + 9 * Math.sin(y / 13 + w)) / 8 + (y + 7 * Math.sin(x / 17 - w)) / 5);
    return setze("gaster", "harnleiter", 0.56 - 0.2 * klemme((y - SPIEGEL) / 90) + (schliere > 0.75 ? 0.14 : 0), 1);
  }
  return m.fertig();
}

function magenBewegt(b: PixelBild, t: number) {
  // Brocken kreisen im Saft, saure Teilchen dazwischen
  for (let k = 0; k < 9; k++) {
    const w = t / 17 + k * 0.7, r = 5 + 10 * zufall(k, 8);
    klecks(b, 170 + r * 1.3 * Math.cos(w + k), 108 + r * Math.sin(w + k), 2.4 + 2 * zufall(k, 9), "speicheldruese");
  }
  for (let k = 0; k < 14; k++) {
    const x = 138 + 68 * zufall(k, 10) + 3 * Math.sin(t / 6 + k), y = 86 + 54 * zufall(k, 11) + 3 * Math.cos(t / 7 + k);
    for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) pixel(b, x + dx, y + dy, "magen", dx || dy ? 3 : 5);
  }
  // Drüsen geben Saft ab
  for (let k = 0; k < 4; k++) {
    const u = (t / 20 + k / 4) % 1;
    klecks(b, 210 - 14 * u, 88 + 16 * k + 2 * u, 1.6, "liquor");
  }
}

// ---------- Zusammen ----------

export function standbild(id: StationId, f: number, mitZotten = true): PixelBild {
  if (id === "mund") return mund(f);
  if (id === "speiseroehre") return speiseroehre(f);
  if (id === "magen") return magen(f);
  if (id === "zwoelffingerdarm") return zwoelffinger();
  if (id === "duenndarm") return zottenbild(mitZotten);
  return id === "dickdarm" ? dickdarm() : enddarm();
}

export function bewegt(bild: PixelBild, id: StationId, t: number, mitZotten = true): PixelBild {
  if (id === "enddarm") return bild;
  const b = kopie(bild);
  if (id === "mund") mundBewegt(b, t);
  else if (id === "speiseroehre") speiseBewegt(b, t);
  else if (id === "magen") magenBewegt(b, t);
  else if (id === "zwoelffingerdarm") zwoelffingerBewegt(b, t);
  else if (id === "duenndarm") zottenBewegt(b, t, mitZotten);
  else dickdarmBewegt(b, t);
  return b;
}

/** Der Bissen im Übersichtsbild: ein brauner Klecks mit hellem Ring, damit man ihn überall sieht. */
export function mitBissen(bild: PixelBild, x: number, y: number): PixelBild {
  const b = kopie(bild);
  for (let dy = -9; dy <= 9; dy++) for (let dx = -9; dx <= 9; dx++) {
    const q = Math.hypot(dx, dy);
    if (q <= 9.3 && q > 7.4) pixel(b, x + dx, y + dy, "zahn", 0);
    else if (q <= 7.4 && q > 5) pixel(b, x + dx, y + dy, "zahn", 5);
  }
  klecks(b, x, y, 5, "speicheldruese");
  for (const [dx, dy] of [[-1, 1], [2, -1], [1, 2], [-2, -2]]) pixel(b, x + dx, y + dy, "leber", 3);
  return b;
}
