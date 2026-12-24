/**
 * Bildwerkstatt: Alle Texturen entstehen im Browser, ohne Fotos und Downloads (läuft auch in der Offline-Datei).
 *
 * Blattadern wachsen nach derselben Regel wie die Äste (Raumkolonisierung, hier in der Blattfläche), Zweige
 * bestehen aus verkleinerten Kopien ihrer selbst, Rinde ist geschichtetes Rauschen. Die Blatt-Texturen tragen keine
 * Farben, sondern Angaben je Blatt (Nummer, Weg vom Stiel zur Spitze, Neigung). Die Farbe macht der Shader
 * nach der Jahreszeit; so verfärbt sich und fällt jedes Blatt für sich.
 */
import * as THREE from "three";
import { BL } from "../bl";
import { RAUSCHEN } from "./kit";
import { LAUBMASS } from "./laub";
import { wuerfel, type Baumart, type Rng } from "./wuchs";

type Punkt = [number, number];
export interface Ader { a: Punkt; b: Punkt; w: number }

const innen = (p: Punkt[], x: number, y: number) => {
  let drin = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) drin = !drin;
  return drin;
};

/** Blattadern: Mittelrippe und Seitenadern sind gesetzt, das feine Netz wächst zu den Lockpunkten in der Fläche. */
export function wachseAdern(umriss: Punkt[], seitenadern: number, seed: number, punkte = 900): Ader[] {
  const r = wuerfel(seed), L = Math.max(...umriss.map(p => -p[1])), W = Math.max(...umriss.map(p => Math.abs(p[0])));
  const x: number[] = [], y: number[] = [], e: number[] = [], seg = L * .012;
  const plus = (px: number, py: number, p: number) => { x.push(px); y.push(py); e.push(p); return x.length - 1; };
  let v = plus(0, 0, -1);
  const rippe = [v];
  for (let t = seg; t < L * .97; t += seg) rippe.push(v = plus(0, -t, v));
  for (let k = 1; k <= seitenadern; k++) for (const s of [-1, 1]) {
    let i = rippe[Math.min(rippe.length - 1, Math.floor((k - .5 + (s > 0 ? .25 : 0)) / (seitenadern + .6) * rippe.length))], a = .95 - k / seitenadern * .3;
    for (let n = 0; n < 60; n++) {
      a -= .007;
      const nx = x[i] + s * Math.sin(a) * seg, ny = y[i] - Math.cos(a) * seg;
      if (!innen(umriss, nx * 1.05, ny)) break;
      i = plus(nx, ny, i);
    }
  }
  const lock: Punkt[] = [];
  for (let i = 0; i < punkte * 4 && lock.length < punkte; i++) { const px = (r() * 2 - 1) * W, py = -r() * L; if (innen(umriss, px, py)) lock.push([px, py]); }
  const nah = lock.map(() => -1), ab = lock.map(() => 1e9);
  let von = 0;
  for (let runde = 0; runde < 40 && lock.length; runde++) {
    for (let i = lock.length - 1; i >= 0; i--) {
      for (let n = von; n < x.length; n++) { const d = (x[n] - lock[i][0]) ** 2 + (y[n] - lock[i][1]) ** 2; if (d < ab[i]) { ab[i] = d; nah[i] = n; } }
      if (ab[i] < (seg * 1.2) ** 2) { lock.splice(i, 1); nah.splice(i, 1); ab.splice(i, 1); }
    }
    von = x.length;
    const zug = new Map<number, Punkt>();
    lock.forEach((p, i) => { const n = nah[i], d = Math.sqrt(ab[i]), z = zug.get(n) ?? [0, 0]; z[0] += (p[0] - x[n]) / d; z[1] += (p[1] - y[n]) / d; zug.set(n, z); });
    for (const [n, z] of zug) { const l = Math.hypot(z[0], z[1]) || 1; plus(x[n] + z[0] / l * seg, y[n] + z[1] / l * seg, n); }
  }
  // Pfeifenmodell auch hier: dicke Adern versorgen viele dünne
  const last = new Float32Array(x.length), aus: Ader[] = [];
  for (let i = x.length - 1; i > 0; i--) { if (!last[i]) last[i] = 1; last[e[i]] += last[i]; }
  for (let i = 1; i < x.length; i++) aus.push({ a: [x[e[i]], y[e[i]]], b: [x[i], y[i]], w: Math.pow(last[i] / last[0], .4) });
  return aus;
}

