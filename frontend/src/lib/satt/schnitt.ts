/**
 * Die geschnittenen Figuren von »SATT«: alles als Pfade, ohne Bilddateien.
 *
 * Gezeichnet wird auf drei Druckplatten in einer Leinwand: Rot = Schwarzplatte, Grün = Blaugrün, Blau = Zinnober.
 * Der Kanalwert ist der Ton; aus halben Tönen macht der Druck (druck.ts) geschnittene Linien. Schwarz (0,0,0) heißt
 * »nicht gedruckt«, dort bleibt Papier. Jede Figur steht auf y = 0 und schaut nach rechts.
 */
import type { Art } from "./live";

export type G = CanvasRenderingContext2D;
export type Platte = "schwarz" | "gruen" | "rot";
type P = [number, number];
type D = [number, number, number];

export const PAPIER = "rgb(0,0,0)";
export function tinte(p: Platte, ton = 1): string {
  const t = Math.round(255 * ton);
  return p === "schwarz" ? `rgb(${t},0,0)` : p === "gruen" ? `rgb(0,${t},0)` : `rgb(0,0,${t})`;
}
export const PLATTE: Record<Art, Platte> = {
  gras: "gruen", brombeere: "gruen", buche: "gruen", maus: "schwarz", hase: "schwarz", reh: "schwarz", fuchs: "rot", luchs: "rot",
};

/** Fester Zufall: Dieselbe Pflanze sieht in jedem Druck gleich aus. */
export function wuerfel(saat: number) {
  let s = (saat * 2654435761) >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ── Formen ──
const oval = (x: number, y: number, a: number, b: number, dreh = 0) => { const p = new Path2D(); p.ellipse(x, y, a, b, dreh, 0, 7); return p; };
const eckig = (ps: P[]) => { const p = new Path2D(); ps.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; };
function rund(ps: P[]) {
  const p = new Path2D(), n = ps.length, m = (i: number): P => { const a = ps[i % n], b = ps[(i + 1) % n]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  p.moveTo(...m(n - 1));
  for (let i = 0; i < n; i++) p.quadraticCurveTo(...ps[i], ...m(i));
  p.closePath();
  return p;
}
/** Glied, Ast, Halm: eine weiche Linie mit wechselnder Dicke. */
function glied(ps: D[]) {
  const fein: D[] = [], n = ps.length;
  for (let i = 0; i < n - 1; i++) {
    const a = ps[Math.max(0, i - 1)], b = ps[i], c = ps[i + 1], d = ps[Math.min(n - 1, i + 2)];
    for (let k = 0; k < 6; k++) {
      const t = k / 6, q = [0, 1, 2].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3));
      fein.push(q as D);
    }
  }
  fein.push(ps[n - 1]);
  const links: P[] = [], rechts: P[] = [];
  fein.forEach(([x, y, w], i) => {
    const v = fein[Math.max(0, i - 1)], h = fein[Math.min(fein.length - 1, i + 1)], dx = h[0] - v[0], dy = h[1] - v[1], l = Math.hypot(dx, dy) || 1, r = Math.max(0.4, w) / 2;
    links.push([x - (dy / l) * r, y + (dx / l) * r]); rechts.push([x + (dy / l) * r, y - (dx / l) * r]);
  });
  return eckig([...links, ...rechts.reverse()]);
}
const kerbe = (g: G, ps: P[], w = 2) => {
  g.lineWidth = w; g.beginPath(); g.moveTo(...ps[0]);
  if (ps.length === 3) g.quadraticCurveTo(...ps[1], ...ps[2]); else ps.slice(1).forEach(p => g.lineTo(...p));
  g.stroke();
};
const punkt = (g: G, x: number, y: number, r: number) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };

// ── Tiere ──
type Tier = { teile: Path2D[]; kerben: (g: G) => void };

