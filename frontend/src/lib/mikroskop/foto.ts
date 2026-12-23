/** Die gerenderten Aufnahmen (foto.json) samt Licht, Pollen, Nacht und dem Strom in den Blattadern. */
import foto from "./foto.json";
import type { Abtaster } from "./schnitt";
import type { Sicht } from "./zoom";

export type Punkt = [number, number];
export const SCHNITTLINIE = foto.schnitt as Punkt[];
const RIPPE = foto.rippe as Punkt[];
const SEITEN = foto.seitenadern as Punkt[][];

/** Abbildung Meter → Bildschirm; anderes Seitenverhältnis beschneidet (»cover«). */
export function abbildung(w: number, h: number, sicht: Sicht) {
  const s = Math.max(w / sicht.b, h / (sicht.b * 9 / 16));
  return { s, x: (x: number) => w / 2 + (x - sicht.x) * s, y: (y: number) => h / 2 + (y - sicht.y) * s };
}

/* ---- Adern: Weg vom Stiel durch die Mittelrippe in eine Seitenader ---- */
const abstand = (a: Punkt, b: Punkt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const WEGE = [RIPPE, ...SEITEN.map(seite => {
  const bis = RIPPE.reduce((best, p, i) => (abstand(p, seite[0]) < abstand(RIPPE[best], seite[0]) ? i : best), 0);
  return [...RIPPE.slice(0, bis + 1), ...seite];
})].map(punkte => {
  const laengen = punkte.map((p, i) => (i ? abstand(p, punkte[i - 1]) : 0));
  for (let i = 1; i < laengen.length; i++) laengen[i] += laengen[i - 1];
  return { punkte, laengen, lang: laengen[laengen.length - 1] };
});

function aufWeg(w: (typeof WEGE)[number], u: number): Punkt {
  const l = u * w.lang;
  let i = 1;
  while (i < w.punkte.length - 1 && w.laengen[i] < l) i++;
  const t = (l - w.laengen[i - 1]) / (w.laengen[i] - w.laengen[i - 1] || 1);
  const a = w.punkte[i - 1], b = w.punkte[i];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

const zufall = (a: number, b: number, c: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
const begrenzt = (v: number) => Math.min(1, Math.max(0, v));

function leuchtPunkt(rgb: string): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, `rgba(${rgb},1)`);
  g.addColorStop(.35, `rgba(${rgb},.55)`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return c;
}

/** Bild mit weich auslaufendem Rand, damit beim Überlagern kein Rahmen zu sehen ist. */
function weicherRand(bild: HTMLImageElement): HTMLCanvasElement | null {
  const c = document.createElement("canvas");
  c.width = bild.naturalWidth;
  c.height = bild.naturalHeight;
  const x = c.getContext("2d");
  if (!x) return null;
  x.drawImage(bild, 0, 0);
  x.globalCompositeOperation = "destination-in";
  for (const [bx, by] of [[c.width, 0], [0, c.height]]) {
    const g = x.createLinearGradient(0, 0, bx, by);
    g.addColorStop(0, "transparent");
    g.addColorStop(.1, "#000");
    g.addColorStop(.9, "#000");
    g.addColorStop(1, "transparent");
    x.fillStyle = g;
    x.fillRect(0, 0, c.width, c.height);
  }
  return c;
}

/** Gezeichneter Ersatz, solange oder falls die Fotos fehlen. */
function ersatzFarbe(x: number, y: number): number {
  const t = begrenzt(.5 - x * 9 - y * 14 + .06 * Math.sin(x * 900) * Math.sin(y * 700));
  const k = (a: number, b: number) => Math.round(a + (b - a) * t);
  return (k(22, 124) << 16) | (k(85, 194) << 8) | k(56, 68);
}

export interface Zustand { tag: number; t: number; oeffnung: number; brutto: number }

export interface Fotos {
  fehlen(): boolean;
  bild(ctx: CanvasRenderingContext2D, w: number, h: number, sicht: Sicht, z: Zustand): void;
  schmuck(ctx: CanvasRenderingContext2D, w: number, h: number, sicht: Sicht, z: Zustand, staerke: number): void;
  abtaster(): Abtaster;
}

export function ladeFotos(basis: string, fehlt: () => void): Fotos {
  const bilder = foto.bilder.map(d => ({ ...d, img: new Image(), da: false, weich: null as HTMLCanvasElement | null }));
  let fehlen = false;
  let probe: Abtaster | null = null;
  let punkte: { warm: HTMLCanvasElement; blau: HTMLCanvasElement; bernstein: HTMLCanvasElement } | null = null;
  // Erst die weiten Aufnahmen, dann der Rest.
  let offen = 3;
  const lade = (i: number) => {
    const f = bilder[i];
    const weiter = () => { if (i < 3 && --offen === 0) bilder.slice(3).forEach((_, k) => lade(k + 3)); };
    f.img.onload = () => { f.da = true; f.weich = weicherRand(f.img); weiter(); };
    f.img.onerror = () => {
      weiter();
      if (!fehlen && (i === 0 || i === bilder.length - 1)) { fehlen = true; fehlt(); }
    };
    f.img.src = basis + f.datei;
  };
  [0, 1, 2].forEach(lade);

  const enthaelt = (f: (typeof bilder)[number], a: ReturnType<typeof abbildung>, w: number, h: number) =>
    a.x(f.x - f.b / 2) <= .5 && a.x(f.x + f.b / 2) >= w - .5 && a.y(f.y - f.b * 9 / 32) <= .5 && a.y(f.y + f.b * 9 / 32) >= h - .5;

  return {
    fehlen: () => fehlen,

    bild(ctx, w, h, sicht, z) {
      const a = abbildung(w, h, sicht);
      const lege = (f: (typeof bilder)[number], was: CanvasImageSource) =>
        ctx.drawImage(was, a.x(f.x - f.b / 2), a.y(f.y - f.b * 9 / 32), f.b * a.s, f.b * 9 / 16 * a.s);
      let grund = -1;
      bilder.forEach((f, i) => { if (f.da && (grund < 0 || enthaelt(f, a, w, h))) grund = i; });
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      if (fehlen || grund < 0) {
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, "#7cc244");
        g.addColorStop(.55, "#24793c");
        g.addColorStop(1, "#165538");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      } else {
        lege(bilder[grund], bilder[grund].img);
        for (const f of bilder.slice(grund + 1)) {
          const deckt = begrenzt((f.b * a.s / w - .25) / .2);
          if (!f.da || !f.weich || deckt === 0) continue;
          ctx.globalAlpha = deckt;
          lege(f, f.weich);
        }
        ctx.globalAlpha = 1;
      }
      const nacht = 1 - z.tag;
      if (nacht > .01) {
        ctx.save();
        ctx.globalCompositeOperation = "saturation";
        ctx.fillStyle = `rgba(128,128,128,${.45 * nacht})`;
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = "multiply";
        ctx.fillStyle = `rgba(32,52,112,${.82 * nacht})`;
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = "source-over";
        const v = ctx.createRadialGradient(w / 2, h / 2, h * .25, w / 2, h / 2, w * .65);
        v.addColorStop(0, "rgba(3,8,24,0)");
        v.addColorStop(1, `rgba(3,8,24,${.6 * nacht})`);
        ctx.fillStyle = v;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }
      if (fehlen) {
        ctx.fillStyle = "#fff8d0";
        ctx.font = `bold ${Math.round(w / 36)}px sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText("Die Fotos fehlen in der Offline-Datei", w / 2, h * .8);
      }
    },

    schmuck(ctx, w, h, sicht, z, staerke) {
      if (staerke <= 0 || fehlen) return;
      punkte ??= { warm: leuchtPunkt("255,226,150"), blau: leuchtPunkt("40,170,255"), bernstein: leuchtPunkt("255,150,10") };
      const a = abbildung(w, h, sicht);
      const sonne = staerke * begrenzt(z.tag * 1.2 - .1);
      ctx.save();
      // Flecken und Pollen liegen in der Welt, in Größenstufen (je Faktor 4), die ineinander übergehen
      const stufe = Math.log(12 / sicht.b) / Math.log(4);
      for (let k = Math.floor(stufe); k <= Math.floor(stufe) + 1; k++) {
        const anteil = 1 - Math.abs(stufe - k);
        const breit = 12 * Math.pow(4, -k);
        for (const [zelle, licht] of [[breit / 3, true], [breit / 7, false]] as const) {
          const bis = (m: number, halb: number) => [Math.floor((m - halb) / zelle) - 1, Math.ceil((m + halb) / zelle)];
          const [ax, bx] = bis(sicht.x, w / 2 / a.s), [ay, by] = bis(sicht.y, h / 2 / a.s);
          if ((bx - ax) * (by - ay) > 400) continue;
          for (let i = ax; i <= bx; i++) {
            for (let j = ay; j <= by; j++) {
              const q = zufall(i, j, k + (licht ? 9 : 0));
              if (q > (licht ? .45 : .6)) continue;
              const tiefe = zufall(j, i, k);
              const x = a.x((i + zufall(i, k, j) + .25 * Math.sin(z.t * .12 + q * 40)) * zelle);
              const y = a.y((j + zufall(j, k, i) + .2 * Math.sin(z.t * .17 + tiefe * 30)) * zelle);
              const r = licht ? zelle * a.s * (.4 + q) : w / 500 * (1 + tiefe * tiefe * 6);
              ctx.globalCompositeOperation = licht ? "soft-light" : "screen";
              ctx.globalAlpha = sonne * anteil * (licht ? .7 : .75 - tiefe * .5);
              ctx.drawImage(punkte.warm, x - r, y - r, 2 * r, 2 * r);
            }
          }
        }
      }
      const adern = staerke * begrenzt((.25 - sicht.b) / .1);
      if (adern > 0) {
        ctx.globalCompositeOperation = "source-over";
        const r = Math.max(w / 260, .0002 * a.s);
        WEGE.forEach((weg, nr) => {
          for (const [farbe, menge, tempo] of [
            [punkte!.blau, z.oeffnung, .0025 * (.3 + z.oeffnung)],
            [punkte!.bernstein, Math.min(1, z.brutto / 8), -.0014 * (.3 + z.brutto / 8)],
          ] as const) {
            const n = Math.round(weg.lang / .016 * (.4 + menge));
            if (menge < .02) continue;
            for (let i = 0; i < n; i++) {
              const u = (((i + zufall(nr, i, tempo > 0 ? 1 : 2) * .5) / n + z.t * tempo / weg.lang) % 1 + 1) % 1;
              const [px, py] = aufWeg(weg, u);
              ctx.globalAlpha = adern * Math.min(1, 6 * Math.min(u, 1 - u)) * .95;
              ctx.drawImage(farbe, a.x(px) - r, a.y(py) - r, 2 * r, 2 * r);
            }
          }
        });
      }
      ctx.restore();
    },

    abtaster() {
      if (probe) return probe;
      const f = bilder[bilder.length - 1];
      if (!f.da) return ersatzFarbe;
      const c = document.createElement("canvas");
      c.width = f.img.naturalWidth;
      c.height = f.img.naturalHeight;
      const x = c.getContext("2d", { willReadFrequently: true });
      if (!x) return ersatzFarbe;
      x.drawImage(f.img, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data;
      const s = c.width / f.b, x0 = f.x - f.b / 2, y0 = f.y - f.b * 9 / 32;
      probe = (mx, my) => {
        const bx = Math.min(c.width - 1.001, Math.max(0, (mx - x0) * s - .5));
        const by = Math.min(c.height - 1.001, Math.max(0, (my - y0) * s - .5));
        const ix = bx | 0, iy = by | 0, fx = bx - ix, fy = by - iy;
        const o = (iy * c.width + ix) * 4, u = o + c.width * 4;
        let rgb = 0;
        for (let k = 0; k < 3; k++) {
          const oben = d[o + k] + (d[o + 4 + k] - d[o + k]) * fx, unten = d[u + k] + (d[u + 4 + k] - d[u + k]) * fx;
          rgb = (rgb << 8) | Math.round(oben + (unten - oben) * fy);
        }
        return rgb;
      };
      return probe;
    },
  };
}
