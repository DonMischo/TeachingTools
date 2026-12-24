/** Bilder zu »Vor der Geburt«: die ersten Zellen, die Gebärmutter mit dem Kind (260 × 300) und die Zotte (260 × 180). */
import { klecks, kopie } from "../verdauung/malen";
import { band, flaeche, klemme, licht, Maler, setze, straehnen, T, zellen, Z } from "../auge/formen";
import type { Rampenname } from "../stil";
import type { PixelBild } from "../typen";
import { woelbung } from "./bildOrgane";
import { blutzellen, inGefaess, inZotte, MUTTER, teilchen, type Station, type Stoff } from "./wachsen";

// ---------------------------------------------------------------- die ersten Zellen (240 × 200)

/** Kugel mit Licht von oben links; true, wenn (x, y) sie trifft. */
function kugel(x: number, y: number, [mx, my, r]: number[], id: string, stoff: Rampenname, z: number): boolean {
  const dx = (x - mx) / r, dy = (y - my) / r, q = dx * dx + dy * dy;
  if (q > 1) return false;
  return setze(id, stoff, 0.12 + 0.86 * licht(dx, dy, Math.sqrt(1 - q)), z);
}

const ZELLEN: Record<number, number[][]> = {
  1: [[120, 100, 68]],
  2: [[88, 100, 42], [152, 100, 42]],
  4: [[94, 74, 36], [148, 78, 36], [90, 128, 36], [144, 130, 36]],
  8: [[98, 68, 27], [142, 66, 27], [76, 104, 27], [164, 98, 27], [96, 136, 27], [146, 134, 27], [118, 100, 29], [126, 62, 22]],
};

export function zeichneZellen(anzahl: 1 | 2 | 4 | 8): PixelBild {
  const zellenListe = ZELLEN[anzahl], id = anzahl === 1 ? "ovocytus" : "embryo";
  const m = new Maler(240, 200, 1, 0, 0);
  m.male((x, y) => {
    for (let i = zellenListe.length - 1; i >= 0; i--) {
      const [mx, my, r] = zellenListe[i];
      if (Math.hypot(x - mx, y - my) < r * 0.24) return kugel(x, y, [mx, my, r * 0.24], id, "kern", 5);
      if (kugel(x, y, zellenListe[i], id, "druese", 2 + i * 0.3)) return true;
    }
    // Eihülle: eine durchsichtige Schale um alle Zellen
    const d = Math.hypot(x - 120, y - 100);
    if (d > 94) return false;
    if (d > 82) return setze(id, "linse", 0.55 - 0.4 * ((x - 120) + (y - 100)) / 150 + 0.14 * straehnen(Math.atan2(y - 100, x - 120) * 90, d, 3, 14, 2), 1);
    zellen(x, y, 7);
    return setze(id, "glaskoerper", 0.08 + (Z.d1 < 1 ? 0.2 : 0), 0);
  });
  return m.fertig();
}

/** Die Blastozyste, halb in die Schleimhaut eingesunken. */
export function zeichneEinnistung(): PixelBild {
  const m = new Maler(240, 200, 1, 0, -24);
  const oben = (x: number) => 112 + 4 * Math.sin(x / 17) + 26 * Math.exp(-(((x - 120) / 48) ** 4));
  m.male((x, y) => {
    const d = Math.hypot(x - 120, y - 92);
    if (d < 58) {
      if (d > 48) {
        const w = Math.atan2(y - 92, x - 120), fuge = Math.abs((((w * 9) % 1) + 1) % 1 - 0.5) > 0.43;
        return setze("embryo", "druese", fuge ? 0.18 : 0.62 - 0.3 * ((x - 120) + (y - 92)) / 80, 3);
      }
      // innen die Zellen, aus denen das Kind wird: unten, zur Schleimhaut hin
      for (const k of [[104, 118, 13], [124, 124, 14], [140, 112, 12], [118, 108, 12], [96, 104, 9]]) if (kugel(x, y, k, "embryo", "kern", 4)) return true;
      return setze("embryo", "kammerwasser", 0.6 + (x - 120 + y - 92) / 160, 2);
    }
    if (y < oben(x)) return false;
    const tief = y - oben(x);
    if (tief < 9) return setze("endometrium", "bindehaut", Math.abs((x % 13) - 6.5) > 5.6 ? 0.2 : 0.86 - tief / 28, 4);
    const druese = Math.abs((((x + 5 * Math.sin(y / 8)) % 34) + 34) % 34 - 17) < 3.2;
    const ader = Math.abs((((x + 17 + 4 * Math.sin(y / 5)) % 68) + 68) % 68 - 34) < 3;
    if (ader) return setze("endometrium", "arterie", 0.55 + 0.2 * Math.sin(y / 3), 2);
    zellen(x, y, 8);
    return setze("endometrium", "bindehaut", druese ? 0.14 : 0.56 + (Z.d2 - Z.d1 < 1 ? -0.14 : 0.1 * (Z.h - 0.5)), 1);
  });
  return m.fertig();
}

