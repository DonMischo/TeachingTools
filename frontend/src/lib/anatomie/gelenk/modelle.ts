/**
 * Die fünf Gelenkmodelle als Abstandskörper, je Bildpunkt abgetastet: ein fester und ein bewegter
 * Knochenstumpf mit Knorpelüberzug, schräg von vorn oben links gesehen.
 * Einheiten frei; x rechts, y oben, z zum Betrachter. Alle Gelenkflächen sind Dreh- oder Ringflächen,
 * darum gleiten sie beim Bewegen aufeinander.
 */
import { klemme, Maler, setze, zufall } from "../auge/formen";
import { tupfe } from "../stil";
import type { PixelBild } from "../typen";
import type { Art } from "./arten";

export const BREITE = 200, HOEHE = 180;

const { sqrt, abs, max, min, sin, cos, atan2 } = Math;
const laenge = (x: number, y: number, z = 0) => sqrt(x * x + y * y + z * z);

/** Stab mit runden Enden von (ax, ay, az) nach (bx, by, bz), Dicke von r nach r2. */
function stab(x: number, y: number, z: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number, r2 = r) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const t = klemme(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz));
  return laenge(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - r - (r2 - r) * t;
}

/** Quader mit gerundeten Kanten: Mitte (0, my, 0), halbe Maße a, b, c. */
function quader(x: number, y: number, z: number, my: number, a: number, b: number, c: number, r = 0.14) {
  const qx = abs(x) - a + r, qy = abs(y - my) - b + r, qz = abs(z) - c + r;
  return laenge(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r;
}

/** Ergebnis eines Körpers: Abstand, dazu Abstand zur Gelenkfläche (Knorpel) und zur Schnittebene. */
const K = { flaeche: 9, schnitt: 9 };

type Koerper = (x: number, y: number, z: number) => number;
type Modell = {
  fest: Koerper;
  /** im Ruhesystem des bewegten Teils */
  bewegt: Koerper;
  /** Weltpunkt ins Ruhesystem des bewegten Teils zurückdrehen */
  zurueck: (w: number[], x: number, y: number, z: number) => void;
  /** Blickrichtung (Grad), Bildmitte (Höhe) und Bodenhöhe */
  gier: number; nick: number; mitte: number; boden: number;
};

/** Zurückgedrehter Punkt. */
const Q = { x: 0, y: 0, z: 0 };
const rad = Math.PI / 180;
/** Kippen nach vorn (um die x-Achse durch Höhe h). */
function kippeVor(a: number, h: number) {
  const c = cos(a * rad), s = sin(a * rad), y = Q.y - h, z = Q.z;
  Q.y = h + c * y + s * z; Q.z = c * z - s * y;
}
/** Kippen nach rechts (um die z-Achse durch Höhe h). */
function kippeSeite(a: number, h: number) {
  const c = cos(a * rad), s = sin(a * rad), x = Q.x, y = Q.y - h;
  Q.x = c * x - s * y; Q.y = h + s * x + c * y;
}
/** Drehen um die senkrechte Achse. */
function drehe(a: number) {
  const c = cos(a * rad), s = sin(a * rad), x = Q.x, z = Q.z;
  Q.x = c * x - s * z; Q.z = s * x + c * z;
}
const punktSetzen = (x: number, y: number, z: number) => { Q.x = x; Q.y = y; Q.z = z; };

// Kugelgelenk: Kugel mit Radius 1 in einer Schale, vordere Hälfte weggeschnitten.
const kugel: Modell = {
  fest(x, y, z) {
    const d = laenge(x, y, z), schale = max(1.04 - d, d - 1.5, y - 0.12);
    const k = min(schale, stab(x, y, z, 0, -1.35, -0.1, 0, -2.25, -0.1, 0.5, 0.42));
    K.flaeche = y < 0.14 ? d - 1.04 : 9;
    K.schnitt = z;
    return max(k, z - 0.02);
  },
  bewegt(x, y, z) {
    const d = laenge(x, y, z) - 1;
    const hals = stab(x, y, z, 0, 0.6, 0, 0, 2.05, 0, 0.3, 0.36);
    K.flaeche = y < 0.75 ? -d : 9;
    K.schnitt = 9;
    return min(d, hals, laenge(x, y - 2.15, z) - 0.46);
  },
  zurueck(w, x, y, z) { punktSetzen(x, y, z); kippeVor(w[0], 0); kippeSeite(w[1], 0); drehe(w[2]); },
  gier: -24, nick: 20, mitte: 0, boden: -2.7,
};

// Scharniergelenk: Rolle mit Führungsrille (Achse zum Betrachter), darauf eine Rinne, die hinten weiter herumgreift.
const rolle = (z: number) => 0.9 - 0.3 * Math.exp(-((z / 0.3) ** 2));
const scharnier: Modell = {
  fest(x, y, z) {
    const r = laenge(x, y), spule = max((r - rolle(z)) * 0.75, abs(z) - 0.9);
    K.flaeche = spule < 0.02 && abs(z) < 0.88 ? abs(r - rolle(z)) : 9;
    K.schnitt = 9;
    return min(
      spule,
      laenge(x, y, z - 0.84) - 0.3,
      stab(x, y, z, 0, -0.55, 0, 0, -1.5, 0, 0.27, 0.34), stab(x, y, z, 0, -1.5, 0, 0, -2.25, 0, 0.34, 0.46),
    );
  },
  bewegt(x, y, z) {
    const r = laenge(x, y), innen = rolle(z) + 0.04;
    // von oben gesehen 36° zur Beugeseite und 80° nach hinten
    const vorn = -x * 0.809 - y * 0.588, hinten = x * 0.174 - y * 0.985;
    const rinne = max((innen - r) * 0.75, r - 1.42, vorn, hinten, abs(z) - 0.46);
    K.flaeche = rinne < 0.02 ? r - innen : 9;
    K.schnitt = 9;
    return min(rinne, stab(x, y, z, 0, 1.2, 0, 0, 2.45, 0, 0.36, 0.3));
  },
  zurueck(w, x, y, z) { punktSetzen(x, y, z); kippeSeite(-w[0], 0); },
  gier: -48, nick: 20, mitte: 0, boden: -2.75,
};

// Zapfengelenk: Ring um einen Zapfen, vorn ein Keil herausgeschnitten.
const zapfen: Modell = {
  fest(x, y, z) {
    const r = laenge(x, z);
    // herausgeschnitten: der Keil zwischen 5° und 85° vor der Mitte nach links
    const keil = min(z * 0.996 + x * 0.087, -x * 0.996 + z * 0.087);
    const ring = max(0.76 - r, r - 1.3, abs(y) - 0.42, keil);
    K.flaeche = r - 0.76 < 0.2 && abs(y) < 0.44 ? r - 0.76 : 9;
    K.schnitt = -keil;
    const arm = min(
      stab(x, y, z, -1.25, 0, -0.25, -1.55, -0.55, -0.35, 0.34),
      stab(x, y, z, -1.55, -0.55, -0.35, -1.55, -2.15, -0.35, 0.34, 0.42),
    );
    return min(ring, arm);
  },
  bewegt(x, y, z) {
    const r = laenge(x, z);
    const kopf = max(r - 0.72, abs(y - 0.02) - 0.62, 0.66 - laenge(x, y - 1.2, z));
    K.flaeche = r > 0.55 && y < 0.66 ? 0.72 - r : 9;
    K.schnitt = 9;
    return min(
      kopf,
      stab(x, y, z, 0, -0.5, 0, 0, -1.7, 0, 0.42, 0.36),
      stab(x, y, z, 0, 0.45, 0, 0, 2.2, 0, 0.36, 0.42),
      // Höcker: an ihm sieht man die Drehung
      laenge(x, y - 1.35, z - 0.36) - 0.27,
    );
  },
  zurueck(w, x, y, z) { punktSetzen(x, y, z); drehe(w[0]); },
  gier: -20, nick: 27, mitte: 0.05, boden: -2.55,
};

// Sattelgelenk: die Innenseite eines Rings. Unten ein Stück des Rings, oben das Gegenstück, das quer darauf reitet.
const RS = 1.5, rs = 0.95, C2 = RS - rs;
const ringS = (x: number, y: number, z: number) => laenge(laenge(x, y - C2) - RS, z) - rs;
const sattel: Modell = {
  fest(x, y, z) {
    const t = ringS(x, y, z);
    const block = max(t, quader(x, y, z, -0.35, 1.3, 1.05, 0.62, 0.24));
    K.flaeche = y > -0.9 ? abs(t) : 9;
    K.schnitt = 9;
    return min(block, stab(x, y, z, 0, -1.35, 0, 0, -2.25, 0, 0.45, 0.4));
  },
  bewegt(x, y, z) {
    const t = ringS(x, y, z) - 0.04;
    const block = max(-t, quader(x, y, z, 0.08, 0.55, 0.66, 0.9, 0.1));
    K.flaeche = y < 0.4 ? abs(t) : 9;
    K.schnitt = 9;
    return min(block, stab(x, y, z, 0, 0.55, 0, 0, 2.3, 0, 0.34, 0.3));
  },
  zurueck(w, x, y, z) { punktSetzen(x, y, z); kippeSeite(w[1], C2); kippeVor(w[0], -rs); },
  gier: -34, nick: 20, mitte: 0, boden: -2.75,
};

// Eigelenk: die Außenseite eines Rings, in der Breite stärker gestreckt als in der Tiefe.
const RE = 1.15, re = 0.7, E2 = re + RE;
const eiForm: Modell = {
  fest(x, y, z) {
    const t = laenge(laenge(x, y - E2) - RE, z) - re - 0.05;
    const napf = max(-t, quader(x, y, z, -0.35, 1.7, 0.8, 0.95, 0.3), z - 0.06);
    K.flaeche = t;
    K.schnitt = z - 0.04;
    return min(napf, stab(x, y, z, 0, -0.95, -0.35, 0, -2.2, -0.35, 0.55, 0.45));
  },
  bewegt(x, y, z) {
    const w = klemme(atan2(x, E2 - y), -0.55, 0.55);
    const kopf = laenge(x - RE * sin(w), y - E2 + RE * cos(w), z) - re;
    const oben = stab(x, y, z, -0.55, re + 0.3, 0, 0.55, re + 0.3, 0, 0.66);
    K.flaeche = y < re + 0.1 + 0.12 * x * x ? abs(min(kopf, oben)) : 9;
    K.schnitt = 9;
    // oben aufgefüllt, unten bleibt die gekrümmte Gelenkfläche
    return min(kopf, oben, stab(x, y, z, 0, 1.15, 0, 0, 2.45, 0, 0.34, 0.3));
  },
  zurueck(w, x, y, z) { punktSetzen(x, y, z); kippeSeite(w[1], E2); kippeVor(w[0], re); },
  gier: -26, nick: 20, mitte: 0, boden: -2.7,
};

const MODELLE: Record<Art, Modell> = { kugel, scharnier, zapfen, sattel, ei: eiForm };

const PX = 32, RADIUS = 3.3;

/** Abtastrahl eines Bildpunkts gegen einen Körper bis `ende`; Weg bis zum Treffer, sonst 99. */
function triff(f: Koerper, sx: number, sy: number, sz: number, cx: number, cy: number, cz: number, ende: number): number {
  const b = sx * cx + sy * cy + sz * cz, disk = b * b - (sx * sx + sy * sy + sz * sz) + RADIUS * RADIUS;
  if (disk <= 0) return 99;
  const raus = min(ende, b + sqrt(disk));
  // Punkt auf dem Strahl ist s − t·c, mit wachsendem t weg von der Kamera.
  let t = b - sqrt(disk);
  for (let k = 0; k < 48; k++) {
    const d = f(sx - cx * t, sy - cy * t, sz - cz * t);
    if (d < 0.008 || (k === 47 && d < 0.05)) return t;
    t += d;
    if (t > raus) break;
  }
  return 99;
}
/** Der feste Körper bewegt sich nie: seine Wege je Bildpunkt werden nur einmal gesucht. */
const festWege = new Map<Modell, Float32Array>();

function male(m: Modell, w: number[], fest: string, bewegt: string): PixelBild {
  const g = m.gier * rad, n = m.nick * rad;
  // zur Kamera, rechts, oben
  const cx = sin(g) * cos(n), cy = sin(n), cz = cos(g) * cos(n);
  const rx = cos(g), rz = -sin(g);
  const ox = -sin(n) * sin(g), oy = cos(n), oz = -sin(n) * cos(g);
  // Licht von oben links
  const roh = [-0.55 * rx + 0.6 * ox + 0.58 * cx, 0.6 * oy + 0.58 * cy, -0.55 * rz + 0.6 * oz + 0.58 * cz];
  const [lx, ly, lz] = roh.map(v => v / laenge(roh[0], roh[1], roh[2]));

  const imBewegten = (x: number, y: number, z: number) => { m.zurueck(w, x, y, z); return m.bewegt(Q.x, Q.y, Q.z); };

  const maler = new Maler(BREITE, HOEHE, PX, BREITE / 2, HOEHE / 2);
  const tiefe = new Float32Array(BREITE * HOEHE).fill(99);
  const ton = new Float32Array(BREITE * HOEHE);
  const knorpel = new Uint8Array(BREITE * HOEHE);
  const boden: number[] = [];

  let wege = festWege.get(m);
  const neu = !wege;
  if (!wege) festWege.set(m, wege = new Float32Array(BREITE * HOEHE));

  maler.male((u, v, i, j) => {
    const k = j * BREITE + i;
    const sx = rx * u - ox * v, sy = m.mitte - oy * v, sz = rz * u - oz * v;
    if (neu) wege[k] = triff(m.fest, sx, sy, sz, cx, cy, cz, 99);
    const tb = triff(imBewegten, sx, sy, sz, cx, cy, cz, wege[k]);
    const t = min(tb, wege[k]), istBewegt = tb < wege[k], getroffen = t < 99;
    const x = sx - cx * t, y = sy - cy * t, z = sz - cz * t;
    if (!getroffen) {
      // Schlagschatten am Boden
      const unten = (sy - m.boden) / cy, bx = sx - cx * unten, bz = sz - cz * unten;
      const e = (bx / 1.7) ** 2 + (bz / 1.2) ** 2;
      if (e < 1) boden.push(k, 1 - e);
      return false;
    }
    const koerper = istBewegt ? imBewegten : m.fest;
    // Normale aus vier Proben
    const h = 0.012;
    const a = koerper(x + h, y - h, z - h), c = koerper(x - h, y - h, z + h), d = koerper(x - h, y + h, z - h), e = koerper(x + h, y + h, z + h);
    let nx = a - c - d + e, ny = -a - c + d + e, nz = -a + c - d + e;
    const l = laenge(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    koerper(x, y, z);
    const amKnorpel = K.flaeche < 0.15, imSchnitt = abs(K.schnitt) < 0.035;
    let hell = 0.12 + 0.8 * max(0, nx * lx + ny * ly + nz * lz) + 0.07 * ny;
    // wo der andere Körper dicht anliegt, ist es dunkler
    const anderer = istBewegt ? m.fest(x, y, z) : imBewegten(x, y, z);
    if (anderer < 0.3) hell -= (0.3 - max(0, anderer)) * 0.55;
    // Kerbe längs des bewegten Teils
    let marke = false;
    if (istBewegt) { m.zurueck(w, x, y, z); marke = Q.z > 0 && abs(Q.x) < 0.075 && Q.y > 0.35; }
    if (imSchnitt && !amKnorpel) {
      // angeschnittener Knochen: helles Bälkchenwerk
      const poren = zufall(i >> 1, j >> 1);
      hell = poren < 0.25 ? 0.55 : poren > 0.82 ? 0.88 : 0.72;
    } else if (imSchnitt) hell = 0.78;
    else if (!amKnorpel) hell += (zufall(i, j) - 0.5) * 0.07;
    if (marke) hell = 0.06;
    tiefe[k] = t; ton[k] = hell; knorpel[k] = amKnorpel && !marke ? 1 : 0;
    return setze(istBewegt ? bewegt : fest, knorpel[k] ? "knorpel" : "knochen", hell, klemme(Math.round((9 - t) * 1.2), 1, 5));
  });

  const bild = maler.fertig();
  // Kanten innerhalb eines Körpers (Rand der Pfanne vor ihrer Innenseite)
  for (let k = BREITE; k < BREITE * (HOEHE - 1); k++) {
    if (!bild.ids[k]) continue;
    for (const o of [k - 1, k + 1, k - BREITE, k + BREITE]) {
      if (bild.ids[o] === bild.ids[k] && tiefe[k] - tiefe[o] > 0.22) { tupfe(bild.farben, k, knorpel[k] ? "knorpel" : "knochen", 0); break; }
    }
  }
  for (let s = 0; s < boden.length; s += 2) {
    const k = boden[s];
    bild.farben.set([6, 9, 18, Math.round(min(1, boden[s + 1] * 1.6) * 130)], k * 4);
  }
  return bild;
}

let zuletzt: { schluessel: string; bild: PixelBild } | null = null;

/** Das Modell in der Stellung `winkel` (Grad je Achse, wie in ARTEN); fest und bewegt sind die Teile der beiden Körper. */
export function zeichneGelenk(art: Art, winkel: number[], fest: string, bewegt: string): PixelBild {
  const schluessel = `${art} ${winkel.join(" ")} ${fest} ${bewegt}`;
  if (zuletzt?.schluessel !== schluessel) zuletzt = { schluessel, bild: male(MODELLE[art], winkel, fest, bewegt) };
  return zuletzt.bild;
}
