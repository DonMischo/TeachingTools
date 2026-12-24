/**
 * Fraktales Wachstum eines Baumes in 3D — reine Rechnung, ohne three.js.
 *
 * Der ganze Lebensweg wird einmal berechnet: Jeder Knoten des Gerüsts kennt seinen Ort, seine Geburt und seinen
 * Tod als Wachstumsanteil g (Höhe des Baumes / Endhöhe). Die Grafikkarte zeigt daraus jedes Alter, ohne dass
 * etwas neu gebaut wird; die Zeitleiste läuft deshalb vorwärts und rückwärts gleich flüssig.
 *
 * Laubbäume und Kiefer: Raumkolonisierung (Runions, Lane & Prusinkiewicz 2007) in einer mitwachsenden Hülle.
 * Schrittweite, Reichweite und Hülle sind immer derselbe Anteil der momentanen Höhe. Die Regel kennt also keinen
 * Maßstab: Sie macht aus 2 cm Spross 4 cm Spross genau so wie aus 15 m Baum 30 m Baum (Selbstähnlichkeit).
 * Fichte: ein Astquirl je Jahrestrieb. Astdicke: Pfeifenmodell (da-Vinci-Regel).
 */
export type Baumart = "buche" | "stieleiche" | "fichte" | "waldkiefer" | "birke";
export type Rng = () => number;