const leinwand = (b: number, h: number, grund: string) => {
  const c = document.createElement("canvas"); c.width = b; c.height = h;
  const x = c.getContext("2d", { willReadFrequently: true })!;
  if (grund) { x.fillStyle = grund; x.fillRect(0, 0, b, h); }
  return x;
};
const weg = (p: Punkt[]) => { const w = new Path2D(); p.forEach((q, i) => i ? w.lineTo(q[0], q[1]) : w.moveTo(q[0], q[1])); w.closePath(); return w; };

/** Vier Ebenen, aus denen die beiden Texturen zusammengesetzt werden */
class Platte {
  /** Nummer, Weg Stiel→Spitze, Helligkeit */
  info: CanvasRenderingContext2D; neigung: CanvasRenderingContext2D; blatt: CanvasRenderingContext2D; holz: CanvasRenderingContext2D;
  constructor(public b: number, public h: number) {
    this.info = leinwand(b, h, "rgb(128,128,170)"); this.neigung = leinwand(b, h, "rgb(128,128,128)");
    this.blatt = leinwand(b, h, "#000"); this.holz = leinwand(b, h, "#000");
  }
  texturen(schaerfe = 8): [THREE.DataTexture, THREE.DataTexture] {
    const l = [this.info, this.neigung, this.blatt, this.holz].map(c => c.getImageData(0, 0, this.b, this.h).data), n = this.b * this.h;
    const a = new Uint8Array(n * 4), b = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      // Canvas zählt von oben, WebGL von unten
      const z = Math.floor(i / this.b), q = ((this.h - 1 - z) * this.b + i % this.b) * 4, p = i * 4;
      a[p] = l[0][q]; a[p + 1] = l[0][q + 1]; a[p + 2] = l[0][q + 2]; a[p + 3] = l[2][q];
      b[p] = l[1][q]; b[p + 1] = l[1][q + 1]; b[p + 2] = l[3][q]; b[p + 3] = 255;
    }
    return [a, b].map(d => {
      const t = new THREE.DataTexture(d, this.b, this.h, THREE.RGBAFormat, THREE.UnsignedByteType);
      t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = schaerfe; t.needsUpdate = true;
      return t;
    }) as [THREE.DataTexture, THREE.DataTexture];
  }
}

/** Ein Blatt in alle Ebenen: Grund bei (x, y), Richtung w (0 = nach oben), Länge in Pixeln */
function maleBlatt(p: Platte, form: { umriss: Punkt[]; L: number; adern: Ader[] }, x: number, y: number, w: number, laenge: number, r: Rng, hell: number, fein: boolean) {
  const k = laenge / form.L, id = Math.floor(r() * 255), falte = .28 + r() * .3, kipp = (r() - .5) * .7, nick = (r() - .5) * .7;
  const ganz = weg(form.umriss);
  for (const c of [p.info, p.neigung, p.blatt, p.holz]) { c.save(); c.translate(x, y); c.rotate(w); c.scale(k, k); }
  const g = p.info.createLinearGradient(0, 0, 0, -form.L);
  const farbe = (t: number) => `rgb(${id},${Math.round(t * 255)},${Math.round(hell * 200)})`;
  g.addColorStop(0, farbe(0)); g.addColorStop(1, farbe(1));
  // Rand etwas übermalen, damit in kleinen Mip-Stufen keine fremden Werte hineinlaufen
  p.info.fillStyle = p.info.strokeStyle = g; p.info.lineWidth = 5 / k; p.info.stroke(ganz); p.info.fill(ganz);
  // Zwei Blatthälften, an der Mittelrippe gefaltet
  for (const s of [-1, 1]) {
    const c = Math.cos(w), q = Math.sin(w), nx = s * falte + kipp, ny = nick, gx = nx * c - ny * q, gy = -(nx * q + ny * c);
    p.neigung.save(); p.neigung.beginPath(); p.neigung.rect(s < 0 ? -form.L : 0, -form.L * 1.2, form.L, form.L * 1.4); p.neigung.clip();
    p.neigung.fillStyle = p.neigung.strokeStyle = `rgb(${Math.round(128 + gx * 90)},${Math.round(128 + gy * 90)},128)`;
    p.neigung.lineWidth = 5 / k; p.neigung.stroke(ganz); p.neigung.fill(ganz); p.neigung.restore();
  }
  p.blatt.fillStyle = "#fff"; p.blatt.fill(ganz);
  p.holz.fillStyle = "#000"; p.holz.fill(ganz);
  // Adern heller als die Fläche
  p.info.globalCompositeOperation = "lighter"; p.info.lineCap = "round";
  for (const a of form.adern) {
    const b = a.w * form.L * .022;
    if (!fein && b * k < .5) continue;
    p.info.strokeStyle = `rgb(0,0,${fein ? 34 : 26})`; p.info.lineWidth = Math.max(b, .55 / k);
    p.info.beginPath(); p.info.moveTo(a.a[0], a.a[1]); p.info.lineTo(a.b[0], a.b[1]); p.info.stroke();
  }
  for (const c of [p.info, p.neigung, p.blatt, p.holz]) c.restore();
}

