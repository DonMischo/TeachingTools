/**
 * Blattquerschnitt: feste Geometrie in µm (erzeugeGewebe) und das ruhende Bild
 * dazu (zeichneGewebe). Gezeichnet wird ohne Zufall, damit beim Zoomen nichts springt.
 */
import { zufallsquelle } from "../bausteine/zufall";
import { zeichneChloroplast } from "./chloroplast";
import { F, GRUEN, HELLER, WASSER } from "./palette";
import { RIPPE, bauch, randOben, randUnten, rippenLuecke } from "./gewebeForm";
import { erzeugeRippe, zeichneRippe, type Rippe } from "./gewebeRippe";
import {
  BREIT, HOCH, Stift, Waben, hash2, rauschen, schwelle, sdEllipse, sdKapsel, sdRundkasten, smax, smin, ton,
  type Abstand, type Kasten,
} from "./raster";
import { TEIL_NR } from "./teile";

export { rippenLuecke };

/** Teil-Nummern im teil-Puffer. */
export const GEWEBE_TEIL = {
  mr: TEIL_NR.mr, kut: TEIL_NR.kut, oep: TEIL_NR.oep, pal: TEIL_NR.pal, sch: TEIL_NR.sch, lb: TEIL_NR.lb,
  uep: TEIL_NR.uep, sz: TEIL_NR.sz, ic: TEIL_NR.ic, xy: TEIL_NR.xy, ph: TEIL_NR.ph, sp: TEIL_NR.sp,
};
const T = GEWEBE_TEIL;

export interface Zelle { id: number; kasten: Kasten; sdf: Abstand }
export interface Kern { x: number; y: number; a: number; b: number }
export interface Deckzelle extends Zelle {
  x0: number; x1: number; rund: number;
  oben: (x: number) => number; unten: (x: number) => number;
  kern: Kern | null;
}
/** Zellwand als Kurve: beide Nachbarn benutzen dieselbe. */
interface Wand { x: number; neig: number; bieg: number }
export interface Palisade extends Zelle {
  cx: number; breite: number; oben: number; unten: number; rund: number; kern: Kern | null;
  links: (y: number) => number; rechts: (y: number) => number;
  /** Abstand zum linken Nachbarn. */
  luecke: number;
}
export interface Schwamm extends Zelle { x: number; y: number }
export interface Chloroplast {
  zelle: number; x: number; y: number; winkel: number; laenge: number; dicke: number;
  /** 0 = tief und dunkel, 1 = oben im Licht. */
  hell: number;
}
export interface Blase { x: number; y: number; a: number; b: number; winkel: number }
export interface Kreis { x: number; y: number; r: number }
export interface Ader {
  x: number; y: number; r: number; innen: number;
  /** Zellen der Scheide: Nummer und Winkelbereich. */
  scheide: { id: number; von: number; bis: number }[];
  xylem: Kreis[];
  fuell: Waben; sieb: Waben;
}
export interface Stoma { x: number; y: number; hoehleY: number; hoehleR: number; ids: [number, number] }

export interface Gewebe {
  seed: number;
  oben: Deckzelle[];
  palisaden: Palisade[];
  schwamm: Schwamm[];
  unten: Deckzelle[];
  hintergrund: Blase[];
  ader: Ader;
  stoma: Stoma;
  rippe: Rippe;
  chloroplasten: Chloroplast[];
  /** Chloroplasten je Zelle. */
  jeZelle: Map<number, Chloroplast[]>;
}

const LINKS = -1700, RECHTS = 900;
export const ZIEL_ZELLE = { x: 8, breite: 14.5, oben: -46, unten: -6 };
export const ZIEL_CHLOROPLAST = { x: 8.2, y: -41.2, laenge: 5.2, dicke: 2.7 };

/** 1 oben im Blatt, 0 unten. */
const helligkeit = (y: number): number => Math.min(1, Math.max(0, (46 - y) / 90));

const kastenUm = (x: number, y: number, rx: number, ry = rx): Kasten =>
  ({ x0: x - rx, y0: y - ry, x1: x + rx, y1: y + ry });

/** Wandlage in der Höhe y; die Bezugshöhe ist für alle Wände gleich. */
function wandBei(w: Wand, y: number): number {
  const t = Math.min(1.1, Math.max(0, (y + 46) / 40));
  return w.x + w.neig * (t - 0.5) + w.bieg * 4 * t * (1 - t);
}

