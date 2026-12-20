"use client";
/**
 * Die Bühne: zeichnet den Aufbau mit PixiJS (WebGL).
 *
 * Sie kennt keinen Zustand außer dem, was ihr je Bild übergeben wird — dem
 * Aufbau, der Lage der Teile (aus dem Aufbau oder aus der Welt) und dem, was
 * gerade ausgewählt ist. Rechnen, Treffen und Bauen geschehen woanders; so
 * lässt sich das alles ohne Grafikkarte prüfen, und die Bühne bleibt dumm.
 *
 * Gezeichnet wird in Bildpunkten, umgerechnet über `zumBild` — Meter treffen
 * nirgends sonst auf Pixel.
 */
import type { Application, Container, Graphics, Text } from "pixi.js";
import { verbinderEnden, verbinderWeg, zumBild, type Lage } from "@/lib/physik/kern/bearbeiten";
import { weltpunkt, type Aufbau, type Teil, type Verbinder } from "@/lib/physik/kern/modell";
import { istElektrisch, linsenDicke, oberflaeche, pole, teilMasse, teilTyp, type Form } from "@/lib/physik/kern/teile";
import { formatiere } from "@/lib/physik/einheiten";
import { osziSpuren, TEILUNGEN, TEILUNGEN_HOCH, type OsziBild } from "@/lib/physik/kern/oszi";
import type { Empfang, Ring } from "@/lib/physik/kern/echo";
import type { CarnotBild } from "@/lib/physik/kern/carnot";
import { zeichneCarnot } from "./carnotBild";
import { kapazitaet, type KondensatorBild } from "@/lib/physik/kern/kondensator";
import { STAB_STOFFE, TUCH_STOFFE } from "@/lib/physik/kern/reibung";
import { GLAESER, glasEcken, istGlas, wellenlaengeFarbe } from "@/lib/physik/kern/prisma";
import type { Feldlinie, Grenzen } from "@/lib/physik/kern/feldlinien";
import { feststoff } from "@/lib/physik/material";
import type { Blick, Punkt } from "@/lib/physik/typen";

export interface Auswahl { art: "teil" | "verbinder"; id: string }

export interface WannenBild {
  nx: number; ny: number; breite: number; hoehe: number;
  u: Float32Array; intensitaet: Float32Array; wand: Uint8Array; c: Float32Array;
  quellen: [number, number][];
}

export interface Bild {
  aufbau: Aufbau;
  lage: Lage;
  blick: Blick;
  auswahl: Auswahl | null;
  schwebt: Auswahl | null;
  /** Was gerade gesetzt wird: ein Seil, das man aufzieht, oder ein Teil am Zeiger. */
  vorschau:
    | { art: "spannen"; verbinder: "seil" | "feder" | "kabel"; von: Punkt; ueber: Punkt[]; bis: Punkt }
    | { art: "teil"; teil: Teil }
    | null;
  /** Verbinder, die im Versuch gelöst wurden oder gebrochen sind — sie fehlen. */
  geloest: Set<string>;
  /** Im Versuch die freie Länge eines Seils — bei einer Winde ändert sie sich. */
  seillaenge?: (id: string) => number | undefined;
  /** Der Ablaufpunkt einer Winde: dort verlässt das Seil die Trommel. */
  seilAblauf?: (id: string) => Punkt | undefined;
  /** Im Versuch die Bahn eines Seils über Rollen — sie liegt, wie der Löser sie hält. */
  seilBahn?: (id: string) => Punkt[] | undefined;
  /** Der Strom durch ein Bauteil in Ampere (für die Ladungsblitze im Kabel, nur 3D). */
  stromstaerke?: (teil: string) => number;
  /** Ein Bedienwert im Versuch, etwa die Stellung eines Schalters (nur 3D). */
  teilWert?: (teil: string, schluessel: string) => number | undefined;
  /** Wie hell ein Lämpchen brennt: 0 aus, 1 bei Nennleistung. */
  leuchten?: (id: string) => number;
  /** Elektrostatik: die Ladung eines Teils in nC und der Ausschlag eines Elektroskop-Blättchens in rad. */
  ladung?: (id: string) => number | undefined;
  ausschlag?: (id: string) => number | undefined;
  /** Die Schallleistung, die ein Teil gerade abgibt, in Watt — daraus werden die Wellenringe. */
  schall?: (id: string) => number | undefined;
  /** Gas im Zylinder: Kolbenhöhe über dem Boden in m und Temperatur in K. */
  gas?: (id: string) => { h: number; temperatur: number; fluessig?: number } | undefined;
  /** Wellenseil: Auslenkung je Punkt, Hüllkurve und Zahl der Knoten. */
  seil?: (id: string) => { y: Float64Array; huelle: Float64Array; knoten: number } | undefined;
  /** Oszilloskop: das Bild (beide Kanäle) und die Zahlen dazu. */
  oszi?: (id: string) => OsziBild | undefined;
  /** Echo und Doppler: die Wellenberge einer Sirene und was ein Ohr gehört hat. */
  schallwellen?: (id: string) => Ring[];
  empfang?: (id: string) => Empfang | undefined;
  /** Carnot-Maschine: Zustand und Bahn im p-V-Diagramm. */
  carnot?: (id: string) => CarnotBild | undefined;
  /** Kondensator: Ladung, Spannung, Feldstärke — das Bild zeigt Feldlinien und Vorzeichen. */
  kondensator?: (id: string) => KondensatorBild | undefined;
  /** Die elektrischen Feldlinien der geladenen Kugeln im sichtbaren Ausschnitt — nur gesetzt, wenn das Feldlinienbild an ist. */
  feldlinien?: (grenzen: Grenzen) => Feldlinie[];
  /** Funken der letzten Zehntelsekunden zwischen Kugeln. */
  funken?: () => { von: Punkt; nach: Punkt; alter: number }[];
  /** Wellenwanne: das Feld der Auslenkung (von oben gesehen), die Intensität, die Wände und die Erreger. */
  wanne?: (id: string) => WannenBild | undefined;
  /** Wie weit ein Teil über der Umgebung liegt, in Kelvin. */
  uebertemperatur?: (id: string) => number;
  /** Was ein Messgerät gerade anzeigt, als Text (nur im Versuch). */
  ablesung?: (id: string) => string | undefined;
  /** Die Strahlbahnen des Augenblicks. */
  strahlen?: () => { von: Punkt; nach: Punkt; leistung: number; lambda?: number }[];
  /** Das Magnetfeld an einem Weltpunkt in Tesla — nur gesetzt, wenn das Feldbild an ist. */
  feld?: (p: Punkt) => Punkt;
  /** Welche Tafel: die dunkle Werkbank oder die helle Seite im Schulbuch. */
  tafel?: Tafel;
  /** Die Anschlüsse, an denen ein Verbinder einrastet — beim Ziehen sichtbar. */
  anschluesse?: Punkt[];
  /** Schaltplan statt Werkbank: nur Elektrisches, als Schaltzeichen. */
  schaltplan?: boolean;
}

export type Tafel = "werkbank" | "schulbuch";

/**
 * Zwei Tafeln, dieselben Striche.
 *
 * Die Werkbank ist zum Bauen: dunkel, plastisch, Licht von oben links. Das
 * Schulbuch ist zum Zeigen — helles Papier, dünne dunkle Konturen, keine
 * Schatten. Beides zeichnet derselbe Code; was sich unterscheidet, steht hier
 * und in den paar Stellen, die `buchseite` abfragen.
 */
const PALETTEN = {
  werkbank: {
    wand: 0x1c2535,
    loch: 0x0d131d,
    lochRand: 0x2b3648,
    boden: 0x3a3f4a,
    bodenKante: 0x8b93a3,
    auswahl: 0x38bdf8,
    schweben: 0xf8fafc,
    schatten: 0x000000,
    seil: 0xd6b98c,
    kabel: 0xb91c1c,
    klemme: 0xd4a017,
    glut: 0xfde68a,
    feder: 0xcbd5e1,
    stahl: 0xa8b3c2,
    vorschau: 0x4ade80,
    strich: 0xe2e8f0,
    schrift: 0xcbd5e1,
  },
  schulbuch: {
    wand: 0xfaf7f0,
    loch: 0xd8d0be,
    lochRand: 0xbdb3a0,
    boden: 0xebe5d8,
    bodenKante: 0x7a7060,
    auswahl: 0x1d4ed8,
    schweben: 0x0f172a,
    schatten: 0x8a8070,
    seil: 0x8a6d3b,
    kabel: 0xb91c1c,
    klemme: 0xb45309,
    glut: 0xf59e0b,
    feder: 0x475569,
    stahl: 0x64748b,
    vorschau: 0x15803d,
    strich: 0x1f2937,
    schrift: 0x44403c,
  },
} as const;

/**
 * Die Tafel des gerade gezeichneten Bildes.
 *
 * Eine Veränderliche im Modul statt eines Feldes: jede Zeichenroutine läse
 * sonst dasselbe Feld durch drei Ebenen durch. Gezeichnet wird synchron und je
 * Bühne einmal, also kann sie sich dabei nicht unter den Füßen wegdrehen.
 */
let FARBE: (typeof PALETTEN)[Tafel] = PALETTEN.werkbank;
let buchseite = false;

const farbe = (hex: string) => Number.parseInt(hex.replace("#", ""), 16);

/** Die eine Zahl, die an einem Teil steht — oder nichts. */
function beschriftung(t: Teil): string | null {
  if (t.art === "massestueck") return `m = ${formatiere(teilMasse(t), "kg")}`;
  if (t.art === "batterie") return `U = ${formatiere(t.werte.spannung ?? 0, "V")}`;
  if (t.art === "wechselquelle") return `û = ${formatiere(t.werte.spitze ?? 0, "V")} · ${formatiere(t.werte.frequenz ?? 1, "Hz")}`;
  if (t.art === "widerstand" || t.art === "lampe") return `R = ${formatiere(t.werte.widerstand ?? 0, "Ohm")}`;
  if (t.art === "ldr") return `R₁₀ = ${formatiere(t.werte.r10 ?? 10000, "Ohm")}`;
  if (t.art === "solarzelle") return `${Math.round(t.werte.zellen ?? 1)} Zellen`;
  if (t.art === "diode" || t.art === "led") return `U_F = ${formatiere(t.werte.fluss ?? 0.7, "V")}`;
  if (t.art === "stimmgabel" || t.art === "lautsprecher") return `f = ${formatiere(t.werte.frequenz ?? 440, "Hz")}`;
  if (t.art === "ladung") return `Q = ${formatiere((t.werte.ladung ?? 0) * 1e-9, "C")}`;
  if (t.art === "reibstab" || t.art === "reibtuch") return (t.art === "reibstab" ? STAB_STOFFE : TUCH_STOFFE).find(s => s.wert === Math.round(t.werte.material ?? 0))?.name ?? null;
  if (t.art === "linse") return `f = ${formatiere(t.werte.brennweite ?? 0, "m")}`;
  if (t.art === "gitter") return `${Math.round(t.werte.striche ?? 300)} / mm`;
  if (t.art === "glasblock") return `${GLAESER[Math.round(t.werte.glas ?? 0)]?.name ?? "Glas"}`;
  if (t.art === "prisma") return `${GLAESER[Math.round(t.werte.glas ?? 1)]?.name ?? "Glas"} · ${Math.round(((t.werte.winkel ?? Math.PI / 3) * 180) / Math.PI) + "°"}`;
  if (t.art === "motor") return "M";
  if (t.art === "praeparat") return `T½ = ${formatiere(t.werte.halbwertszeit ?? 8, "s")} · ${["α", "β", "γ"][Math.round(t.werte.art ?? 1)] ?? "β"}`;
  if (t.art === "spule") {
    const joch = Math.round(t.werte.joch ?? 0);
    return `N = ${Math.round(t.werte.windungen ?? 200)}${joch > 0 ? ` · Joch ${joch === 1 ? "A" : "B"}` : (t.werte.kern ?? 0) >= 0.5 ? " + Fe" : ""}`;
  }
  if (t.art === "glocke") return `f = ${formatiere(t.werte.frequenz ?? 880, "Hz")}`;
  if (t.art === "kondensator" || t.art === "plattenkondensator") return `C = ${formatiere(kapazitaet(t), "F")}`;
  return null;
}

