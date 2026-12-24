/**
 * Die Hautblöcke: vorn angeschnitten, oben ein schmaler Streifen Oberfläche, rechts eine schmale Seite.
 * »haare« und »finger« (320 × 260) mit Fühlern, »warm« (320 × 220) ohne Nerven, mit Gefäßweite und aufgestellten Haaren.
 * Die Lage der Fühler, Nervenbahnen, Gefäße und Poren steht auch für die Überlagerungen bereit.
 */
import { band, Maler, setze, straehnen, T, zellen, Z, zufall } from "../auge/formen";
import type { Rampenname } from "../stil";
import type { PixelBild } from "../typen";
import type { Fuehler } from "./fuehlen";

type Art = "haare" | "finger" | "warm";
type Punkt = number[];

export const BB = 320;
/** Vorderseite reicht bis VORN; die Oberfläche läuft um (TIEF_X, −TIEF_Y) nach hinten. */
export const VORN = 304, TIEF_X = 14, TIEF_Y = 22;

const MASS = {
  haare: { hoehe: 260, oben: 46, horn: 5, grund: 74, zapfen: 12, abstand: 26, ab: 8, leder: 188 },
  finger: { hoehe: 260, oben: 40, horn: 28, grund: 104, zapfen: 18, abstand: 14, ab: 7, leder: 190 },
  warm: { hoehe: 220, oben: 46, horn: 5, grund: 74, zapfen: 12, abstand: 26, ab: 8, leder: 164 },
} as const;

/** Haare: Austritt x und wie weit die Wurzel nach links liegt. */
const HAARE = { haare: [64, 192], warm: [70, 196] };
const PAPILLEN = (art: Art) => {
  const { ab, abstand } = MASS[art];
  return Array.from({ length: Math.ceil((VORN - ab - 4) / abstand) }, (_, i) => ab + i * abstand);
};

/** Oberkante der Vorderseite; auf der Fingerkuppe Leisten, bei Gänsehaut Höcker am Haar. */
export function oberkante(art: Art, x: number, auf = false): number {
  const m = MASS[art];
  if (art === "finger") return m.oben - 6 * Math.abs(Math.sin((Math.PI * x) / 28)) ** 0.7;
  let y = m.oben + 1.2 * Math.sin(x / 21) + 0.8 * Math.sin(x / 7.3);
  if (auf) for (const h of HAARE.warm) y -= 9 * Math.exp(-(((x - h) / 8) ** 2));
  return y;
}
/** Grenze Oberhaut/Lederhaut mit ihren Zapfen (Papillen). */
export function grenze(art: Art, x: number): number {
  const m = MASS[art];
  return m.grund - m.zapfen * (0.5 + 0.5 * Math.cos((2 * Math.PI * (x - m.ab)) / m.abstand)) ** 1.6;
}
const lederEnde = (art: Art, x: number) => MASS[art].leder + 5 * Math.sin(x / 29) + 3 * Math.sin(x / 11);

/** Wo die Schweißgänge oben münden. */
export const POREN: Record<Art, number[]> = { haare: [252], finger: [98, 238], warm: [256] };
const KNAEUEL: Record<Art, Punkt[]> = { haare: [[262, 162]], finger: [[82, 166], [252, 162]], warm: [[262, 134]] };
const gang = (art: Art, i: number): Punkt[] => {
  const px = POREN[art][i], [kx, ky] = KNAEUEL[art][i], oben = oberkante(art, px), g = grenze(art, px);
  const unten: Punkt[] = [[kx - 3, ky - 10], [kx - 9, (ky + g) / 2 + 12], [px + 4, (ky + g) / 2 - 8], [px, g + 4]];
  const n = Math.max(2, Math.round((g - oben) / 5));
  // In der Oberhaut windet sich der Gang wie ein Korkenzieher.
  return [...unten, ...Array.from({ length: n }, (_, k) => [px + (k % 2 ? 3 : -3), g - ((g - oben) * (k + 0.5)) / n]), [px, oben]];
};