function maleHolz(p: Platte, von: Punkt, nach: Punkt, breite: number) {
  p.holz.strokeStyle = "#fff"; p.holz.lineCap = "round"; p.holz.lineWidth = Math.max(1.3, breite);
  p.holz.beginPath(); p.holz.moveTo(von[0], von[1]); p.holz.lineTo(nach[0], nach[1]); p.holz.stroke();
  // Neigung neben dem Zweig, damit er rund wirkt
}

interface Zweigart { blatt: number; abstand: number; seiten: number; winkel: number; verh: number; tiefe: number; hang: number; wechsel: number }

/** Zweig aus sich selbst: Jeder Seitenzweig ist eine verkleinerte Kopie des ganzen Zweigs. */
function maleZweig(p: Platte, form: { umriss: Punkt[]; L: number; adern: Ader[] }, a: Zweigart, x: number, y: number, w: number, laenge: number, dicke: number, tiefe: number, r: Rng) {
  const n = Math.max(3, Math.round(laenge / (a.abstand * p.h))), orte: [number, number, number][] = [];
  let px = x, py = y, wj = w;
  for (let i = 1; i <= n; i++) {
    wj += (r() - .5) * .16 + (a.hang ? -Math.sin(wj) * a.hang : 0);
    const qx = px + Math.sin(wj) * laenge / n, qy = py - Math.cos(wj) * laenge / n;
    maleHolz(p, [px, py], [qx, qy], dicke * (1 - i / n * .75));
    px = qx; py = qy; orte.push([px, py, wj]);
  }
  if (tiefe > 0) for (let k = 0; k < a.seiten; k++) {
    const t = (k + .7) / (a.seiten + .6), o = orte[Math.min(n - 1, Math.floor(t * n))], s = (k + tiefe) % 2 ? 1 : -1;
    maleZweig(p, form, a, o[0], o[1], o[2] + s * a.winkel * (.85 + r() * .3), laenge * a.verh * (1.15 - t * .75) * (.85 + r() * .3), dicke * .55, tiefe - 1, r);
  }
  // Blätter wechselständig, an der Spitze eines in Verlängerung
  orte.forEach(([ox, oy, ow], i) => {
    if (i < n * (tiefe > 1 ? .45 : .12)) return;
    const s = i % 2 ? 1 : -1, spitze = i === n - 1;
    for (let m = 0; m < a.wechsel; m++) maleBlatt(p, form, ox, oy, spitze && !m ? ow : ow + s * (.75 + r() * .5) * (m ? -1 : 1), a.blatt * p.h * (.72 + r() * .42), r, .52 + r() * .3 + .18 * i / n, false);
  });
}

/** Nadeln entlang eines Triebs */
function maleNadeln(p: Platte, von: Punkt, nach: Punkt, laenge: number, dichte: number, breite: number, spreiz: number, r: Rng, pinsel: boolean) {
  const dx = nach[0] - von[0], dy = nach[1] - von[1], l = Math.hypot(dx, dy), w = Math.atan2(dx, -dy), n = Math.round(l * dichte), id = Math.floor(r() * 255);
  for (const c of [p.info, p.neigung, p.blatt]) c.lineCap = "round";
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = von[0] + dx * t, y = von[1] + dy * t;
    for (const s of [-1, 1]) {
      const a = w + s * (spreiz * (pinsel ? 1 - t * .55 : 1) + (r() - .5) * .45), ll = laenge * (.75 + r() * .4) * (pinsel ? 1 : 1 - .35 * t), ex = x + Math.sin(a) * ll, ey = y - Math.cos(a) * ll;
      const hell = Math.round(110 + r() * 90), nx = Math.sin(a) * .8, ny = Math.cos(a) * .3;
      for (const [c, f, b] of [[p.info, `rgb(${(id + Math.floor(r() * 26)) & 255},${Math.round(t * 255)},${hell})`, breite + 2], [p.neigung, `rgb(${Math.round(128 + nx * 80)},${Math.round(128 + ny * 80)},128)`, breite + 2], [p.blatt, "#fff", breite]] as const) {
        c.strokeStyle = f; c.lineWidth = b; c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey); c.stroke();
      }
    }
  }
}