function hase(w: number): Tier {
  return {
    teile: [
      rund([[-42, -2], [-56, -26], [-48, -58], [-20, -72], [10, -64], [30, -44], [32, -16], [22, -2]]),
      oval(-12, -4, 28, 6), glied([[18, -38, 18], [26, -16, 10], [30, -3, 8]]), oval(34, -3.5, 10, 4),
      glied([[12, -52, 34], [32, -70, 24]]), oval(40, -77, 18, 13, 0.25), oval(53, -72, 9, 8),
      glied([[32, -84, 9], [20 - w * 3, -108, 15], [6 - w * 6, -132, 3]]), glied([[39, -86, 9], [36 + w * 2, -112, 15], [30 + w * 5, -138, 3]]),
      oval(-54, -16, 9, 9),
    ],
    kerben: g => {
      punkt(g, 44, -80, 3);
      kerbe(g, [[-34, -6], [-34, -44], [0, -36]], 2.6); kerbe(g, [[0, -36], [8, -20], [-2, -9]], 2.6);
      kerbe(g, [[29, -92], [20 - w * 3, -108], [11 - w * 5, -124]], 3); kerbe(g, [[38, -94], [36 + w * 2, -112], [31 + w * 4, -128]], 3);
      for (let i = 0; i < 7; i++) kerbe(g, [[-44 + i * 9, -50 - Math.sin(i / 2) * 10], [-37 + i * 9, -47 - Math.sin(i / 2) * 9]], 1.8);
      for (let i = 0; i < 4; i++) kerbe(g, [[12 + i * 4, -34 - i * 6], [15 + i * 4, -28 - i * 6]], 1.6);
      kerbe(g, [[-60, -13], [-54, -8], [-48, -9]], 2.4); kerbe(g, [[52, -68], [57, -67]], 1.4);
    },
  };
}

function reh(w: number, aest: boolean): Tier {
  const kopf = aest
    ? [glied([[28, -90, 34], [54, -66, 20], [64, -40, 14]]), glied([[60, -44, 15], [70, -26, 13], [77, -9 - w, 8]]), glied([[60, -46, 5], [74, -54, 10], [84, -56, 2]]), glied([[56, -44, 5], [46, -34, 9], [42, -26, 2]])]
    : [glied([[26, -92, 36], [44, -116, 20], [54, -138, 15]]), glied([[50, -143, 17], [66, -138, 14], [83, -129 + w, 8]]),
      glied([[50, -148, 6], [38, -158 - w, 12], [27, -165 - w * 2, 2]]), glied([[57, -149, 6], [54, -164, 11], [48, -176, 2]]),
      glied([[61, -148, 4], [66, -166, 3.5], [62, -182, 1.5]]), glied([[65, -164, 3], [74, -175, 1.5]])];
  return {
    teile: [
      rund([[-52, -66], [-60, -96], [-40, -112], [0, -104], [30, -110], [48, -94], [36, -66], [4, -62], [-30, -60]]),
      glied([[-42, -84, 30], [-48, -56, 13], [-39, -36, 7], [-45, -3, 6]]), glied([[-32, -80, 24], [-30, -54, 11], [-22, -36, 6.5], [-26, -3, 6]]),
      glied([[30, -82, 22], [31, -48, 9], [30, -3, 6]]), glied([[21, -80, 18], [17, -48, 8], [20, -3, 6]]),
      ...[-43, -24, 32, 22].map(x => oval(x, -2.5, 5, 3)), ...kopf,
    ],
    kerben: g => {
      punkt(g, aest ? 68 : 63, aest ? -34 : -142, 2.6);
      kerbe(g, [[-51, -96], [-42, -86], [-49, -74]], 5);
      for (let i = 0; i < 9; i++) kerbe(g, [[-34 + i * 8, -101 + (i % 2) * 5], [-28 + i * 8, -98 + (i % 2) * 5]], 1.8);
      for (let i = 0; i < 6; i++) kerbe(g, [[-24 + i * 9, -70 - (i % 2) * 5], [-17 + i * 9, -69 - (i % 2) * 5]], 1.6);
      kerbe(g, [[14, -92], [24, -80], [22, -66]], 2.4); kerbe(g, [[-30, -96], [-20, -80], [-28, -64]], 2.4);
      if (!aest) kerbe(g, [[33, -98], [40, -110], [46, -122]], 2);
    },
  };
}