export function erzeugeGewebe(seed: number): Gewebe {
  // jede Gewebeart hat ihren eigenen Zufall: Änderungen an einer verschieben die anderen nicht
  const quelle = (k: number) => {
    const rnd = zufallsquelle(seed + k * 1009);
    return { rnd, zw: (a: number, b: number) => a + (b - a) * rnd() };
  };
  let nr = 0;
  const chloroplasten: Chloroplast[] = [];
  const jeZelle = new Map<number, Chloroplast[]>();
  const chloro = (c: Omit<Chloroplast, "hell">, dunkler = 0) => {
    const voll = { ...c, hell: Math.max(0, helligkeit(c.y) - dunkler) };
    chloroplasten.push(voll);
    const liste = jeZelle.get(c.zelle);
    if (liste) liste.push(voll);
    else jeZelle.set(c.zelle, [voll]);
  };
  const ader = { x: -66, y: 12, r: 22.5, innen: 15 };
  const stoma = { x: 62, y: 51, hoehleY: 31, hoehleR: 15 };

  /* ---- Palisaden: von der Zielzelle aus nach beiden Seiten, Wand an Wand ---- */
  const palisaden: Palisade[] = [];
  {
    const { rnd, zw } = quelle(1);
    const palisade = (links: Wand, rechts: Wand, luecke: number, ziel: boolean) => {
      const id = nr++;
      const mitte = (links.x + rechts.x) / 2, breite = rechts.x - links.x;
      const oben = ziel ? ZIEL_ZELLE.oben : zw(-46.4, -45.4);
      let unten = ziel ? ZIEL_ZELLE.unten : oben + zw(34.5, 45);
      const abstandAder = Math.abs(mitte - ader.x);
      if (abstandAder < ader.r + 6) unten = Math.min(unten, ader.y - ader.r + (abstandAder / ader.r) ** 2 * 7 + 1);
      const schulter = Math.min(1, Math.max(0, (Math.abs(mitte - RIPPE.x) - 310) / 80));
      unten = oben + (unten - oben) * (0.4 + 0.6 * schulter);
      const rund = ziel ? 5.5 : zw(4.5, 6.8);
      const taille = !ziel && rnd() < 0.3 ? zw(0.5, 1.3) : 0;
      const spitz = !ziel && rnd() < 0.3 ? zw(1.2, 3) : 0;
      const einzug = (y: number) => {
        const t = Math.min(1, Math.max(0, (y - oben) / (unten - oben)));
        return taille * Math.max(0, 1 - (2.6 * (t - 0.55)) ** 2) + spitz * Math.max(0, (t - 0.68) / 0.32) ** 2;
      };
      const l = (y: number) => wandBei(links, y) + einzug(y), r = (y: number) => wandBei(rechts, y) - einzug(y);
      const sdf: Abstand = (x, y) => {
        const a = l(y), b = r(y), w = (b - a) / 2;
        return sdRundkasten(x - (a + b) / 2, y - (oben + unten) / 2, w, (unten - oben) / 2, Math.min(rund, w));
      };
      const kern = !ziel && rnd() < 0.3
        ? { x: mitte + zw(-1, 1), y: zw(unten - 15, unten - 10), a: 2.7, b: 3.3 } : null;
      palisaden.push({
        id, cx: mitte, breite, oben, unten, rund, links: l, rechts: r, luecke, sdf, kern,
        kasten: { x0: links.x - 3, y0: oben - 1, x1: rechts.x + 3, y1: unten + 1 },
      });

      // Chloroplasten liegen wie Perlen an der Wand, ungleich verteilt.
      if (ziel) chloro({ zelle: id, winkel: 0, ...ZIEL_CHLOROPLAST });
      else chloro({ zelle: id, x: (l(oben + 4) + r(oben + 4)) / 2 + zw(-1.5, 1.5), y: oben + zw(3.4, 4.2), winkel: zw(-0.35, 0.35), laenge: zw(4.6, 5.4), dicke: 2.7 });
      for (const seite of [-1, 1]) {
        let y = oben + zw(7.4, 9.4);
        while (y < unten - 6) {
          const wx = seite < 0 ? l(y) : r(y), neigung = (seite < 0 ? l(y + 2) - l(y - 2) : r(y + 2) - r(y - 2)) / 4;
          chloro({
            zelle: id, x: wx - seite * zw(2.2, 2.9), y,
            winkel: Math.PI / 2 - Math.atan(neigung) + zw(-0.3, 0.3), laenge: zw(4.1, 5.4), dicke: zw(2.3, 2.9),
          });
          y += rnd() < 0.18 ? zw(8, 9.5) : zw(5.4, 6.8);
        }
      }
      chloro({ zelle: id, x: (l(unten - 4) + r(unten - 4)) / 2 + zw(-0.8, 0.8), y: unten - zw(3.1, 3.6), winkel: zw(-0.4, 0.4), laenge: zw(4.2, 4.9), dicke: 2.6 });
      // einige schimmern aus der hinteren Wand durch
      const hinten = ziel ? 2 : 1 + Math.floor(rnd() * 2);
      for (let i = 0; i < hinten; i++) {
        chloro({
          zelle: id, x: mitte + zw(-1.8, 1.8), y: oben + 11 + ((i + rnd() * 0.7) * (unten - oben - 20)) / hinten,
          winkel: zw(0.6, 2.5), laenge: zw(3.6, 4.4), dicke: zw(2.2, 2.6),
        }, 0.6);
      }
    };
    const zl: Wand = { x: ZIEL_ZELLE.x - ZIEL_ZELLE.breite / 2, neig: 0, bieg: 0 };
    const zr: Wand = { x: ZIEL_ZELLE.x + ZIEL_ZELLE.breite / 2, neig: 0, bieg: 0 };
    palisade(zl, zr, 0.3, true);
    for (const richtung of [1, -1]) {
      let innen = richtung > 0 ? zr : zl, bis_weit = 2 + Math.floor(rnd() * 3);
      while (richtung > 0 ? innen.x < RECHTS : innen.x > LINKS) {
        const weit = --bis_weit <= 0;
        if (weit) bis_weit = 4 + Math.floor(rnd() * 2);
        const luecke = weit ? zw(1.1, 1.8) : zw(0, 0.5);
        const x = innen.x + richtung * luecke;
        const nah: Wand = { x, neig: innen.neig, bieg: innen.bieg };
        const breite = zw(11.5, 17);
        const fern: Wand = { x: x + richtung * breite, neig: zw(-2, 2), bieg: zw(-0.8, 0.8) };
        if (!rippenLuecke(x + richtung * breite / 2)) {
          if (richtung > 0) palisade(nah, fern, luecke, false);
          else palisade(fern, nah, 0.3, false);
        }
        innen = fern;
      }
    }
    palisaden.sort((a, b) => a.cx - b.cx);
  }

  /* ---- Schwammgewebe: Netz aus Knoten, deren Arme sich treffen ---- */
  const schwamm: Schwamm[] = [];
  {
    const { rnd, zw } = quelle(2);
    interface Knoten { x: number; y: number; reihe: number; arme: Kreis[] }
    const reihen: Knoten[][] = [2.5, 21, 37.5].map((y, reihe) => {
      const liste: Knoten[] = [];
      for (let x = LINKS + reihe * 9; x < RECHTS; x += zw(20, 26)) {
        const p: Knoten = { x: x + zw(-2, 2), y: y + zw(-3, 3), reihe, arme: [] };
        // Zellen an Höhle und Leitbündel rücken nach außen, statt abgeschnitten zu werden
        for (const [mx, my, weit] of [[stoma.x, stoma.hoehleY, stoma.hoehleR + 6.5], [ader.x, ader.y, ader.r + 7]]) {
          const d = Math.hypot(p.x - mx, p.y - my);
          if (d < weit) {
            p.x = mx + ((p.x - mx) / (d || 1)) * weit;
            p.y = Math.min(38, Math.max(1, my + ((p.y - my) / (d || 1)) * weit));
          }
        }
        const zuNah = Math.hypot(p.x - stoma.x, p.y - stoma.hoehleY) < stoma.hoehleR + 4 ||
          Math.hypot(p.x - ader.x, p.y - ader.y) < ader.r + 4 || liste.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 13);
        if (!zuNah && !rippenLuecke(p.x)) liste.push(p);
      }
      return liste.sort((a, b) => a.x - b.x);
    });
    const frei = (x: number, y: number) => Math.hypot(x - stoma.x, y - stoma.hoehleY) > stoma.hoehleR + 1.5;
    const verbinde = (a: Knoten, b: Knoten) => {
      const mx = (a.x + b.x) / 2 + zw(-1.5, 1.5), my = (a.y + b.y) / 2 + zw(-1.5, 1.5);
      if (!frei(mx, my)) return;
      const r = zw(2.8, 3.5);
      // Die Armenden stoßen aneinander, statt ineinander zu laufen.
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const ux = ((b.x - a.x) / l) * r * 0.65, uy = ((b.y - a.y) / l) * r * 0.65;
      a.arme.push({ x: mx - ux, y: my - uy, r });
      b.arme.push({ x: mx + ux, y: my + uy, r });
    };
    reihen.forEach((reihe, j) => {
      reihe.forEach((k, i) => {
        const rechts = reihe[i + 1];
        if (rechts && rechts.x - k.x < 34 && rnd() < (j === 1 ? 0.5 : 0.7)) verbinde(k, rechts);
        const unter = reihen[j + 1];
        if (unter) for (const u of unter.filter((v) => Math.abs(v.x - k.x) < 19)) if (rnd() < 0.65) verbinde(k, u);
        // Arme zur Palisade, zur Unterhaut und zur Leitbündelscheide
        if (j === 0) k.arme.push({ x: k.x + zw(-6, 6), y: -4.5, r: zw(2.9, 3.6) });
        const ux = k.x + zw(-7, 7);
        if (j === 2 && frei(ux, 43)) k.arme.push({ x: ux, y: 42.5, r: zw(2.9, 3.6) });
        const da = Math.hypot(k.x - ader.x, k.y - ader.y);
        if (da < ader.r + 19) {
          const f = (ader.r - 1) / da;
          k.arme.push({ x: ader.x + (k.x - ader.x) * f, y: ader.y + (k.y - ader.y) * f, r: 3.2 });
        }
      });
    });
    for (const k of reihen.flat()) {
      const r = zw(5, 6.2), a = r * zw(0.95, 1.2), b = r * zw(0.88, 1.05), dreh = zw(-0.7, 0.7);
      const start = zw(0, 6.3);
      const lappen = [0, 1].map((i) => {
        const w = start + i * 2.9 + zw(-0.4, 0.4), weit = r * zw(0.7, 0.95);
        return { x: k.x + Math.cos(w) * weit * 0.85, y: k.y + Math.sin(w) * weit * 0.75, r: r * zw(0.46, 0.56) };
      }).filter((l) => frei(l.x, l.y));
      const cos = Math.cos(dreh), sin = Math.sin(dreh);
      const arme = k.arme, id = nr++;
      const sdf: Abstand = (x, y) => {
        const dx = x - k.x, dy = y - k.y;
        let d = sdEllipse(dx * cos + dy * sin, dy * cos - dx * sin, a, b);
        for (const l of lappen) {
          const lx = x - l.x, ly = y - l.y;
          d = smin(d, Math.sqrt(lx * lx + ly * ly) - l.r, 2.4);
        }
        for (const m of arme) d = smin(d, sdKapsel(x, y, k.x, k.y, m.x, m.y, r * 0.55, m.r), 4);
        if (d < 2 && d > -3) d += 0.25 * rauschen(x / 5, y / 5, id);
        if (y < -2) d = smax(d, -8 - y, 3);
        else if (y > 42) d = smax(d, y - 46.4, 2.5);
        const va = x - ader.x, vb = y - ader.y;
        if (Math.abs(va) < 30 && Math.abs(vb) < 30) d = smax(d, ader.r - 0.6 - Math.sqrt(va * va + vb * vb), 3);
        const hx = x - stoma.x, hy = y - stoma.hoehleY;
        if (Math.abs(hx) < 22 && Math.abs(hy) < 22) d = smax(d, stoma.hoehleR - Math.sqrt(hx * hx + hy * hy), 4);
        return d;
      };
      let { x0, y0, x1, y1 } = kastenUm(k.x, k.y, a + 1);
      for (const m of [...arme, ...lappen]) {
        x0 = Math.min(x0, m.x - m.r - 2); x1 = Math.max(x1, m.x + m.r + 2);
        y0 = Math.min(y0, m.y - m.r - 2); y1 = Math.max(y1, m.y + m.r + 2);
      }
      // Fetzen verwerfen: zu kleine oder zu dünne Zellen
      let flaeche = 0, tiefe = 0;
      for (let y = y0; y < y1; y += 1.5) {
        for (let x = x0; x < x1; x += 1.5) {
          const d = sdf(x, y);
          if (d < 0) { flaeche += 2.25; tiefe = Math.max(tiefe, -d); }
        }
      }
      if (flaeche < 70 || tiefe < 3) continue;
      schwamm.push({ id, x: k.x, y: k.y, sdf, kasten: { x0, y0, x1, y1 } });

      // Strahlen vom Kern bis zur Wand, dort etwas nach innen.
      const n = 10, ab = zw(0, 6.3), gesetzt: { x: number; y: number }[] = [];
      for (let i = 0; i < n && gesetzt.length < 9; i++) {
        const w = ab + (i / n) * Math.PI * 2 + zw(-0.15, 0.15);
        const ux = Math.cos(w), uy = Math.sin(w);
        let weit = 0;
        while (weit < 22 && sdf(k.x + ux * (weit + 0.5), k.y + uy * (weit + 0.5)) < 0) weit += 0.5;
        const px = k.x + ux * (weit - 2.6), py = k.y + uy * (weit - 2.6);
        if (weit < 4 || sdf(px, py) > -1.5 || gesetzt.some((q) => Math.hypot(q.x - px, q.y - py) < 4.6)) continue;
        // Richtung entlang der Wand aus dem Gefälle der Abstandsfunktion
        const gx = sdf(px + 0.6, py) - sdf(px - 0.6, py), gy = sdf(px, py + 0.6) - sdf(px, py - 0.6);
        gesetzt.push({ x: px, y: py });
        chloro({ zelle: id, x: px, y: py, winkel: Math.atan2(gx, -gy), laenge: zw(4.5, 5.4), dicke: zw(2.5, 3) }, 0.12);
      }
    }
  }

  /* ---- Ober- und Unterhaut ---- */
  const oben: Deckzelle[] = [], unten: Deckzelle[] = [];
  {
    const { rnd, zw } = quelle(3);
    const deck = (von: number, bis: number, istOben: boolean) => {
      let x = von;
      while (x < bis - 6) {
        const rippig = Math.abs(x + 9 - RIPPE.x) < 290;
        let w = rippig ? zw(13, 19) : istOben ? zw(22, 34) : zw(18, 34);
        if (bis - (x + w) < 14) w = bis - x;
        const x0 = x, x1 = x + w, mitte = x + w / 2, id = nr++;
        x = x1;
        if (!istOben && bauch(mitte) > 0.004) continue;
        const woelbung = zw(0.8, 2);
        const tief = zw(-0.4, 0.4);
        const bogen = (px: number) => { const u = (2 * px - x0 - x1) / w; return Math.max(0, 1 - u * u); };
        const o = istOben
          ? (px: number) => randOben(px) + 2.6 - woelbung * bogen(px)
          : (px: number) => 46.8 + tief - woelbung * 0.8 * bogen(px);
        const u = istOben
          ? (px: number) => randOben(px) + 14.9 + tief * 0.6 + 0.5 * bogen(px)
          : (px: number) => 57 + woelbung * 0.9 * bogen(px);
        const rund = zw(3.4, 5);
        const sdf: Abstand = (px, py) => {
          const t = o(px), b = u(px);
          return sdRundkasten(px - mitte, py - (t + b) / 2, w / 2, (b - t) / 2, rund);
        };
        let kern: Kern | null = null;
        if (rnd() < 0.3) {
          const a = zw(2.6, 3.4), kx = mitte + zw(-0.5, 0.5) * (w / 2 - a - 4);
          kern = { x: kx, y: u(kx) - zw(4, 4.8), a, b: 1.7 };
        }
        liste(istOben).push({
          id, x0, x1, rund, oben: o, unten: u, sdf, kern,
          kasten: { x0: x0 - 1, y0: o(mitte) - 1.5, x1: x1 + 1, y1: u(mitte) + 1.5 },
        });
      }
    };
    const liste = (istOben: boolean) => (istOben ? oben : unten);
    deck(LINKS, RECHTS, true);
    deck(LINKS, stoma.x - 11.2, false);
    deck(stoma.x + 11.2, RECHTS, false);
  }

  /* ---- Schließzellen: ihre Chloroplasten liegen für die Öffnung 0.7 ---- */
  const ids: [number, number] = [nr++, nr++];
  ids.forEach((id, i) => {
    const s = i === 0 ? -1 : 1;
    const cx = stoma.x + s * (SPALT_WEITE * 0.35 + 5.6);
    [[0.6, -3, -0.55], [2.3, 0.2, 1.5], [0.2, 3.2, 0.4]].forEach(([dx, dy, w]) => {
      chloro({ zelle: id, x: cx + s * dx, y: stoma.y + dy, winkel: s * w, laenge: 4, dicke: 2.4 }, -0.45);
    });
  });

  /* ---- Leitbündel ---- */
  const scheide: Ader["scheide"] = [];
  const xylem: Kreis[] = [];
  {
    const { rnd, zw } = quelle(4);
    const teile = Array.from({ length: 12 }, () => zw(0.7, 1.35));
    const summe = teile.reduce((a, b) => a + b, 0);
    let winkel = -Math.PI;
    for (const t of teile) {
      const id = nr++, bis = winkel + (t / summe) * Math.PI * 2;
      scheide.push({ id, von: winkel, bis });
      // ein bis zwei Chloroplasten je Scheidenzelle
      const n = rnd() < 0.5 ? 1 : 2;
      for (let i = 0; i < n; i++) {
        const w = winkel + ((i + 0.5) / n) * (bis - winkel) + zw(-0.06, 0.06), r = zw(17, 20);
        chloro({ zelle: id, x: ader.x + Math.cos(w) * r, y: ader.y + Math.sin(w) * r, winkel: w + Math.PI / 2, laenge: 3.6, dicke: 2.2 }, 0.2);
      }
      winkel = bis;
    }
    for (const [x, y, r] of [
      [-5.4, -6.4, 3.3], [1, -8.6, 3.8], [6.8, -5.4, 3], [-1.2, -2.4, 2.7], [3.8, -1.6, 2.1], [-7.4, -1, 2], [9, -0.6, 1.7],
    ]) xylem.push({ x: ader.x + x + zw(-0.3, 0.3), y: ader.y + y + zw(-0.3, 0.3), r });
  }

  /* ---- zweite, dunkle Zellschicht hinter der Schnittebene ---- */
  const hintergrund: Blase[] = [];
  {
    const { rnd, zw } = quelle(5);
    for (let x = LINKS; x < RECHTS; x += 14) {
      for (let y = 2; y < 46; y += 17) {
        if (rnd() < 0.2 || rippenLuecke(x)) continue;
        hintergrund.push({ x: x + zw(-6, 6), y: y + zw(-6, 4), a: zw(6, 10), b: zw(4.5, 7.5), winkel: zw(-0.8, 0.8) });
      }
    }
  }

  const aderKasten = kastenUm(ader.x, ader.y, ader.r);
  return {
    seed, oben, palisaden, schwamm, unten, hintergrund,
    ader: { ...ader, scheide, xylem, fuell: new Waben(aderKasten, 4, seed + 11), sieb: new Waben(aderKasten, 3.6, seed + 12) },
    stoma: { ...stoma, ids },
    rippe: erzeugeRippe(seed + 21),
    chloroplasten, jeZelle,
  };
}