/** Wie BL.rng (mulberry32) */
export function wuerfel(seed: number): Rng {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const klemm = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const weich = (a: number, b: number, x: number) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export interface Wuchsform {
  /** Endhöhe in m */
  hoehe: number;
  art: "raum" | "quirl";
  /** Kronenhalbmesser im Freistand als Anteil der Höhe */
  breite: number;
  /** Hüllkurve: Höhe der größten Breite, Rundung nach oben und unten */
  yMax: number; pOben: number; pUnten: number;
  /** Bis zu diesem Wachstumsanteil führt ein Leittrieb, danach löst sich die Krone in Starkäste auf */
  leittrieb: number;
  zittern: number; auftrieb: number; traegheit: number;
  /** Beulen in der Krone (Eiche) */
  beulen: number;
  /** Äste unterhalb dieser Kronenbasis (Anteil der Höhe) sterben ab: Freistand, Waldrand, Wald */
  basis: [number, number, number];
  /** In der Jugend kegelförmig und bis zum Boden beastet, die Schirmkrone kommt erst später */
  jugendKegel?: true;
  /** So lange (Vielfaches der Baumhöhe bei der Geburt) trägt ein Trieb Blätter: Schattenbaumarten länger */
  laubdauer: number;
  /** Anziehungspunkte im letzten Wachstumsabschnitt */
  dichte: number;
  /** Glättung der Astverläufe */
  glatt: number;
  wurzel: "herz" | "pfahl" | "flach";
}

export const WUCHS: Record<Baumart, Wuchsform> = {
  buche: { hoehe: 38, art: "raum", breite: .3, yMax: .55, pOben: 2.3, pUnten: 1.7, leittrieb: .5, zittern: .16, auftrieb: .16, traegheit: .75, beulen: 0,
    basis: [.13, .26, .46], laubdauer: 2, dichte: 9000, glatt: 3, wurzel: "herz" },
  stieleiche: { hoehe: 35, art: "raum", breite: .37, yMax: .52, pOben: 1.9, pUnten: 1.7, leittrieb: .24, zittern: .5, auftrieb: .02, traegheit: .45, beulen: 9,
    basis: [.13, .24, .42], laubdauer: 1.75, dichte: 8000, glatt: 1, wurzel: "pfahl" },
  birke: { hoehe: 26, art: "raum", breite: .17, yMax: .45, pOben: 1.4, pUnten: 1.9, leittrieb: 1.1, zittern: .22, auftrieb: .3, traegheit: .7, beulen: 0,
    basis: [.13, .28, .48], laubdauer: 1.8, dichte: 6500, glatt: 2, wurzel: "herz" },
  waldkiefer: { hoehe: 30, art: "raum", breite: .17, yMax: .72, pOben: 1.9, pUnten: 1.5, leittrieb: .78, zittern: .34, auftrieb: .06, traegheit: .55, beulen: 6,
    basis: [.36, .5, .64], jugendKegel: true, laubdauer: 1.5, dichte: 5200, glatt: 1, wurzel: "pfahl" },
  fichte: { hoehe: 42, art: "quirl", breite: .115, yMax: .2, pOben: 1, pUnten: 1, leittrieb: 1.1, zittern: .02, auftrieb: 0, traegheit: 1, beulen: 0,
    basis: [.03, .16, .44], laubdauer: 2.6, dichte: 1, glatt: 0, wurzel: "flach" },
};

/** Kein Tod innerhalb des Baumlebens */
export const NIE = 99;

export interface Geruest {
  n: number;
  /** Ort in m, je drei Werte */
  ort: Float32Array;
  eltern: Int32Array;
  /** Wachstumsanteil, bei dem der Trieb diesen Knoten erreicht */
  geburt: Float32Array;
  tod: Float32Array;
  /** 1 = Schaft (Leittrieb) */
  schaft: Uint8Array;
  kinder: number[][];
}

/** Stufen (Wachstumsanteile), zu denen die Astdicken gespeichert sind; dazwischen wird überblendet */
export const STUFEN = 8;
export const STUFE_0 = .02;
export const stufe = (j: number) => STUFE_0 * Math.pow(1 / STUFE_0, j / (STUFEN - 1));

/** Schrittweite als Anteil der momentanen Höhe */
const SCHRITT = .022;
/** Höhe des Sprosses beim ersten Schritt in m */
const SPROSS = .012;

function huelle(f: Wuchsform, basis: number, y: number, yMax = f.yMax): number {
  if (y < basis || y > 1) return 0;
  const m = Math.max(yMax, basis + .1);
  const t = y < m ? (m - y) / (m - basis) : (y - m) / (1 - m), p = y < m ? f.pUnten : f.pOben;
  return Math.pow(Math.max(0, 1 - Math.pow(t, p)), 1 / p);
}

interface Roh { x: number[]; y: number[]; z: number[]; e: number[]; b: number[]; schaft: number[] }

function raumkolonie(f: Wuchsform, licht: number, r: Rng, menge: number): Roh {
  const x = [0], y = [0], z = [0], e = [-1], b = [0], dx = [0], dy = [1], dz = [0], schaft = [1], nk = [0];
  // Höhe, in der der Ast am Schaft ansetzt: Daran hängt, wie lange er noch Licht bekommt
  const ansatz = [0];
  const q = 1 + SCHRITT, s0 = SPROSS / f.hoehe, K = Math.ceil(Math.log(1 / s0) / Math.log(q));
  const breite = f.breite * [1, .84, .62][licht], basisA = f.basis[licht] * .8;
  // Im Wald bleibt der Leittrieb länger erhalten: Er muss über die Kronenbasis hinaus
  const leittrieb = Math.max(f.leittrieb, licht ? f.basis[licht] + .14 : 0);
  const beulen = Array.from({ length: f.beulen }, () => [r() * 6.283, basisA + r() * (1 - basisA), .16 + r() * .16] as const);
  let basisJetzt = basisA, breitBei = f.yMax;
  const halb = (yy: number, w: number) => {
    let h = huelle(f, basisJetzt, yy, breitBei) * breite;
    // Waldrand: zur offenen Seite hin breiter
    if (licht === 1) h *= 1 + .38 * Math.cos(w);
    if (beulen.length) {
      let m = .7;
      for (const [bw, by, bg] of beulen) m = Math.max(m, 1.16 - Math.hypot(Math.sin((w - bw) / 2) * .7, yy - by) / bg * .34);
      h *= m;
    }
    return h;
  };
  // Anziehungspunkte: Ort, nächster Knoten, Abstand², Verfall
  const ax: number[] = [], ay: number[] = [], az: number[] = [], nah: number[] = [], ab: number[] = [], bis: number[] = [];
  const weg = (i: number) => { for (const a of [ax, ay, az, nah, ab, bis]) { a[i] = a[a.length - 1]; a.pop(); } };
  let spitze = 0, offen = 0, jung = 0, sx = 0, sz = 0;
  const zug = new Map<number, [number, number, number]>();
  for (let k = 0; k <= K; k++) {
    const s = Math.min(1, s0 * Math.pow(q, k)), seg = s * (1 - 1 / q), reich = .24 * s, tot = 1.7 * seg, ab0 = x.length;
    const fuehrt = s < leittrieb;
    if (f.jugendKegel) { const a = weich(.08, .42, s); basisJetzt = .05 + (basisA - .05) * a; breitBei = .24 + (f.yMax - .24) * a; }
    if (fuehrt) {
      // Leittrieb: hält sich an die Achse und schwankt dabei leicht
      sx = sx * .9 + (r() - .5) * f.zittern * .5; sz = sz * .9 + (r() - .5) * f.zittern * .5;
      const vx = sx - x[spitze] / s * .6, vz = sz - z[spitze] / s * .6, l = Math.hypot(vx, 1, vz);
      x.push(x[spitze] + vx / l * seg); y.push(k ? y[spitze] + seg / l : s); z.push(z[spitze] + vz / l * seg);
      e.push(spitze); b.push(s); dx.push(vx / l); dy.push(1 / l); dz.push(vz / l); schaft.push(1); nk.push(0); nk[spitze]++;
      spitze = x.length - 1; ansatz.push(y[spitze]);
    }
    // Neue Punkte in der eben dazugekommenen Schale der Hülle
    offen += SCHRITT * f.dichte * menge * [1, 1.15, 1.7][licht] * Math.pow(s, .82);
    // Beschattete Äste wachsen nicht weiter, lange bevor sie absterben; an ihre Stelle treten höhere
    const licht0 = s > .01 ? basisBei(f, licht, Math.min(1, s * (licht === 2 ? 1.3 : 1.12))) : 0;
    while (b[jung] < s * .3 && jung < x.length - 1) jung++;
    for (; offen >= 1; offen--) {
      for (let versuch = 0; versuch < 40; versuch++) {
        const m = s * (1 + r() * .12), w = r() * 6.283, yy = basisJetzt + r() * (1 - basisJetzt), rad = Math.sqrt(r()) * breite * 1.4;
        if (rad > halb(yy, w)) continue;
        const innen = m / s * q; // liegt der Punkt schon in der Hülle des vorigen Schritts?
        if (yy * innen <= 1 && rad * innen < halb(yy * innen, w)) continue;
        const px = Math.cos(w) * rad * m, py = yy * m, pz = Math.sin(w) * rad * m;
        let best = -1, bd = reich * reich;
        for (let i = jung; i < x.length; i++) {
          if (ansatz[i] < licht0) continue;
          const d = (x[i] - px) ** 2 + (y[i] - py) ** 2 + (z[i] - pz) ** 2;
          if (d < bd) { bd = d; best = i; }
        }
        ax.push(px); ay.push(py); az.push(pz); nah.push(best); ab.push(bd); bis.push(s * 1.35);
        break;
      }
    }
    zug.clear();
    for (let i = ax.length - 1; i >= 0; i--) {
      if (bis[i] < s) { weg(i); continue; }
      const n = nah[i];
      if (n < 0 || (fuehrt && n === spitze)) continue;
      const d = Math.sqrt(ab[i]) || 1, v = zug.get(n) ?? zug.set(n, [0, 0, 0]).get(n)!;
      v[0] += (ax[i] - x[n]) / d; v[1] += (ay[i] - y[n]) / d; v[2] += (az[i] - z[n]) / d;
    }
    for (const [i, v] of zug) {
      if (nk[i] >= 3) continue;
      const l0 = Math.hypot(v[0], v[1], v[2]) || 1, tr = schaft[i] ? 0 : f.traegheit, z0 = f.zittern;
      let vx = v[0] / l0 + dx[i] * tr + (r() - .5) * z0, vy = v[1] / l0 + dy[i] * tr + f.auftrieb + (r() - .5) * z0, vz = v[2] / l0 + dz[i] * tr + (r() - .5) * z0;
      const l = Math.hypot(vx, vy, vz) || 1; vx /= l; vy /= l; vz /= l;
      const ny = y[i] + vy * seg;
      if (ny < s * .02) continue;
      x.push(x[i] + vx * seg); y.push(ny); z.push(z[i] + vz * seg);
      e.push(i); b.push(s); dx.push(vx); dy.push(vy); dz.push(vz); schaft.push(0); nk.push(0); nk[i]++; ansatz.push(ansatz[i]);
    }
    // Nur die neuen Knoten können näher liegen als der bisher nächste
    for (let i = ax.length - 1; i >= 0; i--) {
      let bd = nah[i] < 0 ? reich * reich : ab[i], best = nah[i];
      for (let n = ab0; n < x.length; n++) {
        if (ansatz[n] < licht0) continue;
        const d = (x[n] - ax[i]) ** 2 + (y[n] - ay[i]) ** 2 + (z[n] - az[i]) ** 2;
        if (d < bd) { bd = d; best = n; }
      }
      if (best >= 0 && bd < tot * tot) { weg(i); continue; }
      nah[i] = best; ab[i] = bd;
    }
  }
  return { x, y, z, e, b, schaft };
}

function quirle(f: Wuchsform, licht: number, r: Rng, menge: number): Roh {
  const x = [0], y = [0], z = [0], e = [-1], b = [0], schaft = [1], H = f.hoehe;
  const plus = (px: number, py: number, pz: number, el: number, g: number, s = 0) => { x.push(px); y.push(py); z.push(pz); e.push(el); b.push(g); schaft.push(s); return x.length - 1; };
  // Leittrieb in Jahrestrieben: jung kurze, später gut einen halben Meter lang
  let h = SPROSS / H, sp = plus(0, h, 0, 0, h, 1), w = r() * 6.283;
  const breit = f.breite * [1, .86, .66][licht], kegel = .3 * [1, .9, .75][licht];
  const quirl: [number, number][] = [];
  while (h < 1) {
    const trieb = klemm(h * .15, .0008, .0145) * (.85 + r() * .3), n = klemm(Math.round(trieb * H / .09), 1, 4); // auch der Leittrieb trägt Nadeln
    for (let i = 1; i <= n; i++) sp = plus(x[sp] + (r() - .5) * .0006, h + trieb * i / n, z[sp] + (r() - .5) * .0006, sp, Math.min(1, h + trieb * i / n), 1);
    h += trieb;
    if (h < .985) quirl.push([sp, h]);
  }
  // Die ersten Jahrestriebe messen nur Zentimeter. Von ihren vielen Quirlen setzt sich etwa alle 45 cm einer durch,
  // die anderen bleiben kurz: Sonst stünde die junge Fichte unten in einem dichten Busch.
  let stark = 0;
  for (const [ansatz, hy] of quirl) {
    const kurz = hy - stark < .45 / H; if (!kurz) stark = hy;
    const aeste = Math.round((4 + r() * 2.4) * Math.min(1, menge + .25)); w += 2.4;
    for (let a = 0; a < aeste; a++) {
      const wa = w + a / aeste * 6.283 + (r() - .5) * .5, lang = breit * (.75 + r() * .4) * (1 - .25 * hy), lMax = kurz ? Math.min(lang, hy * .6) : lang;
      const cx = Math.cos(wa), cz = Math.sin(wa), jung = 1 - weich(0, .3, hy), glieder = Math.max(4, Math.round(klemm(lMax * H * 2.3, 4, 11))) + Math.round(jung * 4);
      let vor = ansatz;
      // Der Ast wächst nach außen, solange die Spitze über ihm steigt (Kegel), und hängt später durch
      for (let i = 1; i <= glieder; i++) {
        // Die untersten Äste entstehen am Sämling: innen fein gegliedert, damit er schon als kleiner Baum dasteht
        const l = lMax * Math.pow(i / glieder, 1 + 1.6 * jung), g = hy + l / kegel * (1 + .9 * Math.pow(l / breit, 3));
        if (g > 1) break;
        const t = i / glieder, hang = lMax * (.34 * t - .95 * t * t + .5 * Math.pow(t, 4)) * (hy > .02 ? 1 : .4);
        vor = plus(x[ansatz] + cx * l + (r() - .5) * .018 * lMax, hy + hang + (r() - .5) * .009 * lMax, z[ansatz] + cz * l + (r() - .5) * .018 * lMax, vor, g);
        // Seitenzweige nach dem Muster des Astes: nach außen kürzer, leicht hängend
        if (i < 2 || i === glieder) continue;
        for (const seite of [-1, 1]) {
          const l2 = lMax * .4 * (1 - .55 * t) * (.7 + r() * .5), vx = cx * .62 - cz * seite * .78, vz = cz * .62 + cx * seite * .78;
          let v2 = vor;
          for (const u of [.5, 1]) {
            const g2 = g + l2 * u / kegel * .9;
            if (g2 > 1) break;
            v2 = plus(x[vor] + vx * l2 * u, y[vor] - l2 * u * u * .3, z[vor] + vz * l2 * u, v2, g2);
          }
        }
      }
    }
  }
  // Elternknoten stehen vor ihren Kindern, geordnet nach Geburt ist für die Dicken nicht nötig
  return { x, y, z, e, b, schaft };
}

/** Größte Kronenbasis bis zum Wachstumsanteil s, als Höhe (Anteil der Endhöhe) */
const basisBei = (f: Wuchsform, licht: number, s: number) => f.basis[licht] * weich(.02, .62, s) * s;

export function baueGeruest(art: Baumart, seed: number, licht: number, menge = 1): Geruest {
  const f = WUCHS[art], r = wuerfel(seed * 7919 + art.length * 31 + licht);
  const roh = f.art === "quirl" ? quirle(f, licht, r, menge) : raumkolonie(f, licht, r, menge);
  const n = roh.x.length, kinder: number[][] = Array.from({ length: n }, () => []);
  for (let i = 1; i < n; i++) kinder[roh.e[i]].push(i);
  const { x, y, z } = roh;
  for (let runde = 0; runde < f.glatt; runde++) for (let i = 1; i < n; i++) {
    const p = roh.e[i], k = kinder[i];
    if (!k.length || (roh.schaft[i] && y[i] < .01)) continue;
    const c = k.find(j => roh.schaft[j] === roh.schaft[i]) ?? k[0];
    x[i] += .4 * ((x[p] + x[c]) / 2 - x[i]); y[i] += .4 * ((y[p] + y[c]) / 2 - y[i]); z[i] += .4 * ((z[p] + z[c]) / 2 - z[i]);
  }
  // Tod: Zweige, die nicht mehr weiterwachsen, werden überholt und abgeworfen; unter der Kronenbasis stirbt alles
  const letzte = Float32Array.from(roh.b), tod = new Float32Array(n).fill(NIE);
  for (let i = n - 1; i > 0; i--) letzte[roh.e[i]] = Math.max(letzte[roh.e[i]], letzte[i]);
  for (let i = 1; i < n; i++) {
    const p = roh.e[i];
    if (roh.schaft[i]) continue;
    let t = f.art === "quirl" ? NIE : letzte[i] * 2.6;
    if (t > 1) t = NIE;
    if (roh.schaft[p]) {
      const streu = .85 + .3 * r();
      for (let s = Math.max(roh.b[i], .004); s < 1; s *= 1.02) if (basisBei(f, licht, s) * streu > y[p]) { t = Math.min(t, s); break; }
    }
    tod[i] = Math.min(t, tod[p]);
  }
  // Auf die Endhöhe der Art bringen (die Krone erreicht die Hülle nicht ganz)
  let oben = .5;
  for (let i = 0; i < n; i++) oben = Math.max(oben, y[i]);
  for (let i = 0; i < n; i++) y[i] /= oben;
  const ort = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { ort[i * 3] = x[i] * f.hoehe; ort[i * 3 + 1] = y[i] * f.hoehe; ort[i * 3 + 2] = z[i] * f.hoehe; }
  return { n, ort, eltern: Int32Array.from(roh.e), geburt: Float32Array.from(roh.b), tod, schaft: Uint8Array.from(roh.schaft), kinder };
}

const EXPONENT = 2.3;

/** Astdicken nach dem Pfeifenmodell, je Knoten STUFEN Werte als Anteil des Stammhalbmessers am Boden. */
export function dicken(g: Geruest): Float32Array {
  const aus = new Float32Array(g.n * STUFEN), summe = new Float64Array(g.n), holz = new Float64Array(g.n), hoch = new Float32Array(g.n);
  for (let j = 0; j < STUFEN; j++) {
    const s = stufe(j);
    summe.fill(0);
    let oben = 1e-3;
    for (let i = g.n - 1; i >= 0; i--) {
      if (g.geburt[i] > s) continue;
      if (g.tod[i] > s) {
        if (!summe[i]) summe[i] = 1;
        oben = Math.max(oben, g.ort[i * 3 + 1]);
        if (i) summe[g.eltern[i]] += summe[i];
      }
      // Holz schrumpft nicht: Auch nach dem Verlust von Ästen bleibt der Halbmesser
      holz[i] = Math.max(holz[i], summe[i]);
    }
    const stamm = Math.max(1, holz[0]);
    for (let i = 0; i < g.n; i++) {
      let d = Math.pow(Math.max(1, holz[i]) / stamm, 1.28 / EXPONENT);
      if (g.schaft[i]) d *= 1 - .3 * klemm(g.ort[i * 3 + 1] / oben, 0, 1);
      hoch[i] = d;
      aus[i * STUFEN + j] = d;
    }
    // Kein Ast ist dicker als das Stück, aus dem er kommt
    for (let i = 1; i < g.n; i++) aus[i * STUFEN + j] = Math.min(aus[i * STUFEN + j], aus[g.eltern[i] * STUFEN + j]);
  }
  return aus;
}

/** Höhe in m zu gleichmäßig (logarithmisch) verteilten Wachstumsanteilen; daraus liest `anteilFuer` rückwärts. */
export function hoehenTafel(g: Geruest, stellen = 160): { g: Float32Array; h: Float32Array } {
  const gs = new Float32Array(stellen), hs = new Float32Array(stellen), g0 = Math.max(1e-5, g.geburt[1]);
  let h = 0;
  for (let j = 0; j < stellen; j++) {
    const s = g0 * Math.pow(1 / g0, j / (stellen - 1));
    gs[j] = s;
    for (let i = 1; i < g.n; i++) {
      const p = g.eltern[i];
      if (g.geburt[p] > s || g.tod[i] <= s) continue;
      const t = klemm((s - g.geburt[p]) / Math.max(1e-7, g.geburt[i] - g.geburt[p]), 0, 1);
      h = Math.max(h, g.ort[p * 3 + 1] + (g.ort[i * 3 + 1] - g.ort[p * 3 + 1]) * t);
    }
    hs[j] = h;
  }
  return { g: gs, h: hs };
}

/** Wachstumsanteil, bei dem der Baum `hoehe` Meter hoch ist. */
export function anteilFuer(tafel: { g: Float32Array; h: Float32Array }, hoehe: number): number {
  const { g, h } = tafel, n = g.length;
  if (hoehe <= h[0]) return g[0] * Math.max(0, hoehe / h[0]);
  if (hoehe >= h[n - 1]) return 1;
  let a = 0, b = n - 1;
  while (b - a > 1) { const m = (a + b) >> 1; if (h[m] < hoehe) a = m; else b = m; }
  return g[a] + (g[b] - g[a]) * ((hoehe - h[a]) / Math.max(1e-9, h[b] - h[a]));
}

/**
 * Wurzeln in m (y negativ). Die Hauptwurzel wächst dem Spross voraus: Die Reichweite steigt schneller als die Höhe.
 * Sämlinge haben bei allen Arten eine Pfahlwurzel, die endgültige Form kommt mit dem Alter.
 */
export function baueWurzeln(art: Baumart, seed: number): Geruest {
  const f = WUCHS[art], r = wuerfel(seed * 131 + 17), roh: Roh = { x: [0], y: [0], z: [0], e: [-1], b: [0], schaft: [1] };
  const tief = f.wurzel === "pfahl" ? (art === "waldkiefer" ? 3.4 : 4) : f.wurzel === "herz" ? (art === "birke" ? 1.6 : 2) : .9;
  const weit = f.hoehe * f.breite * (f.wurzel === "flach" ? 1.9 : 1.15);
  const lang = Math.max(tief, weit), g = (l: number) => Math.pow(klemm(l / lang, 0, 1), 1.75);
  /** neigung: 0 = senkrecht nach unten, π/2 = waagerecht */
  const treib = (von: number, w: number, neigung: number, ziel: number, laenge: number, schon: number, stufeN: number) => {
    const n = Math.max(5, Math.round(klemm(laenge * 3.4, 5, 26)));
    // Jede Wurzel hat ihre eigene Tiefengrenze und biegt vorher ab, sonst endeten alle auf einer Linie
    const grenze = tief * (.55 + r() * .55);
    let vor = von, a = neigung, ww = w, l = 0;
    for (let i = 1; i <= n; i++) {
      // Glieder werden nach außen länger: am Stammfuß fein, damit auch der Sämling eine glatte Wurzel hat
      const l1 = laenge * Math.pow(i / n, 1.7), seg = l1 - l; l = l1;
      a += (ziel - a) * .12 + (r() - .5) * .3; if (stufeN) a += (1.5 - a) * .5 * klemm((-roh.y[vor] / grenze - .55) / .45, 0, 1); ww += (r() - .5) * .34;
      let ny = roh.y[vor] - Math.cos(a) * seg;
      if (ny < -tief * 1.1 || (stufeN > 1 && ny < -grenze)) break;
      if (ny > -.02 && schon + l > .15) { ny = -.02 - r() * .05; a = Math.min(a, 1.5); }
      roh.x.push(roh.x[vor] + Math.cos(ww) * Math.sin(a) * seg); roh.z.push(roh.z[vor] + Math.sin(ww) * Math.sin(a) * seg); roh.y.push(ny);
      roh.e.push(vor); roh.b.push(Math.max(g(schon + l), roh.b[vor] + 1e-6)); roh.schaft.push(0);
      vor = roh.x.length - 1;
      if (stufeN >= 3 || i >= n - 1 || roh.x.length > 7000) continue;
      if (r() < (stufeN === 0 ? .8 : .5)) {
        const rest = laenge * (1 - i / n) + laenge * .12;
        // Flachwurzler treiben Senker nach unten, die übrigen verzweigen sich zur Seite
        const senker = f.wurzel === "flach" && r() < .35;
        treib(vor, ww + (r() < .5 ? -1 : 1) * (.5 + r() * .7), senker ? .2 : klemm(a + (r() - .3) * .5, .2, 1.5), senker ? .05 : ziel, senker ? Math.min(.8, rest) : rest * (.4 + r() * .35), schon + l, stufeN + 1);
      }
    }
  };
  // Pfahlwurzel
  treib(0, r() * 6.283, .05, 0, tief * (f.wurzel === "pfahl" ? 1 : .55), 0, 1);
  const n = f.wurzel === "flach" ? 9 : f.wurzel === "herz" ? 8 : 6, w0 = r() * 6.283;
  for (let i = 0; i < n; i++) {
    const w = w0 + i / n * 6.283 + (r() - .5) * .4;
    if (f.wurzel === "flach") treib(0, w, 1.35, 1.52, weit * (.7 + r() * .4), .05, 0);
    else if (f.wurzel === "herz") { const a = .55 + r() * .85; treib(0, w, a, a + .12, (a > 1 ? weit : tief * 1.6) * (.75 + r() * .4), .05, 0); }
    else treib(0, w, 1.2, 1.46, weit * (.6 + r() * .4), .08, 0);
  }
  const m = roh.x.length, kinder: number[][] = Array.from({ length: m }, () => []);
  for (let i = 1; i < m; i++) kinder[roh.e[i]].push(i);
  const ort = new Float32Array(m * 3);
  for (let i = 0; i < m; i++) { ort[i * 3] = roh.x[i]; ort[i * 3 + 1] = roh.y[i]; ort[i * 3 + 2] = roh.z[i]; }
  return { n: m, ort, eltern: Int32Array.from(roh.e), geburt: Float32Array.from(roh.b), tod: new Float32Array(m).fill(NIE), schaft: Uint8Array.from(roh.schaft), kinder };
}

/** Lebt der Knoten beim Wachstumsanteil s? */
export const lebt = (g: Geruest, i: number, s: number) => g.geburt[i] <= s && g.tod[i] > s;
