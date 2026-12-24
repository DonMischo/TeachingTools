/**
 * Das rechte Auge von vorn (die Nase liegt rechts im Bild) als Pixelbild, 7 Bildpunkte je mm.
 */
import type { PixelBild } from "../typen";
import type { Rampenname } from "../stil";
import { band, glatt, klemme, licht, Maler, setze, straehnen, T, zellen, Z, zufall } from "./formen";
import type { AugeForm } from "./schnitt";

const IX = -0.3, IY = 0.15, IR = 5.85;                       // Regenbogenhaut
const OBEN = [[-14.5, 0.8], [-11, -2.3], [-6, -4.15], [-0.5, -4.55], [4, -4.7], [9, -3.4], [12.5, -0.8], [14.6, 1.5]];
const UNTEN = [[-14.5, 0.8], [-10, 3.9], [-4, 5.95], [1, 6.25], [7, 5.1], [11, 3.5], [14.6, 1.5]];

/** Höhe einer Lidkante an der Stelle x. */
function kante(punkte: number[][]) {
  const p = glatt(punkte, 16);
  return (x: number) => {
    if (x <= p[0][0]) return p[0][1];
    let i = 1;
    while (i < p.length - 1 && p[i][0] < x) i++;
    return p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * (x - p[i - 1][0])) / (p[i][0] - p[i - 1][0] || 1);
  };
}

const glocke = (x: number, y: number, mx: number, my: number, bx: number, by: number) =>
  Math.exp(-(((x - mx) / bx) ** 2) - ((y - my) / by) ** 2);

