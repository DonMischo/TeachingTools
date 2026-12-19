/**
 * Echo und Doppler-Effekt: Schall, der wirklich Zeit braucht.
 *
 * Der Schall in der Luft (343 m/s) ist für einen Aufbau von zwei Metern viel zu schnell:
 * ein Echo käme nach zehn Millisekunden, und niemand sähe etwas. Wie bei der
 * Wechselspannung läuft deshalb auch der Schall hier in **Zeitlupe**, mit
 * c = 2 m/s. Alles andere ist echte Physik, nur eben gut 170-mal langsamer.
 *
 * Gerechnet wird nicht mit einer Formel für den Doppler-Effekt, sondern so, wie er
 * entsteht:
 *
 * - Eine **Schallquelle** sendet in gleichen Abständen einen Wellenberg aus. Jeder Berg ist ein Kreis,
 *   der sich um den Ort wächst, **an dem die Quelle in diesem Augenblick war** — und
 *   dessen Mittelpunkt danach stehen bleibt, auch wenn die Quelle weiterfährt.
 * - Ein **Ohr** meldet einen Berg in dem Augenblick, in dem der Kreis bei ihm ankommt:
 *   wenn c · (t − t_aus) gleich dem Abstand von seinem Ort zum Ort der Aussendung wird.
 *   Der Zeitabstand zweier Berge ist die empfangene Periode.
 * - Eine **Wand** wirft die Berge zurück, wie ein ebener Spiegel das Licht (Spiegelquelle:
 *   der Weg über die Wand ist so lang wie der gerade Weg von der gespiegelten Quelle).
 *   Eine Wand wirft auch Schatten: wo die Gerade zwischen Quelle und Ohr sie schneidet,
 *   kommt direkt nichts an.
 *
 * Daraus folgen von allein, und das prüfen die Tests gegen die Formeln:
 *
 *     f' = f · (c + v_B) / (c − v_Q)      Doppler: Quelle und Beobachter bewegen sich
 *     s = c · Δt / 2                      Echo: Abstand zur Wand aus der Verzögerung
 *     sin α = c / v                       Machscher Kegel, wenn die Quelle schneller ist als der Schall
 */
import type { Punkt } from "../typen";
import type { Aufbau, Teil } from "./modell";

/** Die Schallgeschwindigkeit in der Zeitlupe, in m/s. */
export const C_ZEITLUPE = 2;
/** Die echte Schallgeschwindigkeit in Luft, zum Vergleich. */
export const C_LUFT = 343;
/** Wie lange ein Wellenberg gezeichnet und verfolgt wird, in s. */
const REICHWEITE = 4.5;
const MAX_AUSSENDUNGEN = 160;
const SEGMENTE = 120;

export const istEchoteil = (art: string) => art === "schallquelle" || art === "schallwand" || art === "horcher";

interface Lage { pos: Punkt; winkel: number }

interface Wand { id: string; mitte: Punkt; n: Punkt; d: Punkt; halb: number }

interface Stand { g?: number; ta?: number; fertig?: boolean }

interface Aussendung {
  k: number;
  t: number;
  x: number; y: number;
  vx: number; vy: number;
  /** Die Frequenz, mit der diese Quelle zu der Zeit sendete, in Hz. */
  f: number;
  stand: Map<string, Stand>;
}

interface Quellzustand {
  phase: number;
  prev: Punkt | null;
  zaehler: number;
  aussendungen: Aussendung[];
  tempo: number;
}

export interface Ankunft {
  /** Wann der Berg ankam, in s. */
  t: number;
  k: number;
  quelle: string;
  art: "direkt" | "echo";
  wand?: string;
  /** Der Weg, den er hinter sich hat, in m. */
  weg: number;
  /** Wann er ausgesandt wurde. */
  taus: number;
  /** Die Frequenz der Quelle bei der Aussendung. */
  fSend: number;
  /** Quelle bzw. Beobachter bewegen sich auf die Verbindung zu (positiv) oder von ihr weg, in m/s. */
  vQ: number;
  vB: number;
  /** Der Abstand des Ohrs zur Wand in diesem Augenblick (nur bei Echo). */
  wandAbstand?: number;
}

export interface Empfang {
  quelle: string | null;
  /** Die gesendete Frequenz und die gehörte, in Hz (f aus dem Abstand der letzten zwei Berge). */
  fSend: number | null;
  f: number | null;
  /** Was der Doppler-Effekt für diese Geschwindigkeiten vorhersagt. */
  fTheorie: number | null;
  vQ: number;
  vB: number;
  /** Wie viele Berge direkt angekommen sind. */
  n: number;
  /** Echo: wie viele, die Frequenz, und die Verzögerung nach dem direkten Schall in s. */
  echoN: number;
  echoF: number | null;
  verzoegerung: number | null;
  /** Vom Aussenden bis zum Echo, in s. */
  laufzeit: number | null;
  /** Der Abstand des Ohrs zur Wand, die das Echo zurückwirft, in m. */
  wandAbstand: number | null;
  /** Wann zuletzt ein Berg ankam, und welcher Art. */
  letzte: { t: number; art: "direkt" | "echo" } | null;
  /** Die Simulationszeit, zu der dieser Stand gilt. */
  jetzt: number;
  /** Die Quelle war beim letzten Berg schneller als der Schall. */
  ueberschall: boolean;
}