/** Fühler: Mitte im Bild und halbe Ausdehnung (für Ring und Antippen). */
export const FUEHLER_ORT: Record<"haare" | "finger", Record<Fuehler, [number, number, number]>> = {
  haare: {
    "corpusculum-tactus": [112, 68, 8], "cellula-tactus": [151, 72, 7], "corpusculum-lamellosum": [118, 180, 19],
    "corpusculum-ruffini": [226, 118, 17], "terminatio-nervi-libera": [217, 62, 9],
  },
  finger: {
    "corpusculum-tactus": [147, 94, 8], "cellula-tactus": [182, 101, 8], "corpusculum-lamellosum": [128, 175, 19],
    "corpusculum-ruffini": [206, 140, 17], "terminatio-nervi-libera": [63, 80, 11],
  },
};
const WEITERE: Record<"haare" | "finger", [Fuehler, number, number][]> = {
  haare: [["corpusculum-tactus", 294, 68], ["terminatio-nervi-libera", 21, 62]],
  finger: [["corpusculum-tactus", 35, 94], ["corpusculum-tactus", 119, 94], ["corpusculum-tactus", 161, 94], ["corpusculum-tactus", 217, 94], ["corpusculum-tactus", 273, 94], ["corpusculum-lamellosum", 286, 186]],
};
const NERV_Y = 238;
/** Nervenfaser vom Fühler hinab zum Stamm und im Stamm nach links aus dem Bild. */
export function bahn(art: "haare" | "finger", fuehler: Fuehler, x = FUEHLER_ORT[art][fuehler][0], y = FUEHLER_ORT[art][fuehler][1]): Punkt[] {
  const unten = fuehler === "corpusculum-lamellosum" ? y + 12 : y + 6;
  const knick: Punkt[] = fuehler === "corpusculum-lamellosum" ? [[x - 3, (unten + NERV_Y) / 2]]
    : fuehler === "corpusculum-ruffini" ? [[x - 20, y + 4], [x - 26, y + 40], [x - 22, 196]]
    : [[x - 3, y + 24], [x + 5, (y + 190) / 2], [x + 1, 200]];
  const start: Punkt[] = fuehler === "corpusculum-ruffini" ? [[x - 14, y]] : [[x, unten]];
  return [...start, ...knick, [x - 10, NERV_Y], [x - 40, NERV_Y + 3], ...(x > 110 ? [[x / 2 - 10, NERV_Y + 1]] : []), [-6, NERV_Y + 4]];
}

/** Gefäßnetz: tief über der Unterhaut, flach unter den Zapfen, dazwischen Steigrohre. */
export function gefaesse(art: Art) {
  const m = MASS[art], t = m.leder - 14, f = m.grund + (art === "finger" ? 9 : 11);
  const quer = (y: number, hub: number, phase: number): Punkt[] => Array.from({ length: 12 }, (_, i) => [i * 32 - 12, y + hub * Math.sin(i * 1.9 + phase)]);
  const steig: [boolean, Punkt[]][] = (art === "warm" ? [30, 138, 232] : [44, 178, 288]).flatMap(x => [
    [true, [[x, t], [x + 6, (t + f) / 2], [x + 2, f]]] as [boolean, Punkt[]],
    [false, [[x + 16, f + 7], [x + 11, (t + f) / 2], [x + 15, t + 9]]] as [boolean, Punkt[]],
  ]);
  return { tiefA: quer(t, 3, 0), tiefV: quer(t + 9, 3, 0.7), flachA: quer(f, 1.5, 2), flachV: quer(f + 7, 1.5, 2.5), steig };
}
/** Haargefäßschlingen in den Zapfen, die frei von Fühlern sind: hin rot, zurück blau. */
export function schlingen(art: Art): { rot: Punkt[]; blau: Punkt[] }[] {
  const belegt = art === "warm" ? [] : [...WEITERE[art], ...Object.entries(FUEHLER_ORT[art]).map(([f, [x, y]]) => [f, x, y] as const)]
    .filter(([f]) => f === "corpusculum-tactus").map(e => e[1]);
  const g = gefaesse(art), ende = g.flachA[0][1];
  return PAPILLEN(art).filter(x => !belegt.some(b => Math.abs(b - x) < 6)).map(x => {
    const spitze = grenze(art, x) + 3;
    return { rot: [[x - 4, ende], [x - 2, spitze + 4], [x, spitze]], blau: [[x, spitze], [x + 2, spitze + 4], [x + 4, ende + 7]] };
  });
}