// ---------------------------------------------------------------- das Kind

/** Ein Stück des Körpers: Kapsel von (x1, y1) mit Halbmesser r1 nach (x2, y2) mit r2. */
type Kapsel = [number, number, number, number, number, number];
/** Ebenen von vorn nach hinten; die Maße zählen in Scheitel-Steiß-Längen, das Kind blickt nach links. */
type Gestalt = Kapsel[][];

const kap = (...p: number[][]): Kapsel[] => p.slice(1).map((b, i) => [p[i][0], p[i][1], p[i][2], b[0], b[1], b[2]]);

/** Vier Wochen: gekrümmt wie ein kleiner Delfin, Arme und Beine als Knospen. */
const KEIMLING: Gestalt = [
  [...kap([0.1, -0.02, 0.08], [-0.05, 0.05, 0.05]), ...kap([0.11, 0.23, 0.075], [-0.03, 0.23, 0.048])],
  [...kap([-0.2, -0.27, 0.14], [0.05, -0.34, 0.19], [0.2, -0.15, 0.17], [0.23, 0.08, 0.16], [0.16, 0.27, 0.12], [-0.01, 0.39, 0.075], [-0.15, 0.36, 0.045], [-0.16, 0.27, 0.025])],
];

/** Ab acht Wochen: `kopf` ist der Halbmesser des Kopfes (früh groß), `glied` die Länge von Armen und Beinen. */
function kind(kopf: number, glied: number): Gestalt {
  const kx = -0.06, ky = -0.5 + kopf;
  const am = (p: number[], q: number[]) => [p[0] + (q[0] - p[0]) * glied, p[1] + (q[1] - p[1]) * glied, q[2]];
  const schulter = [0.02, ky + kopf * 0.95, 0.085], huefte = [0.1, 0.3, 0.135];
  const ellbogen = am(schulter, [-0.03, 0.15, 0.058]), hand = am(ellbogen, [-0.21, -0.07, 0.035]);
  const knie = am(huefte, [-0.27, -0.02, 0.085]), fuss = am(knie, [0.14, 0.3, 0.042]);
  const zeh = [fuss[0] - 0.11 * glied, fuss[1] + 0.03, 0.034];
  const gesicht = (x: number, y: number, r: number, x2 = x, y2 = y, r2 = r): Kapsel => [kx + x * kopf, ky + y * kopf, r * kopf, kx + x2 * kopf, ky + y2 * kopf, r2 * kopf];
  return [
    // naher Arm und nahes Bein
    [...kap(schulter, ellbogen, hand, am(hand, [-0.04, -0.045, 0.026]))],
    [...kap(huefte, knie, fuss, zeh)],
    // Kopf mit Nase, Lippen und Kinn, dann der Rumpf
    [gesicht(0, 0, 1), gesicht(-0.9, 0.12, 0.16, -1.06, 0.3, 0.1), gesicht(-0.6, 0.56, 0.24), gesicht(-0.45, 0.8, 0.2)],
    [...kap([0.04, ky + kopf * 0.8, 0.11], [0.13, 0.02, 0.17], [0.12, 0.2, 0.165], [0.06, 0.34, 0.13])],
    // das andere Bein und der andere Arm, dahinter
    [...kap(huefte, am(huefte, [-0.22, 0.18, 0.066]), am(knie, [0.14, 0.42, 0.04])), ...kap(schulter, am(schulter, [-0.14, 0.09, 0.05]), am(ellbogen, [-0.22, -0.14, 0.033]))],
  ];
}