export interface Ring {
  /** Die sichtbaren Bögen eines Wellenbergs, in Weltkoordinaten. */
  bogen: Punkt[][];
  echo: boolean;
  /** 0 = eben ausgesandt, 1 = verklungen. */
  alter: number;
}

interface Ohr {
  prev: Punkt | null;
  tempo: Punkt;
  direkt: Map<string, Ankunft[]>;
  echos: Ankunft[];
  /** Die Quelle, von der zuletzt ein direkter Berg kam. */
  zuletzt: string | null;
  n: number;
  echoN: number;
}

const skalar = (a: Punkt, b: Punkt) => a.x * b.x + a.y * b.y;
const abstand = (a: Punkt, b: Punkt) => Math.hypot(a.x - b.x, a.y - b.y);

/** Schneidet die Strecke p→q die Strecke a→b? */
function schneidet(p: Punkt, q: Punkt, a: Punkt, b: Punkt): boolean {
  const r = { x: q.x - p.x, y: q.y - p.y }, s = { x: b.x - a.x, y: b.y - a.y };
  const nenner = r.x * s.y - r.y * s.x;
  if (Math.abs(nenner) < 1e-12) return false;
  const u = ((a.x - p.x) * s.y - (a.y - p.y) * s.x) / nenner;
  const v = ((a.x - p.x) * r.y - (a.y - p.y) * r.x) / nenner;
  return u > 1e-9 && u < 1 - 1e-9 && v >= 0 && v <= 1;
}

export class Echos {
  private readonly quellen: Teil[];
  private readonly waende: Teil[];
  private readonly ohren: Teil[];
  private readonly qz = new Map<string, Quellzustand>();
  private readonly oz = new Map<string, Ohr>();
  private wand: Wand[] = [];
  private zeit = 0;

  constructor(aufbau: Aufbau) {
    this.quellen = aufbau.teile.filter(t => t.art === "schallquelle");
    this.waende = aufbau.teile.filter(t => t.art === "schallwand");
    this.ohren = aufbau.teile.filter(t => t.art === "horcher");
    for (const q of this.quellen) this.qz.set(q.id, { phase: 0.9999, prev: null, zaehler: 0, aussendungen: [], tempo: 0 });
    for (const o of this.ohren) this.oz.set(o.id, { prev: null, tempo: { x: 0, y: 0 }, direkt: new Map(), echos: [], zuletzt: null, n: 0, echoN: 0 });
  }

  get leer(): boolean { return this.quellen.length === 0 && this.ohren.length === 0; }

  private stelleWaende(lage: (id: string) => Lage, wert: (id: string, k: string) => number | undefined) {
    this.wand = this.waende.map(t => {
      const l = lage(t.id);
      const c = Math.cos(l.winkel), s = Math.sin(l.winkel);
      return {
        id: t.id, mitte: l.pos,
        // Die Wand liegt längs der örtlichen y-Achse; ihre Normale ist die x-Achse.
        n: { x: c, y: s }, d: { x: -s, y: c },
        halb: Math.max(0.05, wert(t.id, "laenge") ?? t.werte.laenge ?? 0.8) / 2,
      };
    });
  }

  private enden(w: Wand): [Punkt, Punkt] {
    return [
      { x: w.mitte.x - w.d.x * w.halb, y: w.mitte.y - w.d.y * w.halb },
      { x: w.mitte.x + w.d.x * w.halb, y: w.mitte.y + w.d.y * w.halb },
    ];
  }

  /** Verdeckt eine Wand die gerade Verbindung zweier Punkte? */
  private verdeckt(p: Punkt, q: Punkt): boolean {
    return this.wand.some(w => { const [a, b] = this.enden(w); return schneidet(p, q, a, b); });
  }

  /** Das Spiegelbild von p an der Wand. */
  private spiegel(p: Punkt, w: Wand): Punkt {
    const s = skalar({ x: p.x - w.mitte.x, y: p.y - w.mitte.y }, w.n);
    return { x: p.x - 2 * s * w.n.x, y: p.y - 2 * s * w.n.y };
  }