function maus(w: number): Tier {
  return {
    teile: [
      rund([[-32, 0], [-42, -18], [-22, -38], [6, -36], [26, -24], [46, -8], [34, 0]]), oval(9, -34, 9, 10, -0.2), oval(19, -30, 7, 8, 0.2),
      glied([[-32, -7, 6], [-54, -3, 4], [-70, -14 - w * 3, 3], [-92, -10 + w * 3, 1]]), oval(-12, -2, 12, 3), oval(24, -2, 8, 3),
      glied([[38, -8, 1.2], [54, -16, 0.6]]), glied([[38, -7, 1.2], [56, -7, 0.6]]),
    ],
    kerben: g => {
      punkt(g, 28, -16, 2.6); kerbe(g, [[5, -34], [9, -40], [13, -34]], 2.4); kerbe(g, [[-24, -4], [-20, -24], [2, -18]], 2.2);
      for (let i = 0; i < 5; i++) kerbe(g, [[-28 + i * 8, -26 - (i % 2) * 4], [-22 + i * 8, -25 - (i % 2) * 4]], 1.6);
    },
  };
}

function fuchs(w: number): Tier {
  return {
    teile: [
      rund([[-48, -44], [-52, -68], [-16, -74], [18, -74], [42, -70], [36, -44], [6, -42], [-24, -40]]),
      glied([[-36, -58, 26], [-47, -32, 11], [-37, -17, 7], [-45, -3, 6]]), glied([[-30, -54, 20], [-24, -28, 10], [-13 + w * 2, -3, 6]]),
      glied([[26, -58, 20], [37, -30, 9], [45 - w * 2, -3, 6]]), glied([[18, -54, 16], [14, -28, 9], [7, -3, 6]]),
      ...[-41, -9 + w * 2, 49 - w * 2, 11].map(x => oval(x, -2.5, 7, 3)),
      glied([[22, -62, 32], [44, -80, 22]]), rund([[30, -80], [36, -102], [54, -100], [66, -86], [90, -74], [90, -72], [64, -66], [44, -64]]),
      eckig([[36, -92], [33, -122], [52, -98]]), eckig([[50, -97], [56, -121], [64, -91]]),
      glied([[-42, -62, 12], [-66, -56 + w * 2, 24], [-94, -40 + w * 4, 28], [-124, -30 + w * 6, 2]]),
    ],
    kerben: g => {
      kerbe(g, [[58, -84], [66, -82]], 3); punkt(g, 88, -73, 2);
      kerbe(g, [[46, -70], [62, -70], [74, -74]], 2.6); kerbe(g, [[37, -98], [37, -110]], 3);
      g.lineWidth = 5; g.beginPath(); g.moveTo(-101, -52 + w * 4); g.lineTo(-97, -42 + w * 4); g.lineTo(-104, -36 + w * 4); g.lineTo(-99, -26 + w * 4); g.stroke();
      for (let i = 0; i < 6; i++) kerbe(g, [[-92 + i * 8, -47 - i * 1.6], [-84 + i * 8, -49 - i * 1.6]], 2);
      for (let i = 0; i < 8; i++) kerbe(g, [[-32 + i * 8, -65 + (i % 2) * 5], [-25 + i * 8, -63 + (i % 2) * 5]], 1.8);
      kerbe(g, [[24, -62], [34, -56], [34, -44]], 2.2);
    },
  };
}

function luchs(w: number): Tier {
  return {
    teile: [
      rund([[-50, -56], [-56, -92], [-18, -98], [16, -94], [44, -92], [40, -58], [8, -54], [-24, -52]]),
      glied([[-38, -76, 34], [-49, -42, 15], [-39, -22, 11], [-43, -4, 11]]), glied([[-28, -70, 26], [-21, -38, 13], [-12, -4, 11]]),
      glied([[30, -74, 26], [32, -38, 13], [33, -4, 11]]), glied([[17, -70, 22], [10, -36, 12], [5, -4, 11]]),
      ...[-39, -8, 38, 10].map(x => oval(x, -4, 11, 5)),
      glied([[-46, -82, 13], [-62, -90 - w * 2, 13], [-73, -90 - w * 3, 11]]),
      glied([[24, -80, 42], [44, -102, 32]]), oval(51, -112, 23, 20), oval(66, -105, 10, 10),
      eckig([[28, -112], [22, -82], [35, -88], [38, -68], [48, -82], [56, -70], [64, -94]]),
      eckig([[34, -116], [33, -146], [52, -126]]), eckig([[53, -127], [62, -146], [70, -116]]),
      glied([[34, -140, 5], [31, -149, 3.4], [28 - w, -157, 1.4]]), glied([[61, -141, 5], [63, -150, 3.4], [62 - w, -158, 1.4]]),
    ],
    kerben: g => {
      kerbe(g, [[56, -115], [64, -113]], 3.4); punkt(g, 76, -108, 2.2);
      kerbe(g, [[36, -122], [36, -134]], 3); kerbe(g, [[61, -126], [61, -136]], 3);
      kerbe(g, [[33, -108], [31, -93]], 2.6); kerbe(g, [[41, -102], [42, -84]], 2.6); kerbe(g, [[50, -97], [54, -82]], 2.6); kerbe(g, [[62, -98], [66, -96], [71, -99]], 2);
      [[-40, -84], [-28, -90], [-16, -82], [-4, -88], [8, -80], [20, -86], [-34, -70], [-20, -68], [-6, -70], [8, -66], [22, -70], [-42, -56], [30, -58], [-46, -44], [32, -46]]
        .forEach(([x, y], i) => { g.beginPath(); g.ellipse(x, y, 3.4, 2.2, i, 0, 7); g.fill(); });
      kerbe(g, [[-66, -96], [-64, -82]], 3);
    },
  };
}

