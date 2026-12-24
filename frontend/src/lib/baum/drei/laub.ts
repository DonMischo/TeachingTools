/**
 * Wo am Gerüst sitzt Laub? Reine Rechnung, ohne three.js.
 *
 * Auch das Laub folgt dem Maßstab: Der Sämling trägt einzelne Blätter, der Jungbaum kleine Zweige, der große Baum
 * ganze Zweigbüschel. Blätter und Nadeln sind dabei immer gleich groß (in m), nur die Zahl wächst.
 */
import { lebt, NIE, WUCHS, wuerfel, type Baumart, type Geruest } from "./wuchs";

export const BLATT = 0, ZWEIG = 1, BUESCHEL = 2;

export interface Laub {
  n: number;
  knoten: Float32Array;
  /** Wuchsrichtung (x, y, z) und Drehung um sie */
  richtung: Float32Array;
  /** Größe in m, Zufall 0…1, Geburt, Tod (Wachstumsanteile) */
  werte: Float32Array;
  sorte: Uint8Array;
}

/** Größe in m: Blatt (Spreite), kleiner Zweig, Zweigbüschel */
export const LAUBMASS: Record<Baumart, [number, number, number]> = {
  buche: [.085, .34, .7], stieleiche: [.11, .36, .74], birke: [.05, .3, .66], waldkiefer: [.07, .2, .5], fichte: [.05, .17, .8],
};

const GOLD = 2.39996;

export function baueLaub(g: Geruest, art: Baumart, seed: number, menge = 1): Laub {
  const f = WUCHS[art], r = wuerfel(seed * 53 + 9), nadel = art === "fichte" || art === "waldkiefer", mass = LAUBMASS[art];
  const knoten: number[] = [], richtung: number[] = [], werte: number[] = [], sorte: number[] = [];
  const o = g.ort;
  let rest = 0, blatt = 0;
  const seit = new Float32Array(g.n); // zurückgelegter Weg seit dem letzten Blatt, in Baumhöhen
  for (let i = 1; i < g.n; i++) {
    const p = g.eltern[i], b = g.geburt[i], h = b * f.hoehe;
    let dx = o[i * 3] - o[p * 3], dy = o[i * 3 + 1] - o[p * 3 + 1], dz = o[i * 3 + 2] - o[p * 3 + 2];
    const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    const s = nadel ? (h < 2.6 ? ZWEIG : BUESCHEL) : h < 1.5 ? BLATT : h < 5 ? ZWEIG : BUESCHEL;
    // Am Schaft sitzen nur in der Jugend Blätter
    if (g.schaft[i] && h > (nadel ? 40 : 1.5)) continue;
    let zahl: number;
    if (s === BLATT) {
      seit[i] = seit[p] + l / Math.max(.03, h);
      zahl = h > .035 && seit[i] > (h > .6 ? .085 : .13) ? 1 : 0;
      if (zahl) seit[i] = 0;
    } else if (art === "fichte") zahl = (g.schaft[i] ? (h < 6 ? 3 : 1) : 1.05) * (h < 1.4 ? 1 : menge);
    else zahl = (s === ZWEIG ? .8 : art === "waldkiefer" ? 1.6 : 1.15) * (s === ZWEIG ? 1 : menge);
    rest += zahl;
    const ende = Math.min(g.tod[i] * .94, b * f.laubdauer * (.85 + r() * .3));
    for (; rest >= 1; rest--) {
      blatt++;
      const w = blatt * GOLD + r() * .6;
      // Senkrecht zum Trieb stehende Richtung, im Goldenen Winkel weitergedreht
      const ux = Math.abs(dy) < .9 ? -dz : 1, uz = Math.abs(dy) < .9 ? dx : 0, ul = Math.hypot(ux, uz) || 1;
      const ax = ux / ul, az = uz / ul, bx = dy * az, by = dz * ax - dx * az, bz = -dy * ax;
      const c = Math.cos(w), t = Math.sin(w);
      let vx = ax * c + bx * t, vy = by * t, vz = az * c + bz * t, dreh = r() * 6.283;
      if (art === "fichte") {
        // Kammförmig: Seitenzweige links und rechts, leicht hängend; an der Spitze nach vorn
        if (g.schaft[i]) { vx = vx * .6; vy = vy * .6 + .85; vz = vz * .6; } // steil am Leittrieb, sonst sähe man sie von der Kante
        else { const seite = blatt % 2 ? 1 : -1; vx = dx * .75 + ax * seite * .8; vy = dy * .5 - .12 - r() * .55; vz = dz * .75 + az * seite * .8; dreh = (r() - .5) * .5; }
      } else {
        const vor = s === BLATT ? .5 : .75, aussen = Math.hypot(o[i * 3], o[i * 3 + 2]) || 1, k = s === BLATT ? 0 : .35;
        vx = vx * .75 + dx * vor + o[i * 3] / aussen * k; vz = vz * .75 + dz * vor + o[i * 3 + 2] / aussen * k; vy = vy * .75 + dy * vor;
        if (art === "birke" && s === BUESCHEL) { vx *= .5; vz *= .5; vy = -.9 - r() * .5; }   // hängende Zweige
        else if (art === "waldkiefer") vy += .55;
        else if (s === BLATT) vy = vy * .5 + .12;
        else vy = vy * .7 + .1 + (art === "buche" ? -.05 : .1);
      }
      const vl = Math.hypot(vx, vy, vz) || 1;
      knoten.push(i); richtung.push(vx / vl, vy / vl, vz / vl, dreh);
      // Große Bäume sieht man von weitem: etwas größere Büschel schließen die Krone, ohne dass die Zahl steigt
      const gross = mass[s] * (.72 + r() * .56) * (s !== BUESCHEL ? 1 : nadel ? (art === "fichte" ? Math.min(1, .45 + h / 26) : 1) : 1 + .55 * Math.min(1, Math.max(0, (h - 6) / 20)));
      werte.push(gross, r(), b, ende > 1 ? NIE : ende); sorte.push(s);
    }
  }
  return { n: knoten.length, knoten: Float32Array.from(knoten), richtung: Float32Array.from(richtung), werte: Float32Array.from(werte), sorte: Uint8Array.from(sorte) };
}

/** Wie viele Laubstücke sind beim Wachstumsanteil s zu sehen? */
export function laubBei(l: Laub, s: number): number {
  let n = 0;
  for (let i = 0; i < l.n; i++) if (l.werte[i * 4 + 2] <= s && l.werte[i * 4 + 3] > s) n++;
  return n;
}

/** Lebende Triebspitzen (Enden für die Stoffströme) */
export function spitzen(g: Geruest, s: number): number[] {
  const aus: number[] = [];
  for (let i = 1; i < g.n; i++) if (lebt(g, i, s) && !g.kinder[i].some(k => lebt(g, k, s))) aus.push(i);
  return aus;
}
