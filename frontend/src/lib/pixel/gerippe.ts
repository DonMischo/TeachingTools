/**
 * Pixel-Studio: Gelenke. Eine gezeichnete Figur bekommt Gelenkpunkte, jeder Pixel gehört zum nächsten Glied,
 * und die Bewegungen drehen die Glieder um die Gelenke. Die Zeichnung selbst bleibt unverändert.
 *
 * Winkel: Richtung eines Glieds von seinem Gelenk aus, 0° = nach unten, 90° = nach rechts, 180° = nach oben.
 * Bewegungen geben Zielrichtungen an, so ist es egal, wie die Figur gezeichnet wurde.
 * »L« und »R« meinen links und rechts im Bild.
 */
import { scale2x, type Teil } from "./verformen";
import { ausschnitt } from "./werkzeuge";

export type Seite = "L" | "R";
export const GELENKE = [
  "kopf", "hals", "becken",
  "schulterL", "ellbogenL", "handL", "schulterR", "ellbogenR", "handR",
  "huefteL", "knieL", "fussL", "huefteR", "knieR", "fussR",
] as const;
export type GelenkId = (typeof GELENKE)[number];
export type Gelenke = Record<GelenkId, [number, number]>;

export const TEILE = [
  "rumpf", "kopf", "oberarmL", "unterarmL", "handL", "oberarmR", "unterarmR", "handR",
  "oberschenkelL", "unterschenkelL", "oberschenkelR", "unterschenkelR",
] as const;
export type TeilId = (typeof TEILE)[number];

/** Gelenk am Anfang, Ende, Eltern-Glied und Dicke (Anteil der Figurenhöhe) */
const BAU: Record<TeilId, { a: GelenkId; b: GelenkId | null; eltern: TeilId | null; dick: number }> = {
  rumpf: { a: "becken", b: "hals", eltern: null, dick: 0.13 },
  kopf: { a: "hals", b: "kopf", eltern: "rumpf", dick: 0.16 },
  oberarmL: { a: "schulterL", b: "ellbogenL", eltern: "rumpf", dick: 0.05 },
  unterarmL: { a: "ellbogenL", b: "handL", eltern: "oberarmL", dick: 0.05 },
  handL: { a: "handL", b: null, eltern: "unterarmL", dick: 0.05 },
  oberarmR: { a: "schulterR", b: "ellbogenR", eltern: "rumpf", dick: 0.05 },
  unterarmR: { a: "ellbogenR", b: "handR", eltern: "oberarmR", dick: 0.05 },
  handR: { a: "handR", b: null, eltern: "unterarmR", dick: 0.05 },
  oberschenkelL: { a: "huefteL", b: "knieL", eltern: null, dick: 0.07 },
  unterschenkelL: { a: "knieL", b: "fussL", eltern: "oberschenkelL", dick: 0.065 },
  oberschenkelR: { a: "huefteR", b: "knieR", eltern: null, dick: 0.07 },
  unterschenkelR: { a: "knieR", b: "fussR", eltern: "oberschenkelR", dick: 0.065 },
};

const arm = (s: Seite): TeilId[] => [`oberarm${s}`, `unterarm${s}`, `hand${s}`];
const bein = (s: Seite): TeilId[] => [`oberschenkel${s}`, `unterschenkel${s}`];
/** Gruppen zum Ausblenden und Anzeigen */
export const GLIEDER: { id: string; label: string; teile: TeilId[]; farbe: string }[] = [
  { id: "kopf", label: "Kopf", teile: ["kopf"], farbe: "#f59e0b" },
  { id: "rumpf", label: "Rumpf", teile: ["rumpf"], farbe: "#64748b" },
  { id: "armL", label: "Arm links", teile: arm("L"), farbe: "#ef4444" },
  { id: "armR", label: "Arm rechts", teile: arm("R"), farbe: "#3b82f6" },
  { id: "beinL", label: "Bein links", teile: bein("L"), farbe: "#d946ef" },
  { id: "beinR", label: "Bein rechts", teile: bein("R"), farbe: "#22c55e" },
];