  /**
   * Der Weg eines Wellenbergs vom Ort e zum Ohr x: gerade (`via` = null) oder über eine Wand.
   * `null`, wenn es diesen Weg nicht gibt (verdeckt, falsche Seite, an der Wand vorbei).
   */
  private weg(e: Punkt, x: Punkt, via: Wand | null): number | null {
    if (!via) return this.verdeckt(e, x) ? null : abstand(e, x);
    const sE = skalar({ x: e.x - via.mitte.x, y: e.y - via.mitte.y }, via.n);
    const sX = skalar({ x: x.x - via.mitte.x, y: x.y - via.mitte.y }, via.n);
    if (sE * sX <= 1e-9) return null;
    const bild = this.spiegel(e, via);
    const [a, b] = this.enden(via);
    return schneidet(bild, x, a, b) ? abstand(bild, x) : null;
  }

  /** Ein Takt. */
  rechne(dt: number, lage: (id: string) => Lage, wert: (id: string, k: string) => number | undefined): void {
    const t0 = this.zeit, t1 = t0 + dt;
    this.zeit = t1;
    this.stelleWaende(lage, wert);

    // Die Quellen senden.
    for (const q of this.quellen) {
      const z = this.qz.get(q.id)!;
      const cur = lage(q.id).pos;
      const prev = z.prev ?? cur;
      const vx = (cur.x - prev.x) / dt, vy = (cur.y - prev.y) / dt;
      z.tempo = Math.hypot(vx, vy);
      z.prev = cur;
      const an = (wert(q.id, "an") ?? q.werte.an ?? 1) > 0.5;
      const knall = (wert(q.id, "modus") ?? q.werte.modus ?? 0) > 0.5;
      const periode = knall
        ? Math.max(0.2, wert(q.id, "pause") ?? q.werte.pause ?? 2)
        : 1 / Math.max(0.1, wert(q.id, "frequenz") ?? q.werte.frequenz ?? 3);
      if (an) {
        z.phase += dt / periode;
        while (z.phase >= 1) {
          z.phase -= 1;
          const vor = z.phase * periode;
          const u = Math.min(1, Math.max(0, 1 - vor / dt));
          z.aussendungen.push({
            k: z.zaehler++, t: t1 - vor,
            x: prev.x + (cur.x - prev.x) * u, y: prev.y + (cur.y - prev.y) * u,
            vx, vy, f: 1 / periode, stand: new Map(),
          });
        }
      }
      z.aussendungen = z.aussendungen.filter(e => t1 - e.t <= REICHWEITE).slice(-MAX_AUSSENDUNGEN);
    }

    // Die Ohren hören.
    for (const o of this.ohren) {
      const s = this.oz.get(o.id)!;
      const x1 = lage(o.id).pos;
      const x0 = s.prev ?? x1;
      s.tempo = { x: (x1.x - x0.x) / dt, y: (x1.y - x0.y) / dt };
      s.prev = x1;
      const neu: Ankunft[] = [];
      for (const q of this.quellen) {
        const z = this.qz.get(q.id)!;
        for (const e of z.aussendungen) {
          const ort = { x: e.x, y: e.y };
          for (const via of [null, ...this.wand]) {
            const schluessel = `${o.id}|${via?.id ?? "direkt"}`;
            let st = e.stand.get(schluessel);
            if (st?.fertig) continue;
            const L = this.weg(ort, x1, via);
            if (L === null) { if (st) st.g = undefined; continue; }
            const g1 = C_ZEITLUPE * (t1 - e.t) - L;
            if (!st) { st = {}; e.stand.set(schluessel, st); }
            let ta: number | null = null;
            if (st.g === undefined) {
              // Erste Auswertung dieses Wegs: kam der Berg gerade erst an, zählt er; ist er längst vorbei, war er nie zu hören.
              if (g1 >= 0) {
                if (g1 <= 2 * C_ZEITLUPE * dt) ta = Math.max(t0, Math.min(t1, e.t + L / C_ZEITLUPE));
                else st.fertig = true;
              } else st.g = g1;
            } else if (st.g < 0 && g1 >= 0) {
              ta = t0 + dt * Math.min(1, Math.max(0, -st.g / (g1 - st.g)));
            } else st.g = g1;
            if (ta === null) continue;
            st.fertig = true;
            st.ta = ta;
            // Die Richtung vom Ort der Aussendung zum Ohr: daran misst man, wer sich worauf zu bewegt.
            const bild = via ? this.spiegel(ort, via) : ort;
            const u = { x: x1.x - bild.x, y: x1.y - bild.y };
            const lu = Math.hypot(u.x, u.y) || 1;
            u.x /= lu; u.y /= lu;
            const ve = via
              ? this.spiegel({ x: e.x + e.vx, y: e.y + e.vy }, via)
              : { x: e.x + e.vx, y: e.y + e.vy };
            const vQ = (ve.x - bild.x) * u.x + (ve.y - bild.y) * u.y;
            const vB = -(s.tempo.x * u.x + s.tempo.y * u.y);
            neu.push({
              t: ta, k: e.k, quelle: q.id, art: via ? "echo" : "direkt", wand: via?.id, weg: L, taus: e.t, fSend: e.f, vQ, vB,
              wandAbstand: via ? Math.abs(skalar({ x: x1.x - via.mitte.x, y: x1.y - via.mitte.y }, via.n)) : undefined,
            });
          }
        }
      }
      neu.sort((a, b) => a.t - b.t);
      for (const a of neu) {
        if (a.art === "direkt") {
          const liste = s.direkt.get(a.quelle) ?? [];
          liste.push(a);
          if (liste.length > 6) liste.shift();
          s.direkt.set(a.quelle, liste);
          s.zuletzt = a.quelle;
          s.n++;
        } else {
          s.echos.push(a);
          if (s.echos.length > 6) s.echos.shift();
          s.echoN++;
        }
      }
    }
  }