/* =================== Zeichnen =================== */

const HIMMEL: readonly number[] = [F.luft4, F.himmel, F.haut3, F.wachs, F.glanz];
const HOEHLE: readonly number[] = [F.nacht, F.luft0, F.luft1, F.luft2, F.luft3];
/** Seeglas: oben hell und gelbgrün, unten tief. */
const GLAS: readonly number[] = [F.gruen0, F.gruen1, F.haut0, F.haut1, F.haut2];
/** Spaltweite bei ganz offener Spaltöffnung (µm). */
const SPALT_WEITE = 7;

function chloroplastenVon(stift: Stift, g: Gewebe, zelle: number, teil: number): void {
  for (const c of g.jeZelle.get(zelle) ?? []) {
    zeichneChloroplast(stift, c.x, c.y, c.laenge, c.dicke, c.winkel, teil, c.hell);
  }
}

function zellkern(stift: Stift, k: Kern, teil: number): void {
  const { x, y, a, b } = k;
  if (a < stift.px * 1.5) return;
  stift.koerper({
    kasten: kastenUm(x, y, a + 1, b + 1), teil, rampe: [F.luft1, F.wasser0, F.kohle0, F.kern, F.kern, F.kohle1],
    von: 0.6, bis: 4.8, sdf: (px, py) => sdEllipse(px - x, py - y, a, b), wulst: Math.max(a, b), schatten: F.luft1, band: 0.5,
  });
  // Kernkörperchen und Glanz
  stift.punkt(x + a * 0.2, y + b * 0.15, F.wasser0);
  stift.punkt(x - a * 0.4, y - b * 0.45, F.haut3);
}