export interface Gerippe {
  gelenke: Gelenke;
  /** von Hand zugeordnete Pixel: je Pixel 0 (automatisch) oder Teil-Nummer + 1, lauflängenkodiert */
  manuell: string;
  ansicht: "vorn" | "seite";
  /** Seitenansicht: die Figur schaut nach links */
  links: boolean;
  /** Seitenansicht: welcher Arm und welches Bein hinter dem Körper liegen */
  hinten: Seite;
  aus: TeilId[];
  /** Arm bzw. Bein der anderen Seite vom angegebenen übernehmen */
  arm?: Seite;
  bein?: Seite;
  /** das übernommene Glied eine Stufe dunkler */
  dunkel: boolean;
}

interface Kasten { x0: number; y0: number; x1: number; y1: number }
export function umfang(z: Uint8Array, w: number): Kasten | null {
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (let i = 0; i < z.length; i++) if (z[i]) {
    const x = i % w, y = (i - x) / w;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  return x1 < 0 ? null : { x0, y0, x1, y1 };
}

/** Anfangsstellung: eine stehende Figur von vorn, in den Umriss des Gezeichneten gelegt */
export function standardGelenke(z: Uint8Array, w: number, h: number): Gelenke {
  const k = umfang(z, w) ?? { x0: 0, y0: 0, x1: w - 1, y1: h - 1 };
  const b = k.x1 - k.x0 + 1, hh = k.y1 - k.y0 + 1;
  const p = (fx: number, fy: number): [number, number] => [Math.round(k.x0 + fx * (b - 1)), Math.round(k.y0 + fy * (hh - 1))];
  return {
    kopf: p(0.5, 0), hals: p(0.5, 0.3), becken: p(0.5, 0.62),
    schulterL: p(0.28, 0.36), ellbogenL: p(0.18, 0.48), handL: p(0.06, 0.6),
    schulterR: p(0.72, 0.36), ellbogenR: p(0.82, 0.48), handR: p(0.94, 0.6),
    huefteL: p(0.4, 0.66), knieL: p(0.38, 0.82), fussL: p(0.36, 1),
    huefteR: p(0.6, 0.66), knieR: p(0.62, 0.82), fussR: p(0.64, 1),
  };
}

export const neuesGerippe = (z: Uint8Array, w: number, h: number): Gerippe =>
  ({ gelenke: standardGelenke(z, w, h), manuell: "", ansicht: "vorn", links: false, hinten: "L", aus: [], dunkel: false });

/** gespeichertes Gerippe tolerant einlesen */
export function gerippeLesen(roh: unknown): Gerippe | undefined {
  const o = roh as Partial<Gerippe> | undefined;
  if (!o || typeof o !== "object" || !o.gelenke) return undefined;
  const gelenke = {} as Gelenke;
  for (const g of GELENKE) {
    const v = o.gelenke[g];
    if (!Array.isArray(v) || !v.every(n => Number.isFinite(n))) return undefined;
    gelenke[g] = [Math.round(v[0]), Math.round(v[1])];
  }
  const seite = (s: unknown) => (s === "L" || s === "R" ? s : undefined);
  return {
    gelenke, manuell: typeof o.manuell === "string" ? o.manuell : "", ansicht: o.ansicht === "seite" ? "seite" : "vorn", links: !!o.links,
    hinten: seite(o.hinten) ?? "L", aus: Array.isArray(o.aus) ? o.aus.filter(t => (TEILE as readonly string[]).includes(t)) : [],
    ...(seite(o.arm) ? { arm: seite(o.arm) } : {}), ...(seite(o.bein) ? { bein: seite(o.bein) } : {}), dunkel: !!o.dunkel,
  };
}

/** Anfang und Ende eines Glieds; die Hand reicht ein Stück über das Handgelenk hinaus */
function strecke(g: Gelenke, t: TeilId): [[number, number], [number, number]] {
  const { a, b } = BAU[t], von = g[a];
  if (b) return [von, g[b]];
  const vor = g[`ellbogen${t.slice(-1) as Seite}`];
  return [von, [von[0] + (von[0] - vor[0]) * 0.35, von[1] + (von[1] - vor[1]) * 0.35]];
}

const abstand = (x: number, y: number, [ax, ay]: [number, number], [bx, by]: [number, number]) => {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0;
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
};

/** je Pixel die Teil-Nummer + 1: von Hand gesetzt, sonst das Glied, dessen »Schlauch« (Strecke mit Dicke) am nächsten liegt */
export function zuordnen(z: Uint8Array, w: number, g: Gelenke, manuell?: Uint8Array): Uint8Array {
  const k = umfang(z, w), hoehe = k ? k.y1 - k.y0 + 1 : 1;
  // Kopf, Oberarme und Oberschenkel: hinter ihrem Ansatz (unter dem Hals, über Schulter und Hüfte) reichen sie nur halb so weit
  const glieder = TEILE.map(t => ({ s: strecke(g, t), r: Math.max(0.7, BAU[t].dick * hoehe), ansatz: t === "kopf" || t.startsWith("ober") }));
  const aus = new Uint8Array(z.length);
  for (let i = 0; i < z.length; i++) {
    if (!z[i]) continue;
    if (manuell?.[i]) { aus[i] = manuell[i]; continue; }
    const x = i % w, y = (i - x) / w;
    let best = 0, bd = Infinity;
    glieder.forEach(({ s, r, ansatz }, n) => {
      const [[ax, ay], [bx, by]] = s, hinter = ansatz && (x - ax) * (bx - ax) + (y - ay) * (by - ay) <= 0;
      const d = abstand(x, y, s[0], s[1]) - (hinter ? r / 2 : r);
      if (d < bd) { bd = d; best = n; }
    });
    aus[i] = best + 1;
  }
  return aus;
}

export interface Glied { bild: Uint8Array; a: [number, number]; b: [number, number] }
export type Puppe = Record<TeilId, Glied>;

/** Ellbogen, Handgelenke und Knie: hier bekommen beide Glieder eine runde Kappe, damit beim Beugen keine Lücke klafft */
const BEUGEN: TeilId[] = ["unterarmL", "handL", "unterarmR", "handR", "unterschenkelL", "unterschenkelR"];

function kappen(aus: Puppe, z: Uint8Array, w: number, h: number) {
  const roh = Object.fromEntries(BEUGEN.flatMap(t => [t, BAU[t].eltern!]).map(t => [t, aus[t].bild.slice()])) as Record<TeilId, Uint8Array>;
  const k = umfang(z, w), maass = k ? Math.max(k.x1 - k.x0, k.y1 - k.y0) + 1 : 1;
  for (const t of BEUGEN) {
    const eltern = BAU[t].eltern!, [gx, gy] = aus[t].a;
    // halbe Dicke an dieser Stelle: bis zum nächsten durchsichtigen Pixel
    let r = Math.max(1, BAU[t].dick * maass * 1.5);
    for (let y = Math.floor(gy - r); y <= gy + r; y++) for (let x = Math.floor(gx - r); x <= gx + r; x++)
      if (x < 0 || y < 0 || x >= w || y >= h || !z[y * w + x]) r = Math.min(r, Math.max(1, Math.hypot(x - gx, y - gy) - 0.25));
    for (let y = Math.max(0, Math.floor(gy - r)); y <= Math.min(h - 1, gy + r); y++) for (let x = Math.max(0, Math.floor(gx - r)); x <= Math.min(w - 1, gx + r); x++) {
      const i = y * w + x;
      if (Math.hypot(x - gx, y - gy) > r) continue;
      if (roh[eltern][i]) aus[t].bild[i] = roh[eltern][i];
      if (roh[t][i]) aus[eltern].bild[i] = roh[t][i];
    }
  }
}

/** die Figur in ihre Glieder zerlegen, mit Ausblenden und Übernehmen von der anderen Seite */
export function puppe(z: Uint8Array, w: number, h: number, r: Gerippe, manuell: Uint8Array | undefined, dunkler?: Uint8Array): Puppe {
  const teil = zuordnen(z, w, r.gelenke, manuell);
  const aus = {} as Puppe;
  TEILE.forEach((t, n) => {
    const [a, b] = strecke(r.gelenke, t);
    aus[t] = { bild: z.map((v, i) => (teil[i] === n + 1 ? v : 0)), a, b };
  });
  kappen(aus, z, w, h);
  for (const [quelle, teile] of [[r.arm, arm], [r.bein, bein]] as const) {
    if (!quelle) continue;
    const ziel: Seite = quelle === "L" ? "R" : "L", von = teile(quelle), nach = teile(ziel);
    const q0 = aus[von[0]].a, z0 = strecke(r.gelenke, nach[0])[0];
    // von vorn spiegelbildlich, von der Seite nur versetzt
    const sx = r.ansicht === "vorn" ? -1 : 1;
    const hin = ([x, y]: [number, number]): [number, number] => [z0[0] + (x - q0[0]) * sx, z0[1] + (y - q0[1])];
    von.forEach((t, i) => {
      const g = aus[t], bild = new Uint8Array(w * h);
      g.bild.forEach((v, k) => {
        if (!v) return;
        const [x, y] = hin([k % w, Math.floor(k / w)]).map(Math.round);
        if (x >= 0 && y >= 0 && x < w && y < h) bild[y * w + x] = r.dunkel && dunkler ? dunkler[v] : v;
      });
      aus[nach[i]] = { bild, a: hin(g.a), b: hin(g.b) };
    });
  }
  for (const t of r.aus) aus[t] = { ...aus[t], bild: new Uint8Array(w * h) };
  return aus;
}

export interface Pose {
  /** Zielrichtung je Glied; ohne Angabe folgt es seinem Eltern-Glied */
  richtung?: Partial<Record<TeilId, number>>;
  /** zusätzliche Drehung in Grad, im Uhrzeigersinn */
  dreh?: Partial<Record<TeilId, number>>;
  /** Verschiebung eines Glieds samt allem, was daran hängt */
  versatz?: Partial<Record<TeilId, [number, number]>>;
  /** ganze Figur drehen (um die Füße), im Uhrzeigersinn */
  wurzel?: number;
  /** unterstes Pixel auf die alte Bodenlinie setzen */
  boden?: boolean;
  /** waagrecht auf die alte Mitte setzen */
  mitte?: boolean;
}

const dreh = (x: number, y: number, grad: number): [number, number] => {
  const a = grad * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return [x * c - y * s, x * s + y * c];
};
const reihenfolge = (r: Gerippe): TeilId[] => {
  if (r.ansicht === "vorn") return ["oberschenkelL", "oberschenkelR", "unterschenkelL", "unterschenkelR", "rumpf", "kopf", ...arm("L"), ...arm("R")];
  const h = r.hinten, v: Seite = h === "L" ? "R" : "L";
  return [...arm(h), ...bein(h), ...bein(v), "rumpf", "kopf", ...arm(v)];
};

/** die Puppe in einer Stellung zeichnen */
export function stellen(p: Puppe, w: number, h: number, r: Gerippe, pose: Pose): Uint8Array {
  const winkel = {} as Record<TeilId, number>, gelenk = {} as Record<TeilId, [number, number]>;
  for (const t of TEILE) {
    const e = BAU[t].eltern, g = p[t], ziel = pose.richtung?.[t];
    const ruhe = Math.atan2(g.b[0] - g.a[0], g.b[1] - g.a[1]) * 180 / Math.PI;
    let a = ziel === undefined ? (e ? winkel[e] : 0) : ruhe - ziel;
    a += pose.dreh?.[t] ?? 0;
    winkel[t] = a;
    let pos: [number, number] = g.a;
    if (e) { const [dx, dy] = dreh(g.a[0] - p[e].a[0], g.a[1] - p[e].a[1], winkel[e]); pos = [gelenk[e][0] + dx, gelenk[e][1] + dy]; }
    const v = pose.versatz?.[t];
    gelenk[t] = v ? [pos[0] + v[0], pos[1] + v[1]] : pos;
  }
  const rand = Math.max(w, h), bw = w + 2 * rand, bh = h + 2 * rand, weit = new Uint8Array(bw * bh);
  const alle = new Uint8Array(w * h);
  for (const t of TEILE) p[t].bild.forEach((v, i) => { if (v) alle[i] = v; });
  const k = umfang(alle, w) ?? { x0: 0, y0: 0, x1: w - 1, y1: h - 1 };
  const fuss: [number, number] = [(k.x0 + k.x1) / 2, k.y1];
  // von unten nach oben; je Glied nur den Bereich, in dem es nach dem Drehen liegen kann
  for (const t of reihenfolge(r)) {
    const e = umfang(p[t].bild, w);
    if (!e) continue;
    // Ausschnitt des Glieds; gedreht aus einer 8-fach vergrößerten Vorlage abgetastet (RotSprite): saubere Kanten
    let tl: Teil = { teil: ausschnitt(p[t].bild, w, e.x0, e.y0, e.x1 - e.x0 + 1, e.y1 - e.y0 + 1), w: e.x1 - e.x0 + 1, h: e.y1 - e.y0 + 1 }, f = 1;
    if (Math.abs(winkel[t] % 90) > 0.5 && tl.w <= 128 && tl.h <= 128) { tl = scale2x(scale2x(scale2x(tl))); f = 8; }
    const ecken = [[e.x0, e.y0], [e.x1, e.y0], [e.x0, e.y1], [e.x1, e.y1]].map(([x, y]) => {
      const [dx, dy] = dreh(x - p[t].a[0], y - p[t].a[1], winkel[t]);
      let q: [number, number] = [gelenk[t][0] + dx, gelenk[t][1] + dy];
      if (pose.wurzel) { const [u, v] = dreh(q[0] - fuss[0], q[1] - fuss[1], pose.wurzel); q = [fuss[0] + u, fuss[1] + v]; }
      return q;
    });
    const xs = ecken.map(q => q[0] + rand), ys = ecken.map(q => q[1] + rand);
    for (let y = Math.max(0, Math.floor(Math.min(...ys)) - 1); y <= Math.min(bh - 1, Math.ceil(Math.max(...ys)) + 1); y++)
      for (let x = Math.max(0, Math.floor(Math.min(...xs)) - 1); x <= Math.min(bw - 1, Math.ceil(Math.max(...xs)) + 1); x++) {
        let qx = x - rand, qy = y - rand;
        if (pose.wurzel) { const [dx, dy] = dreh(qx - fuss[0], qy - fuss[1], -pose.wurzel); qx = fuss[0] + dx; qy = fuss[1] + dy; }
        const [dx, dy] = dreh(qx - gelenk[t][0], qy - gelenk[t][1], -winkel[t]);
        const u = Math.floor((p[t].a[0] + dx - e.x0 + 0.5) * f), v = Math.floor((p[t].a[1] + dy - e.y0 + 0.5) * f);
        if (u < 0 || v < 0 || u >= tl.w || v >= tl.h) continue;
        const farbe = tl.teil[v * tl.w + u];
        if (farbe) weit[y * bw + x] = farbe;
      }
  }
  const neu = umfang(weit, bw);
  let ox = rand, oy = rand;
  if (neu && pose.boden) oy = neu.y1 - k.y1;
  if (neu && pose.mitte) ox = Math.round((neu.x0 + neu.x1) / 2 - fuss[0]);
  const aus = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = x + ox, b = y + oy;
    if (a >= 0 && b >= 0 && a < bw && b < bh) aus[y * w + x] = weit[b * bw + a];
  }
  return aus;
}

