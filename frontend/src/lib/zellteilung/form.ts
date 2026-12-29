/**
 * Wo liegt welcher Strang, und wie ist er gebogen? Bühne und Zeichnung lesen dieselben Punkte.
 * Einheiten: Die ruhende Zelle hat den Halbmesser 3,4. Ein Strang aus n Stücken hat n + 1 Punkte.
 */
import { laenge } from "./chromosom";
import { innere, knotenOrt, partner, zellenZahl, type Faden, type Teilung } from "./teilung";

export type Punkt = [number, number];
export interface Raum { x: number; y: number; r: number }
/** Länge eines Stücks */
export const STUECK = .15;
const GRAD = Math.PI / 180;

/** Räume der Zellen in diesem Schritt */
export function zellRaum(t: Teilung): Raum[] {
  const n = zellenZahl(t);
  if (n === 1) return [{ x: 0, y: 0, r: 3.4 }];
  if (n === 2) return [{ x: -3, y: 0, r: 2.62 }, { x: 3, y: 0, r: 2.62 }];
  return [{ x: -2.95, y: -1.78, r: 1.66 }, { x: -2.95, y: 1.78, r: 1.66 }, { x: 2.95, y: -1.78, r: 1.66 }, { x: 2.95, y: 1.78, r: 1.66 }];
}
/** So viel muss ins Bild passen */
export const rahmen = (t: Teilung) => (zellenZahl(t) === 1 ? { b: 7.6, h: 7.4 } : zellenZahl(t) === 2 ? { b: 11.8, h: 6 } : { b: 9.6, h: 7.4 });

const ORTE: Punkt[] = [[-1.75, 1.45], [1.7, 1.55], [-2.2, -.65], [2.15, -.35], [-.75, -1.95], [.85, -1.9], [-.55, .25], [.5, -.1]];
const NEIGUNG = [14, -18, -30, 26, 62, -55, 35, -40];

/** Zwei Arme vom Knoten weg; Winkel in Grad, 0 = rechts */
function arme(f: Faden, x: number, y: number, eins: number, zwei: number, biege = 0): Punkt[] {
  const k = knotenOrt(f.strang);
  return Array.from({ length: laenge(f.strang) + 1 }, (_, i) => {
    const s = i - k, w = ((s < 0 ? eins : zwei) + (s < 0 ? biege : -biege) * Math.abs(s)) * GRAD, d = Math.abs(s) * STUECK;
    return [x + Math.cos(w) * d, y + Math.sin(w) * d];
  });
}

/** Plätze nebeneinander, jeder so breit wie sein Chromosom; gestaucht, wenn es zu eng wird */
function plaetze(breiten: number[], luecke: number, hoechstens: number): number[] {
  const alle = breiten.reduce((s, b) => s + b, 0) + luecke * Math.max(0, breiten.length - 1), m = Math.min(1, hoechstens / Math.max(.01, alle));
  let x = -alle / 2;
  return breiten.map(b => { const p = x + b / 2; x += b + luecke; return p * m; });
}

