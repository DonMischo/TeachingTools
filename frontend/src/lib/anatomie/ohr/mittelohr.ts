/**
 * Nahaufnahme Mittelohr für die Animation: Trommelfell, Gehörknöchelchen, Fenster und Schneckenanfang.
 * `auslenkung` −1 … 1, stark übertrieben gezeichnet. Die Bewegung ist eine Kette: Trommelfell → Hammer und
 * Amboss drehen sich gemeinsam → Amboss schiebt den Steigbügel → Flüssigkeit → rundes Fenster (Gegenrichtung).
 */
import type { PixelBild } from "../typen";
import { band, flaeche, glatt, klemme, licht, Maler, P, setze, straehnen, T } from "../auge/formen";
import { haut, hoehlenLuft, knochen, knorpel, luft, muskel, PX, rundung, schleimhaut } from "./formenOhr";

// ---------- Trommelfell: Rand fest, die Mitte (Nabel) geht mit ----------
const NABEL = 136, OBEN = 72, UNTEN = 192;
const FELL = glatt([[76, OBEN], [85, 93], [91, 113], [96, NABEL], [93, 154], [90, 173], [89, UNTEN]], 8);
const mitgehen = (y: number) => Math.sin(Math.PI / 2 * klemme(y < NABEL ? (y - OBEN) / (NABEL - OBEN) : (UNTEN - y) / (UNTEN - NABEL)));

// ---------- Gehörknöchelchen in Ruhe ----------
const DREH = { x: 124, y: 62 };     // Drehachse durch die Köpfe von Hammer und Amboss
const SPITZE = { x: 161, y: 120 };  // Ende des langen Ambossschenkels: Gelenk zum Steigbügel

const hammerKopf = flaeche([[97, 55], [103, 46], [115, 44], [124, 51], [125, 64], [118, 74], [106, 75], [98, 66]]);
const hammerGriff = band([[109, 66, 9], [100, 78, 5.5], [93, 91, 5], [95.5, 105, 4.2], [99, 120, 3.6], [100.5, 136, 4.2]]);
const hammerSporn = band([[97, 86, 4.5], [86, 88, 2.4]]);
const ambossKoerper = flaeche([[121, 54], [130, 45], [146, 43], [158, 53], [156, 68], [148, 78], [136, 73], [123, 68]]);
const ambossKurz = band([[150, 56, 9], [166, 50, 6], [182, 47, 2.8]]);
const ambossLang = band([[142, 67, 9], [151, 84, 5.5], [153, 102, 4.2], [156, 115, 3.6], [SPITZE.x, SPITZE.y, 4.4]]);

const buegelKopf = band([[166, 121, 6], [173, 121, 4.6]]);
const buegelVorn = band([[172, 118.5, 3.6], [184, 108, 3.2], [204, 103.5, 3.2], [224, 107, 3.8]]);
const buegelHinten = band([[172, 123.5, 3.6], [184, 134, 3.2], [204, 139, 3.2], [224, 136, 3.8]]);
const fussplatte = band([[226, 102, 3.2], [226, 141, 3.2]], false);

/** Knochenfarbe mit Rundung; `form` sagt, welches Band getroffen wurde. */
const bein = (teil: string, hell: number, x: number, y: number, z = 5) =>
  setze(teil, "knochen", hell + 0.14 * straehnen((x + y) / PX, (x - y) / PX, 0.3, 0.9, 77), z);
function kopf(teil: string, X: number, Y: number, cx: number, cy: number, r: number) {
  const nx = (X - cx) / r, ny = (Y - cy) / r;
  return bein(teil, 0.16 + 0.82 * licht(nx * 0.8, ny * 0.8, Math.sqrt(klemme(1 - 0.6 * (nx * nx + ny * ny)))), X, Y);
}

/** Anfang der Ohrtrompete, unten aus dem Bild. */
const tube = band([[126, 208, 13], [119, 228, 15], [110, 252, 17]]);