const TIERE = { maus, hase, reh, fuchs, luchs };
export type TierArt = keyof typeof TIERE;
/** Größe zueinander, nicht maßstäblich: Die Maus wäre sonst nicht zu sehen. */
export const GROESSE: Record<TierArt, number> = { maus: 0.8, hase: 0.8, reh: 1.05, fuchs: 0.85, luchs: 1 };

/** Ein Tier. `farbe` PAPIER ergibt die Lücke im Druck. `takt` ist die Haltung in Schritten, `saat` macht Tiere ungleich. */
export function tier(g: G, art: TierArt, x: number, y: number, s: number, links: boolean, takt: number, saat: number, farbe = tinte(PLATTE[art])) {
  const w = [0, 1, 1, 0, -1, 0][(takt + saat * 7) % 6], t = art === "reh" ? reh(w, saat % 3 === 1) : TIERE[art](w);
  g.save();
  g.translate(x, y); g.scale(links ? -s : s, s);
  g.lineJoin = g.lineCap = "round";
  if (farbe !== PAPIER) { g.strokeStyle = g.fillStyle = PAPIER; g.lineWidth = 7; t.teile.forEach(p => g.stroke(p)); }
  g.fillStyle = farbe; t.teile.forEach(p => g.fill(p));
  if (farbe !== PAPIER) { g.strokeStyle = g.fillStyle = PAPIER; t.kerben(g); }
  g.restore();
}

/** Der weiße Umriss einer Art, die es nicht mehr gibt, in einem Hof aus ihrer eigenen Farbe. */
export function luecke(g: G, art: TierArt, x: number, y: number, s: number, links: boolean) {
  const { teile } = art === "reh" ? reh(0, false) : TIERE[art](0);
  g.save(); g.translate(x, y); g.scale(links ? -s : s, s); g.lineJoin = g.lineCap = "round";
  for (const [breit, farbe] of [[58, PAPIER], [48, tinte(PLATTE[art], 0.66)], [20, tinte(PLATTE[art])]] as const) { g.strokeStyle = farbe; g.lineWidth = breit; teile.forEach(p => g.stroke(p)); }
  g.fillStyle = PAPIER; teile.forEach(p => g.fill(p));
  g.restore();
}

// ── Pflanzen ──
const blatt = (x: number, y: number, l: number, dreh: number) => {
  const c = Math.cos(dreh), s = Math.sin(dreh), q = (u: number, v: number): P => [x + u * c - v * s, y + u * s + v * c], p = new Path2D();
  p.moveTo(...q(0, 0)); p.quadraticCurveTo(...q(l * 0.45, -l * 0.42), ...q(l, 0)); p.quadraticCurveTo(...q(l * 0.45, l * 0.42), ...q(0, 0));
  return p;
};