/** Sucht in einer nach x sortierten Deckschicht die Zelle an der Stelle x. */
function deckBei(liste: Deckzelle[], x: number): Deckzelle | null {
  let a = 0, b = liste.length - 1;
  while (a <= b) {
    const m = (a + b) >> 1;
    if (x < liste[m].x0) b = m - 1;
    else if (x >= liste[m].x1) a = m + 1;
    else return liste[m];
  }
  return null;
}

/** Oberkante der Oberhaut mit ihren Buckeln. */
export function oberkante(g: Gewebe, x: number): number {
  return deckBei(g.oben, x)?.oben(x) ?? randOben(x) + 1.5;
}

function luft(stift: Stift): void {
  const { farbe, teil } = stift.bild;
  const px = stift.px;
  const y0 = stift.yUm(0);
  // schräge Lichtbahnen, parallel zur Lichtrichtung; beim Herauszoomen breiter
  const breite = Math.max(1, px * 2.2);
  const u0 = stift.x0 - (y0 + px * HOCH) * 0.44;
  const bahnen = new Float32Array(BREIT + Math.ceil(HOCH * 0.44) + 3);
  for (let i = 0; i < bahnen.length; i++) {
    const u = (u0 + i * px) / breite;
    bahnen[i] = rauschen(u / 13, 0.5, 7) * 0.8 + rauschen(u / 5, 1.5, 11) * 0.2;
  }
  const oben = new Float32Array(BREIT), unten = new Float32Array(BREIT);
  for (let sx = 0; sx < BREIT; sx++) {
    const x = stift.xUm(sx);
    oben[sx] = randOben(x) + 0.5;
    unten[sx] = randUnten(x) - 0.5;
  }
  const weite = Math.max(45, px * 90);
  for (let sy = 0; sy < HOCH; sy++) {
    const y = stift.yUm(sy);
    for (let sx = 0; sx < BREIT; sx++) {
      const x = stift.x0 + (sx + 0.5) * px, i = sy * BREIT + sx;
      const bahn = bahnen[((x - y * 0.44 - u0) / px) | 0];
      let c: number;
      let t = 0;
      if (y < oben[sx]) {
        // Schein von oben links
        const gx = (sx - 30) / 360, gy = (sy + 20) / 230;
        const schein = Math.max(0, 1 - Math.sqrt(gx * gx + gy * gy));
        c = ton(HIMMEL, (1 + schein * schein * 2.4 + Math.max(0, bahn - 0.15) * 1.6) / 4, sx, sy, 0.6);
      } else if (y < unten[sx]) {
        const tief = Math.min(1, Math.max(0, (y + 46) / 90));
        c = ton(HOEHLE, (2.7 - tief * 2) / 4, sx, sy, 0.35);
        t = T.ic;
      } else {
        const weit = Math.min(1, (y - unten[sx]) / weite);
        c = ton(HOEHLE, (2.8 - weit * 1.7) / 4, sx, sy, 0.8);
      }
      farbe[i] = c;
      teil[i] = t;
    }
  }
}

/** Große unscharfe Scheiben weit hinter dem Schnitt, in mehreren festen Größen. */
function unschaerfen(stift: Stift): void {
  const px = stift.px;
  const { farbe, teil } = stift.bild;
  const bis = stift.x0 + stift.sicht.b, tief = stift.y0 + px * HOCH;
  for (const [k, r] of [10, 34, 110, 360].entries()) {
    // blendet beim Zoomen weich ein und aus
    const kraft = Math.min(1, (r / px - 6) / 8, (75 - r / px) / 30);
    if (kraft <= 0) continue;
    const kachel = r * 3.4;
    for (let j = Math.floor(stift.y0 / kachel) - 1; j <= Math.floor(tief / kachel); j++) {
      for (let i = Math.floor(stift.x0 / kachel) - 1; i <= Math.floor(bis / kachel); i++) {
        if (hash2(i, j, 70 + k) < 0.45) continue;
        const x = (i + hash2(i, j, 80 + k)) * kachel, y = (j + hash2(i, j, 90 + k)) * kachel;
        const a = r * (0.55 + 0.75 * hash2(i, j, 100 + k));
        const himmel = y - a * 0.5 < randOben(x), wiese = y + a * 0.5 > randUnten(x);
        if (!himmel && !wiese) continue;
        stift.feld(kastenUm(x, y, a), (qx, qy, sx, sy) => {
          const d = Math.hypot(qx - x, qy - y) / a;
          if (d >= 1) return;
          const n = sy * BREIT + sx;
          if (teil[n] !== 0) return;
          const unter = qy > randUnten(qx) + 1.5;
          if (himmel !== !unter) return;
          if (kraft * (himmel ? 0.3 : 0.45) * Math.min(1, (1 - d) * 3) > schwelle(sx, sy)) farbe[n] = HELLER[farbe[n]];
        });
      }
    }
  }
}

