/** Teilchen im Blattquerschnitt: Gase durch die Luftwege, Wasser und Zucker von Zelle zu Zelle. */
import type { Chloroplast, Gewebe, Palisade, Schwamm } from "./gewebe";
import type { EreignisArt, Umwelt } from "./modell";
import { brutto } from "./modell";
import type { Art } from "./symbole";
import { HINTEN_PHASE, LUFT_PHASE, SPALT_PHASE, Schwarm, ZELLE_PHASE, type Punkt, type Stufe } from "./teilchen";

/* ---- Luftkarte: Abstände vom Spalt durch die Lufträume ---- */
const G = 1.5, X0 = -145, Y0 = -48, NX = 194, NY = 80;
const RAND = 0.9;

export function luftFrei(g: Gewebe): (x: number, y: number) => boolean {
  const zellen = [...g.palisaden, ...g.schwamm, ...g.unten, ...g.oben].filter((z) => z.kasten.x1 > X0 - 5 && z.kasten.x0 < -X0 + 5);
  const { x: sx } = g.stoma, a = g.ader;
  return (x, y) => {
    // unter dem Blatt und im Spalt
    if (y > 60.5) return true;
    if (y > 43.5 && Math.abs(x - sx) < 13) return Math.abs(x - sx) < 1.2;
    if (y > 45.5 || y < -45.5) return false;
    if (Math.hypot(x - a.x, y - a.y) < a.r + RAND) return false;
    for (const z of zellen) {
      const k = z.kasten;
      if (x > k.x0 - 1 && x < k.x1 + 1 && y > k.y0 - 1 && y < k.y1 + 1 && z.sdf(x, y) < RAND) return false;
    }
    return true;
  };
}

interface Karte {
  frei: (x: number, y: number) => boolean;
  eltern: Int32Array; weite: Float64Array; luft: Uint8Array; platz: Uint8Array;
  wurzel: number;
}

const knotenX = (n: number) => X0 + (n % NX) * G, knotenY = (n: number) => Y0 + ((n / NX) | 0) * G;

function karte(g: Gewebe): Karte {
  const frei = luftFrei(g);
  const luft = new Uint8Array(NX * NY);
  for (let n = 0; n < luft.length; n++) luft[n] = frei(knotenX(n), knotenY(n)) ? 1 : 0;
  // Im Schnitt stoßen Schwammzellen aneinander und trennen die Luft; räumlich geht es dahinter weiter.
  const durch = Uint8Array.from(luft);
  for (let n = 0; n < luft.length; n++) {
    const x = knotenX(n), y = knotenY(n);
    if (!luft[n] && g.schwamm.some((z) => Math.abs(x - z.x) < 22 && Math.abs(y - z.y) < 22 && z.sdf(x, y) < RAND)) durch[n] = 1;
  }
  // Abstand zur nächsten Wand in Knoten, gedeckelt: Wege sollen die Mitte suchen
  const platz = Uint8Array.from(luft, (v) => (v ? 4 : 0));
  for (let r = 1; r < 4; r++) {
    for (let n = NX; n < luft.length - NX; n++) {
      if (platz[n] >= r && (platz[n - 1] < r || platz[n + 1] < r || platz[n - NX] < r || platz[n + NX] < r)) platz[n] = r;
    }
  }
  const eltern = new Int32Array(NX * NY).fill(-1), weite = new Float64Array(NX * NY).fill(Infinity);
  const wurzel = Math.round((43.5 - Y0) / G) * NX + Math.round((g.stoma.x - X0) / G);
  weite[wurzel] = 0;
  // Dijkstra mit Eimern: Kosten sind klein und ganzzahlig (Zehntel)
  const eimer: number[][] = [[wurzel]];
  for (let d = 0; d < eimer.length; d++) {
    for (const n of eimer[d] ?? []) {
      if (weite[n] !== d) continue;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const i = (n % NX) + di, j = ((n / NX) | 0) + dj;
        if (i < 0 || j < 0 || i >= NX || j >= NY) continue;
        const m = j * NX + i;
        // nicht schräg um eine Zellecke herum
        if (!durch[m] || (di && dj && (!durch[n + di] || !durch[n + dj * NX]))) continue;
        const neu = d + (di && dj ? 14 : 10) * (luft[m] ? 1 : 9) + (luft[m] ? (4 - platz[m]) * 5 : 0);
        if (neu >= weite[m]) continue;
        weite[m] = neu;
        eltern[m] = n;
        (eimer[neu] ??= []).push(m);
      }
    }
  }
  return { frei, eltern, weite, luft, platz, wurzel };
}