export function zeichneVorn(form: Pick<AugeForm, "pupille" | "iris">): PixelBild {
  const m = new Maler(240, 144, 7, 120, 74);
  const oben = kante(OBEN), unten = kante(UNTEN);
  const pr = klemme(form.pupille / 2, 1, 4);
  const iris = `iris-${form.iris}` as Rampenname;
  const kragen = Math.min(pr + 1.15, 4.75);
  const falz = band([[11.9, -0.9, 0.2], [10.8, 0.5, 0.55], [10.6, 1.8, 0.6], [11.3, 3.1, 0.25]]);
  const braue = band([[-15, -7.2, 0.2], [-12, -8.6, 0.8], [-5, -9.55, 0.95], [3, -9.25, 0.95], [10, -8.7, 1.0], [14, -7.7, 0.7]]);

  function haut(x: number, y: number, teil: string, extra: number) {
    // Brauenbogen und Wange hell, Lidgrube und Nasenflanke im Schatten
    let h = 0.52 + 0.16 * glocke(x, y, -4, -7.4, 11, 1.8) + 0.14 * glocke(x, y, -6, 9.6, 9, 3)
      - 0.2 * glocke(x, y, 13, -4.6, 4.5, 3.2) - 0.18 * glocke(x, y, 15.2, 3, 2.2, 7) + 0.3 * glocke(x, y, 17.4, 4, 1.1, 8)
      - 0.008 * (x + y) + extra;
    zellen(x, y, 0.55);
    if (Z.d1 < 0.1 && Z.h < 0.45) h -= 0.14;
    h += 0.05 * straehnen(x + y * 0.4, y, 0.3, 1.2, 80);
    return setze(teil, "haut", h, 2);
  }

  m.male((x, y) => {
    const o = oben(x), u = unten(x), offen = Math.abs(x - 0.05) < 14.55 && y > o && y < u;
    // Tränenpünktchen auf den inneren Lidkanten
    for (const py of [oben(12.1) - 0.3, unten(12.1) + 0.3]) {
      if (Math.hypot(x - 12.1, y - py) < 0.27) return setze("punctum-lacrimale", "aderhaut", 0.45, 4);
    }
    if (offen) {
      const schatten = klemme(1 - (y - o) / 1.5) * 0.3;
      const kx = (x - 12.9) / 1.45, ky = (y - 1.55 - 0.12 * (x - 12.9)) / 1.15, kq = kx * kx + ky * ky;
      if (kq <= 1) {
        zellen(x, y, 0.5);
        return setze("caruncula-lacrimalis", "bindehaut", 0.2 + 0.6 * licht(kx * 0.8, ky * 0.8, Math.sqrt(1 - kq * 0.7)) - (Z.d1 < 0.14 ? 0.2 : 0), 3);
      }
      if (falz(x, y)) return setze("plica-semilunaris", "bindehaut", 0.55 - 0.35 * T.v - schatten, 2);
      const dx = x - IX, dy = y - IY, r = Math.hypot(dx, dy);
      if (r <= pr) return setze("pupilla", "pupille", 0.3 + 0.3 * ((dx + dy) / (1.5 * pr)), 1);
      if (r <= IR) {
        const w = Math.atan2(dy, dx) / (2 * Math.PI) + 0.5;
        const faser = zufall(Math.floor(w * 60 + 0.45 * Math.sin(r * 2.6 + w * 40)) % 60, 5) - 0.5;
        // Licht fällt von oben links ein und hellt die Regenbogenhaut unten rechts auf
        let h = 0.4 + 0.2 * ((dx + dy) / IR) + 0.42 * faser;
        const zack = kragen + 0.28 * Math.sin(w * Math.PI * 34) + 0.12 * Math.sin(w * Math.PI * 14);
        if (Math.abs(r - zack) < 0.3) h += 0.3;
        else if (r < zack) h -= 0.06;
        if (r > IR - 0.65) h = 0.12 + 0.12 * faser;
        if (r < pr + 0.28) h = 0.08;
        return setze("iris", iris, h - schatten, 1);
      }
      const rund = 1 - (x / 17) ** 2 - ((y - 0.6) / 11) ** 2;
      return setze("sclera", "lederhaut", 0.28 + 0.66 * rund - 0.012 * (x + y) - schatten + (y > u - 0.45 ? -0.18 : 0), 1);
    }
    const bogen = Math.sqrt(klemme(1 - (x / 15.6) ** 2));       // die Lider laufen außen und innen spitz aus
    if (bogen > 0 && y <= o && y > o - 4.7 * bogen) {
      const ab = o - y;                                      // Abstand zur Lidkante
      if (ab < 0.42) return setze("palpebra-superior", "haut", 0.12, 3);
      const woelbung = 0.2 * glocke(x, y, -2.5, -5.6, 8, 1.4);
      const falte = Math.abs(ab - 2.7 + 0.004 * x * x) < 0.24 && Math.abs(x) < 13 ? -0.36 : ab > 2.9 ? -0.08 : 0;
      return haut(x, y, "palpebra-superior", woelbung + falte);
    }
    if (bogen > 0 && y >= u && y < u + 3.7 * bogen) {
      const ab = y - u;
      if (ab < 0.5 && x < 14.8) return setze("palpebra-inferior", "bindehaut", 0.7 - 0.02 * x, 3);
      return haut(x, y, "palpebra-inferior", 0.12 * glocke(x, y, -1, 7.4, 8, 0.9) - (Math.abs(ab - 2.5) < 0.2 && Math.abs(x) < 9 ? 0.18 : 0));
    }
    if (braue(x, y)) return setze("supercilium", "haar", 0.55 + 0.2 * T.v * -1 + 0.6 * straehnen(x - y * 1.6, x * 0.5 + y, 0.28, 1, 82), 3);
    return haut(x, y, "cutis", 0);
  });

  // feine Äderchen zu den Lidwinkeln hin
  for (const weg of [
    [[-13.6, 0.9], [-11.5, 0.3], [-10, 0.9], [-8.2, 0.5], [-7, 1.1]], [[-11.5, 0.3], [-10.4, -0.9], [-9, -1.2]],
    [[-12.6, 1.6], [-10.6, 2.4], [-8.4, 2.3], [-7.4, 3.2]],
    [[10.6, -0.3], [9.2, -0.2], [8, -1.1], [6.8, -0.9]], [[10, 2.8], [8.6, 2.5], [7.4, 3.2]],
  ]) m.faerbeLinie(weg, "bindehaut", 0.45, "sclera");

  // Härchen der Braue: innen steil, außen flach nach außen
  for (let k = 0; k < 190; k++) {
    const t = (k % 95) / 94, x = 14.4 - 29.5 * t;
    const mitte = x > 8 ? -8.4 + 0.2 * (x - 8) : x > -8 ? -9.4 : -9.4 + 0.3 * (-8 - x);
    const y = mitte + 2.4 * (zufall(k, 7) - 0.45), l = 1 + 1.2 * zufall(k, 8);
    const steil = klemme((x - 6) / 8);
    m.linie([[x, y], [x - l * (1 - 0.7 * steil), y - l * (0.25 + 0.6 * steil) + (t > 0.7 ? 0.6 : 0)]], "supercilium", "haar", 0.05 + 0.7 * zufall(k, 9));
  }
  // Wimpern: oben lang, in kleinen Büscheln nach außen geschwungen, unten kurz und zart
  for (let k = 0; k < 34; k++) {
    const x = -13.6 + k * 0.72 + 0.5 * zufall(k, 11), y = oben(x) - 0.15;
    const l = (1.1 + 1.7 * zufall(k, 12)) * (x > 8 ? 0.55 : 1), zur = klemme(x / 14, -0.95, 0.45) - 0.4;
    const bueschel = (zufall(Math.floor(k / 3), 15) - 0.5) * 0.5;
    const haar = [[x, y], [x + zur * l * 0.35, y - l * 0.6], [x + (zur + bueschel) * l, y - l * 0.85]];
    m.linie(haar, "cilia", "haar", k % 3 ? 0.05 : 0.35);
    if (l > 1.6) m.linie([haar[0], haar[1]], "cilia", "haar", 0.05, { dx: 1 });
  }
  for (let k = 0; k < 17; k++) {
    const x = -12.4 + k * 1.3 + 0.8 * zufall(k, 13), y = unten(x) + 0.35;
    const l = (0.5 + 0.8 * zufall(k, 14)) * (x > 8 ? 0.6 : 1), zur = klemme(x / 16, -0.7, 0.4) - 0.3;
    m.linie([[x, y], [x + zur * l * 0.4, y + l * 0.7], [x + zur * l * 1.3, y + l]], "cilia", "haar", 0.45);
  }
  // Lidkante oben als kräftige Wimpernlinie
  const rand = Array.from({ length: 60 }, (_, i) => -14.2 + (i * 28) / 59).map(x => [x, oben(x) - 0.1]);
  m.linie(rand, "cilia", "haar", 0.05);

  // zwei Glanzlichter oben links auf der Hornhaut (die Teile darunter bleiben)
  for (const [gx, gy, g] of [[-2.9, -2.6, 5], [-1.5, -1.1, 2]]) {
    for (let i = 0; i < g; i++) for (let j = 0; j < g; j++) {
      const x = gx + (i + 0.5) / 7, y = gy + (j + 0.5) / 7;
      m.tupf(x, y, "lederhaut", 1, "iris");
      m.tupf(x, y, "lederhaut", 1, "pupilla");
    }
  }
  return m.fertig(["cutis", "palpebra-superior", "palpebra-inferior"], ["iris", "supercilium"]);
}