/**
 * Weiche Form ohne Kontur für alles hinter der Schnittebene, zeilenweise gefüllt:
 * das ist viel billiger als koerper(). spanne liefert je Zeile linken und rechten Rand.
 */
function dunkelform(
  stift: Stift, y0: number, y1: number, rampe: readonly number[],
  spanne: (y: number) => [number, number] | null, wert: (quer: number, y: number) => number,
): void {
  const { farbe, teil } = stift.bild;
  const px = stift.px;
  const von = Math.max(0, stift.sy(y0)), bis = Math.min(HOCH - 1, stift.sy(y1));
  for (let sy = von; sy <= bis; sy++) {
    const y = stift.yUm(sy);
    const s = spanne(y);
    if (!s) continue;
    const a = Math.max(0, Math.ceil((s[0] - stift.x0) / px - 0.5)), b = Math.min(BREIT - 1, Math.floor((s[1] - stift.x0) / px - 0.5));
    const weite = Math.max(px, s[1] - s[0]);
    for (let sx = a; sx <= b; sx++) {
      const i = sy * BREIT + sx;
      farbe[i] = ton(rampe, wert((stift.x0 + (sx + 0.5) * px - s[0]) / weite, y), sx, sy, 0.4);
      teil[i] = T.ic;
    }
  }
}

function hintergrundSchicht(stift: Stift, g: Gewebe): void {
  for (const b of g.hintergrund) {
    const r = Math.max(b.a, b.b);
    if (!stift.sichtbar(kastenUm(b.x, b.y, r))) continue;
    const cos = Math.cos(b.winkel), sin = Math.sin(b.winkel);
    const rampe = b.y < 22 ? [F.luft0, F.gruen0, F.luft2] : [F.luft0, F.luft1, F.gruen0];
    // gedrehte Ellipse: je Zeile eine quadratische Gleichung
    const qa = (cos * cos) / (b.a * b.a) + (sin * sin) / (b.b * b.b);
    const qb = cos * sin * (1 / (b.a * b.a) - 1 / (b.b * b.b));
    const qc = (sin * sin) / (b.a * b.a) + (cos * cos) / (b.b * b.b);
    dunkelform(stift, b.y - r, b.y + r, rampe, (y) => {
      const dy = y - b.y;
      const w = qb * qb * dy * dy - qa * (qc * dy * dy - 1);
      if (w <= 0) return null;
      const m = b.x - (qb * dy) / qa, h = Math.sqrt(w) / qa;
      return [m - h, m + h];
    }, (quer, y) => 0.75 - quer * 0.45 - ((y - b.y) / r) * 0.35);
  }
}

function schwammSchicht(stift: Stift, g: Gewebe, mitChl: boolean): void {
  const px = stift.px;
  for (const z of g.schwamm) {
    if (!stift.sichtbar(z.kasten)) continue;
    const h = helligkeit(z.y);
    stift.koerper({
      kasten: z.kasten, sdf: z.sdf, teil: T.sch, rampe: GRUEN,
      von: 0.6 + h * 1.2, bis: 2.8 + h * 2.4, wulst: 2.6,
      schatten: F.nacht, licht: h > 0.55 ? F.haut3 : h > 0.25 ? F.haut2 : F.haut1, reflex: true, trenn: [T.sch, T.pal],
      innen: { tiefe: 2.1, rampe: GLAS, von: 0.5 + h * 0.8, bis: 2.9 + h * 1.6, rand: h > 0.4 ? F.gruen1 : F.gruen0, kugel: { x: z.x, y: z.y, r: 9 } },
    });
    if (mitChl) chloroplastenVon(stift, g, z.id, T.sch);
    // Licht fällt oben links ein: ein weicher Fleck mit Glanzbogen
    if (px > 1.1) continue;
    stift.feld(kastenUm(z.x - 2.2, z.y - 2.4, 3.2, 2.4), (x, y, sx, sy) => {
      const d = sdEllipse(x - z.x + 2.2, y - z.y + 2.4, 3.2, 2.4);
      const i = sy * BREIT + sx;
      if (d < 0 && stift.bild.teil[i] === T.sch && -d / 2.4 > schwelle(sx, sy) && z.sdf(x, y) < -2.6) stift.bild.farbe[i] = HELLER[stift.bild.farbe[i]];
    });
    for (let w = 3.5; w < 4.5; w += px / 5) {
      const x = z.x + Math.cos(w) * 4.4, y = z.y + Math.sin(w) * 4;
      if (z.sdf(x, y) < -2.6) stift.punkt(x, y, h > 0.6 ? F.haut3 : F.haut2);
    }
  }
}

/** Palisaden zeilenweise: die Wände geben Anfang und Ende jeder Zeile vor. */
function palisadenSchicht(stift: Stift, g: Gewebe, mitChl: boolean): void {
  const px = stift.px;
  const { farbe, teil } = stift.bild;
  for (const z of g.palisaden) {
    if (!stift.sichtbar(z.kasten)) continue;
    const eigen = z.cx === ZIEL_ZELLE.x ? 0 : (hash2(z.id, 7, 3) - 0.5) * 0.9;
    const hoehe = z.unten - z.oben;
    const plasma = 2.3;
    const von = Math.max(0, stift.sy(z.oben)), bis = Math.min(HOCH - 1, stift.sy(z.unten));
    const fleckY = z.oben + 9 + 2 * hash2(z.id, 2, 3);
    for (let sy = von; sy <= bis; sy++) {
      const y = stift.yUm(sy);
      const ab = Math.min(y - z.oben, z.unten - y);
      if (ab < 0) continue;
      const l = z.links(y), r = z.rechts(y);
      const rund = Math.min(z.rund, (r - l) / 2);
      const ein = ab < rund ? rund - Math.sqrt(ab * (2 * rund - ab)) : 0;
      const a = l + ein, b = r - ein;
      const x0 = Math.max(0, Math.ceil((a - stift.x0) / px - 0.5)), x1 = Math.min(BREIT - 1, Math.floor((b - stift.x0) / px - 0.5));
      const t = (y - z.oben) / hoehe;
      const obenNah = y - z.oben < plasma + ein, untenNah = z.unten - y < plasma + ein;
      for (let sx = x0; sx <= x1; sx++) {
        const x = stift.x0 + (sx + 0.5) * px;
        const dl = x - a, dr = b - x;
        // an den runden Enden zählt die Rundung selbst als Rand
        let d = Math.min(dl, dr);
        if (ab < rund) {
          const ex = Math.max(0, Math.max(l + rund - x, x - (r - rund))), ey = rund - ab;
          if (ex > 0) d = rund - Math.sqrt(ex * ex + ey * ey);
          else d = Math.min(d, ab);
        } else d = Math.min(d, ab);
        if (d < 0) d = 0;
        const links = dl < dr;
        let c: number;
        if (d < px) {
          const licht = (links && !untenNah) || (obenNah && dl < (b - a) * 0.75);
          c = licht ? (t < 0.3 ? F.gruen6 : t < 0.65 ? F.gruen5 : F.gruen4) : F.nacht;
        } else if (d < plasma) {
          let p = 3 + eigen - t * 1.5 + (links ? 0.75 : -0.75);
          if (obenNah) p += 0.9;
          if (untenNah) p -= 0.8;
          // Streiflicht an der Unterkante
          if (z.unten - y < 2 * px + ein * 0.3 && d < 2 * px) p += 1.2;
          c = ton(GRUEN, p / 6, sx, sy, 0.25);
        } else if (d < plasma + px) {
          c = t < 0.45 ? F.gruen1 : F.gruen0;
        } else {
          let p = 3.75 - t * 3 + eigen * 0.7;
          const ux = (dl - (b - a) * 0.34) / ((b - a) * 0.22), uy = (y - fleckY) / 5;
          const fleck = 1 - ux * ux - uy * uy;
          if (fleck > 0) p += Math.min(1, fleck * 1.8);
          if (dr < plasma + 2.2) p -= 0.6;
          c = ton(GLAS, p / 4, sx, sy, 0.22);
          // schmale Zone unter dem oberen Rand: das Grün der Wand scheint durch
          if (t < 0.24 && t > 0.06 && (1 - Math.abs(t - 0.14) / 0.1) * 0.35 > schwelle(sx, sy)) c = F.gruen4;
        }
        const i = sy * BREIT + sx;
        farbe[i] = c;
        teil[i] = T.pal;
      }
    }
    if (z.kern) zellkern(stift, z.kern, T.pal);
    if (mitChl) chloroplastenVon(stift, g, z.id, T.pal);
    // Glanzstrich in manchen Vakuolen
    if (px < 1.1 && hash2(z.id, 10, 3) < 0.35) {
      const n = Math.round((4 + 6 * hash2(z.id, 3, 3)) / px), oben = z.oben + 7;
      for (let i = 0; i < n; i++) {
        const u = i / Math.max(1, n - 1);
        stift.punkt(z.links(oben) + z.breite * 0.3 + (1 - u) * (1 - u) * 1.6, oben + i * px, i < n * 0.6 ? F.haut3 : F.haut2);
      }
    }
  }
}