function maleFichtenzweig(p: Platte, x: number, y: number, w: number, laenge: number, tiefe: number, nadel: number, r: Rng) {
  const n = Math.max(3, Math.round(laenge / (p.h * .047)));
  let px = x, py = y, wj = w;
  for (let i = 1; i <= n; i++) {
    wj += (r() - .5) * .1;
    const q: Punkt = [px + Math.sin(wj) * laenge / n, py - Math.cos(wj) * laenge / n];
    maleHolz(p, [px, py], q, (tiefe + 1) * 1.8 * (1 - i / n * .6));
    if (tiefe > 0 && i > 1 && i < n) for (const s of [-1, 1]) maleFichtenzweig(p, q[0], q[1], wj + s * (.7 + r() * .25), laenge * .56 * (1 - i / n * .7) * (.6 + r() * .6), tiefe - 1, nadel, r);
    maleNadeln(p, [px, py], q, nadel, .2, 1.7, .95, r, false);
    px = q[0]; py = q[1];
  }
}

function maleKiefer(p: Platte, x: number, y: number, w: number, laenge: number, tiefe: number, nadel: number, r: Rng) {
  const ex = x + Math.sin(w) * laenge, ey = y - Math.cos(w) * laenge;
  maleHolz(p, [x, y], [ex, ey], 2.5 + tiefe * 3);
  if (tiefe > 0) for (let k = 0; k < 6; k++) {
    const t = .3 + k * .14, s = k % 2 ? 1 : -1;
    maleKiefer(p, x + (ex - x) * Math.min(1, t), y + (ey - y) * Math.min(1, t), w + s * (.55 + r() * .4) * (1.15 - t * .5), laenge * (.5 - .12 * t) * (.85 + r() * .3), tiefe - 1, nadel, r);
  }
  const a = tiefe ? .62 : .3;
  maleNadeln(p, [x + (ex - x) * a, y + (ey - y) * a], [ex, ey], nadel, .3, 2.2, 1.05, r, true);
}

export interface Laubbilder {
  /** je zwei Texturen (siehe Platte) mit zwei Spielarten nebeneinander */
  bueschel: [THREE.DataTexture, THREE.DataTexture]; zweig: [THREE.DataTexture, THREE.DataTexture];
  /** ein einzelnes Blatt mit feinem Adernetz */
  blatt: [THREE.DataTexture, THREE.DataTexture];
}

const ZWEIGE: Partial<Record<Baumart, [Zweigart, Zweigart]>> = {
  // blatt, abstand: Anteil der Bildhöhe; verh: Seitenzweig zu Hauptzweig
  buche: [{ blatt: .128, abstand: .066, seiten: 6, winkel: .8, verh: .5, tiefe: 1, hang: 0, wechsel: 1 }, { blatt: .27, abstand: .12, seiten: 2, winkel: .7, verh: .5, tiefe: 1, hang: 0, wechsel: 1 }],
  stieleiche: [{ blatt: .152, abstand: .07, seiten: 6, winkel: .92, verh: .5, tiefe: 1, hang: 0, wechsel: 1 }, { blatt: .33, abstand: .13, seiten: 2, winkel: .8, verh: .45, tiefe: 1, hang: 0, wechsel: 1 }],
  birke: [{ blatt: .08, abstand: .042, seiten: 8, winkel: .55, verh: .56, tiefe: 1, hang: .05, wechsel: 1 }, { blatt: .19, abstand: .1, seiten: 3, winkel: .6, verh: .5, tiefe: 1, hang: 0, wechsel: 1 }],
};