function gestalt(woche: number): Gestalt {
  return woche === 4 ? KEIMLING : woche === 8 ? kind(0.25, 0.75) : woche === 12 ? kind(0.22, 0.88) : kind(0.18, 1);
}

/** Abstand zur Ebene (negativ = innen), mit weichen Übergängen zwischen den Kapseln. */
function abstand(ebene: Kapsel[], x: number, y: number) {
  let d = 9;
  for (const [ax, ay, ar, bx, by, br] of ebene) {
    const dx = bx - ax, dy = by - ay, t = klemme(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1e-9));
    const e = Math.hypot(x - ax - dx * t, y - ay - dy * t) - ar - (br - ar) * t;
    const h = klemme(0.5 + (d - e) / 0.14);
    d += (e - d) * h - 0.07 * h * (1 - h);
  }
  return d;
}

/** Wo das Kind im Bild liegt: Mitte, Länge in Bildpunkten, Drehung in Grad. */
type Lage = { x: number; y: number; lang: number; grad: number };

/** Ein Treffer-Test für das Kind, gleichmäßig in einem rosigen Ton modelliert. */
function figur(woche: number, { x: mx, y: my, lang, grad }: Lage) {
  const g = gestalt(woche), c = Math.cos((grad * Math.PI) / 180), s = Math.sin((grad * Math.PI) / 180);
  const id = woche <= 8 ? "embryo" : "fetus";
  const lokal = (px: number, py: number) => [((px - mx) * c + (py - my) * s) / lang, (-(px - mx) * s + (py - my) * c) / lang];
  const tiefe = (ebene: Kapsel[], px: number, py: number) => { const [u, v] = lokal(px, py); return abstand(ebene, u, v) * lang; };
  return {
    /** Bildpunkt eines Ortes am Kind */
    ort: (u: number, v: number): [number, number] => [mx + (u * c - v * s) * lang, my + (u * s + v * c) * lang],
    male(px: number, py: number): boolean {
      const k = g.findIndex(ebene => tiefe(ebene, px, py) < 0);
      if (k < 0) return false;
      const d = -tiefe(g[k], px, py);
      let nx = tiefe(g[k], px + 0.8, py) - tiefe(g[k], px - 0.8, py), ny = tiefe(g[k], px, py + 0.8) - tiefe(g[k], px, py - 0.8);
      const l = Math.hypot(nx, ny) || 1;
      const flach = 1 - klemme(d / (lang * 0.13));
      nx = (nx / l) * flach; ny = (ny / l) * flach;
      // was davor liegt, wirft einen weichen Schatten; an der Kante eine Linie
      const davor = Math.min(9, ...g.slice(0, k).map(e => tiefe(e, px, py)));
      const hinten = k >= g.length - 1 && g.length > 2 ? 0.12 : 0;
      const h = 0.32 + 0.56 * licht(nx, ny, Math.sqrt(klemme(1 - nx * nx - ny * ny))) - hinten - (davor < 1.2 ? 0.34 : davor < 4 ? 0.12 : 0) - (d < 0.9 ? 0.3 : 0);
      return setze(id, "bindehaut", h, 6);
    },
  };
}

// ---------------------------------------------------------------- Gebärmutter mit Kind (260 × 300)

/** Je Station: halbe Breite und halbe Höhe der Gebärmutter, Dicke der Wand, Fruchtblase [x, y, rx, ry], Kind. */
const RAUM: Record<number, { b: number; h: number; wand: number; blase: number[]; kind: Omit<Lage, "lang"> }> = {
  4: { b: 66, h: 84, wand: 22, blase: [150, 102, 20, 18], kind: { x: 150, y: 103, grad: -20 } },
  8: { b: 80, h: 100, wand: 22, blase: [138, 116, 48, 46], kind: { x: 132, y: 124, grad: -15 } },
  12: { b: 94, h: 112, wand: 19, blase: [130, 134, 74, 90], kind: { x: 118, y: 154, grad: -20 } },
  20: { b: 112, h: 124, wand: 16, blase: [130, 139, 95, 106], kind: { x: 118, y: 152, grad: 55 } },
  28: { b: 121, h: 130, wand: 13, blase: [130, 141, 108, 117], kind: { x: 118, y: 148, grad: 130 } },
  38: { b: 125, h: 133, wand: 11, blase: [130, 141, 114, 122], kind: { x: 120, y: 143, grad: 172 } },
};