export type Bewegung = "gehen" | "winken" | "nicken" | "knien" | "hinlegen";
export const BEWEGUNGEN_GELENK: { id: Bewegung; label: string; icon: string; bilder: number; dauer: number; schleife: boolean }[] = [
  { id: "gehen", label: "Gehen", icon: "🚶", bilder: 8, dauer: 100, schleife: true },
  { id: "winken", label: "Winken", icon: "👋", bilder: 6, dauer: 120, schleife: true },
  { id: "nicken", label: "Nicken", icon: "🙂", bilder: 6, dauer: 110, schleife: true },
  { id: "knien", label: "Hinknien", icon: "🧎", bilder: 5, dauer: 130, schleife: false },
  { id: "hinlegen", label: "Hinlegen", icon: "🛌", bilder: 6, dauer: 130, schleife: false },
];

/** Stellung Nr. k einer Bewegung. `hoehe` = Höhe der Figur in Pixeln, `winkArm` = welcher Arm winkt */
export function bewegungsPose(b: Bewegung, k: number, r: Gerippe, hoehe: number, winkArm: Seite = "R"): Pose {
  const n = BEWEGUNGEN_GELENK.find(x => x.id === b)!.bilder;
  const p = 2 * Math.PI * k / n, t = k / (n - 1), sanft = t * t * (3 - 2 * t);
  const seitlich = r.ansicht === "seite", vorn: Seite = r.hinten === "L" ? "R" : "L";
  // nach links schauend ist alles gespiegelt
  const m = seitlich && r.links ? -1 : 1;
  const richtung: Partial<Record<TeilId, number>> = {}, versatz: Partial<Record<TeilId, [number, number]>> = {};
  const sg = (s: Seite) => (s === "L" ? -1 : 1);
  switch (b) {
    case "gehen":
      for (const s of ["L", "R"] as const) {
        const phase = p + (s === vorn ? 0 : Math.PI);
        if (seitlich) {
          const schenkel = 26 * Math.sin(phase), knie = 45 * Math.max(0, Math.cos(phase)), a = -22 * Math.sin(phase);
          richtung[`oberschenkel${s}`] = m * schenkel;
          richtung[`unterschenkel${s}`] = m * (schenkel - knie);
          richtung[`oberarm${s}`] = m * a;
          richtung[`unterarm${s}`] = m * (a + 25);
        } else {
          // von vorn: die Beine heben sich abwechselnd, die Arme schwingen ein wenig
          versatz[`oberschenkel${s}`] = [0, -Math.round(hoehe * 0.04 * Math.max(0, Math.sin(phase)))];
          richtung[`oberarm${s}`] = sg(s) * (14 + 7 * Math.sin(phase));
          richtung[`unterarm${s}`] = sg(s) * (8 + 7 * Math.sin(phase));
        }
      }
      return seitlich ? { richtung, boden: true } : { richtung, versatz };
    case "winken": {
      const s = seitlich ? vorn : winkArm, x = seitlich ? m : sg(s);
      richtung[`oberarm${s}`] = x * 105;
      richtung[`unterarm${s}`] = x * (165 + 22 * Math.sin(p));
      return { richtung };
    }
    case "nicken": {
      const a = Math.max(0, Math.sin(p));
      return { versatz: { kopf: [0, Math.round(hoehe * 0.04 * a)] }, ...(seitlich ? { dreh: { kopf: m * 18 * a } } : {}) };
    }
    case "knien":
      for (const s of ["L", "R"] as const) {
        richtung[`oberschenkel${s}`] = seitlich ? m * (s === vorn ? 90 * sanft : 0) : sg(s) * 22 * sanft;
        richtung[`unterschenkel${s}`] = seitlich ? m * (s === vorn ? 0 : -90 * sanft) : -sg(s) * 85 * sanft;
      }
      return { richtung, boden: true };
    case "hinlegen":
      return { wurzel: -90 * sanft * m, boden: true, mitte: true };
  }
}