export function maleLaub(art: Baumart, gross: number): Laubbilder {
  const r = wuerfel(art.length * 977 + 5), S = gross, form = { umriss: [] as Punkt[], L: 1, adern: [] as Ader[] };
  const nadel = art === "fichte" || art === "waldkiefer";
  if (!nadel) {
    const spec = BL.tree(art).leaf;
    form.umriss = BL.leafOutline(spec); form.L = spec.L; form.adern = wachseAdern(form.umriss, spec.lobes ? spec.lobes + 1 : spec.veins, 11);
  }
  const platte = (h: number, male: (p: Platte, mitte: number) => void) => { const p = new Platte(h * 2, h); for (const m of [.5, 1.5]) { for (const c of [p.info, p.neigung, p.blatt, p.holz]) { c.save(); c.beginPath(); c.rect((m - .5) * h, 0, h, h); c.clip(); } male(p, m * h); for (const c of [p.info, p.neigung, p.blatt, p.holz]) c.restore(); } return p.texturen(); };
  if (nadel) {
    const kiefer = art === "waldkiefer", [, mz, mb] = LAUBMASS[art], lang = kiefer ? .062 : .024;
    const male = (mass: number, tiefe: number) => (p: Platte, m: number) => kiefer ? maleKiefer(p, m, p.h * .985, 0, p.h * .8, tiefe, p.h * lang / mass, r) : maleFichtenzweig(p, m, p.h * .985, 0, p.h * .93, tiefe, p.h * lang / mass, r);
    const zweig = platte(S / 2, male(mz, kiefer ? 0 : 0));
    return { bueschel: platte(S, male(mb, 1)), zweig, blatt: zweig };
  }
  const [zb, zz] = ZWEIGE[art]!;
  const einzeln = new Platte(S / 2, S / 2);
  maleHolz(einzeln, [S / 4, S / 2], [S / 4, S * .47], 5);
  maleBlatt(einzeln, form, S / 4, S * .47, 0, S * .455, () => .5, .72, true);
  return {
    bueschel: platte(S, (p, m) => maleZweig(p, form, zb, m, p.h * .99, 0, p.h * .84, p.h * .011, zb.tiefe, r)),
    zweig: platte(S / 2, (p, m) => maleZweig(p, form, zz, m, p.h * .99, 0, p.h * .62, p.h * .014, zz.tiefe, r)),
    blatt: einzeln.texturen(),
  };
}

// ---------- Rinde ----------
/** Höhenbild je Art (kachelbar): Rückgabe Höhe 0…1 und Farbton 0…1 */
const RINDE: Record<Baumart, string> = {
  // glatt, feine Querrunzeln, Flechtenflecken
  buche: `float q = kfbm( uv * vec2( 3., 26. ), vec2( 3., 26. ), 4 ), f = kfbm( uv * vec2( 7., 7. ) + 3., vec2( 7. ), 5 );
    float runzel = smoothstep( .56, .68, q ) * .35; return vec2( .62 - runzel + f * .2, smoothstep( .42, .66, f ) );`,
  // tiefe Längsrisse, die sich verzweigen und wieder treffen
  stieleiche: `vec2 w = vec2( kfbm( uv * vec2( 6., 3. ), vec2( 6., 3. ), 4 ), 0. ) * .16; vec2 p = uv + w;
    float a = 1. - abs( kra( p * vec2( 15., 3. ), vec2( 15., 3. ) ) * 2. - 1. ), b = 1. - abs( kra( p * vec2( 24., 6. ) + 7., vec2( 24., 6. ) ) * 2. - 1. );
    float riss = max( smoothstep( .72, .98, a ), smoothstep( .8, 1., b ) * .75 );
    float quer = smoothstep( .86, 1., 1. - abs( kra( p * vec2( 12., 18. ) + 3., vec2( 12., 18. ) ) * 2. - 1. ) ) * .35;
    float korn = kfbm( uv * vec2( 40., 26. ), vec2( 40., 26. ), 4 );
    return vec2( clamp( 1. - riss * .95 - quer - korn * .25, 0., 1. ), korn );`,
  // weiß mit dunklen Querbändern (Korkwarzen)
  birke: `float z = 0.; for ( int i = 0; i < 3; i++ ) { vec2 g = vec2( 5. + float( i ) * 3., 24. + float( i ) * 17. ), q = uv * g + float( i ) * 9., c = floor( q ), f = fract( q ) - .5;
      vec2 h = zu2( mod( c, g ) + float( i ) * 31. ); float an = step( .7, h.x ); f.x += ( h.y - .5 ) * .5; z = max( z, an * smoothstep( .5, .3, abs( f.x ) / ( .4 + h.y * .6 ) ) * smoothstep( .3, .12, abs( f.y ) ) ); }
    float n = kfbm( uv * vec2( 5., 12. ), vec2( 5., 12. ), 5 ), schale = smoothstep( .6, .63, kfbm( uv * vec2( 2., 14. ) + 5., vec2( 2., 14. ), 3 ) );
    return vec2( .75 - z * .4 - schale * .12 + n * .12, z );`,
  // kleine runde Schuppen
  fichte: `vec3 v = kvor( uv * vec2( 16., 22. ) + kfbm( uv * 6., vec2( 6. ), 3 ) * .8, vec2( 16., 22. ) ); float n = kfbm( uv * vec2( 30. ), vec2( 30. ), 4 );
    return vec2( smoothstep( .02, .3, v.y - v.x ) * ( .55 + .4 * v.z ) + n * .15, v.z );`,
  // große Platten mit tiefen Fugen, blättrig geschichtet
  waldkiefer: `vec2 p = uv * vec2( 6., 5. ) + ( kfbm( uv * vec2( 5. ), vec2( 5. ), 4 ) - .5 ) * 1.4; vec3 v = kvor( p, vec2( 6., 5. ) ); float n = kfbm( uv * vec2( 22., 30. ), vec2( 22., 30. ), 4 );
    float platte = smoothstep( .03, .24, v.y - v.x ), schicht = floor( n * 6. ) / 6.;
    return vec2( platte * ( .6 + schicht * .55 ), v.z * .6 + n * .4 );`,
};