/** Oberhautzellen spaltenweise: gewölbte, klare Polster. */
function deckSchicht(stift: Stift, liste: Deckzelle[], istOben: boolean): void {
  const px = stift.px;
  const { farbe, teil } = stift.bild;
  const nr = istOben ? T.oep : T.uep;
  const innen = istOben ? [F.haut0, F.haut1, F.haut2, F.haut3] : [F.luft2, F.haut0, F.haut1, F.haut2];
  for (const z of liste) {
    if (!stift.sichtbar(z.kasten)) continue;
    const w = z.x1 - z.x0;
    const a = Math.max(0, Math.ceil((z.x0 - stift.x0) / px - 0.5)), b = Math.min(BREIT - 1, Math.floor((z.x1 - stift.x0) / px - 0.5));
    for (let sx = a; sx <= b; sx++) {
      const x = stift.x0 + (sx + 0.5) * px;
      const dl = x - z.x0, dr = z.x1 - x;
      const seit = Math.min(dl, dr);
      let t = z.oben(x), u = z.unten(x);
      const rund = Math.min(z.rund, (u - t) / 2);
      const ein = seit < rund ? rund - Math.sqrt(seit * (2 * rund - seit)) : 0;
      t += ein; u -= ein;
      const von = Math.max(0, stift.sy(t)), bis = Math.min(HOCH - 1, stift.sy(u));
      // Glanzlinie oben links, unter der Wand
      const uq = dl / w;
      const glanz = uq > 0.12 && uq < 0.46 ? t + 3 + (uq - 0.36) ** 2 * 26 : -999;
      for (let sy = von; sy <= bis; sy++) {
        const y = stift.yUm(sy);
        const vo = y - t, vu = u - y;
        const d = Math.min(vo, vu, seit);
        let c: number;
        if (vu < px || (dr < px && vo > px)) c = istOben ? F.gruen0 : F.nacht;
        else if (vo < px) c = istOben ? F.haut3 : F.haut2;
        else if (dl < px) c = istOben ? F.haut2 : F.haut1;
        else if (d < 1.3) c = istOben ? F.haut1 : F.haut0;
        else if (vu < 2.6) c = istOben ? F.haut3 : F.haut1;
        else if (Math.abs(y - glanz) < px / 2) c = istOben ? F.glanz : F.haut2;
        else {
          const h = (y - t) / (u - t);
          c = ton(innen, (h * 2.5 - 0.7 * Math.max(0, 1 - dr / (w * 0.45)) * (1 - h) + (istOben ? 0.35 : 0.2)) / 3, sx, sy, 0.22);
        }
        const i = sy * BREIT + sx;
        farbe[i] = c;
        teil[i] = nr;
      }
    }
    if (z.kern) zellkern(stift, z.kern, nr);
  }
}

function kutikula(stift: Stift, g: Gewebe): void {
  const px = stift.px;
  const dick = Math.max(1.6, 2 * px);
  for (let sx = 0; sx < BREIT; sx++) {
    const x = stift.xUm(sx);
    // oben: folgt den Buckeln, leicht wellig
    const kante = oberkante(g, x) + 0.3;
    const oben = kante - dick - 0.45 * Math.max(0, rauschen(x / 2.6, 0, 23));
    const a = stift.sy(oben), b = Math.max(a + 1, stift.sy(kante));
    const glatt = rauschen(x / Math.max(7, px * 7), 0, 29);
    for (let sy = a; sy <= b; sy++) {
      const c = sy === a ? (glatt > 0.05 ? F.glanz : F.wachs)
        : sy === b ? F.haut1
        : glatt < -0.35 && schwelle(sx, sy) < 0.5 ? F.haut3 : F.wachs;
      stift.setze(sx, sy, c, T.kut);
    }
    // unten: nur eine feine Wachslinie
    const u = deckBei(g.unten, x);
    if (!u) continue;
    const c = stift.sy(u.unten(x) + 0.4);
    stift.setze(sx, c, F.haut2, T.kut);
    stift.setze(sx, c + 1, F.haut0, T.kut);
  }
}