  /** Was ein Ohr gehört hat. */
  empfang(id: string): Empfang | undefined {
    const s = this.oz.get(id);
    if (!s) return undefined;
    const liste = s.zuletzt ? s.direkt.get(s.zuletzt) ?? [] : [];
    const a = liste[liste.length - 1], b = liste[liste.length - 2];
    const dt = a && b ? a.t - b.t : 0;
    const c = C_ZEITLUPE;
    const ue = !!a && a.vQ >= c;
    const e = s.echos[s.echos.length - 1];
    const e2 = s.echos[s.echos.length - 2];
    let verz: number | null = null;
    if (e) {
      const d = this.direktZu(s, e);
      if (d !== undefined) verz = e.t - d;
    }
    const letzte = [a, e].filter(Boolean).sort((p, q) => q!.t - p!.t)[0];
    return {
      quelle: s.zuletzt,
      fSend: a?.fSend ?? null,
      f: dt > 1e-6 ? 1 / dt : null,
      fTheorie: a && !ue ? (a.fSend * (c + a.vB)) / (c - a.vQ) : null,
      vQ: a?.vQ ?? 0, vB: a?.vB ?? 0,
      n: s.n, echoN: s.echoN,
      echoF: e && e2 && e.t - e2.t > 1e-6 && e.wand === e2.wand ? 1 / (e.t - e2.t) : null,
      verzoegerung: verz,
      laufzeit: e ? e.t - e.taus : null,
      wandAbstand: e?.wandAbstand ?? null,
      letzte: letzte ? { t: letzte.t, art: letzte.art } : null,
      jetzt: this.zeit,
      ueberschall: ue,
    };
  }

  /** Wann der direkte Berg, der zu diesem Echo gehört, beim Ohr war. */
  private direktZu(s: Ohr, echo: Ankunft): number | undefined {
    return s.direkt.get(echo.quelle)?.find(x => x.k === echo.k)?.t;
  }

  /** Wie schnell die Quelle gerade ist, in m/s. */
  quelltempo(id: string): number { return this.qz.get(id)?.tempo ?? 0; }

  /** Die sichtbaren Wellenberge einer Quelle. */
  wellen(id: string): Ring[] {
    const z = this.qz.get(id);
    if (!z) return [];
    const ringe: Ring[] = [];
    for (const e of z.aussendungen) {
      const alter = this.zeit - e.t;
      if (alter <= 0 || alter > REICHWEITE) continue;
      const r = C_ZEITLUPE * alter;
      const ort = { x: e.x, y: e.y };
      const punkte = (mitte: Punkt, sichtbar: (p: Punkt) => boolean) => {
        const bogen: Punkt[][] = [];
        let lauf: Punkt[] = [];
        for (let i = 0; i <= SEGMENTE; i++) {
          const w = (2 * Math.PI * i) / SEGMENTE;
          const p = { x: mitte.x + r * Math.cos(w), y: mitte.y + r * Math.sin(w) };
          if (sichtbar(p)) lauf.push(p);
          else if (lauf.length) { bogen.push(lauf); lauf = []; }
        }
        if (lauf.length) bogen.push(lauf);
        return bogen;
      };
      ringe.push({ bogen: punkte(ort, p => !this.verdeckt(ort, p)), echo: false, alter: alter / REICHWEITE });
      for (const w of this.wand) {
        const sE = skalar({ x: e.x - w.mitte.x, y: e.y - w.mitte.y }, w.n);
        if (Math.abs(sE) < 1e-9) continue;
        const bild = this.spiegel(ort, w);
        const [a, b] = this.enden(w);
        const bogen = punkte(bild, p => schneidet(bild, p, a, b)
          && skalar({ x: p.x - w.mitte.x, y: p.y - w.mitte.y }, w.n) * sE > 0);
        if (bogen.length) ringe.push({ bogen, echo: true, alter: alter / REICHWEITE });
      }
    }
    return ringe;
  }
}