/** Lage des Kindes im Bild: seine Länge folgt aus den Zentimetern und dem Maßstab der Station. */
const kindLage = (s: Station): Lage => ({ ...RAUM[s.woche].kind, lang: s.cm! * s.px! });

export function zeichneGebaermutter(s: Station): PixelBild {
  const r = RAUM[s.woche], frueh = s.woche === 4, mitte = 142;
  const ei = (b: number, h: number, unten: number) => flaeche(Array.from({ length: 24 }, (_, i) => {
    const w = (i / 24) * 2 * Math.PI, c = Math.cos(w), q = Math.sin(w);
    return [130 + b * c * (q > 0 ? 1 - unten * q * q : 1), mitte + h * q];
  }));
  const aussen = ei(r.b, r.h, 0.45);
  const innen = ei(r.b - r.wand, r.h - r.wand, 0.5);
  const unten = mitte + r.h - r.wand;
  const hals = flaeche([[108, unten - 2], [152, unten - 2], [150, mitte + r.h + 14], [142, mitte + r.h + 22], [118, mitte + r.h + 22], [110, mitte + r.h + 14]]);
  const [bx, by, rx, ry] = r.blase, fest = s.woche >= 12;
  const k = figur(s.woche, kindLage(s));
  // Mutterkuchen oben rechts an der Wand (bei 4 Wochen noch die Hülle mit Zotten ringsum)
  const platte = [-84, -66, -48, -30, -12, 6].map(g => (g * Math.PI) / 180);
  const dick = fest ? 8 + s.woche * 0.34 : 9;
  const kuchen = frueh ? null : band(platte.map((w, i) => {
    const d = i === 0 || i === platte.length - 1 ? dick * 0.35 : dick * 0.62;
    return [bx + (rx - d * 0.7) * Math.cos(w), by + (ry - d * 0.7) * Math.sin(w), d];
  }));
  const ansatz = [bx + (rx - dick * 1.3) * Math.cos(-0.7), by + (ry - dick * 1.3) * Math.sin(-0.7)];
  const bauch = frueh ? k.ort(0.02, 0.1) : k.ort(-0.02, 0.16);
  const bogen = [(bauch[0] + ansatz[0]) / 2 + (s.woche >= 20 ? 26 : 8), (bauch[1] + ansatz[1]) / 2 + (s.woche >= 20 ? 34 : 10)];
  const dicke = frueh ? 2.6 : Math.min(8, 2.6 + s.woche * 0.17);
  const schnur = band([[bauch[0], bauch[1], dicke], [bogen[0], bogen[1], dicke], [(bogen[0] + ansatz[0]) / 2 + 8, (bogen[1] + ansatz[1]) / 2 - 4, dicke], [ansatz[0], ansatz[1], dicke + 1]]);
  const m = new Maler(260, 300, 1, 0, 0);
  m.male((x, y) => {
    const q = Math.hypot((x - bx) / rx, (y - by) / ry), rand = (1 - q) * Math.min(rx, ry);
    if (k.male(x, y)) return true;
    if (schnur(x, y)) {
      // gedreht: eine Vene (rot, sauerstoffreich) und zwei Arterien (blau)
      const lauf = (((T.s / (dicke * 2.6) + T.v * 0.45) % 1) + 1) % 1;
      const stoff = lauf < 0.2 ? "arterie" : lauf > 0.34 && lauf < 0.48 ? "vene" : lauf > 0.6 && lauf < 0.74 ? "vene" : "sehne";
      return setze("funiculus-umbilicalis", stoff, 0.55 - 0.3 * T.v * (T.nx + T.ny > 0 ? 1 : -1) - 0.2 * T.v * T.v, 5);
    }
    if (kuchen && q < 1.04 && kuchen(x, y)) {
      zellen(x, y, 7);
      return setze("placenta", "milz", 0.55 - 0.1 * (Z.dx + Z.dy) / 2 + (Z.d2 - Z.d1 < 1.1 ? -0.32 : 0.1 * (Z.h - 0.5)), 4);
    }
    if (q <= 1) {
      if (frueh && q > 0.82) return setze("placenta", "milz", Math.sin(Math.atan2(y - by, x - bx) * 17) > 0.2 ? 0.72 : 0.34, 3);
      if (rand < (frueh ? 6 : 2.4)) return setze("amnion", "linse", 0.66 - 0.3 * ((x - bx) / rx + (y - by) / ry), 3);
      return setze("liquor-amnioticus", "liquor", 0.1 + 0.2 * klemme(1 - rand / 30) + 0.06 * straehnen(x + y, x - y, 5, 30, 3), 1);
    }
    // Muttermund: unten fest verschlossen
    if (Math.abs(x - 130) < 1.4 && y > unten - 1 && y < mitte + r.h + 21) return setze(y > mitte + r.h + 15 ? "ostium-uteri" : "cervix-uteri", "pupille", 0.75, 4);
    if (innen(x, y)) {
      // früh ist die Höhle nur ein Spalt in der dicken Schleimhaut
      if (T.rand > 20) return setze("uterus", "pupille", 0.7, 1);
      zellen(x, y, 6);
      return setze("endometrium", "bindehaut", 0.6 - 0.25 * woelbung(8) + (Z.d1 < 1.2 ? -0.25 : 0), 2);
    }
    const w = Math.atan2(y - mitte, x - 130), ab = Math.hypot(x - 130, (y - mitte) * 0.8);
    if (aussen(x, y)) return setze("uterus", "muskel", 0.55 - 0.45 * woelbung(9) + 0.42 * straehnen(w * 90, ab, 3.4, 22, 4), 3);
    if (hals(x, y)) return setze("cervix-uteri", "muskel", 0.55 - 0.45 * woelbung(9) + 0.42 * straehnen(y, x, 3, 12, 8), 3);
    return false;
  });
  // geschlossenes Auge, Ohr und beim Keimling das Herz
  if (!frueh) {
    const kopf = s.woche === 8 ? 0.25 : s.woche === 12 ? 0.22 : 0.18, ky = -0.5 + kopf;
    const am = (u: number, v: number) => k.ort(-0.06 + u * kopf, ky + v * kopf);
    m.linie([am(-0.72, -0.02), am(-0.54, 0.08), am(-0.36, 0.03)], id(s), "bindehaut", 0.02, { auf: [id(s)] });
    if (s.woche >= 12) m.linie([am(0.14, 0.02), am(0.3, 0.14), am(0.22, 0.34), am(0.08, 0.28)], id(s), "bindehaut", 0.2, { auf: [id(s)] });
    if (s.woche >= 12) m.linie([am(-0.92, 0.5), am(-0.7, 0.52)], id(s), "bindehaut", 0.05, { auf: [id(s)] });
  }
  return m.fertig();
}
const id = (s: Station) => (s.woche <= 8 ? "embryo" : "fetus");

