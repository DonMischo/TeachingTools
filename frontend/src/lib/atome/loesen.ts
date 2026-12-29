/**
 * Ein Salzkristall löst sich in Wasser, von nah gesehen (Längen in pm).
 *
 * Die Wassermoleküle drängeln durcheinander. Kommt eines einem Ion nahe, dreht
 * es sich: zum Na⁺ zeigt das O (δ−), zum Cl⁻ zeigt ein H (δ+). Halten mindestens
 * zwei Wassermoleküle ein Ion am Rand, kann es sich vom Gitter lösen; seine
 * Hülle wandert mit. Zucker und Ethanol lösen sich auch, aber als ganze,
 * ungeladene Moleküle. Bei Spannung wandern nur Ladungen, und nur sie bringen
 * die Lampe zum Leuchten.
 *
 * Abstände nach Messungen: Na–O 240, Cl–O 320, Na–Cl im Gitter 282 pm.
 */
import type { Zufall } from "./teilchen";

export const BOX = { b: 4200, h: 3000, spiegel: -800 };
const RECHTS = BOX.b / 2, BODEN = BOX.h / 2;
export type StoffId = "nacl" | "zucker" | "ethanol" | "wasser";
export const LOESE_STOFFE: { id: StoffId; name: string; icon: string }[] = [
  { id: "nacl", name: "Kochsalz", icon: "🧂" }, { id: "zucker", name: "Zucker", icon: "🍬" },
  { id: "ethanol", name: "Alkohol (Ethanol)", icon: "🧴" }, { id: "wasser", name: "nur Wasser", icon: "💧" },
];

export type Korn = {
  art: "na" | "cl" | "zucker" | "ethanol"; q: 1 | -1 | 0; x: number; y: number; phi: number;
  frei: boolean;
  /** Platz im Gitter, solange es fest sitzt */
  gx: number; gy: number;
};
export type Wasser = { x: number; y: number; /** Richtung vom O zur Mitte der beiden H */ phi: number; an: number };
export type Loesung = { stoff: StoffId; korn: Korn[]; wasser: Wasser[]; nass: boolean; elektrode: number; zeit: number };

/** Halber Winkel H–O–H und O–H-Länge */
export const HALB = (104.5 / 2) * (Math.PI / 180), OH = 96;
const GITTER = 282, W_W = 285;
/** Größe: Abstand zum O des Wassers; und wie viele Wassermoleküle in der Ebene darum passen. */
export const MASS: Record<Korn["art"], { wasser: number; r: number; huelle: number }> = {
  na: { wasser: 240, r: 102, huelle: 4 }, cl: { wasser: 320, r: 181, huelle: 5 },
  zucker: { wasser: 600, r: 470, huelle: 9 }, ethanol: { wasser: 390, r: 250, huelle: 4 },
};
const WASSER_ZAHL = 72;
/** Reihen im Kristall je Portion: 8, 12 oder 16 Ionen. Bei 16 auf 72 Wasser ist die Lösung fast gesättigt. */
export const PORTIONEN = [2, 3, 4] as const;

export function neueLoesung(stoff: StoffId, portion: 1 | 2 | 3 = 2): Loesung {
  const korn: Korn[] = [];
  const setze = (art: Korn["art"], q: Korn["q"], x: number, y: number, phi = 0) => korn.push({ art, q, x, y, phi, frei: false, gx: x, gy: y });
  const reihen = PORTIONEN[portion - 1];
  if (stoff === "nacl") for (let r = 0; r < reihen; r++) for (let s = 0; s < 4; s++) {
    const na = (r + s) % 2 === 0;
    setze(na ? "na" : "cl", na ? 1 : -1, (s - 1.5) * GITTER, BODEN - 190 - r * GITTER);
  }
  if (stoff === "zucker") for (let k = 0; k < portion; k++) setze("zucker", 0, portion === 1 ? 0 : k < 2 ? (k - 0.5) * 960 : 0, BODEN - 430 - (k < 2 ? 0 : 1) * 720, k % 2 ? 0.3 : -0.2);
  if (stoff === "ethanol") for (let k = 0; k < portion * 3; k++) setze("ethanol", 0, ((k % 3) - 1) * 520, BODEN - 260 - Math.floor(k / 3) * 480, k % 2 ? 0.4 : -0.5);
  const l: Loesung = { stoff, korn, wasser: [], nass: false, elektrode: 0, zeit: 0 };
  l.elektrode = anlage(l);
  return l;
}
/** Trocken liegen die Elektroden am Feststoff an, im Wasser stehen sie weit auseinander. */
const anlage = (l: Loesung) => (l.korn.length ? Math.max(...l.korn.map(k => Math.abs(k.gx) + MASS[k.art].r)) + 60 : 700);
const WEIT = RECHTS - 90;