/** Rundung eines Bandes, Licht von oben links. */
const rund = () => 0.62 - 0.3 * T.v * (T.nx + T.ny > 0 ? 1 : -1) - 0.22 * T.v * T.v;

/** Fasergeflecht: längliche, gewellte Bündel Kollagen in wechselnden Richtungen. */
function geflecht(x: number, y: number, fein: boolean): [Rampenname, number] {
  const g = fein ? 5 : 8, wx = x + 3 * Math.sin(y / 7), wy = y + 2.5 * Math.sin(x / 11);
  zellen(wx * 0.42, wy * 1.25, g);
  const saum = Z.d2 - Z.d1, lage = -Z.dy / g;
  const faser = straehnen(wx + (Z.h - 0.5) * 3 * wy, wy, fein ? 1.2 : 1.6, fein ? 6 : 13, 8);
  if (saum < (fein ? 0.6 : 0.9)) return ["bindehaut", 0.46 + 0.2 * faser];
  return [Z.h < 0.3 ? "speicheldruese" : "bindehaut", 0.66 + 0.26 * faser + 0.22 * lage];
}
/** Fettläppchen mit runden Fettzellen, getrennt durch Bindegewebe. */
function fett(x: number, y: number, dunkel: number): true {
  zellen(x + 4 * Math.sin(y / 13), y + 3 * Math.sin(x / 17), 34);
  const saum = Z.d2 - Z.d1, lappen = (-0.5 * Z.dx - 0.65 * Z.dy) / 17 - dunkel;
  if (saum < 2.6) return setze("hypodermis", saum < 1.2 ? "lederhaut" : "bindehaut", 0.5 + 0.3 * straehnen(x + y, x - y, 2, 9, 3) - dunkel, 1);
  zellen(x, y, 8.5);
  const ring = Z.d2 - Z.d1 < 1.1, glanz = Math.hypot(Z.dx + 1.6, Z.dy + 1.8) < 1.2;
  return setze("hypodermis", "fett", (ring ? 0.3 : glanz ? 0.95 : 0.6 + 0.12 * (Z.h - 0.5)) + 0.22 * lappen - (saum < 6 ? 0.08 : 0), 1);
}