/** Der Keimling mit vier Wochen, stark vergrößert: Herz, Auge und die Knospen sind zu sehen. */
export function zeichneKeimling(): PixelBild {
  const k = figur(4, { x: 105, y: 102, lang: 170, grad: -12 });
  const herz = k.ort(-0.05, -0.08), auge = k.ort(-0.09, -0.35);
  const m = new Maler(200, 200, 1, 0, 0);
  m.male((x, y) => {
    if (kugel(x, y, [herz[0], herz[1], 14], "embryo", "herz", 7)) return true;
    if (kugel(x, y, [auge[0], auge[1], 5], "embryo", "kern", 7)) return true;
    return k.male(x, y);
  });
  return m.fertig();
}

// ---------------------------------------------------------------- die Zotte (260 × 180)

function zeichneZotte(): PixelBild {
  const platte = flaeche([[-10, 166], [70, 162], [130, 160], [200, 163], [270, 167], [270, 200], [-10, 200]]);
  const decke = flaeche([[-10, -10], [270, -10], [270, 16], [232, 12], [220, 4], [208, 12], [130, 16], [52, 12], [40, 4], [28, 12], [-10, 16]]);
  const m = new Maler(260, 180, 1, 0, 0);
  m.male((x, y) => {
    const innenZ = inZotte(x, y);
    const randZ = innenZ ? T.rand : 0, seite = innenZ ? T.v * (T.nx + T.ny > 0 ? 1 : -1) : 0;
    if (inGefaess(x, y)) {
      // links kommt sauerstoffarmes Blut, rechts fließt sauerstoffreiches ab
      const reich = x > 130 + 3 * Math.sin(y * 1.9 + x);
      if (T.rand < 1.6) return setze("vas-capillare", reich ? "arterie" : "vene", 0.62, 5);
      return setze("vas-capillare", reich ? "arterie" : "vene", 0.14, 5);
    }
    if (platte(x, y)) return setze("placenta", "sehne", 0.62 - 0.3 * woelbung(5) + 0.25 * straehnen(x, y, 3.4, 22, 6), 2);
    if (innenZ) {
      if (randZ < 6.5) {
        const kern = (((x * 0.55 + y * 0.8) % 14) + 14) % 14 < 3.4 && randZ > 1.6 && randZ < 4.6;
        return setze("villus-chorialis", kern ? "kern" : "bindehaut", kern ? 0.35 : 0.72 - 0.22 * seite, 4);
      }
      zellen(x, y, 8);
      return setze("villus-chorialis", "thymus", 0.55 - 0.18 * seite + (Z.d1 < 1.2 ? -0.3 : Z.d2 - Z.d1 < 0.8 ? 0.16 : 0), 3);
    }
    if (decke(x, y)) {
      zellen(x, y, 8);
      return setze("endometrium", "bindehaut", 0.6 - 0.35 * woelbung(5) + (Z.d1 < 1.2 ? -0.3 : 0), 3);
    }
    return setze("placenta", "herz", 0.08 + 0.12 * straehnen(x + 0.4 * y, y, 6, 26, 9), 0);
  });
  // Mündungen der Gefäße der Mutter
  for (const [p, stoff] of [[MUTTER.slice(0, 2), "arterie"], [MUTTER.slice(-2), "vene"]] as const) {
    for (let d = -6; d <= 6; d++) m.linie([[p[0][0] + d, 0], [p[0][0] + d, 16]], "placenta", stoff, Math.abs(d) > 4 ? 0.1 : 0.62 - d * 0.04);
  }
  return m.fertig();
}