function streckeFrei(k: Karte, a: Punkt, b: Punkt): boolean {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.5);
  for (let i = 0; i <= n; i++) if (!k.frei(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n)) return false;
  return true;
}

/* ---- Ziele ---- */
interface Ziel {
  chl: readonly Chloroplast[]; mitte: { x: number; y: number };
  /** freie Luftknoten an der Zellwand */
  wand: number[];
}

interface Weg2 { punkte: Punkt[] }

export class GewebeStufe implements Stufe {
  readonly schwarm = new Schwarm(70, { co2: 20, o2: 20, wasser: 12, dampf: 9, zucker: 6, licht: 16 }, 11);
  private k: Karte | null = null;
  private pal: Ziel[] = [];
  private sch: Ziel[] = [];
  /** Von der Leitbündelscheide zu jeder Palisade, Zelle für Zelle. */
  private wasserwege: (Weg2 & { chl: readonly Chloroplast[] })[] = [];
  private photonen = 0;
  private takt = 0;

  constructor(
    private readonly g: Gewebe,
    private readonly blitz: (c: Chloroplast) => void,
    private readonly phloem: () => void,
  ) {}

  leeren(): void {
    this.schwarm.leeren();
    this.photonen = 0;
    this.takt = 0;
  }

  private bereite(): Karte {
    if (this.k) return this.k;
    const g = this.g, k = (this.k = karte(g));
    const ziel = (z: Palisade | Schwamm, mitte: { x: number; y: number }): Ziel | null => {
      const wand: number[] = [];
      const i0 = Math.max(0, Math.floor((z.kasten.x0 - 3 - X0) / G)), i1 = Math.min(NX - 1, Math.ceil((z.kasten.x1 + 3 - X0) / G));
      const j0 = Math.max(0, Math.floor((z.kasten.y0 - 3 - Y0) / G)), j1 = Math.min(NY - 1, Math.ceil((z.kasten.y1 + 3 - Y0) / G));
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const n = j * NX + i;
          if (k.luft[n] && k.weite[n] < Infinity && z.sdf(knotenX(n), knotenY(n)) < 2.6) wand.push(n);
        }
      }
      const chl = (g.jeZelle.get(z.id) ?? []).filter((c) => c.hell > 0.05);
      return wand.length && chl.length ? { chl, mitte, wand } : null;
    };
    const nah = (x: number) => Math.abs(x) < 115;
    for (const z of g.palisaden) {
      const e = nah(z.cx) && ziel(z, { x: z.cx, y: (z.oben + z.unten) / 2 });
      if (e) this.pal.push(e);
    }
    for (const z of g.schwamm) {
      const e = nah(z.x) && ziel(z, { x: z.x, y: z.y });
      if (e) this.sch.push(e);
    }
    this.wege();
    return k;
  }

  /** Netz der sich berührenden Zellen, Breitensuche vom Leitbündel aus. */
  private wege(): void {
    const g = this.g, a = g.ader;
    interface Knoten { x: number; y: number; sdf: (x: number, y: number) => number; x0: number; x1: number; y0: number; y1: number; pal?: Palisade; weg?: Punkt[] }
    const knoten: Knoten[] = [{
      x: a.x, y: a.y, sdf: (x, y) => Math.hypot(x - a.x, y - a.y) - a.r, x0: a.x - a.r, x1: a.x + a.r, y0: a.y - a.r, y1: a.y + a.r,
      weg: [{ x: a.x, y: a.y }],
    }];
    for (const z of g.schwamm) if (Math.abs(z.x) < 140) knoten.push({ x: z.x, y: z.y, sdf: z.sdf, ...z.kasten });
    for (const z of g.palisaden) if (Math.abs(z.cx) < 140) knoten.push({ x: z.cx, y: z.unten - 9, sdf: z.sdf, ...z.kasten, pal: z });
    const beruehrung = (p: Knoten, q: Knoten): Punkt | null => {
      const x0 = Math.max(p.x0, q.x0) - 1, x1 = Math.min(p.x1, q.x1) + 1;
      const y0 = Math.max(p.y0, q.y0) - 1, y1 = Math.min(p.y1, q.y1) + 1;
      for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) if (p.sdf(x, y) < 1.3 && q.sdf(x, y) < 1.3) return { x, y };
      return null;
    };
    const schlange = [knoten[0]];
    for (const p of schlange) {
      for (const q of knoten) {
        if (q.weg) continue;
        const b = beruehrung(p, q);
        if (!b) continue;
        q.weg = [...p.weg!, { ...b, phase: ZELLE_PHASE }, { x: q.x, y: q.y, phase: ZELLE_PHASE }];
        schlange.push(q);
      }
    }
    for (const q of knoten) {
      if (!q.weg || !q.pal || Math.abs(q.x) > 115) continue;
      const chl = (g.jeZelle.get(q.pal.id) ?? []).filter((c) => c.hell > 0.05);
      if (chl.length) this.wasserwege.push({ punkte: q.weg, chl });
    }
  }

  private ziel(): Ziel {
    const s = this.schwarm;
    return s.aus(s.rnd() < 0.7 || !this.sch.length ? this.pal : this.sch);
  }

  /** Von der Wand durch die Luft zum Spalt und nach unten hinaus; taumelnd, nie durch eine Wand. */
  private hinaus(k: Karte, n: number): Punkt[] {
    const s = this.schwarm;
    const roh: number[] = [];
    for (let m = n; m >= 0; m = k.eltern[m]) roh.push(m);
    const punkte: Punkt[] = [{ x: knotenX(n), y: knotenY(n) }];
    for (let i = 1; i < roh.length; i++) {
      const m = roh[i];
      const frei = k.luft[m] && k.luft[roh[i - 1]];
      const p: Punkt = { x: knotenX(m), y: knotenY(m), phase: frei ? LUFT_PHASE : HINTEN_PHASE };
      const j: Punkt = { ...p, x: p.x + s.zw(-2.6, 2.6), y: p.y + s.zw(-2.2, 2.2) };
      const letzter = punkte[punkte.length - 1];
      if (i % 2 === 0 && frei && k.platz[m] >= 2 && letzter.phase !== HINTEN_PHASE && streckeFrei(k, letzter, j) && i + 1 < roh.length &&
        streckeFrei(k, j, { x: knotenX(roh[i + 1]), y: knotenY(roh[i + 1]) })) punkte.push(j);
      else punkte.push(p);
    }
    const x = this.g.stoma.x;
    punkte.push({ x, y: 45, phase: LUFT_PHASE }, { x, y: 61, phase: SPALT_PHASE });
    const weit = (s.rnd() < 0.5 ? -1 : 1) * s.zw(14, 46);
    punkte.push(
      { x: x + weit * 0.25, y: s.zw(62, 65), phase: LUFT_PHASE },
      { x: x + weit, y: s.zw(63, 68), phase: LUFT_PHASE },
      { x: x + weit * 1.35, y: 74, phase: LUFT_PHASE },
    );
    return punkte;
  }

  /** Umgekehrt: Jedes Stück behält seine Art. */
  private herein(punkte: Punkt[]): Punkt[] {
    return punkte.map((p, i) => ({ ...p, phase: punkte[i + 1]?.phase ?? LUFT_PHASE })).reverse();
  }

  /** Gas zwischen Außenluft und Chloroplast (oder Zellmitte). */
  private gas(art: Art, rein: boolean, inDieMitte: boolean, warte: number): void {
    const k = this.bereite(), s = this.schwarm;
    const z = this.ziel();
    const n = s.aus(z.wand), wx = knotenX(n), wy = knotenY(n);
    const nah = [...z.chl].sort((a, b) => Math.hypot(a.x - wx, a.y - wy) - Math.hypot(b.x - wx, b.y - wy)).slice(0, 3);
    const c = s.aus(nah);
    const drin = inDieMitte ? z.mitte : { x: c.x, y: c.y };
    const aussen = this.hinaus(k, n);
    if (rein) {
      const p = this.herein(aussen);
      p[p.length - 1] = { ...p[p.length - 1], halt: 0.5 };
      p.push({ ...drin, phase: ZELLE_PHASE });
      s.neu(art, p, 34, { warte, fertig: inDieMitte ? undefined : () => this.blitz(c) });
    } else {
      aussen[0] = { ...aussen[0], phase: ZELLE_PHASE, halt: 0.4 };
      s.neu(art, [drin, ...aussen], 34, { warte });
    }
  }

  private wasser(warte: number): void {
    this.bereite();
    const s = this.schwarm, a = this.g.ader;
    if (!this.wasserwege.length) return;
    const w = s.aus(this.wasserwege), c = s.aus(w.chl), v = s.aus(a.xylem.slice(0, 4));
    s.neu("wasser", [{ x: v.x, y: v.y, halt: 0.3 }, ...w.punkte.slice(1), { x: c.x, y: c.y, phase: ZELLE_PHASE }], 30, { warte });
  }

  private zucker(rein: boolean, warte: number): void {
    this.bereite();
    const s = this.schwarm, a = this.g.ader;
    if (!this.wasserwege.length) return;
    const w = s.aus(this.wasserwege), c = s.aus(w.chl);
    const punkte: Punkt[] = [
      { x: a.x + s.zw(-8, 8), y: a.y + s.zw(7, 11) },
      ...w.punkte.slice(1).map((p): Punkt => ({ ...p, x: p.x + 0.8, y: p.y + 0.8 })),
      { x: c.x, y: c.y, phase: ZELLE_PHASE },
    ];
    if (rein) s.neu("zucker", punkte, 24, { warte });
    else s.neu("zucker", punkte.map((p): Punkt => ({ ...p, phase: ZELLE_PHASE })).reverse(), 24, { warte, fertig: this.phloem });
  }

  private dampf(): void {
    const k = this.bereite(), s = this.schwarm;
    const z = s.aus(s.rnd() < 0.3 || !this.sch.length ? this.pal : this.sch);
    s.neu("dampf", this.hinaus(k, s.aus(z.wand)), 28);
  }

  ereignis(e: EreignisArt, u: Umwelt): void {
    const zweimal = (f: (warte: number) => void) => { f(0); f(this.schwarm.zw(0.3, 0.7)); };
    const nachts = brutto(u) <= 0;
    switch (e) {
      case "co2Rein": zweimal((w) => this.gas("co2", true, false, w)); break;
      case "co2Raus": zweimal((w) => this.gas("co2", false, nachts, w)); break;
      case "o2Raus": zweimal((w) => this.gas("o2", false, false, w)); break;
      case "o2Rein": zweimal((w) => this.gas("o2", true, nachts, w)); break;
      case "wasserRein": this.wasser(0); break;
      case "dampfRaus": this.dampf(); break;
      case "zuckerRaus": for (let i = 0; i < 3; i++) this.zucker(false, i * 0.6); break;
      case "zuckerRein": for (let i = 0; i < 3; i++) this.zucker(true, i * 0.6); break;
    }
  }

  schritt(dt: number, u: Umwelt): void {
    this.bereite();
    const s = this.schwarm;
    this.takt += dt;
    this.photonen = Math.min(2, this.photonen + (dt * 9 * u.licht) / 2000);
    while (this.photonen >= 1) {
      this.photonen--;
      const z = s.aus(s.rnd() < 0.85 || !this.sch.length ? this.pal : this.sch);
      // die oberen fangen das meiste
      const oben = [...z.chl].sort((a, b) => a.y - b.y);
      const c = oben[Math.floor(s.rnd() * s.rnd() * oben.length)];
      const hoch = c.y + 72;
      s.neu("licht", [{ x: c.x - hoch * 0.44, y: -72 }, { x: c.x, y: c.y }], 55, { fertig: () => this.blitz(c) });
    }
    s.schritt(dt);
  }
}