export function giesseWasser(l: Loesung, z: Zufall): void {
  if (l.nass) return;
  l.nass = true; l.zeit = 0;
  // Von oben hinein, in Reihen über dem Kristall.
  const oben = Math.min(BODEN, ...l.korn.map(k => k.y - MASS[k.art].r)), ab = Math.min(oben - 250, BODEN - 200);
  for (let i = 0; i < WASSER_ZAHL; i++) l.wasser.push({ x: -RECHTS + 260 + (i % 12) * 335 + z() * 40, y: Math.min(ab, 500) - Math.floor(i / 12) * 300 - z() * 40, phi: z() * 6.28, an: -1 });
}

export const freieIonen = (l: Loesung): number => l.korn.filter(k => k.frei && k.q).length;
export const geloest = (l: Loesung): boolean => l.nass && l.korn.length > 0 && l.korn.every(k => k.frei);
/** Leitfähigkeit für die Lampe (in mS/cm gedacht): nur bewegliche Ladungen zählen. */
export const leitwert = (l: Loesung): number => (l.nass ? 3.1 * freieIonen(l) : 0);
export const huelle = (l: Loesung, i: number): Wasser[] => l.wasser.filter(w => w.an === i);

const gauss = (z: Zufall) => (z() + z() + z() - 1.5) * 2;
const winkel = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Wohin sich ein Wassermolekül am Ion dreht. `zum`: Richtung vom O zum Ion. */
export function ausrichtung(q: number, zum: number, phi: number): number {
  if (q > 0) return zum + Math.PI; // O voran: die H zeigen weg
  // ein H voran: eine O–H-Bindung zeigt genau auf das Ion
  const a = zum + HALB, b = zum - HALB;
  return Math.abs(winkel(a - phi)) < Math.abs(winkel(b - phi)) ? a : b;
}