/** Mischt zwei Farben: 0 ist ganz die erste, 1 ganz die zweite. */
function mische(a: number, b: number, t: number): number {
  if (t <= 0) return a;
  const f = (x: number, y: number) => Math.round(x + (y - x) * t);
  return (f((a >> 16) & 255, (b >> 16) & 255) << 16)
    | (f((a >> 8) & 255, (b >> 8) & 255) << 8)
    | f(a & 255, b & 255);
}

/** Hellt eine Farbe auf (a > 0) oder dunkelt sie ab (a < 0). */
function toene(c: number, a: number): number {
  const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
  const f = (x: number) => Math.round(a >= 0 ? x + (255 - x) * a : x * (1 + a));
  return (f(r) << 16) | (f(g) << 8) | f(b);
}

export class Buehne {
  private schriften: Text[] = [];
  private schriftzug = 0;

  private constructor(
    private app: Application,
    private wand: Graphics,
    private teile: Graphics,
    private oben: Graphics,
    private schrift: Container,
    private machText: (text: string) => Text,
  ) {}

  /**
   * Legt die Bühne in einem Element an — oder null, wenn der Browser kein
   * WebGL kann (und in der Testumgebung). Pixi wird erst hier geladen: auf
   * dem Server gibt es kein Fenster, in das es sich einhängen könnte.
   */
  static async erzeuge(el: HTMLElement, breite: number, hoehe: number): Promise<Buehne | null> {
    try {
      const PIXI = await import("pixi.js");
      const app = new PIXI.Application();
      await app.init({
        width: Math.max(1, breite), height: Math.max(1, hoehe),
        antialias: true, backgroundColor: FARBE.wand,
        resolution: window.devicePixelRatio || 1, autoDensity: true,
        preference: "webgl",
      });
      el.appendChild(app.canvas);
      app.canvas.style.display = "block";
      const wand = new PIXI.Graphics(), teile = new PIXI.Graphics(), oben = new PIXI.Graphics();
      const schrift = new PIXI.Container();
      app.stage.addChild(wand, teile, oben, schrift);
      // Gezeichnet wird auf Anforderung, nicht im eigenen Takt.
      app.ticker.stop();
      return new Buehne(app, wand, teile, oben, schrift, text => new PIXI.Text({
        text,
        style: { fontFamily: "ui-sans-serif, system-ui, sans-serif", fontSize: 13, fill: 0xffffff },
      }));
    } catch {
      return null;
    }
  }

  groesse(breite: number, hoehe: number) {
    this.app.renderer.resize(Math.max(1, breite), Math.max(1, hoehe));
  }

  zerstoere() {
    this.app.destroy(true, { children: true });
  }

  /** Die Elektrostatik-Werte des laufenden Bildes — der Zeichner reicht sie nicht von Aufruf zu Aufruf weiter. */
  private statik: {
    ladung?: (id: string) => number | undefined; ausschlag?: (id: string) => number | undefined;
    schall?: (id: string) => number | undefined;
    gas?: (id: string) => { h: number; temperatur: number; fluessig?: number } | undefined;
    wert?: (teil: string, schluessel: string) => number | undefined;
    seil?: (id: string) => { y: Float64Array; huelle: Float64Array; knoten: number } | undefined;
    wanne?: (id: string) => WannenBild | undefined;
    oszi?: (id: string) => OsziBild | undefined;
    schallwellen?: (id: string) => Ring[];
    empfang?: (id: string) => Empfang | undefined;
    carnot?: (id: string) => CarnotBild | undefined;
    kondensator?: (id: string) => KondensatorBild | undefined;
  } = {};

  zeichne(bild: Bild) {
    this.statik = { ladung: bild.ladung, ausschlag: bild.ausschlag, schall: bild.schall, gas: bild.gas, wert: bild.teilWert, seil: bild.seil, wanne: bild.wanne, oszi: bild.oszi, schallwellen: bild.schallwellen, empfang: bild.empfang, carnot: bild.carnot, kondensator: bild.kondensator };
    const tafel: Tafel = bild.tafel ?? "werkbank";
    FARBE = PALETTEN[tafel];
    buchseite = tafel === "schulbuch";
    this.app.renderer.background.color = FARBE.wand;
    this.schriftzug = 0;
    this.zeichneWand(bild.blick, !bild.schaltplan);
    this.teile.clear();
    this.oben.clear();

    const { aufbau, lage, blick } = bild;
    if (bild.schaltplan) {
      this.zeichneSchaltplan(bild);
      for (let i = this.schriftzug; i < this.schriften.length; i++) this.schriften[i].visible = false;
      this.app.render();
      return;
    }
    // Erst die Schatten aller Teile, dann die Teile — sonst fiele der Schatten
    // des oberen auf das untere Teil und sähe aus wie ein Loch darin.
    if (!buchseite) for (const t of aufbau.teile) this.zeichneTeil(t, lage, blick, "schatten");
    for (const t of aufbau.teile) {
      this.zeichneTeil(t, lage, blick, "koerper", bild.leuchten?.(t.id) ?? 0, bild.uebertemperatur?.(t.id) ?? 0);
    }

    for (const v of aufbau.verbinder) {
      if (bild.geloest.has(v.id)) continue;
      this.zeichneVerbinder(v, aufbau, lage, blick, bild.seillaenge?.(v.id), bild.seilAblauf?.(v.id), bild.seilBahn?.(v.id));
    }

    for (const t of aufbau.teile) this.beschrifteTeil(t, lage, blick, bild.ablesung);
    for (let i = this.schriftzug; i < this.schriften.length; i++) this.schriften[i].visible = false;

    this.zeichneStrahlen(bild.strahlen?.() ?? [], blick);
    if (bild.feld) this.zeichneFeld(bild.feld, blick);
    if (bild.feldlinien) this.zeichneFeldlinien(bild.feldlinien, blick);
    if (bild.funken) this.zeichneFunken(bild.funken(), blick);

    // Hervorhebungen obendrauf.
    for (const [a, c, breite] of [[bild.schwebt, FARBE.schweben, 1.5], [bild.auswahl, FARBE.auswahl, 2.5]] as const) {
      if (!a) continue;
      if (a.art === "teil") {
        const t = aufbau.teile.find(x => x.id === a.id);
        if (t) this.umrande(t, lage, blick, c, breite);
      } else {
        const v = aufbau.verbinder.find(x => x.id === a.id);
        if (v) {
          const [p] = verbinderEnden(aufbau, v, lage).map(q => zumBild(q, blick));
          this.oben.circle(p.x, p.y, 10).stroke({ width: breite, color: c });
        }
      }
    }

    // Die Anschlüsse zeigen, solange man zieht: erst dann sind sie eine Hilfe
    // und nicht Gewusel.
    for (const a of bild.anschluesse ?? []) {
      const p = zumBild(a, blick);
      this.oben.circle(p.x, p.y, 4.5).stroke({ width: 2, color: FARBE.klemme, alpha: 0.9 });
    }

    const vs = bild.vorschau;
    if (vs?.art === "spannen") {
      const weg = [vs.von, ...vs.ueber, vs.bis].map(p => zumBild(p, blick));
      const a = weg[0];
      if (vs.verbinder === "feder") {
        this.feder(this.oben, a, weg[weg.length - 1], FARBE.vorschau, 0.8);
      } else {
        this.oben.moveTo(a.x, a.y);
        for (const p of weg.slice(1)) this.oben.lineTo(p.x, p.y);
        this.oben.stroke({ width: 2, color: FARBE.vorschau, alpha: 0.8, join: "round" });
        // Jede Rolle, über die es schon läuft, bekommt einen Punkt.
        for (const p of weg.slice(1, -1)) this.oben.circle(p.x, p.y, 4).stroke({ width: 2, color: FARBE.vorschau });
      }
      this.oben.circle(a.x, a.y, 4).fill({ color: FARBE.vorschau });
    } else if (vs?.art === "teil") {
      this.umrande(vs.teil, t => ({ pos: t.pos, winkel: t.winkel }), blick, FARBE.vorschau, 1.5);
    }

    this.app.render();
  }

  // ── Die Lochwand ────────────────────────────────────────────────────────────

  /** Die Carnot-Maschine: Zylinder zwischen zwei Wärmebädern und das p-V-Diagramm, gezeichnet von `carnotBild.ts`. */
  private zeichneCarnotTeil(t: Teil, l: { pos: Punkt; winkel: number }, blick: Blick) {
    const g = this.teile;
    const teil = { ...t, pos: l.pos, winkel: l.winkel };
    const pt = (x: number, y: number) => zumBild(weltpunkt(teil, { x, y }), blick);
    zeichneCarnot({
      linie: (punkte, o) => {
        const ps = punkte.map(([x, y]) => pt(x, y));
        if (ps.length < 2) return;
        if (o.zu) {
          g.poly(ps.flatMap(q => [q.x, q.y]));
          if (o.fuell !== undefined) g.fill({ color: o.fuell, alpha: o.fuellAlpha ?? 1 });
          if (o.strich !== undefined) g.stroke({ width: Math.max(1, (o.breite ?? 0.003) * blick.skala), color: o.strich, alpha: o.alpha ?? 1 });
          return;
        }
        g.moveTo(ps[0].x, ps[0].y);
        for (const q of ps.slice(1)) g.lineTo(q.x, q.y);
        g.stroke({ width: Math.max(1, (o.breite ?? 0.003) * blick.skala), color: o.strich ?? 0xffffff, alpha: o.alpha ?? 1, join: "round", cap: "round" });
      },
      kreis: (x, y, r, o) => {
        const m = pt(x, y);
        g.circle(m.x, m.y, r * blick.skala);
        if (o.fuell !== undefined) g.fill({ color: o.fuell, alpha: o.fuellAlpha ?? 1 });
        if (o.strich !== undefined) g.stroke({ width: Math.max(1, (o.breite ?? 0.003) * blick.skala), color: o.strich });
      },
    }, this.statik.carnot?.(t.id));
  }

  /**
   * Der Bildschirm des Oszilloskops: schwarzer Grund, Raster mit zehn mal acht Teilungen,
   * Kanal 1 gelb, Kanal 2 blau. Der Triggerpegel steht als Pfeil am linken Rand.
   */
  private zeichneOszi(t: Teil, l: { pos: Punkt; winkel: number }, blick: Blick) {
    const g = this.teile;
    const teil = { ...t, pos: l.pos, winkel: l.winkel };
    const pt = (x: number, y: number) => zumBild(weltpunkt(teil, { x, y }), blick);
    const DIV = 0.03;
    const halbB = (TEILUNGEN / 2) * DIV, halbH = (TEILUNGEN_HOCH / 2) * DIV;
    const poly = (ps: Punkt[], farbe: number, alpha: number, breite: number) => {
      g.moveTo(ps[0].x, ps[0].y);
      for (const p of ps.slice(1)) g.lineTo(p.x, p.y);
      g.stroke({ width: breite, color: farbe, alpha, join: "round", cap: "round" });
    };
    const flaeche = [pt(-halbB, -halbH), pt(halbB, -halbH), pt(halbB, halbH), pt(-halbB, halbH)];
    g.poly(flaeche.flatMap(q => [q.x, q.y])).fill({ color: 0x03130a });
    for (let i = -TEILUNGEN / 2; i <= TEILUNGEN / 2; i++) {
      poly([pt(i * DIV, -halbH), pt(i * DIV, halbH)], 0x22c55e, i === 0 ? 0.55 : 0.2, 1);
    }
    for (let j = -TEILUNGEN_HOCH / 2; j <= TEILUNGEN_HOCH / 2; j++) {
      poly([pt(-halbB, j * DIV), pt(halbB, j * DIV)], 0x22c55e, j === 0 ? 0.55 : 0.2, 1);
    }
    const o = this.statik.oszi?.(t.id);
    if (o) {
      for (const s of osziSpuren(o)) {
        if (s.punkte.length < 2) continue;
        poly(s.punkte.map(([x, y]) => pt(x * DIV, y * DIV)), s.kanal === 1 ? 0xfacc15 : 0x38bdf8, 0.95, Math.max(1.5, 0.006 * blick.skala));
      }
      // Der Triggerpegel: ein Dreieck am linken Rand.
      if (!o.xy) {
        const y = Math.max(-TEILUNGEN_HOCH / 2, Math.min(TEILUNGEN_HOCH / 2, o.trigger / o.volt1)) * DIV;
        const d = [pt(-halbB, y + 0.008), pt(-halbB + 0.014, y), pt(-halbB, y - 0.008)];
        g.poly(d.flatMap(q => [q.x, q.y])).fill({ color: 0xfacc15 });
      }
    }
    poly([...flaeche, flaeche[0]], 0x64748b, 1, 2);
  }