const FORM: Record<Stoff, [Rampenname, "kreuz" | "sechseck" | "quadrat" | "raute" | "dreieck", number]> = {
  o2: ["hornhaut", "kreuz", 3.2], naehr: ["gelberfleck", "sechseck", 3.2], co2: ["lederhaut", "quadrat", 2.8],
  harnstoff: ["lymphe", "raute", 3], alkohol: ["pfortader", "dreieck", 3.6],
};

/** Ein Zeichen für die Legende. */
export function zeichen(art: Stoff): PixelBild {
  const b: PixelBild = { breite: 11, hoehe: 11, ids: new Uint16Array(121), teile: [], farben: new Uint8ClampedArray(484) };
  klecks(b, 5, 5, FORM[art][2], FORM[art][0], FORM[art][1]);
  return b;
}

let zotte: PixelBild | undefined;
export function zottenBild(takt: number, alkohol: boolean): PixelBild {
  const b = kopie((zotte ??= zeichneZotte()));
  for (const z of blutzellen(takt)) klecks(b, z.x, z.y, z.seite === "mutter" ? 4.2 : 2.8, z.seite === "mutter" ? "muskel" : "ziliar");
  for (const t of teilchen(takt, alkohol)) klecks(b, t.x, t.y, FORM[t.art][2], FORM[t.art][0], FORM[t.art][1]);
  return b;
}