/** Ein Schritt. `feld`: −1 … 1, positiv zieht Kationen nach rechts. */
export function schrittLoesung(l: Loesung, dt: number, feld: number, z: Zufall = Math.random): void {
  l.zeit += dt;
  l.elektrode += ((l.nass ? WEIT : anlage(l)) - l.elektrode) * Math.min(1, 2.2 * dt);
  if (!l.nass) return;
  const { korn, wasser } = l, stoss = (d: number) => Math.sqrt(2 * d * dt) * gauss(z), an = korn.map(() => 0);
  for (const w of wasser) if (w.an >= 0) an[w.an]++;

  // Wasser: an ein Ion binden, dorthin ziehen und sich drehen
  for (const w of wasser) {
    if (w.an >= 0) {
      const k = korn[w.an], d = Math.hypot(k.x - w.x, k.y - w.y);
      if (d > MASS[k.art].wasser + 330 || z() < 0.06 * dt) { an[w.an]--; w.an = -1; }
    }
    if (w.an < 0) {
      let best = -1, weit = 230;
      korn.forEach((k, i) => {
        const d = Math.hypot(k.x - w.x, k.y - w.y) - MASS[k.art].wasser;
        if (d < weit && an[i] < MASS[k.art].huelle) { weit = d; best = i; }
      });
      if (best >= 0) { w.an = best; an[best]++; }
    }
    if (w.an >= 0) {
      const k = korn[w.an], dx = k.x - w.x, dy = k.y - w.y, d = Math.hypot(dx, dy) || 1, zug = (d - MASS[k.art].wasser) * Math.min(1, 5 * dt);
      w.x += (dx / d) * zug; w.y += (dy / d) * zug;
      if (k.q) w.phi += winkel(ausrichtung(k.q, Math.atan2(dy, dx), w.phi) - w.phi) * Math.min(1, 7 * dt);
      w.x += stoss(1500); w.y += stoss(1500); w.phi += stoss(k.q ? 0.03 : 0.4);
    } else {
      w.x += stoss(26000); w.y += stoss(26000) + 160 * dt; w.phi += stoss(1.6);
    }
  }
  // Randteilchen lösen sich, wenn genug Wasser an ihnen zieht
  korn.forEach((k, i) => {
    if (k.frei) return;
    const nachbarn = korn.filter(o => o !== k && !o.frei && Math.hypot(o.x - k.x, o.y - k.y) < (k.q ? GITTER * 1.2 : MASS[k.art].r * 2.3)).length;
    if ((an[i] >= 2 || (an[i] === 1 && nachbarn <= 1)) && nachbarn <= 3 && z() < (0.75 * Math.max(1, an[i] - 1) * dt) / Math.max(1, nachbarn)) { k.frei = true; k.y -= 25; }
  });
  // Freie Teilchen treiben, Ladungen zusätzlich im Feld; die Hülle nehmen sie mit.
  korn.forEach((k, i) => {
    if (!k.frei) return;
    const gross = k.art === "zucker" ? 0.6 : 1, dx = stoss(9000 * gross) + k.q * feld * 330 * dt, dy = stoss(9000 * gross) - (k.y > 700 ? 60 : 0) * dt;
    k.x += dx; k.y += dy;
    if (!k.q) k.phi += stoss(0.08);
    for (const w of wasser) if (w.an === i) { w.x += dx * 0.9; w.y += dy * 0.9; }
  });
  // Platz halten: überlappende Teilchen schieben sich auseinander
  for (let runde = 0; runde < 2; runde++) {
    for (let i = 0; i < wasser.length; i++) {
      const a = wasser[i];
      for (let j = i + 1; j < wasser.length; j++) {
        const b = wasser[j], dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
        if (d2 > W_W * W_W) continue;
        const d = Math.sqrt(d2) || 1, s = (0.4 * (W_W - d)) / d;
        a.x -= dx * s; a.y -= dy * s; b.x += dx * s; b.y += dy * s;
      }
      for (const k of korn) {
        const dx = a.x - k.x, dy = a.y - k.y, m = MASS[k.art].wasser, d = Math.hypot(dx, dy) || 1;
        if (d >= m) continue;
        const s = (m - d) / d, teil = k.frei ? 0.3 : 0;
        a.x += dx * s * (0.8 - teil); a.y += dy * s * (0.8 - teil); k.x -= dx * s * teil; k.y -= dy * s * teil;
      }
    }
    for (let i = 0; i < korn.length; i++) for (let j = i + 1; j < korn.length; j++) {
      const a = korn[i], b = korn[j];
      if (!a.frei && !b.frei) continue;
      // Zwischen gelösten Ionen bleibt mindestens eine Lage Wasser.
      const m = a.q ? 520 : MASS[a.art].r + MASS[b.art].r + (a.frei && b.frei ? 260 : 60), dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
      if (d >= m) continue;
      const s = Math.min(a.q ? 8 : 11, 0.06 * (m - d)) / d;
      if (a.frei) { a.x -= dx * s; a.y -= dy * s; }
      if (b.frei) { b.x += dx * s; b.y += dy * s; }
    }
    const klemme = (p: { x: number; y: number }, r: number) => {
      const w = Math.max(l.elektrode, 1000) - 40 - r;
      p.x = Math.max(-w, Math.min(w, p.x)); p.y = Math.min(BODEN - r, p.y);
      if (p.y < BOX.spiegel + r && l.zeit > 3) p.y += (BOX.spiegel + r - p.y) * 0.3;
    };
    for (const w of wasser) klemme(w, 130);
    for (const k of korn) if (k.frei) klemme(k, MASS[k.art].r);
  }
}