  /**
   * Die Wellenwanne von oben: jede Zelle ein Farbfeld, Wellenberge hell, Täler dunkel —
   * oder, in der Anzeige »Intensität«, hell, wo die Wellen sich verstärken, dunkel, wo sie
   * sich auslöschen. Wände grau, Flachwasser etwas heller, Erreger als grüne Punkte.
   */
  private zeichneWanne(t: Teil, l: { pos: Punkt; winkel: number }, blick: Blick) {
    const g = this.teile;
    const wa = this.statik.wanne?.(t.id);
    const teil = { ...t, pos: l.pos, winkel: l.winkel };
    const pt = (x: number, y: number) => zumBild(weltpunkt(teil, { x, y }), blick);
    const B = wa?.breite ?? t.werte.breite ?? 1.2, H = wa?.hoehe ?? t.werte.hoehe ?? 0.8;
    const dx = B / (wa?.nx ?? 120);
    const wert = (k: string, d: number) => this.statik.wert?.(t.id, k) ?? t.werte[k] ?? d;
    const intensitaet = wert("anzeige", 0) > 0.5;
    const quad = (x0: number, y0: number, x1: number, y1: number, farbe: number, alpha = 1) => {
      const p = [pt(x0, y0), pt(x1, y0), pt(x1, y1), pt(x0, y1)];
      g.poly(p.flatMap(q => [q.x, q.y])).fill({ color: farbe, alpha });
    };
    // Das Wasser als Grund.
    quad(-B / 2, -H / 2, B / 2, H / 2, 0x0b3b5c);
    if (wa) {
      const schritt = Math.max(1, Math.ceil(Math.sqrt((wa.nx * wa.ny) / 3000)));
      const amp = Math.max(1e-6, wert("amplitude", 0.004));
      for (let j = 0; j < wa.ny; j += schritt) {
        for (let i = 0; i < wa.nx; i += schritt) {
          const k = j * wa.nx + i;
          const x0 = -B / 2 + i * dx, y0 = -H / 2 + j * dx, x1 = x0 + schritt * dx, y1 = y0 + schritt * dx;
          if (wa.wand[k]) { quad(x0, y0, x1, y1, 0x94a3b8); continue; }
          // Im Flachen ist das Wasser heller: man sieht, wo die Wellen langsamer sind.
          const flach = wa.c[k] < 0.29 ? 0.18 : 0;
          if (intensitaet) {
            const s = Math.min(1, Math.sqrt(wa.intensitaet[k]) / (0.8 * amp));
            quad(x0, y0, x1, y1, mische(0x0b2540, 0xfde68a, s), 1);
          } else {
            const s = Math.max(-1, Math.min(1, wa.u[k] / amp));
            quad(x0, y0, x1, y1, s >= 0 ? mische(mische(0x0b3b5c, 0x38bdf8, flach), 0xe0f2fe, s) : mische(mische(0x0b3b5c, 0x38bdf8, flach), 0x03121f, -s), 1);
          }
        }
      }
      for (const [i, j] of wa.quellen) {
        const m = pt(-B / 2 + (i + 0.5) * dx, -H / 2 + (j + 0.5) * dx);
        g.circle(m.x, m.y, Math.max(3, 0.014 * blick.skala)).fill({ color: 0x22c55e });
      }
      // Der Linienerreger ist ein Balken am linken Rand.
      if (Math.round(wert("quelle", 0)) === 2) {
        const o = pt(-B / 2 + 14 * dx, H / 2 - 12 * dx), u = pt(-B / 2 + 14 * dx, -H / 2 + 12 * dx);
        g.moveTo(o.x, o.y).lineTo(u.x, u.y).stroke({ width: Math.max(3, 0.012 * blick.skala), color: 0x22c55e });
      }
    }
    // Der Beckenrand.
    const r = [pt(-B / 2, -H / 2), pt(B / 2, -H / 2), pt(B / 2, H / 2), pt(-B / 2, H / 2)];
    g.poly(r.flatMap(q => [q.x, q.y])).stroke({ width: 2.5, color: 0x64748b });
  }

  /**
   * Eine Linse, wie sie geschliffen ist: sammelnd bauchig, zerstreuend tailliert.
   *
   * Die Dicke kommt aus der Brennweite — wer f kleiner dreht, sieht das Glas
   * dicker werden. Das ist keine Spielerei, sondern genau der Zusammenhang, den
   * die Linsenschleiferformel beschreibt.
   */
  private zeichneLinse(t: Teil, l: { pos: Punkt; winkel: number }, blick: Blick) {
    const g = this.teile;
    const h = (t.werte.durchmesser ?? 0.12) / 2;
    const d = linsenDicke(t) / 2;
    const sammelnd = (t.werte.brennweite ?? 0.25) >= 0;
    const teil = { ...t, pos: l.pos, winkel: l.winkel };
    const bild = (x: number, y: number) => zumBild(weltpunkt(teil, { x, y }), blick);

    if (sammelnd) {
      const a = bild(0, -h), b = bild(0, h);
      const rechts = bild(d * 2, 0), links = bild(-d * 2, 0);
      g.moveTo(a.x, a.y).quadraticCurveTo(rechts.x, rechts.y, b.x, b.y)
        .quadraticCurveTo(links.x, links.y, a.x, a.y);
    } else {
      const rand = Math.max(d, 0.004);
      const ol = bild(-rand, -h), or = bild(rand, -h), ur = bild(rand, h), ul = bild(-rand, h);
      const kr = bild(rand - d * 1.6, 0), kl = bild(-rand + d * 1.6, 0);
      g.moveTo(ol.x, ol.y).lineTo(or.x, or.y).quadraticCurveTo(kr.x, kr.y, ur.x, ur.y)
        .lineTo(ul.x, ul.y).quadraticCurveTo(kl.x, kl.y, ol.x, ol.y);
    }
    g.fill({ color: buchseite ? 0xcfe8fb : 0x7dd3fc, alpha: buchseite ? 0.55 : 0.45 });
    g.stroke({ width: buchseite ? 1.8 : 1.5, color: buchseite ? 0x1e6a94 : 0xbae6fd });

    // Die optische Achse als dünner Strich — ohne sie ist eine Linse nur ein Fleck.
    const a1 = bild(-h * 0.5, 0), a2 = bild(h * 0.5, 0);
    g.moveTo(a1.x, a1.y).lineTo(a2.x, a2.y).stroke({ width: 1, color: FARBE.schrift, alpha: 0.45 });
  }

  /** Das Prisma: ein Dreieck aus Glas mit hellem Rand — die Farben kommen von den Strahlen. */
  private zeichnePrisma(t: Teil, l: { pos: Punkt; winkel: number }, blick: Blick) {
    const g = this.teile;
    const teil = { ...t, pos: l.pos, winkel: l.winkel };
    const ps = glasEcken(t.art, t.werte).map(e => zumBild(weltpunkt(teil, e), blick));
    g.moveTo(ps[0].x, ps[0].y);
    for (let i = 1; i < ps.length; i++) g.lineTo(ps[i].x, ps[i].y);
    g.closePath();
    g.fill({ color: buchseite ? 0xcfe8fb : 0x7dd3fc, alpha: buchseite ? 0.55 : 0.3 });
    g.stroke({ width: buchseite ? 1.8 : 1.6, color: buchseite ? 0x1e6a94 : 0xe0f2fe });
  }

  /**
   * Die Beschriftung eines Teils — im Schulbuch steht die Zahl daneben.
   *
   * Nur die eine Größe, um die es bei diesem Teil geht: beim Gewicht die
   * Masse, beim Widerstand sein Wert, bei der Linse die Brennweite. Alles
   * andere steht im Inspektor und würde die Abbildung zumüllen.
   */
  private beschrifteTeil(t: Teil, lage: Lage, blick: Blick, ablesung?: (id: string) => string | undefined) {
    // Ein Messgerät zeigt immer, was es misst; die übrigen Zahlen stehen nur auf der Schulbuchseite.
    const text = ablesung?.(t.id) ?? (buchseite ? beschriftung(t) : null);
    if (!text) return;
    const l = lage(t);
    const formen = teilTyp(t.art)?.formen(t) ?? [];
    let tief = 0;
    for (const f of formen) {
      for (const p of this.umrissPunkte(f, t, lage, blick)) tief = Math.max(tief, p.y);
    }
    if (!formen.length) tief = zumBild(l.pos, blick).y;
    const mitte = zumBild(l.pos, blick);
    this.beschrifte(text, { x: mitte.x, y: tief + 4 });
  }

  private beschrifte(text: string, p: Punkt) {
    let feld = this.schriften[this.schriftzug];
    if (!feld) {
      feld = this.machText(text);
      feld.anchor.set(0.5, 0);
      this.schrift.addChild(feld);
      this.schriften.push(feld);
    }
    feld.text = text;
    feld.style.fill = FARBE.schrift;
    feld.position.set(p.x, p.y);
    feld.visible = true;
    this.schriftzug++;
  }

  /**
   * Der Schaltplan: dieselben Bauteile, nur lesbar angeordnet.
   *
   * Gezeichnet wird, was elektrisch ist, als Schaltzeichen in einem Kästchen;
   * die Kabel laufen rechtwinklig, weil ein Plan kein Foto ist. Die Lage kommt
   * von außen — im Plan ist sie eine andere als an der Wand.
   */
  private zeichneSchaltplan(bild: Bild) {
    const { aufbau, lage, blick } = bild;
    const g = this.teile;

    for (const v of aufbau.verbinder) {
      if (v.art !== "kabel" || bild.geloest.has(v.id)) continue;
      const [a, b] = verbinderEnden(aufbau, v, lage).map(p => zumBild(p, blick));
      const mitte = (a.x + b.x) / 2;
      g.moveTo(a.x, a.y).lineTo(mitte, a.y).lineTo(mitte, b.y).lineTo(b.x, b.y)
        .stroke({ width: 2, color: FARBE.strich, join: "round", cap: "round" });
      for (const p of [a, b]) g.circle(p.x, p.y, 3).fill({ color: FARBE.klemme });
    }

    for (const t of aufbau.teile) {
      if (!istElektrisch(t.art)) continue;
      const form = teilTyp(t.art)?.formen(t)[0];
      if (form?.art !== "kasten") continue;
      const l = lage(t);
      const ps = this.umrissPunkte(form, t, lage, blick);
      g.poly(ps.flatMap(p => [p.x, p.y]))
        .fill({ color: FARBE.wand })
        .stroke({ width: 1.8, color: FARBE.strich });
      this.zeichneBauteil(t, l, blick, bild.leuchten?.(t.id) ?? 0);
      const text = beschriftung(t);
      if (text) {
        let tief = 0;
        for (const p of ps) tief = Math.max(tief, p.y);
        this.beschrifte(text, { x: zumBild(l.pos, blick).x, y: tief + 4 });
      }
    }

    this.hervorhebungen(bild);
  }