const RINDE_FS = (art: Baumart) => /* glsl */ `
varying vec2 vUv; uniform sampler2D tVor; uniform float uStufe;
${RAUSCHEN}
float kra( vec2 p, vec2 m ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f );
  return mix( mix( zu1( mod( i, m ) ), zu1( mod( i + vec2( 1., 0. ), m ) ), f.x ), mix( zu1( mod( i + vec2( 0., 1. ), m ) ), zu1( mod( i + vec2( 1. ), m ) ), f.x ), f.y ); }
float kfbm( vec2 p, vec2 m, int n ) { float s = 0., a = .5; for ( int i = 0; i < n; i++ ) { s += a * kra( p, m ); p = p * 2.; m *= 2.; a *= .5; } return s; }
vec3 kvor( vec2 p, vec2 m ) { vec2 i = floor( p ), f = fract( p ); float a = 9., b = 9., z = 0.;
  for ( int y = -1; y <= 1; y++ ) for ( int x = -1; x <= 1; x++ ) { vec2 g = vec2( x, y ), c = mod( i + g, m ), o = g + zu2( c ) - f; float d = length( o ); if ( d < a ) { b = a; a = d; z = zu1( c + 5. ); } else if ( d < b ) b = d; }
  return vec3( a, b, z ); }
vec2 rinde( vec2 uv ) { ${RINDE[art]} }
void main() {
  if ( uStufe < .5 ) { gl_FragColor = vec4( rinde( vUv ), 0., 1. ); return; }
  vec2 e = vec2( 1. / 1024., 0. );
  vec4 m = texture2D( tVor, vUv );
  float dx = texture2D( tVor, fract( vUv + e.xy ) ).r - texture2D( tVor, fract( vUv - e.xy ) ).r, dy = texture2D( tVor, fract( vUv + e.yx ) ).r - texture2D( tVor, fract( vUv - e.yx ) ).r;
  gl_FragColor = vec4( .5 - dx * 1.6, .5 - dy * 1.6, m.r, m.g );
}`;

/** Rindenbild 1024 × 1024 (Neigung x, y, Höhe, Farbton), auf der Grafikkarte gerechnet */
export function maleRinde(renderer: THREE.WebGLRenderer, art: Baumart, px = 1024): THREE.WebGLRenderTarget {
  const szene = new THREE.Scene(), kamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mat = new THREE.ShaderMaterial({ uniforms: { tVor: { value: null }, uStufe: { value: 0 } }, depthTest: false,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0., 1. ); }", fragmentShader: RINDE_FS(art) });
  const flaeche = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); szene.add(flaeche);
  const opt = { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false };
  const vor = new THREE.WebGLRenderTarget(px, px, { ...opt, type: THREE.HalfFloatType });
  const ziel = new THREE.WebGLRenderTarget(px, px, { ...opt, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8 });
  const alt = renderer.getRenderTarget();
  renderer.setRenderTarget(vor); renderer.render(szene, kamera);
  mat.uniforms.tVor.value = vor.texture; mat.uniforms.uStufe.value = 1;
  renderer.setRenderTarget(ziel); renderer.render(szene, kamera);
  renderer.setRenderTarget(alt);
  vor.dispose(); mat.dispose(); flaeche.geometry.dispose();
  return ziel;
}