export function gras(g: G, x: number, y: number, s: number, saat: number, takt: number, ton = 1) {
  const r = wuerfel(saat), wind = [0, 1, 2, 1][(takt + saat) % 4];
  g.save(); g.translate(x, y); g.scale(s, s); g.lineJoin = "round";
  for (let i = 0; i < 8; i++) {
    const h = 34 + r() * 46, n = (i - 3.5) * 8 + r() * 10 + wind * 2.5, x0 = (i - 3.5) * 4;
    const p = glied([[x0, 2, 6], [x0 + n * 0.3, -h * 0.6, 4.6], [x0 + n, -h, 0.6]]);
    g.strokeStyle = PAPIER; g.lineWidth = 3; g.stroke(p); g.fillStyle = tinte("gruen", ton); g.fill(p);
    if (r() < 0.22) { g.fillStyle = tinte("gruen", ton); for (let k = 0; k < 5; k++) g.fill(blatt(x0 + n, -h + k * 5 - 4, 8, k % 2 ? -0.9 : -2.2)); }
  }
  g.restore();
}

export function brombeere(g: G, x: number, y: number, s: number, saat: number, takt: number, ton = 1) {
  const r = wuerfel(saat + 50), wind = [0, 1, 0, -1][(takt + saat) % 4];
  g.save(); g.translate(x, y); g.scale(s, s); g.lineJoin = "round";
  const ranken = Array.from({ length: 6 }, (_, i) => {
    const seite = i % 2 ? 1 : -1, weit = 34 + r() * 70, h = 52 + r() * 44;
    return [[0, 0, 5], [seite * weit * 0.35, -h * 0.85, 4], [seite * weit * 0.8, -h, 3.4], [seite * (weit + 22), -h * 0.45 + wind * 2, 1.4]] as D[];
  });
  for (const ra of ranken) {
    const p = glied(ra);
    g.strokeStyle = PAPIER; g.lineWidth = 5; g.stroke(p); g.fillStyle = tinte("gruen", ton); g.fill(p);
    for (let k = 1; k < 4; k++) for (let j = 0; j < 2; j++) {
      const bx = ra[k][0] * (1 - j * 0.28), by = ra[k][1] * (1 - j * 0.1), d = -1.6 + (r() - 0.5) * 2.4, l = 21 + r() * 9;
      for (const dd of [-0.95, 0.95, 0]) {
        const b = blatt(bx, by, dd ? l * 0.85 : l, d + dd);
        g.strokeStyle = PAPIER; g.lineWidth = 3.4; g.stroke(b); g.fillStyle = tinte("gruen", ton); g.fill(b);
        g.strokeStyle = PAPIER; kerbe(g, [[bx + Math.cos(d + dd) * 4, by + Math.sin(d + dd) * 4], [bx + Math.cos(d + dd) * l * 0.66, by + Math.sin(d + dd) * l * 0.66]], 1.5);
      }
    }
    if (r() < 0.75) {
      const [bx, by] = ra[2], qx = bx + (r() - 0.5) * 16, qy = by + 14;
      g.fillStyle = PAPIER; punkt(g, qx, qy, 9.5); g.fillStyle = tinte("schwarz");
      for (const [dx, dy] of [[-3.5, -3], [3.5, -3], [0, 0.5], [-4, 3], [4, 3], [0, 6]]) punkt(g, qx + dx, qy + dy, 3);
    }
  }
  g.restore();
}