export function form(t: Teilung): Map<number, Punkt[]> {
  const aus = new Map<number, Punkt[]>(), raum = zellRaum(t), faeden = (c: number) => t.faeden.filter(f => f.chrom === c);
  const len = (c: number) => laenge(faeden(c)[0].strang) * STUECK;

  if (t.schritt === "fertig") {
    raum.forEach((r, i) => {
      const drin = t.faeden.filter(f => f.zelle === i && !f.weg).sort((a, b) => a.strang.paar - b.strang.paar || a.chrom - b.chrom || a.id - b.id);
      const x = plaetze(drin.map((f, j) => (j && drin[j - 1].strang.paar !== f.strang.paar ? .2 : 0) + .34), .16, r.r * 1.36);
      drin.forEach((f, j) => aus.set(f.id, arme(f, r.x + x[j], r.y + (knotenOrt(f.strang) - laenge(f.strang) / 2) * -STUECK, 90, -90, j % 2 ? 1.2 : -1.2)));
    });
    t.faeden.filter(f => f.weg).forEach((f, j, l) => {
      const links = t.art === "meiose" && raum[2 * f.zelle] ? raum[2 * f.zelle].x : 0;
      aus.set(f.id, arme(f, t.art === "mitose" ? 0 : links, (j - (l.length - 1) / 2) * .4, 160, 20));
    });
    return aus;
  }

  if (t.schritt === "ziehen2") {
    raum.forEach((r, i) => {
      const drin = t.chroms.filter(c => faeden(c.id).some(f => f.zelle === i && !f.weg)), x = plaetze(drin.map(c => len(c.id) * .8), .12, r.r * 1.7);
      drin.forEach((c, j) => faeden(c.id).forEach((f, n) => {
        const oben = f.pol ? f.pol > 0 : n === 1, v = oben ? 1 : -1, doppelt = f.pol && faeden(c.id).every(g => g.pol === f.pol) ? (n ? .16 : -.16) : 0;
        aus.set(f.id, f.pol ? arme(f, r.x + x[j] * .78 + doppelt, v * 1.72, v > 0 ? -118 : 118, v > 0 ? -62 : 62) : arme(f, r.x + x[j], v * .1, v > 0 ? 152 : -152, v > 0 ? 28 : -28, v > 0 ? -2 : 2));
      }));
    });
    t.faeden.filter(f => f.weg).forEach((f, j, l) => aus.set(f.id, arme(f, 0, (j - (l.length - 1) / 2) * .35, 110, -70)));
    return aus;
  }

  // Eine Zelle: lose, aufgereiht oder an den Polen
  const meiose = t.art === "meiose", reihe = meiose ? [0, 1, 2].map(p => t.chroms.filter(c => c.paar === p)) : t.chroms.map(c => [c]);
  const hoch = (c: number) => len(c) * (meiose ? 1 : .5), y = plaetze(reihe.map(g => Math.max(0, ...g.map(c => hoch(c.id)))), meiose ? .28 : .2, 5.3).map(v => -v);
  reihe.forEach((gruppe, i) => gruppe.forEach((c, j) => {
    const rechts = meiose && j === 1;
    faeden(c.id).forEach((f, n) => {
      const v = n ? 1 : -1, mitte = -(laenge(f.strang) / 2 - knotenOrt(f.strang)) * STUECK * (meiose ? -1 : -.5);
      if (t.schritt === "anfang" || (t.schritt === "reihen" && !c.mitte)) {
        const o = ORTE[c.id % ORTE.length], w = NEIGUNG[c.id % NEIGUNG.length], q = c.verbunden ? v * .09 : 0;
        aus.set(f.id, arme(f, o[0] + Math.cos(w * GRAD) * q, o[1] + Math.sin(w * GRAD) * q, 90 + w - (c.verbunden ? v * 26 : 0), -90 + w + (c.verbunden ? v * 26 : 0), c.verbunden ? v * 1.5 : 1.5));
      } else if (f.pol) {
        const s = f.pol, zusammen = faeden(c.id).every(g => g.pol === s), beide = meiose && gruppe.length === 2 && gruppe.every(g => faeden(g.id)[0].pol === s);
        const dy = y[i] * .82 + (zusammen ? v * -.11 : 0) + (beide ? (rechts ? -.3 : .3) : 0), innen = s < 0 ? 0 : 180, d = s < 0 ? 1 : -1;
        aus.set(f.id, meiose && !beide ? arme(f, s * 2.15, dy, innen + d * (n ? -66 : 66), innen + d * (n ? -22 : 22)) : meiose || zusammen ? arme(f, s * 2.15, dy, innen + d * (n ? -10 : 38), innen + d * (n ? -38 : 10)) : arme(f, s * 2.15, dy, innen + d * 34, innen - d * 34));
      } else if (meiose) {
        const x = (rechts ? .42 : -.42) + v * .2;
        aus.set(f.id, arme(f, x, y[i] + mitte, 90 - v * 5, -90 + v * 5));
      } else aus.set(f.id, arme(f, v * .1, y[i] + mitte, 90 - v * 60, -90 + v * 60, v * 1.5));
    });
  }));
  // Getauschte Enden liegen über Kreuz, solange das Paar zusammenhängt
  if (meiose) t.tausch.forEach((k, p) => {
    const pp = partner(t, p); if (k === null || !pp || !t.gepaart[p] || faeden(pp[0].id)[0].pol) return;
    for (const id of innere(...pp)) {
      const f = t.faeden.find(q => q.id === id)!, unten = k > knotenOrt(f.strang) - .5;
      aus.set(id, aus.get(id)!.map(([x, yy], i) => [i === k ? 0 : (unten ? i > k : i < k) ? -x : x, yy]));
    }
  });
  return aus;
}