export function zeichneMittelohr(p: { auslenkung: number; knoechel: boolean }): PixelBild {
  const a = klemme(p.auslenkung, -1, 1);
  const rest = p.knoechel ? a : 0.05 * a;          // ohne Knöchelchen kommt kaum etwas an
  const winkel = -Math.asin(7 * a / 74);
  const c = Math.cos(winkel), s = Math.sin(winkel);
  /** Ein Punkt der Hammer-Amboss-Einheit nach der Drehung. */
  const gedreht = (x: number, y: number): [number, number] =>
    [DREH.x + c * (x - DREH.x) - s * (y - DREH.y), DREH.y + s * (x - DREH.x) + c * (y - DREH.y)];
  const [sx, sy] = gedreht(SPITZE.x, SPITZE.y);
  const schubX = sx - SPITZE.x, schubY = sy - SPITZE.y;
  const platte = p.knoechel ? schubX : 5 * rest;

  const fellPunkte = FELL.map(([x, y]) => [x + 7 * a * mitgehen(y), y]);
  const fell = band(fellPunkte.map(([x, y]) => [x, y, 2.8]), false);
  const gang = flaeche([[-12, 55], [30, 56], [56, 61], ...fellPunkte.filter((_, i) => i % 6 === 0), [89, UNTEN], [58, 190], [30, 191], [-12, 196]], false);
  const hautOben = band([[-12, 55, 5], [30, 56, 5], [56, 61, 4.5], [74, 70, 3.5]]);
  const hautUnten = band([[87, 195, 3.5], [58, 191, 4.5], [30, 192, 5], [-12, 197, 5]]);
  const hoehlenPunkte = [...fellPunkte.filter((_, i) => i % 6 === 0), [89, UNTEN], [104, 209], [140, 219], [190, 221], [214, 214], [226, 200], [226, 202], [233, 196], [236, 181], [233, 167], [228, 160], [228, 150], [228, 96], [222, 68], [204, 40], [176, 22], [130, 15], [96, 22], [80, 44], [76, OBEN]];
  const hoehle = flaeche(hoehlenPunkte, false);
  const lamelle = band([...hoehlenPunkte, hoehlenPunkte[0]].map(([x, y]) => [x, y, 7]), false);

  // Bänder und Muskeln hängen an den bewegten Knochen
  const [bx, by] = gedreht(111, 47), [kx, ky] = gedreht(180, 48), [gx, gy] = gedreht(95, 88);
  const baender = [band([[112, 14, 7], [111.5, 30, 3.6], [bx, by, 5]], false), band([[208, 36, 6.5], [194, 43, 3.4], [kx, ky, 3.6]], false)];
  const spannerSehne = band([[146, 162, 2.6], [122, 124, 1.8], [gx, gy, 2.2]]);
  const spanner = band([[198, 244, 9], [180, 214, 10], [161, 186, 8], [144, 159, 2.6]]);
  const bugelSehne = band([[195, 154, 2.2], [182, 140, 1.6], [172 + schubX, 124 + schubY, 2]]);
  const stapedius = band([[222, 158, 4.5], [209, 160, 6], [194, 152, 2.2]]);
  const pyramide = flaeche([[232, 151], [218, 152], [209, 160], [214, 168], [232, 165]]);

  // Fenster, Flüssigkeit, Trennwand
  const fenX = (y: number) => 232 - 5 * rest * Math.sin(Math.PI * klemme((y - 166) / 33));
  const rund = band(Array.from({ length: 15 }, (_, i) => [fenX(166 + i * 2.36), 166 + i * 2.36, 3]), false);
  const wandY = (x: number) => 151 + 4 * rest * Math.exp(-(((x - 256) / 20) ** 2));
  const trennwand = band(Array.from({ length: 22 }, (_, i) => { const x = 238 + i * 4.2; return [x, wandY(x), 4.6]; }), false);
  const vorhofUndOben = flaeche([[229, 94], [236, 82], [248, 77], [262, 84], [280, 90], [330, 90], [330, 160], [236, 160], [229, 147]], false);
  const vorhofRand = band([[230, 96, 4], [236, 83, 4.5], [248, 78, 4.5], [262, 85, 5], [280, 90, 5.5], [330, 90, 6]]);
  const unten = flaeche([...Array.from({ length: 8 }, (_, i) => [fenX(166 + i * 4.7), 166 + i * 4.7]), [246, 201], [280, 203], [330, 203], [330, 150], [236, 150]], false);
  const untenRand = band([[228, 201, 4], [246, 204, 5], [280, 206, 5.5], [330, 206, 6]]);
  const kapsel = flaeche([[236, 70], [252, 64], [280, 76], [330, 78], [330, 220], [270, 220], [236, 210]], false);

  const fluessig = (teil: string, X: number, Y: number, hell: number) =>
    setze(teil, "kammerwasser", hell + 0.14 * Math.sin((X + 2 * Y) / 17 + 1.6 * Math.sin((X - Y) / 23)) + 0.1 * straehnen((X + Y) / PX, (X - Y) / PX, 0.5, 2.4, 21), 1);

  const m = new Maler(320, 240, PX, 0, 0);
  m.male((x, y) => {
    const X = P.i + 0.5, Y = P.j + 0.5;

    if (p.knoechel) {
      // Steigbügel: die Fußplatte verschiebt sich nur, das Köpfchen folgt der Ambossspitze auch in der Höhe
      const qx = X - schubX, qy = Y - schubY * (1 - klemme((qx - 166) / 58));
      if (buegelKopf(qx, qy)) return kopf("stapes", qx, qy, 168, 121, 7.5);
      if (buegelVorn(qx, qy) || buegelHinten(qx, qy)) return bein("stapes", 0.2 + 0.72 * rundung(), qx, qy);
      if (fussplatte(qx, qy)) return bein("stapes", 0.2 + 0.7 * rundung(0.8), qx, qy);
      // Hammer und Amboss: starr gedreht (gefragt wird der zurückgedrehte Punkt)
      const rx = DREH.x + c * (X - DREH.x) + s * (Y - DREH.y), ry = DREH.y - s * (X - DREH.x) + c * (Y - DREH.y);
      if (hammerKopf(rx, ry)) return kopf("malleus", rx, ry, 111, 60, 17);
      if (hammerGriff(rx, ry) || hammerSporn(rx, ry)) return bein("malleus", 0.14 + 0.76 * rundung(), rx, ry);
      if (ambossKoerper(rx, ry)) return kopf("incus", rx, ry, 139, 60, 21);
      if (ambossKurz(rx, ry) || ambossLang(rx, ry)) return bein("incus", 0.08 + 0.74 * rundung(), rx, ry);
    }
    if (fell(X, Y)) {
      // radiäre Fasern zum Nabel hin, heller Lichtreflex unten
      const faser = straehnen(Math.hypot(X - 70, Y - NABEL) / PX, Math.atan2(Y - NABEL, X - 100) * 6, 0.5, 1.4, 79);
      const reflex = Y > 145 && Y < 158 ? 0.3 : 0;
      return setze("membrana-tympanica", "lederhaut", 0.3 + 0.45 * licht(T.nx * T.v, T.ny * T.v, 0.6) + 0.3 * faser + reflex, 4);
    }
    // Knorpelring, in dem das Trommelfell im Knochen befestigt ist
    for (const [cx, cy] of [[76, OBEN], [89, UNTEN]]) {
      if (Math.hypot(X - cx, Y - cy) < 6.5) {
        const nx = (X - cx) / 7, ny = (Y - cy) / 7;
        return knorpel("membrana-tympanica", x, y, 0.2 + 0.75 * licht(nx, ny, 0.6), 4);
      }
    }

    if (p.knoechel) {
      if (baender.some(b => b(X, Y))) return setze("ligamenta-ossiculorum", "sehne", 0.3 + 0.45 * rundung() + 0.55 * straehnen(T.s / PX, T.quer / PX, 0.24, 2, 81), 4);
      if (bugelSehne(X, Y)) return setze("musculus-stapedius", "sehne", 0.3 + 0.6 * rundung(), 3);
      if (spannerSehne(X, Y)) return setze("musculus-tensor-tympani", "sehne", 0.3 + 0.6 * rundung(), 3);
      if (stapedius(X, Y)) return muskel("musculus-stapedius", "muskel", 5, 4);
      if (spanner(X, Y)) return muskel("musculus-tensor-tympani", "muskel", 9, 4);
    }

    // Knochenzapfen, in dem der Steigbügelmuskel entspringt
    if (pyramide(X, Y)) return knochen(x, y, T.rand / PX, 0.7, 4);

    // Fenster: Ringband und Häutchen des ovalen, Häutchen des runden
    if (X >= 223 && X < 236 && ((Y >= 93 && Y < 101) || (Y >= 142 && Y < 150))) return setze("fenestra-vestibuli", "sehne", 0.55 + 0.3 * straehnen(y, x, 0.2, 0.7, 87), 4);
    if (Y >= 99 && Y < 144 && X >= 227.5 + platte && X < 233.5 + platte) return setze("fenestra-vestibuli", "hornhaut", 0.75 - 0.08 * (X - 228 - platte), 4);
    if (rund(X, Y)) return setze("fenestra-cochleae", "hornhaut", 0.3 + 0.55 * rundung(), 4);

    // Innenohr: Vorhof, die beiden Gänge und die Trennwand dazwischen
    if (trennwand(X, Y)) {
      const haar = T.v < -0.45 && X % 6 < 2;
      return setze("lamina-basilaris", "labyrinth", haar ? 0.95 : 0.3 + 0.55 * rundung(0.6) + 0.15 * straehnen(T.quer / PX, T.s / PX, 0.3, 0.3, 89), 4);
    }
    if (vorhofRand(X, Y)) return setze(X < 258 ? "vestibulum" : "cochlea", "labyrinth", 0.2 + 0.7 * rundung(), 3);
    if (untenRand(X, Y)) return setze("cochlea", "labyrinth", 0.2 + 0.7 * rundung(), 3);
    if (unten(X, Y) && Y > wandY(X)) return fluessig("scala-tympani", X, Y, 0.42);
    if (vorhofUndOben(X, Y) && Y < wandY(X)) {
      return fluessig(X < 258 + 5 * Math.sin(Y / 11) ? "vestibulum" : "scala-vestibuli", X, Y, X < 258 + 5 * Math.sin(Y / 11) ? 0.52 : 0.64);
    }

    if (hoehle(X, Y)) {
      // Ohrtrompete: sie beginnt unten in der Höhle
      if (T.rand < 4.5) return schleimhaut("cavitas-tympani", 2);
      return hoehlenLuft(x, y, T.rand / PX, (X - 80 + Y - 60) / 260);
    }
    if (tube(X, Y)) {
      if (Math.abs(T.v) > 0.56) return schleimhaut("tuba-auditiva", 3);
      return setze("tuba-auditiva", "pupille", 0.55 + 0.45 * T.v + 0.15 * straehnen(T.s / PX, T.quer / PX, 0.3, 0.9, 83), 2);
    }

    if (gang(X, Y)) {
      luft("meatus-acusticus-externus", x, y, T.rand / PX, 2);
      P.h += 0.2 + 0.4 * klemme(1 - X / 90);
      return true;
    }
    if (hautOben(X, Y) || hautUnten(X, Y)) return haut("cutis", x, y, 0.4 + 0.45 * rundung(0.6), 4);
    if (kapsel(X, Y)) return knochen(x, y, T.rand / PX, 1.05, 3);
    if (lamelle(X, Y)) return knochen(x, y, 1, 0.9, 3);
    return knochen(x, y, 2, 0, 3);
  });
  return m.fertig(["vestibulum", "scala-vestibuli"]);
}