export function buche(g: G, x: number, y: number, s: number, saat: number, takt: number, ton = 1) {
  const r = wuerfel(saat + 90), wind = [0, 1, 1, 0, -1, -1][(takt + saat) % 6], f = tinte("gruen", ton), neig = (r() - 0.5) * 26;
  g.save(); g.translate(x, y); g.scale(s, s); g.lineJoin = g.lineCap = "round";
  const kugeln = Array.from({ length: 11 }, (_, i) => {
    const a = i * 2.4, d = Math.sqrt(i / 11) * 92;
    return [neig + Math.cos(a) * d * 1.05 + wind * 2, -335 + Math.sin(a) * d * 0.95, 44 + r() * 20] as D;
  });
  const holz = [
    glied([[-3, 6, 62], [-2, -14, 32], [0, -120, 25], [neig * 0.6, -250, 17], [neig, -330, 9]]),
    glied([[0, -175, 13], [-34, -232, 10], [-58, -300, 6]]), glied([[2, -205, 12], [42, -256, 9], [66, -318, 5]]),
    glied([[-14, 0, 14], [-42, 7, 3]]), glied([[12, 0, 14], [44, 8, 3]]),
  ];
  g.strokeStyle = PAPIER; g.lineWidth = 8; holz.forEach(p => g.stroke(p)); kugeln.forEach(k => g.stroke(oval(...k, k[2] * 0.86)));
  const rand = kugeln.flatMap(([kx, ky, kr]) => Array.from({ length: 15 }, (_, i) => { const a = i * 0.419 + r() * 0.3; return blatt(kx + Math.cos(a) * kr * 0.93, ky + Math.sin(a) * kr * 0.8, 15 + r() * 9, a + (r() - 0.5) * 1.1); }));
  g.lineWidth = 5; rand.forEach(p => g.stroke(p));
  g.fillStyle = f; kugeln.forEach(k => g.fill(oval(...k, k[2] * 0.86))); rand.forEach(p => g.fill(p));
  g.strokeStyle = PAPIER; g.lineWidth = 6; holz.forEach(p => g.stroke(p)); g.fillStyle = f; holz.forEach(p => g.fill(p));
  // Blattwerk: geschnittene Blätter in Bögen, oben dichter, damit das Licht von links oben kommt.
  g.fillStyle = PAPIER;
  for (const [kx, ky, kr] of kugeln) for (let i = 0; i < 22; i++) {
    const a = r() * 6.3, d = Math.sqrt(r()) * kr * 0.9, bx = kx + Math.cos(a) * d, by = ky + Math.sin(a) * d * 0.86;
    const licht = ((neig - bx) * 0.6 + (-335 - by)) / 150 + 0.45; // hell oben links, zu im Schatten
    if (r() < licht) g.fill(blatt(bx, by, 9 + r() * 10, 0.4 + r() * 1.4));
  }
  // Glatte Buchenrinde: kurze Querschnitte und zwei Astaugen.
  g.strokeStyle = PAPIER;
  for (let i = 0; i < 12; i++) { const h = -18 - i * 17, q = (r() - 0.5) * 12; kerbe(g, [[q - 6, h], [q, h + 2.5], [q + 5, h]], 1.8); }
  kerbe(g, [[-6, -96], [0, -103], [6, -96]], 2.6);
  g.restore();
}

export function stumpf(g: G, x: number, y: number, s: number) {
  g.save(); g.translate(x, y); g.scale(s, s); g.lineJoin = "round";
  const p = eckig([[-30, 5], [-20, -20], [-19, -36], [19, -34], [20, -18], [32, 5]]);
  g.strokeStyle = PAPIER; g.lineWidth = 8; g.stroke(p); g.fillStyle = tinte("gruen", 0.45); g.fill(p);
  g.fillStyle = PAPIER; g.strokeStyle = tinte("gruen"); g.lineWidth = 2.6;
  for (const a of [19, 12, 5]) { const o = oval(0, -35, a, a * 0.32); if (a === 19) g.fill(o); g.stroke(o); }
  g.restore();
}

/** Pilze: Papier mit schwarzer Kante. Sie sind, was der Druck übrig lässt. */
export function pilz(g: G, x: number, y: number, s: number, saat: number) {
  const r = wuerfel(saat + 7);
  g.save(); g.translate(x, y); g.scale(s, s); g.lineJoin = g.lineCap = "round"; g.strokeStyle = tinte("schwarz");
  for (const [dx, k] of [[0, 1], [22 + r() * 6, 0.62]] as P[]) {
    g.save(); g.translate(dx, 0); g.scale(k, k * (0.9 + r() * 0.3));
    const stiel = rund([[-7, 2], [-5, -22], [5, -22], [9, 2]]), hut = rund([[-27, -20], [-23, -44], [0, -56], [23, -44], [27, -20], [0, -25]]);
    g.fillStyle = PAPIER; g.lineWidth = 11; g.strokeStyle = PAPIER; g.stroke(hut); g.stroke(stiel);
    g.strokeStyle = tinte("schwarz"); g.lineWidth = 3.6; for (const p of [stiel, hut]) { g.fill(p); g.stroke(p); }
    for (let i = -2; i < 3; i++) kerbe(g, [[i * 7, -25], [i * 9, -21]], 2);
    g.fillStyle = tinte("schwarz"); punkt(g, -9, -38, 3); punkt(g, 7, -43, 3.6); punkt(g, 14, -32, 2.4);
    g.restore();
  }
  g.restore();
}