/** Zellen mit gemeinsamen Wänden im Leitbündel, danach die Gefäße. */
function aderBild(stift: Stift, g: Gewebe): void {
  const a = g.ader, px = stift.px;
  if (!stift.sichtbar(kastenUm(a.x, a.y, a.r + 1))) return;
  const scheideGlas = [F.gruen1, F.haut0, F.haut1, F.haut2];
  stift.feld(kastenUm(a.x, a.y, a.r), (x, y, sx, sy) => {
    const ex = x - a.x, ey = y - a.y, r = Math.sqrt(ex * ex + ey * ey);
    const aussen = a.r + 0.5 * rauschen(x / 4, y / 4, 5);
    if (r >= aussen) return;
    const licht = ex + ey * 1.6 < 0;
    let c: number, t = T.lb;
    if (r > a.innen) {
      // Wände leicht schief, damit kein Zifferblatt entsteht
      let w = Math.atan2(ey, ex) + 0.09 * rauschen(x / 3.5, y / 3.5, 17);
      if (w < -Math.PI) w += Math.PI * 2;
      else if (w >= Math.PI) w -= Math.PI * 2;
      let z = a.scheide[0];
      for (const s of a.scheide) if (w >= s.von && w < s.bis) { z = s; break; }
      // gemeinsame Wand zum Nachbarn, außen und innen rund
      const wand = Math.min(w - z.von, z.bis - w) * r;
      const dick = aussen + 1.7 * (hash2(z.id, 1, 12) - 0.6);
      if (r >= dick) return;
      const rand = Math.min(wand, dick - r, r - a.innen);
      const eck = Math.hypot(Math.max(0, 2.6 - wand), Math.max(0, 2.6 - Math.min(dick - r, r - a.innen)));
      if (dick - r < px) c = licht ? F.haut2 : F.nacht;
      else if (rand < Math.max(0.5, px * 0.6) || eck > 2.6) c = licht ? F.haut2 : F.haut1;
      else {
        const mw = (z.von + z.bis) / 2, mr = (a.innen + dick) / 2;
        const qx = x - a.x - Math.cos(mw) * mr, qy = y - a.y - Math.sin(mw) * mr;
        c = ton(scheideGlas, 0.45 + (qx * 0.35 + qy * 0.65) / 9 - ey / 130, sx, sy, 0.22);
      }
    } else if (ey > 2.6 - (ex * ex) / 40 && r < a.innen - 0.8) {
      // Phloem: Siebröhren mit dünnen Wänden, dazwischen kleine dunkle Geleitzellen
      const s = a.sieb;
      s.suche(x, y);
      t = T.ph;
      if (s.rand < Math.max(0.42, px * 0.5)) c = s.dx + s.dy < 0 ? F.haut2 : F.haut1;
      else if (hash2(Math.round((x - s.dx) * 3), Math.round((y - s.dy) * 3), 9) < 0.24) c = s.dx * s.dx + s.dy * s.dy < 0.35 ? F.kern : F.nacht;
      else if (s.dx + s.dy > 0.3) c = (sx + sy) & 1 ? F.zucker1 : F.zucker0;
      else c = (sx + sy) & 1 ? F.zucker0 : F.gruen1;
    } else {
      const f = a.fuell;
      f.suche(x, y);
      if (f.rand < Math.max(0.4, px * 0.45)) c = licht ? F.haut1 : F.haut0;
      else c = f.dx + f.dy > 0.4 ? F.haut0 : F.gruen1;
    }
    stift.setze(sx, sy, c, t);
  });
  for (const v of a.xylem) {
    stift.koerper({
      kasten: kastenUm(v.x, v.y, v.r + 1), teil: T.xy, rampe: [F.haut0, F.haut1, F.haut2, F.haut3, F.wachs, F.glanz],
      von: 0.6, bis: 4.6, wulst: 1.2,
      sdf: (x, y) => Math.sqrt((x - v.x) ** 2 + (y - v.y) ** 2) - v.r,
      innen: { tiefe: Math.max(0.9, v.r * 0.34), rampe: WASSER, von: -0.2, bis: 2.2, rand: F.nacht },
    });
    stift.punkt(v.x - v.r * 0.22, v.y - v.r * 0.22, F.wasser3);
    if (v.r > 2.8) stift.punkt(v.x - v.r * 0.22 + stift.px, v.y - v.r * 0.22, F.wasser3);
  }
}

/** Spalt mit zwei Schließzellen; oeffnung 0 = zu, 1 = weit offen. Auf ein Bild ohne Spalt zeichnen. */
export function zeichneSpalt(
  stift: Stift, g: Gewebe, oeffnung: number, { chloroplasten = true }: { chloroplasten?: boolean } = {},
): void {
  const { x, y, ids } = g.stoma;
  if (!stift.sichtbar(kastenUm(x, y, 20, 10))) return;
  const o = Math.min(1, Math.max(0, oeffnung));
  const weit = SPALT_WEITE * o;
  const ax = 5.9 + 0.3 * o, ay = 6.9 + 0.4 * o;
  if (stift.px > 2.6) {
    stift.feld({ x0: x - 13, y0: y - 5, x1: x + 13, y1: y + 5 }, (qx, _qy, sx, sy) => {
      stift.setze(sx, sy, Math.abs(qx - x) < stift.px * 0.7 ? F.nacht : F.gruen4, Math.abs(qx - x) < stift.px * 0.7 ? T.sp : T.sz);
    });
    return;
  }
  const zelle = (s: number): Abstand => {
    const cx = x + s * (weit / 2 + ax);
    return (px, py) => {
      // zum Spalt hin eine dicke Bohne, nach außen etwas schmaler
      let d = sdEllipse(px - cx, (py - y) * (1 + 0.012 * s * (px - cx)), ax, ay);
      // Hörnchen der Kutikula oben und unten am Spalt
      for (const r of [-1, 1]) {
        d = smin(d, sdKapsel(px, py, cx - s * 2, y + r * 5, x + s * (weit * 0.36 + 0.15), y + r * 6.7, 2, 0.35), 1.2);
      }
      // Vorhof und Hinterhof: so wird der Spalt zur Sanduhr
      for (const r of [-1, 1]) d = Math.max(d, weit * 0.55 + 1.5 - Math.hypot(px - x, (py - y - r * 3.7) * 1.25));
      return d;
    };
  };
  const beide = [zelle(-1), zelle(1)];
  // Spalt: nur zwischen den beiden Zellen
  stift.feld({ x0: x - weit / 2 - 4, y0: y - 7.2, x1: x + weit / 2 + 4, y1: y + 7.2 }, (qx, qy, sx, sy) => {
    if (Math.abs(qx - x) < weit / 2 + 3.6 && beide[0](qx, qy) >= 0 && beide[1](qx, qy) >= 0) {
      stift.setze(sx, sy, ton([F.nacht, F.luft0, F.luft1], (y + 6 - qy) / 16, sx, sy, 0.5), T.sp);
    }
  });
  ids.forEach((id, i) => {
    const s = i === 0 ? -1 : 1;
    const sdf = beide[i];
    const cx = x + s * (weit / 2 + ax);
    const kasten = kastenUm(x + s * (weit / 2 + ax - 0.5), y, ax + 4, 10);
    stift.koerper({
      kasten, sdf, teil: T.sz, rampe: GRUEN, von: 2.4, bis: 6, wulst: 2.6, licht: F.gruen6, reflex: true,
      innen: { tiefe: 1.5, rampe: [F.gruen1, F.gruen2, F.haut1, F.haut2], von: 0.6, bis: 2.8, kugel: { x: cx, y, r: 6 } },
    });
    // dicke helle Bauchwand zum Spalt hin
    const wand: Abstand = (px, py) => Math.max(sdf(px, py) + Math.max(0.45, stift.px), s * (px - cx) + 2.6 + 0.04 * (py - y) ** 2);
    stift.koerper({ kasten, teil: T.sz, rampe: [F.haut0, F.haut1, F.haut2, F.haut3], von: 0.8, bis: 3, wulst: 1.4, schatten: null, sdf: wand });
    for (const r of [-1, 1]) stift.punkt(x + s * (weit * 0.36 + 0.45), y + r * 6.6, F.wachs, T.sz);
    zellkern(stift, { x: cx + s * 0.3, y: y + 0.4, a: 1.6, b: 1.8 }, T.sz);
    if (chloroplasten) {
      for (const c of g.jeZelle.get(id) ?? []) {
        // die gespeicherte Lage gilt für die Öffnung 0.7
        zeichneChloroplast(stift, c.x + s * (weit - SPALT_WEITE * 0.7) / 2, c.y, c.laenge, c.dicke, c.winkel, T.sz, c.hell);
      }
    }
  });
}