  /** Was gerade ausgewählt ist oder unter dem Zeiger liegt. */
  private hervorhebungen(bild: Bild) {
    const { aufbau, lage, blick } = bild;
    for (const [a, c, breite] of [[bild.schwebt, FARBE.schweben, 1.5], [bild.auswahl, FARBE.auswahl, 2.5]] as const) {
      if (!a) continue;
      if (a.art === "teil") {
        const t = aufbau.teile.find(x => x.id === a.id);
        if (t) this.umrande(t, lage, blick, c, breite);
      } else {
        const v = aufbau.verbinder.find(x => x.id === a.id);
        if (v) {
          const [p] = verbinderEnden(aufbau, v, lage).map(q => zumBild(q, blick));
          this.oben.circle(p.x, p.y, 10).stroke({ width: breite, color: c });
        }
      }
    }
  }

  private zeichneWand(blick: Blick, mitBoden = true) {
    const g = this.wand;
    g.clear();
    // Löcher alle 5 cm, beim Herauszoomen dünner gesät — sonst wird aus der
    // Lochwand ein graues Rauschen.
    const stufen = [0.05, 0.1, 0.2, 0.5, 1];
    const abstand = stufen.find(s => s * blick.skala >= 16) ?? 2;
    const r = Math.max(1.2, Math.min(3, abstand * blick.skala * 0.08));
    const links = blick.mitte.x - blick.breite / 2 / blick.skala;
    const rechts = blick.mitte.x + blick.breite / 2 / blick.skala;
    const unten = Math.max(0, blick.mitte.y - blick.hoehe / 2 / blick.skala);
    const obenY = blick.mitte.y + blick.hoehe / 2 / blick.skala;
    for (let x = Math.ceil(links / abstand) * abstand; x <= rechts; x += abstand) {
      for (let y = Math.ceil(unten / abstand) * abstand; y <= obenY; y += abstand) {
        const p = zumBild({ x, y }, blick);
        g.circle(p.x, p.y, r);
      }
    }
    g.fill({ color: FARBE.loch });

    // Der Boden: y = 0. Darauf landet, was fällt.
    const boden = zumBild({ x: 0, y: 0 }, blick).y;
    if (mitBoden && boden < blick.hoehe) {
      g.rect(0, boden, blick.breite, blick.hoehe - boden).fill({ color: FARBE.boden });
      g.moveTo(0, boden).lineTo(blick.breite, boden).stroke({ width: 2, color: FARBE.bodenKante });
    }
  }

  // ── Teile ───────────────────────────────────────────────────────────────────

  /** Die Umrisse einer Form in Bildpunkten. */
  private umrissPunkte(f: Form, t: Teil, lage: Lage, blick: Blick): Punkt[] {
    const l = lage(t);
    const teil = { ...t, pos: l.pos, winkel: l.winkel };
    const bild = (p: Punkt) => zumBild(weltpunkt(teil, p), blick);
    if (f.art === "kasten") {
      const { x, y } = f.mitte, hb = f.b / 2, hh = f.h / 2;
      const c = Math.cos(f.winkel ?? 0), s = Math.sin(f.winkel ?? 0);
      return [{ x: -hb, y: -hh }, { x: hb, y: -hh }, { x: hb, y: hh }, { x: -hb, y: hh }]
        .map(p => bild({ x: x + p.x * c - p.y * s, y: y + p.x * s + p.y * c }));
    }
    if (f.art === "kreis") {
      return Array.from({ length: 28 }, (_, i) => {
        const w = (i / 28) * Math.PI * 2;
        return bild({ x: f.mitte.x + f.r * Math.cos(w), y: f.mitte.y + f.r * Math.sin(w) });
      });
    }
    // Kapsel: zwei Halbkreise um die Enden.
    const w0 = Math.atan2(f.b.y - f.a.y, f.b.x - f.a.x);
    const bogen = (m: Punkt, von: number) => Array.from({ length: 13 }, (_, i) => {
      const w = von + (i / 12) * Math.PI;
      return bild({ x: m.x + f.r * Math.cos(w), y: m.y + f.r * Math.sin(w) });
    });
    return [...bogen(f.b, w0 - Math.PI / 2), ...bogen(f.a, w0 + Math.PI / 2)];
  }