export function zeichneHaut(art: Art, weite = 1.6, auf = false): PixelBild {
  const m = MASS[art], B = BB, H = m.hoehe, maler = new Maler(B, H, 1, 0, 0);
  const haare = art === "finger" ? [] : HAARE[art].map((x, i) => {
    const neig = auf ? 12 : 34, oben = oberkante(art, x, auf), tief = (art === "warm" ? 146 : 176) + i * 6;
    const balg: Punkt[] = [[x + 2, oben - 1, 4], [x - neig * 0.3, oben + (tief - oben) * 0.3, 5], [x - neig * 0.72, oben + (tief - oben) * 0.7, 5.5], [x - neig, tief - 6, 8], [x - neig - 2, tief + 2, 8.5]];
    const lang = auf ? [[x + 5, oben - 19, 2], [x + 8, oben - 34, 0.9]] : [[x + 16, oben - 19, 2], [x + 38, oben - 31, 0.9]];
    const bei = (a: number) => [x - neig * a, oben + (tief - oben) * a];
    const ansatz = bei(0.6), ziel = x + (auf ? 36 : 44);
    return {
      balg: band(balg), schaft: band([[x + 2, oben + 1, 2.4], ...lang]),
      wurzel: band(balg.map(([a, b]) => [a, b, 2])), zwiebel: band([[x - neig - 1, tief - 6, 4.5], [x - neig - 2, tief + 1, 5]]),
      papille: band([[x - neig - 3, tief + 9, 2.6], [x - neig - 2, tief + 2, 1.6]]),
      muskel: band([[ansatz[0] + 2, ansatz[1], 2.2], [(ansatz[0] + ziel) / 2 + 4, (ansatz[1] + grenze(art, ziel)) / 2 + 5, auf ? 4.6 : 3], [ziel, grenze(art, ziel) + 4, 1.8]]),
      talg: [[0.27, 11, 2, 8], [0.36, 15, 9, 7], [0.22, 17, 5, 5.5]].map(([a, dx, dy, r]) => {
        const [px, py] = bei(a);
        return { x: px + dx, y: py + dy, r, gang: band([[px, py - 2, 2], [px + dx, py + dy, 2.5]], false) };
      }),
    };
  });
  const g = gefaesse(art), dick = 1.3 + weite * 0.8;
  const rohr = (p: Punkt[], w: number) => band(p.map(q => [q[0], q[1], w]));
  const gefaessListe: [string, "arterie" | "vene", ReturnType<typeof band>][] = [
    ["arteriola-cutanea", "arterie", rohr(g.flachA, dick)], ["venula-cutanea", "vene", rohr(g.flachV, dick + 0.4)],
    ["arteriola-cutanea", "arterie", rohr(g.tiefA, 4)], ["venula-cutanea", "vene", rohr(g.tiefV, 4.6)],
    ...g.steig.map(([rot, p]) => [rot ? "arteriola-cutanea" : "venula-cutanea", rot ? "arterie" : "vene", rohr(p, rot ? Math.max(1.4, dick * 0.8) : dick * 0.9)] as [string, "arterie" | "vene", ReturnType<typeof band>]),
  ];
  const fuehler: [Fuehler, number, number][] = art === "warm" ? [] : [...WEITERE[art], ...(Object.entries(FUEHLER_ORT[art]) as [Fuehler, number[]][]).map(([f, [x, y]]) => [f, x, y] as [Fuehler, number, number])];
  const fasern = fuehler.map(([f, x, y]) => rohr(bahn(art as "haare", f, x, y), 1.2));
  const stamm = art === "warm" ? null : band([[-6, NERV_Y + 4, 6], [60, NERV_Y + 2, 5.5], [140, NERV_Y + 3, 4.5], [230, NERV_Y, 3.5], [286, NERV_Y - 2, 2]]);
  const meissner = fuehler.filter(f => f[0] === "corpusculum-tactus").map(([, x, y]) => ({ x, y, f: band([[x, y - 4, 3.6], [x + 0.5, y + 5, 3.8]], false) }));
  const pacini = fuehler.filter(f => f[0] === "corpusculum-lamellosum");
  const ruffini = fuehler.filter(f => f[0] === "corpusculum-ruffini").map(([, x, y]) => band([[x - 16, y + 1, 1.5], [x - 8, y, 5.5], [x + 3, y - 1, 6.5], [x + 16, y - 2, 1.5]]));
  const gaenge = POREN[art].map((_, i) => band(gang(art, i).map(([x, y]) => [x, y, 1.7])));
  const knaeuel = KNAEUEL[art].flatMap(([kx, ky]) => Array.from({ length: 17 }, (_, i) => {
    const r = i ? 5 + 11 * zufall(i, 4) : 0, w = i * 2.4;
    return { x: kx + r * Math.cos(w) * 1.1, y: ky + r * Math.sin(w) * 0.85, r: 4.6 + 1.4 * zufall(i, 9) };
  }));

  /** Haut im Anschnitt an der Stelle (x, y) der Vorderseite. */
  const schnitt = (x: number, y: number, seite: number): boolean => {
    const oben = oberkante(art, x, auf), leiste = art === "finger" ? oben - m.oben : 0;
    if (y < oben) return false;
    const gr = grenze(art, x), ende = lederEnde(art, x), dunkel = seite * 0.22;
    if (y >= ende) {
      return fett(x, y, dunkel);
    }
    if (y >= gr) {
      const [stoff, h] = geflecht(x, y, y - gr < 16);
      return setze("dermis", stoff, h - dunkel, 1);
    }
    const horn = oben + m.horn + (art === "finger" ? -leiste * 0.5 : 0);
    if (y < horn) {
      // flache Plättchen
      const zeile = Math.floor((y - oben * 0.7) / 2.6), stueck = Math.floor((x + zufall(zeile, 3) * 17) / 13);
      const fuge = (y - oben * 0.7) / 2.6 - zeile < 0.34;
      return setze("stratum-corneum", "haut", 0.8 - (fuge ? 0.2 : 0) + 0.24 * (zufall(stueck, zeile) - 0.5) - dunkel, 2);
    }
    if (y >= gr - 4.6) {
      const zelle = ((x + 0.3 * y) % 4.4 + 4.4) % 4.4;
      return setze("stratum-basale", "haut", (zelle < 1 ? 0.2 : y > gr - 3.2 && y < gr - 1.4 ? 0.1 : 0.42) - dunkel, 2);
    }
    zellen(x, (y - gr * 0.35) * 1.35, 6.4);
    const kern = Z.d1 < 1.3, wand = Z.d2 - Z.d1 < 0.9, flach = (y - horn) / Math.max(1, gr - horn);
    return setze("epidermis", "haut", (kern ? 0.28 : wand ? 0.76 : 0.6) + 0.12 * (0.5 - flach) - dunkel, 2);
  };
  maler.male((x, y) => {
    // Haarschaft über allem
    for (const h of haare) if (y < oberkante(art, x, auf) + 1 && h.schaft(x, y)) return setze("pilus", "haar", 0.5 - 0.3 * T.v + 0.2 * straehnen(T.s, T.quer, 1, 9, 5), 6);
    const seite = (x - VORN) / TIEF_X;
    if (seite > 1) return false;
    // rechte Seitenfläche, darüber geht die Oberfläche weiter
    if (seite > 0 && y + TIEF_Y * seite >= oberkante(art, VORN, auf)) return y + TIEF_Y * seite < H && schnitt(VORN - 0.5, y + TIEF_Y * seite, 1);
    const oben = oberkante(art, Math.min(x, VORN), auf);
    if (y < oben) {
      // Oberfläche: t = wie weit nach hinten
      let t = (oben - y) / TIEF_Y;
      t = (oberkante(art, x - TIEF_X * t, auf) - y) / TIEF_Y;
      const vx = x - TIEF_X * t;
      if (t > 1 || t < 0 || vx < 0 || vx > VORN) return false;
      if (art === "finger") {
        const u = ((vx + 9 * Math.sin(t * 2.6 + vx / 90)) / 28 + 4) % 1, wulst = Math.sin(Math.PI * u);
        if (wulst > 0.97 && ((t * 3.4 + Math.floor(vx / 28) * 0.37) % 1) < 0.14) return setze("porus-sudorifer", "haut", 0.08, 3);
        return setze("stratum-corneum", "haut", 0.14 + 0.72 * wulst ** 1.2 + 0.14 * (0.5 - u) + 0.08 * zufall(Math.floor(x / 2), Math.floor(y / 2)), 3);
      }
      // feine Hautfelder in Rauten, dazwischen Poren
      const a = (vx + t * 26) / 11, b = (vx - t * 30) / 13;
      const furche = Math.abs(a - Math.round(a)) < 0.07 || Math.abs(b - Math.round(b)) < 0.06;
      if (POREN[art].some(px => Math.hypot(vx - px + 24, (t - 0.55) * 26) < 1.8 || Math.hypot(vx - px + 118, (t - 0.4) * 26) < 1.8 || Math.hypot(vx - px - 26, (t - 0.65) * 26) < 1.8)) {
        return setze("porus-sudorifer", "haut", 0.05, 3);
      }
      return setze("stratum-corneum", "haut", (furche ? 0.5 : 0.76) + 0.12 * zufall(Math.floor(vx / 3), Math.floor(y / 2)) - 0.12 * t, 3);
    }
    if (POREN[art].some(px => Math.abs(x - px) < 2 && y - oben < 2.6)) return setze("porus-sudorifer", "pupille", 0.2, 3);
    for (const h of haare) {
      if (h.papille(x, y)) return setze("radix-pili", "arterie", rund(), 5);
      if (h.zwiebel(x, y)) return setze("radix-pili", "haar", 0.35 + 0.5 * rund(), 4);
      if (h.wurzel(x, y)) return setze("radix-pili", "haar", 0.3 + 0.55 * rund(), 4);
      if (h.balg(x, y)) {
        const innen = T.rand > 2.6;
        return setze("folliculus-pili", innen ? "haut" : "bindehaut", innen ? 0.42 + 0.3 * rund() - (((T.s % 4) < 1) ? 0.2 : 0) : 0.3 + 0.5 * rund(), 3);
      }
      for (const t of h.talg) {
        const d = Math.hypot(x - t.x, y - t.y);
        if (d < t.r) {
          zellen(x, y, 4.6);
          return setze("glandula-sebacea", "speicheldruese", (Z.d2 - Z.d1 < 0.8 ? 0.34 : Z.d1 < 1 ? 0.5 : 0.82) + 0.3 * (-(x - t.x) - (y - t.y)) / t.r / 1.6, 3);
        }
      }
      for (const t of h.talg) if (t.gang(x, y)) return setze("glandula-sebacea", "speicheldruese", 0.5, 3);
      if (h.muskel(x, y)) return setze("musculus-arrector-pili", "muskel", rund() + 0.4 * straehnen(T.s, T.quer, 1.5, 9, 6) - 0.08, 4);
    }
    for (const c of meissner) if (c.f(x, y)) {
      const streif = ((y - c.y + 0.35 * (x - c.x) * (Math.floor((y - c.y) / 3) % 2 ? 1 : -1)) % 3 + 3) % 3 < 1;
      return setze("corpusculum-tactus", "nerv", (streif ? 0.25 : 0.7) - (x - c.x) / 30, 4);
    }
    for (const [, px, py] of pacini) {
      const dx = (x - px) / 1.18, dy = y - py, d = Math.hypot(dx, dy);
      if (d >= 15) continue;
      if (Math.abs(x - px) < 2 && dy > -6) return setze("corpusculum-lamellosum", "nerv", 0.6, 4);
      const schale = (d % 3.1) < 1.05;
      return setze("corpusculum-lamellosum", "speicheldruese", (schale ? 0.2 : 0.74) + 0.34 * (-dx - dy) / 30, 4);
    }
    for (const r of ruffini) if (r(x, y)) {
      return setze("corpusculum-ruffini", "nerv", rund() - 0.1 + 0.6 * straehnen(T.s, T.quer + 0.8 * Math.sin(T.s / 3), 1.4, 7, 12), 4);
    }
    for (const k of knaeuel) {
      const d = Math.hypot(x - k.x, y - k.y);
      if (d >= k.r) continue;
      if (d < 1.7) return setze("glandula-sudorifera", "druese", 0.05, 3);
      const zelle = Math.abs((Math.atan2(y - k.y, x - k.x) * 3.2) % 1) < 0.22;
      return setze("glandula-sudorifera", "druese", 0.6 + 0.34 * (-(x - k.x) - (y - k.y)) / k.r / 1.5 - (zelle || d > k.r - 1.2 ? 0.3 : 0), 3);
    }
    for (const f of gaenge) if (f(x, y)) return setze("glandula-sudorifera", "druese", Math.abs(T.v) < 0.3 ? 0.2 : 0.75 - 0.2 * T.v, 5);
    for (const [teil, stoff, f] of gefaessListe) if (y > grenze(art, x) + 1 && f(x, y)) return setze(teil, stoff, rund() + 0.12 * straehnen(T.quer, T.s, 2, 2, 4), 4);
    // im gelben Fett dunkler, sonst verschwinden die Fasern
    const imFett = y > lederEnde(art, x) ? 0.42 : 0;
    for (const f of fasern) if (f(x, y)) return setze("nervus-cutaneus", "nerv", rund() - imFett, 4);
    if (stamm?.(x, y)) return setze("nervus-cutaneus", "nerv", rund() - 0.4 + 0.45 * straehnen(T.s, T.quer, 2, 12, 15), 4);
    return schnitt(x, y, 0);
  });

  // Feines: Haargefäße, freie Enden, Merkel-Zellen, Pigmentzellen
  const unterhalb = ["dermis"];
  for (const s of schlingen(art)) {
    for (const [p, stoff, teil] of [[s.rot, "arterie", "vas-capillare"], [s.blau, "vene", "vas-capillare"]] as const) {
      maler.linie(p, teil, stoff, 0.55, { auf: unterhalb });
      if (weite > 1) maler.linie(p, teil, stoff, 0.45, { auf: unterhalb, dx: stoff === "arterie" ? 1 : -1 });
    }
  }
  const lebend = ["epidermis", "stratum-basale", "dermis"];
  for (const [f, x, y] of fuehler) {
    if (f === "terminatio-nervi-libera") {
      for (const [dx, hoch] of [[-7, 9], [0, 14], [8, 8]]) {
        maler.linie([[x, y + 8], [x + dx * 0.5, y + 1], [x + dx, y - hoch + 5]], f, "nerv", 0.3, { auf: lebend });
        maler.linie([[x + dx, y - hoch + 5], [x + dx + 1.5, y - hoch + 3]], f, "nerv", 0.1, { auf: lebend });
      }
    }
  }
  for (const [f, x, y] of fuehler) if (f === "cellula-tactus") {
    for (const dx of [-7, 0, 7]) {
      const zx = x + dx, zy = grenze(art, zx) - 3;
      maler.linie([[x, y + 8], [zx, zy + 2]], "nervus-cutaneus", "nerv", 0.6, { auf: ["dermis", "stratum-basale"] });
      for (const [ddy, a, b, h] of [[-2, -1, 1, 0.9], [-1, -2, 2, 0.7], [0, -3, 3, 0.1]]) maler.linie([[zx + a, zy + ddy], [zx + b, zy + ddy]], f, "nerv", h);
    }
  }
  for (const x of art === "finger" ? [50, 140, 250] : [44, 130, 178, 276]) {
    const y = grenze(art, x) - 3;
    for (const [dx, dy] of [[-4, -4], [4, -3], [0, -6], [-4, 0]]) maler.linie([[x, y], [x + dx * 0.5, y + dy * 0.6 - 0.5], [x + dx, y + dy]], "melanocytus", "haar", 0.3, { auf: ["epidermis", "stratum-basale"] });
    for (const dy of [-1, 0, 1]) maler.linie([[x - 2 + Math.abs(dy), y + dy], [x + 2 - Math.abs(dy), y + dy]], "melanocytus", "haar", dy < 0 ? 0.35 : 0.05);
  }
  return maler.fertig(["stratum-corneum", "epidermis", "stratum-basale"]);
}