/** Schräge Strahlen, die durch die Lücken in die Höhle fallen: eine Stufe heller. */
function lichtbahnen(stift: Stift): void {
  const { farbe, teil } = stift.bild;
  const px = stift.px;
  const von = Math.max(0, stift.sy(-48)), bis = Math.min(HOCH - 1, stift.sy(46));
  for (let sy = von; sy <= bis; sy++) {
    const y = stift.yUm(sy);
    const kraft = 1 - (y + 46) / 190;
    let feld = NaN, mitte = 0, halb = 1;
    for (let sx = 0; sx < BREIT; sx++) {
      const i = sy * BREIT + sx;
      const t = teil[i];
      if (t !== T.ic && t !== T.sch) continue;
      // u ist entlang eines Strahls gleich
      const u = stift.x0 + (sx + 0.5) * px - y * 0.44 + 2000;
      const n = Math.floor(u / 46);
      if (n !== feld) {
        feld = n;
        mitte = 14 + hash2(n, 0, 51) * 18;
        halb = 3 + hash2(n, 1, 51) * 6;
      }
      const rand = 1 - Math.abs(u - feld * 46 - mitte) / halb;
      if (rand <= 0) continue;
      // Kern der Bahn voll, Rand gerastert; auf Zellen nur ein Hauch
      const staerke = Math.min(1, rand * 2.4) * kraft * (t === T.ic ? 2.3 : 0.45);
      if (staerke > schwelle(sx, sy)) farbe[i] = HELLER[farbe[i]];
      if (t === T.ic && y > -5 && staerke > 0.9 + schwelle(sx, sy) * 0.6) farbe[i] = HELLER[farbe[i]];
      // Staub, der im Strahl glitzert
      if (t === T.ic && rand > 0.3) {
        const i2 = Math.floor(u / 1.4), j2 = Math.floor(y / 1.4);
        const mittig = Math.abs(u - (i2 + 0.5) * 1.4) < px / 2 && Math.abs(y - (j2 + 0.5) * 1.4) < px / 2;
        if (mittig && hash2(i2, j2, 61) < 0.012) farbe[i] = F.luft4;
      }
    }
  }
}

/** Wasserfilm: je Zelle höchstens ein kurzer Strich oben links, wo sie an Luft grenzt. */
function wasserfilm(stift: Stift, g: Gewebe): void {
  const px = stift.px;
  if (px > 1.1) return;
  const { farbe, teil } = stift.bild;
  const strich = (x: number, y: number, t: number, hell: boolean): void => {
    const sx = stift.sx(x), sy = stift.sy(y);
    if (sx < 1 || sy < 1 || sx >= BREIT || sy >= HOCH) return;
    const i = sy * BREIT + sx;
    if (teil[i] !== t || (teil[i - 1] !== T.ic && teil[i - BREIT] !== T.ic && teil[i - BREIT - 1] !== T.ic)) return;
    farbe[i] = hell ? F.wasser3 : F.haut3;
  };
  for (const z of g.schwamm) {
    if (!stift.sichtbar(z.kasten)) continue;
    const start = 3.5 + hash2(z.id, 4, 41) * 0.6;
    const n = 2 + Math.floor(hash2(z.id, 5, 41) * 3);
    for (let k = 0; k < n; k++) {
      const w = start + (k * px) / 8, cos = Math.cos(w), sin = Math.sin(w);
      let weit = 0;
      while (weit < 22 && z.sdf(z.x + cos * (weit + px / 2), z.y + sin * (weit + px / 2)) < 0) weit += px / 2;
      strich(z.x + cos * (weit - px * 0.3), z.y + sin * (weit - px * 0.3), T.sch, k < 2);
    }
  }
  for (const z of g.palisaden) {
    if (z.luecke < 1 || !stift.sichtbar(z.kasten)) continue;
    const y = z.oben + 8 + hash2(z.id, 6, 41) * 14;
    const n = 2 + Math.floor(hash2(z.id, 5, 41) * 3);
    for (let k = 0; k < n; k++) strich(z.links(y + k * px) + px / 2, y + k * px, T.pal, k < 2);
  }
}

/** Von weit weg: das Blatt als wenige klare Bänder, ohne Einzelheiten in den Zellen. */
function fernBlatt(stift: Stift, g: Gewebe): void {
  const px = stift.px;
  const { farbe, teil } = stift.bild;
  // die Luft im Schwammgewebe heller, damit das Band locker wirkt
  stift.feld({ x0: stift.x0, y0: -5, x1: stift.x0 + stift.sicht.b, y1: 46 }, (x, _y, sx, sy) => {
    const i = sy * BREIT + sx;
    if (!rippenLuecke(x) && teil[i] === T.ic) farbe[i] = F.luft3;
  });
  for (const z of g.schwamm) {
    stift.feld(z.kasten, (x, y, sx, sy) => {
      if (z.sdf(x, y) >= 0) return;
      stift.setze(sx, sy, x - z.x + (y - z.y) * 1.5 < -3 ? F.gruen3 : F.gruen2, T.sch);
    });
  }
  for (const z of g.palisaden) {
    stift.feld(z.kasten, (x, y, sx, sy) => {
      if (y < z.oben || y > z.unten) return;
      const l = z.links(y), r = z.rechts(y);
      if (x < l || x >= r) return;
      const oben = (y - z.oben) / (z.unten - z.oben) < 0.55;
      const c = y - z.oben < px ? F.gruen5 : r - x < px ? F.gruen1 : x - l < px ? (oben ? F.gruen4 : F.gruen3) : oben ? F.gruen3 : F.gruen2;
      stift.setze(sx, sy, c, T.pal);
    });
  }
  for (let sx = 0; sx < BREIT; sx++) {
    const x = stift.xUm(sx);
    for (const [liste, t, hell, dunkel] of [[g.oben, T.oep, F.haut3, F.haut2], [g.unten, T.uep, F.haut1, F.haut0]] as const) {
      const z = deckBei(liste, x);
      if (!z) continue;
      const a = stift.sy(z.oben(x)), b = stift.sy(z.unten(x));
      const wand = x - z.x0 < px;
      for (let sy = Math.max(0, a); sy <= Math.min(HOCH - 1, b); sy++) {
        const i = sy * BREIT + sx;
        farbe[i] = wand ? F.haut0 : sy * 2 < a + b ? hell : dunkel;
        teil[i] = t;
      }
    }
  }
  const a = g.ader;
  stift.feld(kastenUm(a.x, a.y, a.r), (x, y, sx, sy) => {
    const r = Math.hypot(x - a.x, y - a.y);
    if (r >= a.r) return;
    if (r > a.innen) stift.setze(sx, sy, x - a.x + y - a.y < 0 ? F.haut2 : F.haut1, T.lb);
    else if (y < a.y) stift.setze(sx, sy, (sx + sy) & 1 ? F.wasser2 : F.haut3, T.xy);
    else stift.setze(sx, sy, F.zucker0, T.ph);
  });
}

export interface GewebeWahl {
  /** false: die Chloroplasten werden getrennt je Bild gezeichnet. */
  chloroplasten?: boolean;
  /** false: die Schließzellen werden getrennt mit zeichneSpalt gezeichnet. */
  spalt?: boolean;
}

/** Das ruhende Bild, von hinten nach vorn. */
export function zeichneGewebe(stift: Stift, g: Gewebe, { chloroplasten = true, spalt = true }: GewebeWahl = {}): void {
  luft(stift);
  unschaerfen(stift);
  const fern = stift.px > 2.6;
  zeichneRippe(stift, g.rippe, T.mr);
  if (fern) {
    fernBlatt(stift, g);
    kutikula(stift, g);
  } else {
    hintergrundSchicht(stift, g);
    schwammSchicht(stift, g, chloroplasten);
    aderBild(stift, g);
    if (chloroplasten) for (const s of g.ader.scheide) chloroplastenVon(stift, g, s.id, T.lb);
    palisadenSchicht(stift, g, chloroplasten);
    deckSchicht(stift, g.oben, true);
    deckSchicht(stift, g.unten, false);
    kutikula(stift, g);
    lichtbahnen(stift);
    wasserfilm(stift, g);
  }
  if (spalt) zeichneSpalt(stift, g, 0.7, { chloroplasten });
}