  private zeichneTeil(t: Teil, lage: Lage, blick: Blick, was: "schatten" | "koerper", glut = 0, warm = 0) {
    const typ = teilTyp(t.art);
    if (!typ) return;
    const g = this.teile;
    const flach = (ps: Punkt[]) => ps.flatMap(p => [p.x, p.y]);

    // Die Linse hat eine eigene Gestalt: der Kasten darunter ist nur der
    // Treffertest, gezeichnet wird geschliffenes Glas.
    if (t.art === "linse") {
      if (was === "koerper") this.zeichneLinse(t, lage(t), blick);
      return;
    }
    if (istGlas(t.art)) {
      if (was === "koerper") this.zeichnePrisma(t, lage(t), blick);
      return;
    }

    for (const f of typ.formen(t)) {
      const ps = this.umrissPunkte(f, t, lage, blick);
      if (was === "schatten") {
        // Ein weicher Schatten auf der Wand: dasselbe Teil, versetzt und blass.
        const versatz = Math.max(2, Math.min(7, 0.012 * blick.skala));
        g.poly(flach(ps.map(p => ({ x: p.x + versatz, y: p.y + versatz * 1.3 })))).fill({ color: FARBE.schatten, alpha: 0.28 });
        continue;
      }

      const { farbe: hex } = oberflaeche(t);
      // Was warm wird, färbt sich: bei 80 K über der Umgebung glüht es rot.
      // Eine Zahl im Inspektor sieht man nicht, eine rote Spule schon.
      const warmfarbe = mische(farbe(hex), 0xe11d48, Math.min(0.75, Math.max(0, warm) / 80));
      // Auf Papier sind Körper blass ausgelegt und dunkel umrissen; auf der
      // Werkbank haben sie ihre volle Farbe und leben vom Licht darauf.
      const grund = buchseite ? toene(warmfarbe, 0.55) : warmfarbe;
      const stoffName = t.art === "massestueck" ? "Messing" : feststoff(t.werte.stoff ?? 0).name;
      const glas = stoffName === "Glas";
      g.poly(flach(ps)).fill({ color: grund, alpha: glas ? 0.4 : 1 });

      // Licht von oben links: eine helle Kante oben, eine dunkle unten.
      const l = lage(t);
      const oberkante = this.kante(f, t, l, blick, "oben");
      const unterkante = this.kante(f, t, l, blick, "unten");
      if (oberkante) g.moveTo(oberkante[0].x, oberkante[0].y).lineTo(oberkante[1].x, oberkante[1].y)
        .stroke({ width: 2, color: toene(grund, 0.45), alpha: glas ? 0.9 : 0.8 });
      if (unterkante) g.moveTo(unterkante[0].x, unterkante[0].y).lineTo(unterkante[1].x, unterkante[1].y)
        .stroke({ width: 2, color: toene(grund, -0.35), alpha: 0.8 });

      // Holz hat Maserung — ein paar Linien längs des Bretts.
      if (stoffName === "Holz" && f.art === "kasten") this.maserung(g, f, t, l, blick, grund);

      // Ein Magnet trägt seine Pole: Nord rot (vorn, +x), Süd blau, mit Buchstaben.
      if (t.art === "magnet" && f.art === "kasten") {
        const teil = { ...t, pos: l.pos, winkel: l.winkel };
        const eck = (x: number, y: number) => zumBild(weltpunkt(teil, { x, y }), blick);
        const b = f.b / 2, h = f.h / 2;
        for (const [x0, x1, c, buchstabe] of [[0, b, 0xdc2626, "N"], [-b, 0, 0x2563eb, "S"]] as const) {
          const q = [eck(x0, -h), eck(x1, -h), eck(x1, h), eck(x0, h)];
          g.poly(q.flatMap(p => [p.x, p.y])).fill({ color: buchseite ? toene(c, 0.45) : c, alpha: 0.9 });
          const m = eck((x0 + x1) / 2, 0);
          this.beschrifte(buchstabe, { x: m.x, y: m.y - 5 });
        }
      }

      // Eine geladene Kugel trägt ihr Vorzeichen — rot plus, blau minus — und glimmt mit der Ladung.
      if (t.art === "ladung" && f.art === "kreis") {
        const q = this.statik.ladung?.(t.id) ?? t.werte.ladung ?? 0;
        const m = zumBild(weltpunkt({ ...t, pos: lage(t).pos, winkel: lage(t).winkel }, f.mitte), blick);
        const r = f.r * blick.skala;
        if (q !== 0) {
          const c = q > 0 ? 0xdc2626 : 0x2563eb;
          const stark = Math.min(1, Math.abs(q) / 400);
          for (const [k, a] of [[1.9, 0.12], [1.45, 0.2]] as const) g.circle(m.x, m.y, r * k).fill({ color: c, alpha: a * (0.4 + 0.6 * stark) });
          const s = r * 0.55, w = Math.max(2, r * 0.18);
          g.moveTo(m.x - s, m.y).lineTo(m.x + s, m.y).stroke({ width: w, color: c, cap: "round" });
          if (q > 0) g.moveTo(m.x, m.y - s).lineTo(m.x, m.y + s).stroke({ width: w, color: c, cap: "round" });
        }
      }
      // Stab und Tuch tragen ihre Ladung als Reihe kleiner Plus- oder Minuszeichen — mehr Ladung, mehr Zeichen.
      if ((t.art === "reibstab" || t.art === "reibtuch") && f.art === "kasten") {
        const q = this.statik.ladung?.(t.id) ?? t.werte.ladung ?? 0;
        if (Math.abs(q) >= 1) {
          const teil = { ...t, pos: l.pos, winkel: l.winkel };
          const c = q > 0 ? 0xdc2626 : 0x2563eb;
          const n = Math.max(2, Math.min(t.art === "reibstab" ? 9 : 4, Math.round(Math.abs(q) / (t.art === "reibstab" ? 12 : 30)) + 1));
          const r = Math.max(3.5, Math.min(f.h * blick.skala * 0.5, 7));
          for (let k = 0; k < n; k++) {
            const m = zumBild(weltpunkt(teil, { x: -f.b / 2 + (f.b * (k + 0.5)) / n, y: 0 }), blick);
            g.circle(m.x, m.y, r).fill({ color: c, alpha: 0.95 }).stroke({ width: 1, color: 0xffffff, alpha: 0.9 });
            const s = r * 0.55;
            g.moveTo(m.x - s, m.y).lineTo(m.x + s, m.y).stroke({ width: 1.5, color: 0xffffff, cap: "round" });
            if (q > 0) g.moveTo(m.x, m.y - s).lineTo(m.x, m.y + s).stroke({ width: 1.5, color: 0xffffff, cap: "round" });
          }
        }
      }
      // Solarzelle: ein blaues Feld mit Zellgitter; Fotowiderstand: die Mäanderbahn auf braunem Grund.
      if (t.art === "solarzelle" && f.art === "kasten") {
        const teil = { ...t, pos: lage(t).pos, winkel: lage(t).winkel };
        const pt = (x: number, y: number) => zumBild(weltpunkt(teil, { x, y }), blick);
        const z = Math.max(1, Math.round(t.werte.zellen ?? 1));
        const b = f.b * 0.9, h = f.h * 0.8;
        for (let k = 1; k < z; k++) {
          const x = -b / 2 + (b * k) / z, o = pt(x, h / 2), u = pt(x, -h / 2);
          g.moveTo(o.x, o.y).lineTo(u.x, u.y).stroke({ width: 1, color: 0x93c5fd, alpha: 0.8 });
        }
        const a1 = pt(-b / 2, 0), a2 = pt(b / 2, 0);
        g.moveTo(a1.x, a1.y).lineTo(a2.x, a2.y).stroke({ width: 1, color: 0x93c5fd, alpha: 0.5 });
        const licht = this.statik.wert?.(t.id, "zusatz") ?? t.werte.zusatz ?? 0;
        if (licht > 0) {
          // Das Zusatzlicht: ein paar kleine Strahlen von oben, desto kräftiger, je heller.
          const stark = Math.min(1, licht / 100000);
          for (const dx of [-0.35, 0, 0.35]) {
            const von = pt(dx * f.b, f.h * 1.6), nach = pt(dx * f.b, f.h * 0.6);
            g.moveTo(von.x, von.y).lineTo(nach.x, nach.y).stroke({ width: 2, color: 0xfde047, alpha: 0.3 + 0.6 * stark });
          }
        }
      }
      if (t.art === "ldr" && f.art === "kasten") {
        const teil = { ...t, pos: lage(t).pos, winkel: lage(t).winkel };
        const pt = (x: number, y: number) => zumBild(weltpunkt(teil, { x, y }), blick);
        const b = f.b * 0.7, h = f.h * 0.6;
        for (let k = 0; k < 6; k++) {
          const y0 = h / 2 - (h * k) / 5, x0 = k % 2 ? b / 2 : -b / 2, x1 = k % 2 ? -b / 2 : b / 2;
          const p = pt(x0, y0), q = pt(x1, y0);
          g.moveTo(p.x, p.y).lineTo(q.x, q.y).stroke({ width: 1.5, color: 0xfcd34d, alpha: 0.8 });
        }
        const licht = this.statik.wert?.(t.id, "zusatz") ?? t.werte.zusatz ?? 0;
        if (licht > 0) {
          const stark = Math.min(1, licht / 5000);
          for (const dx of [-0.3, 0.3]) {
            const von = pt(dx * f.b, f.h * 1.6), nach = pt(dx * f.b, f.h * 0.6);
            g.moveTo(von.x, von.y).lineTo(nach.x, nach.y).stroke({ width: 2, color: 0xfde047, alpha: 0.3 + 0.6 * stark });
          }
        }
      }
      // Wellenseil: die Auslenkung als Linie, die Hülle blass, Knoten als Punkte, Enden und Erreger.
      if (t.art === "wellenseil" && f.art === "kasten") {
        const teil = { ...t, pos: lage(t).pos, winkel: lage(t).winkel };
        const L = t.werte.laenge ?? 2;
        const pt = (x: number, y: number) => zumBild(weltpunkt(teil, { x, y }), blick);
        const seil = this.statik.seil?.(t.id);
        const n = seil?.y.length ?? 2;
        const ort = (i: number) => -L / 2 + (i / (n - 1)) * L;
        const wert = (k: string, d: number) => this.statik.wert?.(t.id, k) ?? t.werte[k] ?? d;
        const lose = wert("ende", 0) > 0.5;
        // Grundlinie.
        const a0 = pt(-L / 2, 0), a1 = pt(L / 2, 0);
        g.moveTo(a0.x, a0.y).lineTo(a1.x, a1.y).stroke({ width: 1, color: 0x64748b, alpha: 0.5 });
        if (seil) {
          if (seil.knoten > 0) {
            for (const vz of [1, -1]) {
              for (let i = 0; i < n; i++) {
                const p = pt(ort(i), vz * seil.huelle[i]);
                if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y);
              }
              g.stroke({ width: 1, color: 0x38bdf8, alpha: 0.35 });
            }
          }
          for (let i = 0; i < n; i++) {
            const p = pt(ort(i), seil.y[i]);
            if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y);
          }
          g.stroke({ width: Math.max(2, 0.012 * blick.skala), color: 0xfbbf24, cap: "round", join: "round" });
          // Knoten: wo die Hülle klein ist, aber auf beiden Seiten ein Bauch liegt.
          if (seil.knoten > 0) {
            let max = 0;
            for (const h of seil.huelle) max = Math.max(max, h);
            let von = -1;
            for (let i = 0; i < n; i++) {
              const still = seil.huelle[i] < 0.25 * max;
              if (still && von < 0) von = i;
              if (!still && von >= 0) {
                if (von > 0) { const m = pt(ort((von + i - 1) / 2), 0); g.circle(m.x, m.y, Math.max(3, 0.02 * blick.skala)).fill({ color: 0xf87171 }); }
                von = -1;
              }
            }
          }
        }
        // Enden: ein Erreger lenkt aus, sonst ist das Ende fest (Block) oder lose (Ring auf einer Stange).
        for (const seite of [0, 1] as const) {
          const x = seite === 0 ? -L / 2 : L / 2;
          const erreger = wert(seite === 0 ? "amplitude" : "amplitude2", seite === 0 ? 0.03 : 0) > 0;
          const m = pt(x, seil ? seil.y[seite === 0 ? 0 : n - 1] : 0);
          if (erreger) {
            const o = pt(x, 0.1), u = pt(x, -0.1);
            g.moveTo(o.x, o.y).lineTo(u.x, u.y).stroke({ width: 2, color: 0x94a3b8, alpha: 0.7 });
            g.circle(m.x, m.y, Math.max(4, 0.025 * blick.skala)).fill({ color: 0x22c55e });
          } else if (lose) {
            const o = pt(x, 0.12), u = pt(x, -0.12);
            g.moveTo(o.x, o.y).lineTo(u.x, u.y).stroke({ width: 2, color: 0x94a3b8 });
            g.circle(m.x, m.y, Math.max(4, 0.02 * blick.skala)).stroke({ width: 2, color: 0xe2e8f0 });
          } else {
            const o = pt(x, 0.08), u = pt(x, -0.08);
            g.moveTo(o.x, o.y).lineTo(u.x, u.y).stroke({ width: Math.max(4, 0.03 * blick.skala), color: 0x94a3b8 });
          }
        }
      }
      if (t.art === "wellenwanne" && f.art === "kasten") this.zeichneWanne(t, lage(t), blick);
      if (t.art === "oszilloskop" && f.art === "kasten") this.zeichneOszi(t, lage(t), blick);
      if (t.art === "carnotmaschine" && f.art === "kasten") this.zeichneCarnotTeil(t, lage(t), blick);
      // Gaszylinder: Gasfüllung bis zum Kolben (rötlicher, wenn wärmer), Kolben mit Last darüber.
      if ((t.art === "gaszylinder" || t.art === "dampfzylinder") && f.art === "kasten") {
        const teil = { ...t, pos: lage(t).pos, winkel: lage(t).winkel };
        const zustand = this.statik.gas?.(t.id);
        const lang = t.werte.laenge ?? 0.2, d = t.werte.durchmesser ?? 0.06;
        const h = zustand?.h ?? t.werte.hoehe ?? 0.1;
        const warm = Math.min(1, Math.max(0, ((zustand?.temperatur ?? 293.15) - 293.15) / 80));
        const pt = (x: number, y: number) => zumBild(weltpunkt(teil, { x, y }), blick);
        const flaeche = (y0: number, y1: number, farbe: number, alpha: number) => {
          const p = [pt(-d / 2, y0), pt(d / 2, y0), pt(d / 2, y1), pt(-d / 2, y1)];
          g.poly(p.flatMap(q => [q.x, q.y])).fill({ color: farbe, alpha });
        };
        const boden = -lang / 2;
        if (t.art === "dampfzylinder") {
          // Dampf: hell und dunstig über dem Wasser; das Wasser schrumpft, wenn es verdampft.
          flaeche(boden, boden + h, 0xe2e8f0, 0.12 + 0.18 * warm);
          const fl = zustand?.fluessig ?? 1;
          if (fl > 0.001) flaeche(boden, boden + 0.012 + 0.04 * fl, 0x38bdf8, 0.75);
        } else {
          flaeche(boden, boden + h, warm > 0.05 ? 0xf97316 : 0x7dd3fc, 0.25 + 0.4 * warm);
        }
        const kolbenOben = boden + h + 0.012;
        flaeche(boden + h, kolbenOben, 0xcbd5e1, 1);
        // Die Last als Klotz auf dem Kolben, Höhe nach Masse.
        const last = Math.max(0, this.statik.wert?.(t.id, "last") ?? t.werte.last ?? 0);
        if (last > 0) {
          const hl = 0.012 + 0.004 * Math.min(10, last);
          const p = [pt(-d / 2 * 0.8, kolbenOben), pt(d / 2 * 0.8, kolbenOben), pt(d / 2 * 0.8, kolbenOben + hl), pt(-d / 2 * 0.8, kolbenOben + hl)];
          g.poly(p.flatMap(q => [q.x, q.y])).fill({ color: 0x475569 }).stroke({ width: 1, color: 0xe2e8f0 });
        }
      }
      // Eine Stimmgabel hat zwei Zinken mit Spalt, ein Mikrofon einen Kopf mit Gitter.
      if (t.art === "stimmgabel" && f.art === "kasten") {
        const teil = { ...t, pos: lage(t).pos, winkel: lage(t).winkel };
        const pt = (x: number, y: number) => zumBild(weltpunkt(teil, { x, y }), blick);
        const schlitz = [pt(-0.006, f.h * 0.5), pt(0.006, f.h * 0.5), pt(0.006, -f.h * 0.1), pt(-0.006, -f.h * 0.1)];
        g.poly(schlitz.flatMap(p => [p.x, p.y])).fill({ color: FARBE.wand });
      }
      if (t.art === "mikrofon" && f.art === "kasten") {
        const teil = { ...t, pos: lage(t).pos, winkel: lage(t).winkel };
        const kopf = zumBild(weltpunkt(teil, { x: 0, y: f.h * 0.25 }), blick);
        const r = 0.02 * blick.skala;
        g.circle(kopf.x, kopf.y, r).fill({ color: 0x64748b }).stroke({ width: 1, color: 0xe2e8f0 });
        for (const dy of [-0.5, 0, 0.5]) {
          g.moveTo(kopf.x - r * 0.8, kopf.y + r * dy).lineTo(kopf.x + r * 0.8, kopf.y + r * dy).stroke({ width: 1, color: 0xe2e8f0, alpha: 0.7 });
        }
      }
      // Echo und Doppler: Sirene mit Trichter und echten Wellenbergen, Ohr mit Aufleuchten bei jedem Berg, Wand als Mauer.
      if (t.art === "schallquelle" && f.art === "kasten") {
        const teil = { ...t, pos: lage(t).pos, winkel: lage(t).winkel };
        const pt = (x: number, y: number) => zumBild(weltpunkt(teil, { x, y }), blick);
        const tr = [pt(f.b * 0.5, f.h * 0.15), pt(f.b * 0.5 + 0.05, f.h * 0.5), pt(f.b * 0.5 + 0.05, -f.h * 0.5), pt(f.b * 0.5, -f.h * 0.15)];
        g.poly(tr.flatMap(q => [q.x, q.y])).fill({ color: 0xfca5a5 }).stroke({ width: 1, color: 0xe2e8f0 });
        for (const r of this.statik.schallwellen?.(t.id) ?? []) {
          const farbe = r.echo ? 0xfb923c : 0x38bdf8;
          const alpha = Math.max(0, 1 - r.alter) ** 1.3 * 0.85;
          for (const b of r.bogen) {
            if (b.length < 2) continue;
            const p0 = zumBild(b[0], blick);
            g.moveTo(p0.x, p0.y);
            for (const p of b.slice(1)) { const q = zumBild(p, blick); g.lineTo(q.x, q.y); }
            g.stroke({ width: 2, color: farbe, alpha });
          }
        }
      }
      if (t.art === "horcher" && f.art === "kasten") {
        const teil = { ...t, pos: lage(t).pos, winkel: lage(t).winkel };
        const pt = (x: number, y: number) => zumBild(weltpunkt(teil, { x, y }), blick);
        // Eine Ohrmuschel: ein offener Bogen und ein Gang.
        const m = pt(0, 0.01), rr = 0.028 * blick.skala;
        g.arc(m.x, m.y, rr, Math.PI * 0.6, Math.PI * 2.1).stroke({ width: 2, color: 0xe2e8f0 });
        g.circle(m.x, m.y, rr * 0.35).stroke({ width: 1.5, color: 0xe2e8f0 });
        const e = this.statik.empfang?.(t.id);
        if (e?.letzte) {
          const alt = e.jetzt - e.letzte.t;
          if (alt >= 0 && alt < 0.35) {
            const u = alt / 0.35;
            g.circle(m.x, m.y, (0.04 + 0.1 * u) * blick.skala)
              .stroke({ width: 3, color: e.letzte.art === "echo" ? 0xfb923c : 0xfacc15, alpha: 1 - u });
          }
        }
      }
      if (t.art === "schallwand" && f.art === "kasten") {
        const teil = { ...t, pos: lage(t).pos, winkel: lage(t).winkel };
        const pt = (x: number, y: number) => zumBild(weltpunkt(teil, { x, y }), blick);
        // Ziegelfugen quer über die Wand.
        for (let k = 1; k < 8; k++) {
          const y = -f.h / 2 + (f.h * k) / 8;
          const a = pt(-f.b / 2, y), b = pt(f.b / 2, y);
          g.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ width: 1, color: 0x292524, alpha: 0.6 });
        }
      }
      // Wer Schall abgibt, sendet Wellenringe — kräftiger bei mehr Leistung, sonst unsichtbar.
      if ((t.art === "glocke" || t.art === "stimmgabel" || t.art === "lautsprecher") && f.art === "kasten") {
        const p = this.statik.schall?.(t.id) ?? 0;
        if (p > 1e-6) {
          const m = zumBild(lage(t).pos, blick);
          const stark = Math.min(1, Math.log10(p / 1e-6) / 4);
          const phase = (performance.now() / 1600) % 1;
          for (let k = 0; k < 3; k++) {
            const u = (phase + k / 3) % 1;
            g.circle(m.x, m.y, (0.04 + 0.28 * u) * blick.skala)
              .stroke({ width: 2, color: 0x38bdf8, alpha: (1 - u) * (0.25 + 0.55 * stark) });
          }
        }
      }
      // Das Elektroskop: Kugel oben, Stab, zwei Blättchen, die sich spreizen — um den Winkel aus der Rechnung.
      if (t.art === "elektroskop" && f.art === "kasten") {
        const teil = { ...t, pos: lage(t).pos, winkel: lage(t).winkel };
        const pt = (x: number, y: number) => zumBild(weltpunkt(teil, { x, y }), blick);
        const th = this.statik.ausschlag?.(t.id) ?? 0;
        const stab = [pt(0, f.h * 0.35), pt(0, -f.h * 0.05)];
        g.moveTo(stab[0].x, stab[0].y).lineTo(stab[1].x, stab[1].y).stroke({ width: 3, color: 0x334155, cap: "round" });
        const kopf = pt(0, f.h * 0.42);
        g.circle(kopf.x, kopf.y, 0.05 * blick.skala).fill({ color: 0xcbd5e1 }).stroke({ width: 1.5, color: 0x334155 });
        const laenge = 0.07;
        const wurzel = pt(0, -f.h * 0.05);
        for (const s of [-1, 1]) {
          const spitze = pt(s * Math.sin(th) * laenge, -f.h * 0.05 - Math.cos(th) * laenge);
          g.moveTo(wurzel.x, wurzel.y).lineTo(spitze.x, spitze.y).stroke({ width: 2.5, color: 0xd4a017, cap: "round" });
        }
      }

      // Runde Teile bekommen einen Glanzpunkt, Scheiben eine Nabe.
      if (f.art === "kreis") {
        const m = zumBild(weltpunkt({ ...t, pos: l.pos, winkel: l.winkel }, f.mitte), blick);
        const r = f.r * blick.skala;
        g.circle(m.x - r * 0.35, m.y - r * 0.35, Math.max(1, r * 0.22)).fill({ color: 0xffffff, alpha: glas ? 0.7 : 0.35 });
        if (t.art === "scheibe") {
          // Eine Speiche zeigt, dass sie sich dreht.
          const e = zumBild(weltpunkt({ ...t, pos: l.pos, winkel: l.winkel }, { x: f.r * 0.8, y: 0 }), blick);
          g.moveTo(m.x, m.y).lineTo(e.x, e.y).stroke({ width: 2, color: toene(grund, -0.4) });
          g.circle(m.x, m.y, Math.max(2, r * 0.12)).fill({ color: toene(grund, -0.3) });
        }
      }

      g.poly(flach(ps)).stroke({
        width: buchseite ? 1.8 : 1,
        color: buchseite ? toene(warmfarbe, -0.45) : toene(grund, -0.55),
        alpha: buchseite ? 1 : 0.9,
      });
    }

    if (was === "koerper" && istElektrisch(t.art)) this.zeichneBauteil(t, lage(t), blick, glut);

    // Das Massestück trägt eine Öse oben.
    if (was === "koerper" && t.art === "massestueck") {
      const l = lage(t);
      const s = typ.formen(t)[0] as Extract<Form, { art: "kasten" }>;
      const oese = zumBild(weltpunkt({ ...t, pos: l.pos, winkel: l.winkel }, { x: 0, y: s.h / 2 + s.h * 0.12 }), blick);
      g.circle(oese.x, oese.y, Math.max(2, s.h * 0.12 * blick.skala)).stroke({ width: 1.5, color: 0x8a6d12 });
    }
  }

  /**
   * Das Feldbild: kleine Eisenfeilspäne auf einem Raster, die sich längs des
   * Feldes legen. Länge und Helligkeit folgen der Stärke, logarithmisch, weil
   * das Feld mit der dritten Potenz des Abstands abfällt.
   */
  private zeichneFeld(feld: (p: Punkt) => Punkt, blick: Blick) {
    const g = this.oben;
    const raster = 28;
    const nx = Math.ceil(blick.breite / raster), ny = Math.ceil(blick.hoehe / raster);
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < ny; j++) {
        const bx = (i + 0.5) * raster, by = (j + 0.5) * raster;
        const p = { x: blick.mitte.x + (bx - blick.breite / 2) / blick.skala, y: blick.mitte.y - (by - blick.hoehe / 2) / blick.skala };
        const B = feld(p);
        const st = Math.hypot(B.x, B.y);
        if (st < 1e-6) continue;
        // Bildrichtung: y zeigt im Bild nach unten.
        const dx = B.x / st, dy = -B.y / st;
        const hell = Math.min(1, Math.max(0.12, 0.2 + 0.18 * Math.log10(st / 1e-5)));
        const l = raster * 0.36;
        g.moveTo(bx - dx * l, by - dy * l).lineTo(bx + dx * l, by + dy * l)
          .stroke({ width: 1.4, color: buchseite ? 0x475569 : 0x94a3b8, alpha: hell, cap: "round" });
      }
    }
  }

  /**
   * Die elektrischen Feldlinien: von jeder positiven Ladung nach außen oder zur negativen hin,
   * mit einem Pfeil in der Mitte, der die Richtung zeigt (die Kraft auf eine positive Probeladung).
   */
  /** Ein Funke: eine zackige Linie mit Leuchthof, die in 0,4 s verblasst. */
  private zeichneFunken(funken: { von: Punkt; nach: Punkt; alter: number }[], blick: Blick) {
    const g = this.oben;
    for (const f of funken) {
      const a = zumBild(f.von, blick), b = zumBild(f.nach, blick);
      const dx = b.x - a.x, dy = b.y - a.y, laenge = Math.hypot(dx, dy) || 1;
      const nx = -dy / laenge, ny = dx / laenge;
      const stark = Math.max(0, 1 - f.alter / 0.4);
      // Ein Zackenmuster, das alle 60 ms neu gewürfelt wird: so flackert der Funke.
      let z = Math.floor(f.alter / 0.06) * 7919 + 13;
      const zufall = () => { z = (z * 1103515245 + 12345) & 0x7fffffff; return z / 0x7fffffff - 0.5; };
      const n = 9, punkte: Punkt[] = [];
      for (let k = 0; k <= n; k++) {
        const s = k / n, ab = k === 0 || k === n ? 0 : zufall() * laenge * 0.09;
        punkte.push({ x: a.x + dx * s + nx * ab, y: a.y + dy * s + ny * ab });
      }
      for (const [breite, farbe, alpha] of [[9, 0xa5b4fc, 0.25], [4, 0xe0e7ff, 0.6], [1.6, 0xffffff, 1]] as const) {
        g.moveTo(punkte[0].x, punkte[0].y);
        for (const p of punkte.slice(1)) g.lineTo(p.x, p.y);
        g.stroke({ width: breite, color: farbe, alpha: alpha * stark, join: "round", cap: "round" });
      }
    }
  }

  private zeichneFeldlinien(holen: (g: Grenzen) => Feldlinie[], blick: Blick) {
    const g = this.oben;
    const hb = blick.breite / 2 / blick.skala, hh = blick.hoehe / 2 / blick.skala;
    const linien = holen({ x0: blick.mitte.x - hb, x1: blick.mitte.x + hb, y0: blick.mitte.y - hh, y1: blick.mitte.y + hh });
    const farbe = buchseite ? 0x0369a1 : 0x7dd3fc;
    for (const l of linien) {
      const ps = l.punkte.map(p => zumBild(p, blick));
      if (ps.length < 2) continue;
      g.moveTo(ps[0].x, ps[0].y);
      for (const p of ps.slice(1)) g.lineTo(p.x, p.y);
      g.stroke({ width: 1.6, color: farbe, alpha: 0.85, join: "round", cap: "round" });
      // Der Pfeil sitzt auf dem halben Weg.
      const m = Math.floor(ps.length / 2);
      if (m < 1 || m + 1 >= ps.length) continue;
      const a = ps[m - 1], b = ps[m + 1], p = ps[m];
      const w = Math.atan2(b.y - a.y, b.x - a.x), r = 7;
      g.moveTo(p.x - r * Math.cos(w - 0.45), p.y - r * Math.sin(w - 0.45)).lineTo(p.x, p.y)
        .lineTo(p.x - r * Math.cos(w + 0.45), p.y - r * Math.sin(w + 0.45))
        .stroke({ width: 1.6, color: farbe, alpha: 0.95, join: "round", cap: "round" });
    }
  }

  /**
   * Die Strahlen — zwei Striche übereinander: ein breiter Schein und ein Kern.
   *
   * Die Helligkeit folgt der Leistung, aber logarithmisch: zwischen einem
   * Strahl mit 0,1 W und einem mit 100 W liegt sonst nichts Sichtbares mehr,
   * weil der erste schon unsichtbar und der zweite längst weiß ist.
   */
  private zeichneStrahlen(strahlen: { von: Punkt; nach: Punkt; leistung: number; lambda?: number }[], blick: Blick) {
    const g = this.oben;
    for (const s of strahlen) {
      const a = zumBild(s.von, blick), b = zumBild(s.nach, blick);
      const hell = Math.min(1, 0.25 + 0.16 * Math.log1p(Math.max(0, s.leistung)));
      // Ein Strahl mit Farbe wird in seiner Farbe gezeichnet — sonst sieht man im Prisma nichts.
      const farbig = s.lambda !== undefined ? wellenlaengeFarbe(s.lambda) : null;
      g.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ width: 5, color: farbig ?? FARBE.glut, alpha: 0.18 * hell });
      g.moveTo(a.x, a.y).lineTo(b.x, b.y)
        .stroke({ width: 1.5, color: farbig ?? (buchseite ? 0xb45309 : 0xfffbeb), alpha: farbig !== null ? Math.max(0.7, hell) : hell });
    }
  }

  /**
   * Das Sinnbild eines elektrischen Bauteils — wie im Schaltplan, nur auf dem Gehäuse.
   *
   * Der Kasten allein sähe bei allen gleich aus; erst die beiden Klemmen und
   * das Zeichen darin sagen, was man vor sich hat. Das Lämpchen glüht nach
   * seiner Leistung, der Schalter zeigt seine Stellung — beides liest man im
   * Versuch lieber an der Wand ab als in einer Tabelle.
   */
  private zeichneBauteil(t: Teil, l: { pos: Punkt; winkel: number }, blick: Blick, glut: number) {
    const g = this.teile;
    const form = teilTyp(t.art)?.formen(t)[0];
    if (form?.art !== "kasten") return;
    const teil = { ...t, pos: l.pos, winkel: l.winkel };
    const bild = (x: number, y: number) => zumBild(weltpunkt(teil, { x, y }), blick);
    const s = blick.skala;
    const [links, rechts] = pole(t);

    if ((t.art === "lampe" || t.art === "led") && glut > 0) {
      const m = bild(0, 0);
      const r = (form.b / 2) * s;
      for (const [f, a] of [[2.2, 0.16], [1.5, 0.3], [1, 0.75]] as const) {
        g.circle(m.x, m.y, r * f).fill({ color: FARBE.glut, alpha: a * Math.min(1, glut) });
      }
    }

    // Die Klemmen: dort steckt das Kabel.
    for (const p of [links, rechts]) {
      const k = bild(p.x, p.y);
      g.circle(k.x, k.y, Math.max(2, 0.008 * s)).fill({ color: FARBE.klemme }).stroke({ width: 1, color: 0x7c5c00 });
    }

    const strich = { width: Math.max(1.5, 0.004 * s), color: FARBE.strich };
    const linie = (punkte: [number, number][]) => {
      const ps = punkte.map(([x, y]) => bild(x, y));
      g.moveTo(ps[0].x, ps[0].y);
      for (const p of ps.slice(1)) g.lineTo(p.x, p.y);
      g.stroke({ ...strich, join: "round", cap: "round" });
    };
    const h = form.h / 2, b = form.b / 2;

    if (t.art === "batterie") {
      // Lang und kurz: der lange Strich ist der Pluspol, und der sitzt rechts.
      linie([[-0.02, -h * 0.55], [-0.02, h * 0.55]]);
      linie([[0.02, -h * 0.8], [0.02, h * 0.8]]);
      linie([[b * 0.55, h * 0.45], [b * 0.75, h * 0.45]]);
      linie([[b * 0.65, h * 0.35], [b * 0.65, h * 0.55]]);
    } else if (t.art === "wechselquelle") {
      // Kreis mit Sinuswelle: das Zeichen der Wechselspannungsquelle.
      const m = bild(0, 0);
      g.circle(m.x, m.y, Math.max(4, h * 0.85 * s)).stroke(strich);
      const welle: [number, number][] = [];
      for (let i = 0; i <= 16; i++) welle.push([-h * 0.55 + (h * 1.1 * i) / 16, Math.sin((i / 16) * Math.PI * 2) * h * 0.35]);
      linie(welle);
      linie([[-b, 0], [-h * 0.85, 0]]);
      linie([[h * 0.85, 0], [b, 0]]);
    } else if (t.art === "oszilloskop") {
      // Ein Kasten mit einer Sinuskurve darin, die Anschlüsse seitlich.
      linie([[-b * 0.7, -h * 0.9], [b * 0.7, -h * 0.9], [b * 0.7, h * 0.9], [-b * 0.7, h * 0.9], [-b * 0.7, -h * 0.9]]);
      const kurve: [number, number][] = [];
      for (let i = 0; i <= 16; i++) kurve.push([-b * 0.5 + (b * i) / 16, Math.sin((i / 16) * Math.PI * 2) * h * 0.5]);
      linie(kurve);
      linie([[-b, 0], [-b * 0.7, 0]]);
      linie([[b * 0.7, 0], [b, 0]]);
    } else if (t.art === "zaehler") {
      // Ein Kasten mit Zählwerk: drei Ziffernfelder.
      for (const dx of [-0.6, 0, 0.6]) {
        const a1 = bild(b * (dx - 0.25), -h * 0.45), a2 = bild(b * (dx + 0.25), h * 0.45);
        g.rect(Math.min(a1.x, a2.x), Math.min(a1.y, a2.y), Math.abs(a2.x - a1.x), Math.abs(a2.y - a1.y)).stroke(strich);
      }
    } else if (t.art === "voltmeter" || t.art === "amperemeter") {
      // Ein Kreis mit V oder A: die Zeichen der Messgeräte.
      const m = bild(0, 0);
      g.circle(m.x, m.y, Math.max(4, h * 0.9 * s)).stroke(strich);
      if (t.art === "voltmeter") linie([[-h * 0.4, -h * 0.45], [0, h * 0.45], [h * 0.4, -h * 0.45]]);
      else linie([[-h * 0.4, h * 0.45], [0, -h * 0.45], [h * 0.4, h * 0.45], [h * 0.2, 0], [-h * 0.2, 0]]);
      linie([[-b, 0], [-h * 0.9, 0]]);
      linie([[h * 0.9, 0], [b, 0]]);
    } else if (t.art === "tastkopf") {
      // Ein Kreis mit V: das Zeichen des Spannungsmessers.
      const m = bild(0, 0);
      g.circle(m.x, m.y, Math.max(4, h * 0.9 * s)).stroke(strich);
      linie([[-h * 0.4, h * 0.45], [0, -h * 0.45], [h * 0.4, h * 0.45]]);
      linie([[-b, 0], [-h * 0.9, 0]]);
      linie([[h * 0.9, 0], [b, 0]]);
    } else if (t.art === "widerstand") {
      const zacken: [number, number][] = [[-b * 0.6, 0]];
      for (let i = 0; i < 6; i++) zacken.push([-b * 0.6 + (b * 1.2 * (i + 0.5)) / 6, (i % 2 ? -1 : 1) * h * 0.55]);
      zacken.push([b * 0.6, 0]);
      linie(zacken);
    } else if (t.art === "lampe") {
      const m = bild(0, 0);
      g.circle(m.x, m.y, Math.max(3, b * 0.6 * s)).stroke(strich);
      linie([[-b * 0.42, -h * 0.42], [b * 0.42, h * 0.42]]);
      linie([[-b * 0.42, h * 0.42], [b * 0.42, -h * 0.42]]);
    } else if (t.art === "diode" || t.art === "led") {
      // Das Dreieck zeigt in Stromrichtung — von der Anode (rechts) zur Kathode (links) —,
      // der Balken ist die Kathode.
      linie([[b * 0.45, -h * 0.7], [b * 0.45, h * 0.7], [-b * 0.4, 0], [b * 0.45, -h * 0.7]]);
      linie([[-b * 0.4, -h * 0.7], [-b * 0.4, h * 0.7]]);
      if (t.art === "led") {
        // Zwei Pfeile, die vom Bauteil wegzeigen: es strahlt.
        for (const dy of [0.05, 0.4]) {
          linie([[b * 0.1, h * (1.0 + dy)], [b * 0.55, h * (1.55 + dy)]]);
          linie([[b * 0.55, h * (1.25 + dy)], [b * 0.55, h * (1.55 + dy)], [b * 0.25, h * (1.55 + dy)]]);
        }
      }
    } else if (t.art === "ldr") {
      // Das Widerstandsrechteck, darüber zwei Pfeile: Licht fällt ein.
      linie([[-b * 0.6, -h * 0.4], [b * 0.6, -h * 0.4], [b * 0.6, h * 0.4], [-b * 0.6, h * 0.4], [-b * 0.6, -h * 0.4]]);
      for (const dx of [-0.2, 0.2]) {
        linie([[b * (dx - 0.25), h * 1.5], [b * dx, h * 0.6]]);
        linie([[b * dx, h * 0.6], [b * dx - 0.02 * b, h * 0.95], [b * dx + 0.18 * b, h * 0.85], [b * dx, h * 0.6]]);
      }
    } else if (t.art === "solarzelle") {
      // Eine Diode mit zwei Pfeilen, die hineinzeigen: Licht wird zu Strom.
      linie([[b * 0.3, -h * 0.5], [b * 0.3, h * 0.5], [-b * 0.25, 0], [b * 0.3, -h * 0.5]]);
      linie([[-b * 0.25, -h * 0.5], [-b * 0.25, h * 0.5]]);
      for (const dy of [0.05, 0.4]) {
        linie([[b * 0.55, h * (1.55 + dy)], [b * 0.1, h * (1.0 + dy)]]);
        linie([[b * 0.1, h * (1.25 + dy)], [b * 0.1, h * (1.0 + dy)], [b * 0.4, h * (1.0 + dy)]]);
      }
    } else if (t.art === "lautsprecher") {
      // Ein Kasten mit Membran: das Trapez öffnet sich nach vorn.
      linie([[-b * 0.7, -h * 0.35], [-b * 0.3, -h * 0.35], [b * 0.6, -h * 0.85], [b * 0.6, h * 0.85], [-b * 0.3, h * 0.35], [-b * 0.7, h * 0.35], [-b * 0.7, -h * 0.35]]);
    } else if (t.art === "schalter") {
      const zu = (t.werte.geschlossen ?? 1) >= 0.5;
      linie([[-b, 0], [-b * 0.5, 0]]);
      linie([[b * 0.5, 0], [b, 0]]);
      linie([[-b * 0.5, 0], zu ? [b * 0.5, 0] : [b * 0.35, h * 0.9]]);
    } else if (t.art === "spule") {
      // Windungen: vier Bögen längs der Achse; ein Eisenkern liegt als Doppelstrich darunter.
      const n = 4, von = -b * 0.8, schritt = (b * 1.6) / n;
      const a0 = bild(-b, 0);
      g.moveTo(a0.x, a0.y);
      const e0 = bild(von, 0);
      g.lineTo(e0.x, e0.y);
      for (let i = 0; i < n; i++) {
        const m = bild(von + schritt * (i + 0.5), h * 1.6), e = bild(von + schritt * (i + 1), 0);
        g.quadraticCurveTo(m.x, m.y, e.x, e.y);
      }
      const a1 = bild(b, 0);
      g.lineTo(a1.x, a1.y).stroke({ ...strich, join: "round", cap: "round" });
      if ((t.werte.kern ?? 0) >= 0.5) {
        linie([[von, -h * 0.35], [-von, -h * 0.35]]);
        linie([[von, -h * 0.2], [-von, -h * 0.2]]);
      }
      // Ein Joch ist ein geschlossener Eisenring um die Spule.
      if (Math.round(t.werte.joch ?? 0) > 0) {
        linie([[-b * 0.9, -h * 1.25], [b * 0.9, -h * 1.25], [b * 0.9, h * 1.25], [-b * 0.9, h * 1.25], [-b * 0.9, -h * 1.25]]);
      }
    } else if (t.art === "kondensator" || t.art === "plattenkondensator") {
      // Zwei Platten und das Feld dazwischen. Plattenabstand und -größe sind beim Plattenkondensator echt (verstellbar),
      // die Feldlinien zeigen von Plus nach Minus, und die Vorzeichen auf den Platten zählen die Ladung grob mit.
      const k = this.statik.kondensator?.(t.id);
      const platte = t.art === "plattenkondensator";
      const u = k?.u ?? 0;
      const plus = u >= 0 ? 1 : -1;
      const hs = platte ? 0.012 + (((t.werte.abstand ?? 0.002) - 0.0005) / 0.0095) * (b * 0.62 - 0.012) : 0.014;
      const ph = platte ? h * 0.9 * (0.4 + (0.6 * (Math.sqrt(t.werte.flaeche ?? 0.01) - 0.0447)) / (0.2 - 0.0447)) : h * 0.75;
      const er = t.werte.epsr ?? 1;
      if (platte && er > 1) {
        const ps = [[-hs, -ph], [hs, -ph], [hs, ph], [-hs, ph]].map(([x, y]) => bild(x, y));
        g.poly(ps.flatMap(p => [p.x, p.y])).fill({ color: 0x7dd3fc, alpha: 0.12 + 0.3 * (Math.log(er) / Math.log(80)) });
      }
      linie([[-b, 0], [-hs, 0]]);
      linie([[hs, 0], [b, 0]]);
      for (const x of [-hs, hs]) {
        const ps = [bild(x, -ph), bild(x, ph)];
        g.moveTo(ps[0].x, ps[0].y).lineTo(ps[1].x, ps[1].y).stroke({ ...strich, width: strich.width * 1.7, cap: "round" });
      }
      const staerke = platte ? Math.abs(k?.feld ?? 0) / 6000 : Math.abs(u) / 12;
      if (staerke > 0.01) {
        const feldfarbe = { width: Math.max(1, strich.width * 0.7), color: buchseite ? 0x0369a1 : 0x7dd3fc, alpha: Math.min(1, 0.25 + 0.75 * staerke) };
        const von = plus * hs, nach = -plus * hs;
        for (let j = 0; j < 5; j++) {
          const y = ph * (-0.8 + (1.6 * j) / 4);
          const a = bild(von, y), e = bild(nach, y);
          g.moveTo(a.x, a.y).lineTo(e.x, e.y).stroke(feldfarbe);
          const m = bild(0, y), r = Math.max(2.5, 0.0045 * s);
          const w = Math.atan2(e.y - a.y, e.x - a.x);
          g.moveTo(m.x - r * Math.cos(w - 0.5), m.y - r * Math.sin(w - 0.5)).lineTo(m.x + r * 0.3 * Math.cos(w), m.y + r * 0.3 * Math.sin(w))
            .lineTo(m.x - r * Math.cos(w + 0.5), m.y - r * Math.sin(w + 0.5)).stroke(feldfarbe);
        }
        // Am Rand biegen sich die Linien nach außen: das Streufeld.
        for (const sy of [-1, 1]) {
          const a = bild(von, sy * ph), c = bild(0, sy * ph * 1.5), e = bild(nach, sy * ph);
          g.moveTo(a.x, a.y).quadraticCurveTo(c.x, c.y, e.x, e.y).stroke({ ...feldfarbe, alpha: feldfarbe.alpha * 0.6 });
        }
      }
      // Je mehr Ladung, desto mehr Vorzeichen auf den Platten.
      const n = Math.min(6, Math.round(Math.abs(k?.q ?? 0) / (platte ? 1.2e-10 : 4e-3)));
      for (let j = 0; j < n; j++) {
        const y = ph * (-0.85 + (1.7 * (j + 0.5)) / n);
        const r = Math.max(2, 0.006 * s);
        const p = bild(plus * (hs + 0.012), y), q = bild(-plus * (hs + 0.012), y);
        g.moveTo(p.x - r, p.y).lineTo(p.x + r, p.y).moveTo(p.x, p.y - r).lineTo(p.x, p.y + r).stroke({ width: 1.5, color: 0xef4444, cap: "round" });
        g.moveTo(q.x - r, q.y).lineTo(q.x + r, q.y).stroke({ width: 1.5, color: 0x3b82f6, cap: "round" });
      }
    } else if (t.art === "motor") {
      const m = bild(0, 0);
      g.circle(m.x, m.y, Math.max(4, h * 0.7 * s)).stroke(strich);
      // Ein »M« im Kreis, wie im Schaltplan.
      linie([[-h * 0.3, -h * 0.35], [-h * 0.3, h * 0.35], [0, -h * 0.05], [h * 0.3, h * 0.35], [h * 0.3, -h * 0.35]]);
    }
  }

  /** Die obere oder untere Kante eines Kastens — für Licht und Schatten. */
  private kante(f: Form, t: Teil, l: { pos: Punkt; winkel: number }, blick: Blick, seite: "oben" | "unten"): [Punkt, Punkt] | null {
    if (f.art !== "kasten") return null;
    const y = f.mitte.y + (seite === "oben" ? f.h / 2 : -f.h / 2);
    const teil = { ...t, pos: l.pos, winkel: l.winkel };
    return [
      zumBild(weltpunkt(teil, { x: f.mitte.x - f.b / 2, y }), blick),
      zumBild(weltpunkt(teil, { x: f.mitte.x + f.b / 2, y }), blick),
    ];
  }

  private maserung(g: Graphics, f: Extract<Form, { art: "kasten" }>, t: Teil, l: { pos: Punkt; winkel: number }, blick: Blick, grund: number) {
    if (f.h * blick.skala < 6) return;
    const teil = { ...t, pos: l.pos, winkel: l.winkel };
    // Die Linien sitzen fest am Brett (aus der Id abgeleitet), damit sie beim
    // Neuzeichnen nicht flimmern.
    const saat = [...t.id].reduce((s, c) => s + c.charCodeAt(0), 0);
    for (let i = 1; i <= 3; i++) {
      const y = f.mitte.y - f.h / 2 + (f.h * i) / 4 + (((saat * i) % 7) - 3) * f.h * 0.02;
      const a = zumBild(weltpunkt(teil, { x: f.mitte.x - f.b / 2 * 0.95, y }), blick);
      const m = zumBild(weltpunkt(teil, { x: f.mitte.x, y: y + f.h * 0.06 * ((saat + i) % 2 ? 1 : -1) }), blick);
      const b = zumBild(weltpunkt(teil, { x: f.mitte.x + f.b / 2 * 0.95, y }), blick);
      g.moveTo(a.x, a.y).quadraticCurveTo(m.x, m.y, b.x, b.y).stroke({ width: 1, color: toene(grund, -0.25), alpha: 0.6 });
    }
  }

  private umrande(t: Teil, lage: Lage, blick: Blick, c: number, breite: number) {
    const typ = teilTyp(t.art);
    if (!typ) return;
    for (const f of typ.formen(t)) {
      const ps = this.umrissPunkte(f, t, lage, blick);
      this.oben.poly(ps.flatMap(p => [p.x, p.y])).stroke({ width: breite, color: c });
    }
  }

  // ── Verbinder ───────────────────────────────────────────────────────────────

  private zeichneVerbinder(
    v: Verbinder, aufbau: Aufbau, lage: Lage, blick: Blick, frei?: number, ablauf?: Punkt, bahn?: Punkt[],
  ) {
    if (v.art === "seil" && (v.ueber?.length ?? 0) > 0) {
      this.zeichneSeilUeberRollen(v, bahn ?? verbinderWeg(aufbau, v, lage), blick, frei);
      return;
    }
    const [roh, pb] = verbinderEnden(aufbau, v, lage);
    // Bei einer Winde läuft das Seil an einer festen Stelle von der Trommel —
    // gezeichnet wird, woran der Löser wirklich zieht.
    const pa = ablauf ?? roh;
    const a = zumBild(pa, blick), b = zumBild(pb, blick);
    const g = this.teile;

    if (v.art === "seil") {
      // Ein schlaffes Seil hängt durch — um so viel, wie es länger ist als der Abstand.
      const laenge = frei ?? ((v.werte.laenge ?? 0) > 0 ? v.werte.laenge : this.gespannt(aufbau, v));
      const abstand = Math.hypot(pb.x - pa.x, pb.y - pa.y);
      const durchhang = Math.max(0, laenge - abstand) * 0.6 * blick.skala;
      const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + durchhang };
      g.moveTo(a.x, a.y).quadraticCurveTo(m.x, m.y, b.x, b.y).stroke({ width: 2.5, color: FARBE.seil, cap: "round" });
      this.wandpunkt(g, v, a, b);
      return;
    }
    if (v.art === "kabel") {
      // Litze hängt durch; sie zieht nichts, also hängt sie so, wie sie liegt.
      const durchhang = Math.min(40, 0.18 * Math.hypot(b.x - a.x, b.y - a.y));
      const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + durchhang };
      g.moveTo(a.x, a.y).quadraticCurveTo(m.x, m.y, b.x, b.y)
        .stroke({ width: 2.5, color: FARBE.kabel, cap: "round" });
      for (const p of [a, b]) g.circle(p.x, p.y, 3).fill({ color: FARBE.klemme });
      return;
    }
    if (v.art === "feder") {
      this.feder(g, a, b, FARBE.feder, 1);
      this.wandpunkt(g, v, a, b);
      return;
    }

    // Achse und Schraube sitzen an einem Punkt.
    const zurWand = v.a.teil === null || v.b.teil === null;
    if (zurWand) g.circle(a.x, a.y, 7).fill({ color: FARBE.loch }).stroke({ width: 1, color: FARBE.lochRand });
    if (v.art === "achse") {
      g.circle(a.x, a.y, 5).fill({ color: FARBE.stahl }).stroke({ width: 1, color: 0x475569 });
      g.circle(a.x, a.y, 1.8).fill({ color: 0x1e293b });
    } else {
      g.circle(a.x, a.y, 4).fill({ color: 0x94a3b8 }).stroke({ width: 1, color: 0x334155 });
      g.moveTo(a.x - 2.5, a.y - 2.5).lineTo(a.x + 2.5, a.y + 2.5).stroke({ width: 1.2, color: 0x334155 });
      g.moveTo(a.x - 2.5, a.y + 2.5).lineTo(a.x + 2.5, a.y - 2.5).stroke({ width: 1.2, color: 0x334155 });
    }
  }

  /**
   * Ein Seil über Rollen: ein Zug von Strang zu Strang.
   *
   * Durchhang wird auf die Stränge verteilt, je nach ihrer Länge — sonst sähe
   * ein schlaffer Flaschenzug straff aus.
   */
  private zeichneSeilUeberRollen(v: Verbinder, weg: Punkt[], blick: Blick, frei?: number) {
    const g = this.teile;
    const laengen = weg.slice(1).map((p, i) => Math.hypot(p.x - weg[i].x, p.y - weg[i].y));
    const gespannt = laengen.reduce((a, b) => a + b, 0);
    const laenge = frei ?? ((v.werte.laenge ?? 0) > 0 ? v.werte.laenge : gespannt);
    const ueberschuss = Math.max(0, laenge - gespannt);

    const bild = weg.map(p => zumBild(p, blick));
    for (let i = 0; i + 1 < bild.length; i++) {
      const a = bild[i], b = bild[i + 1];
      const anteil = gespannt > 0 ? laengen[i] / gespannt : 0;
      const durchhang = ueberschuss * anteil * 0.6 * blick.skala;
      const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + durchhang };
      g.moveTo(a.x, a.y).quadraticCurveTo(m.x, m.y, b.x, b.y).stroke({ width: 2.5, color: FARBE.seil, cap: "round" });
    }
    this.wandpunkt(g, v, bild[0], bild[bild.length - 1]);
  }

  /** Die Länge, auf die ein Seil beim Bauen gespannt war. */
  private gespannt(aufbau: Aufbau, v: Verbinder): number {
    const [a, b] = verbinderEnden(aufbau, v);
    return Math.hypot(b.x - a.x, b.y - a.y);
  }

  /** Wo ein Seil oder eine Feder an der Wand hängt, sitzt ein Haken im Loch. */
  private wandpunkt(g: Graphics, v: Verbinder, a: Punkt, b: Punkt) {
    for (const [ende, p] of [[v.a, a], [v.b, b]] as const) {
      if (ende.teil !== null) continue;
      g.circle(p.x, p.y, 6).fill({ color: FARBE.loch }).stroke({ width: 1, color: FARBE.lochRand });
      g.circle(p.x, p.y, 3).fill({ color: FARBE.stahl });
    }
  }

  private feder(g: Graphics, a: Punkt, b: Punkt, c: number, alpha: number) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l, ny = dx / l;
    const windungen = 10, breite = 6;
    g.moveTo(a.x, a.y);
    for (let i = 1; i < windungen * 2; i++) {
      const t = i / (windungen * 2);
      const s = i % 2 ? breite : -breite;
      g.lineTo(a.x + dx * t + nx * s, a.y + dy * t + ny * s);
    }
    g.lineTo(b.x, b.y).stroke({ width: 1.5, color: c, alpha, join: "round" });
  }
}
