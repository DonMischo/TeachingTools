/**
 * Die Wellenwanne: Wasserwellen in der Fläche, von oben gesehen.
 *
 *     ∂²u/∂t² = ∇ · ( c² ∇u ) − γ · ∂u/∂t
 *
 * u ist die Wasserhöhe über dem Ruhespiegel, c die Wellengeschwindigkeit. Sie
 * hängt von der Wassertiefe ab (c² = g·h) und darf deshalb von Ort zu Ort
 * verschieden sein: im Flachen laufen die Wellen langsamer. Die Wanne ist in
 * Zellen von einem Zentimeter geteilt; gerechnet wird mit dem Leapfrog-
 * Verfahren, in der Flussform, so dass an jeder Grenze zwischen zwei Zellen
 * genau das fließt, was auf der anderen Seite ankommt.
 *
 * Nichts davon ist eingebaut, was das Schulbuch zeigt — es fällt heraus:
 *
 * - **Reflexion:** an einer Wand fließt nichts hindurch (c² = 0 an der Fläche).
 *   Eine ebene Welle, die schräg auf die Wand trifft, läuft mit Ausfallswinkel
 *   gleich Einfallswinkel zurück.
 * - **Brechung:** beim Übergang ins Flache sinkt c, die Wellenlänge schrumpft
 *   mit (f bleibt), und die Wellenfronten knicken zum Lot hin ab:
 *   sin α / sin β = c₁ / c₂.
 * - **Beugung:** hinter einem Spalt breitet sich die Welle fächerförmig aus,
 *   umso mehr, je enger der Spalt im Vergleich zur Wellenlänge ist.
 *   Das erste Minimum liegt bei sin α = λ / b.
 * - **Interferenz:** zwei Erreger, oder ein Doppelspalt, ergeben Linien, auf
 *   denen die Wellen sich verstärken (Gangunterschied k·λ) oder auslöschen
 *   ((k + ½)·λ).
 *
 * **Ränder:** offen heißt »Strand«: ein Streifen, in dem die Wellen auslaufen,
 * als wären sie in die Weite gelaufen. Wand heißt: sie werden zurückgeworfen.
 *
 * Die Wanne läuft in Zeitlupe — c = 0,3 m/s —, damit man die Wellen laufen sieht.
 * Gerechnet wird mit so vielen Unterschritten je Takt, dass die Welle eine
 * Zelle nie in einem Schritt überspringt (Courant-Zahl ≤ 0,6; die Grenze in
 * 2D ist 0,707).
 */
import type { Aufbau, Teil } from "./modell";

export const ZELLE = 0.01;
/** Wellengeschwindigkeit im tiefen Wasser in m/s. */
export const C_TIEF = 0.3;
const COURANT = 0.6;
const MAX_ZELLEN = 170;
/** Innere Reibung in 1/s: ohne sie liefe jede Welle für immer. */
const DAEMPFUNG = 0.08;
/** Breite des Strands in Zellen und seine größte Dämpfung in 1/s. */
const STRAND = 12;
const STRAND_STAERKE = 40;
/** Halbmesser der Erreger-Scheibe in Zellen. */
const EMITTER = 3;

/** Wie die Wellen erregt werden. */
export const QUELLE = { punkt: 0, zwei: 1, linie: 2 } as const;
/** Was in der Wanne steht. */
export const HINDERNIS = { frei: 0, spalt: 1, doppel: 2, spiegel: 3, flach: 4 } as const;

export interface Wanne {
  /** Zellen in x- und y-Richtung. */
  nx: number;
  ny: number;
  /** Breite und Höhe in m. */
  breite: number;
  hoehe: number;
  /** Auslenkung je Zelle, Zeile für Zeile von unten (j) nach oben, in m. */
  u: Float32Array;
  /** Mittlere Intensität je Zelle: gleitender Mittelwert von u² (Stand der letzten Perioden), in m². */
  intensitaet: Float32Array;
  /** Wo Wand ist (1) oder Wasser (0). */
  wand: Uint8Array;
  /** Wellengeschwindigkeit je Zelle in m/s. */
  c: Float32Array;
  /** Die Wellengeschwindigkeit im tiefen Wasser und die Wellenlänge dort, in m/s und m. */
  cTief: number;
  lambda: number;
  /** Zeit seit Beginn in s. */
  t: number;
  /** Größte Auslenkung hinter dem Hindernis, bzw. im Feld: ab wann die Welle dort angekommen ist. */
  hinten: number;
  /** Seit wann (s) die Welle hinter dem Hindernis ankommt, oder −1. */
  hintenSeit: number;
  /** Die Quellen in Zellen: [i, j]. */
  quellen: [number, number][];
}

interface Zustand extends Wanne {
  alt: Float32Array;
  phase: number;
  gesendet: number;
  /** Dämpfung je Zelle in 1/s. */
  daempfung: Float32Array;
  /** Wo die Zellen vom Erreger gesetzt werden: Index → Faktor (1). */
  erreger: number[];
  /** Zellen, die den Raum hinter dem Hindernis messen. */
  messfeld: number[];
  /** Zuletzt benutzte Gestaltung, damit ein Umstellen im Versuch neu aufbaut. */
  gestalt: string;
}

export class Wannen {
  private readonly wannen: Teil[];
  private readonly zustand = new Map<string, Zustand>();

  constructor(aufbau: Aufbau) {
    this.wannen = aufbau.teile.filter(t => t.art === "wellenwanne");
  }

  get leer(): boolean { return this.wannen.length === 0; }

  /** Die Wellenlänge im tiefen Wasser bei der Frequenz f. */
  static wellenlaenge(f: number, c = C_TIEF): number { return c / Math.max(1e-6, f); }

  /**
   * Der Winkel, unter dem eine Welle im Flachen weiterläuft (Snellius), in Grad —
   * oder null, wenn sie nicht hineinkommt (kann beim Gang ins Langsamere nicht geschehen).
   */
  static brechung(einfall: number, verhaeltnis: number): number {
    const s = Math.sin((einfall * Math.PI) / 180) * Math.max(1e-6, verhaeltnis);
    return (Math.asin(Math.min(1, s)) * 180) / Math.PI;
  }

  /** Der Winkel des ersten Minimums: sin α = λ / b, in Grad, oder null, wenn der Spalt enger ist als λ. */
  static erstesMinimum(lambda: number, b: number): number | null {
    return lambda < b ? (Math.asin(lambda / b) * 180) / Math.PI : null;
  }

  /** Wie viele Verstärkungslinien (k = 0, ±1, …) zwei Erreger im Abstand d erzeugen: 2·⌊d/λ⌋ + 1. */
  static maxima(d: number, lambda: number): number {
    return 2 * Math.floor(d / lambda + 1e-9) + 1;
  }

  /** Alle Werte aus den Bedienwerten des Teils. */
  private werte(t: Teil, wert: (id: string, k: string) => number | undefined) {
    const v = (k: string, vorgabe: number) => wert(t.id, k) ?? t.werte[k] ?? vorgabe;
    return {
      quelle: Math.round(v("quelle", 0)),
      f: v("frequenz", 2),
      a: v("amplitude", 0.004),
      abstand: v("abstand", 0.2),
      perioden: v("perioden", 0),
      hindernis: Math.round(v("hindernis", 0)),
      spalt: v("spalt", 0.08),
      spaltabstand: v("spaltabstand", 0.2),
      verhaeltnis: v("verhaeltnis", 0.5),
      /** Im Bogenmaß, wie jeder Winkel im Labor. */
      winkel: v("winkel", Math.PI / 6),
      wand: v("rand", 0) > 0.5,
    };
  }

  private bauAuf(t: Teil, w: ReturnType<Wannen["werte"]>): Zustand {
    const B = t.werte.breite ?? 1.2, H = t.werte.hoehe ?? 0.8;
    const nx = Math.min(MAX_ZELLEN, Math.max(30, Math.round(B / ZELLE)));
    const ny = Math.min(MAX_ZELLEN, Math.max(20, Math.round(H / ZELLE)));
    const n = nx * ny;
    const z: Zustand = {
      nx, ny, breite: nx * ZELLE, hoehe: ny * ZELLE,
      u: new Float32Array(n), alt: new Float32Array(n), intensitaet: new Float32Array(n),
      wand: new Uint8Array(n), c: new Float32Array(n).fill(C_TIEF), cTief: C_TIEF, lambda: C_TIEF / w.f,
      t: 0, hinten: 0, hintenSeit: -1, quellen: [], phase: 0, gesendet: 0,
      daempfung: new Float32Array(n), erreger: [], messfeld: [], gestalt: gestalt(w),
    };
    const ix = (i: number, j: number) => j * nx + i;
    const mx = (x: number) => Math.round(x / ZELLE);
    const jMitte = Math.floor(ny / 2);

    // Hindernisse. Ihre Lage ist so gewählt, dass vor ihnen Platz für die Quelle
    // und dahinter Platz für das Muster bleibt.
    const xWand = mx(0.42 * z.breite);
    const dicke = 2;
    if (w.hindernis === HINDERNIS.spalt || w.hindernis === HINDERNIS.doppel) {
      const halb = (b: number) => Math.max(1, Math.round(b / ZELLE / 2));
      for (let j = 0; j < ny; j++) {
        let offen = false;
        if (w.hindernis === HINDERNIS.spalt) {
          offen = Math.abs(j - jMitte) < halb(w.spalt);
        } else {
          const a = Math.round(w.spaltabstand / ZELLE / 2);
          offen = Math.abs(j - (jMitte - a)) < halb(w.spalt) || Math.abs(j - (jMitte + a)) < halb(w.spalt);
        }
        if (offen) continue;
        for (let k = 0; k < dicke; k++) z.wand[ix(xWand + k, j)] = 1;
      }
      // Hinter dem Hindernis messen wir, ob die Welle angekommen ist.
      for (let j = Math.round(ny * 0.2); j < Math.round(ny * 0.8); j++) {
        for (let i = xWand + 6; i < xWand + 12 && i < nx - STRAND; i++) z.messfeld.push(ix(i, j));
      }
    } else if (w.hindernis === HINDERNIS.spiegel) {
      // Eine Wand, gegen das Lot um `winkel` gedreht, durch die Mitte, 0,6 m lang.
      const al = w.winkel;
      const halbe = Math.min(0.3, 0.45 * z.hoehe / Math.max(0.3, Math.cos(al)));
      const cx = 0.62 * z.breite, cy = z.hoehe / 2;
      const schritte = Math.ceil((2 * halbe) / (ZELLE * 0.5));
      for (let s = 0; s <= schritte; s++) {
        const q = -halbe + (2 * halbe * s) / schritte;
        const x = cx + q * Math.sin(al), y = cy + q * Math.cos(al);
        for (let dx = 0; dx < 2; dx++) for (let dy = 0; dy < 2; dy++) {
          const i = mx(x) + dx, j = mx(y) + dy;
          if (i >= 0 && i < nx && j >= 0 && j < ny) z.wand[ix(i, j)] = 1;
        }
      }
      for (let j = Math.round(ny * 0.15); j < Math.round(ny * 0.85); j++) {
        for (let i = mx(0.2 * z.breite); i < mx(0.3 * z.breite); i++) z.messfeld.push(ix(i, j));
      }
    } else if (w.hindernis === HINDERNIS.flach) {
      // Rechts einer geneigten Grenze ist das Wasser flach: c₂ = verhaeltnis · c₁.
      const al = w.winkel;
      const x0 = 0.45 * z.breite, y0 = z.hoehe / 2;
      for (let j = 0; j < ny; j++) {
        for (let i = 0; i < nx; i++) {
          // Abstand von der Grenzgeraden, positiv rechts davon; die Grenze ist um al gegen das Lot gedreht.
          const dx = (i + 0.5) * ZELLE - x0, dy = (j + 0.5) * ZELLE - y0;
          if (dx * Math.cos(al) + dy * Math.sin(al) > 0) z.c[ix(i, j)] = C_TIEF * w.verhaeltnis;
        }
      }
      for (let j = Math.round(ny * 0.3); j < Math.round(ny * 0.7); j++) {
        for (let i = mx(0.8 * z.breite); i < mx(0.85 * z.breite); i++) z.messfeld.push(ix(i, j));
      }
    } else {
      for (let j = Math.round(ny * 0.2); j < Math.round(ny * 0.8); j++) {
        for (let i = mx(0.6 * z.breite); i < mx(0.7 * z.breite); i++) z.messfeld.push(ix(i, j));
      }
    }

    // Quellen.
    // Hinter dem Strand, damit die Quelle nicht in der Dämpfung sitzt; was nach hinten läuft, wird dort geschluckt.
    const xq = w.quelle === QUELLE.linie ? STRAND + 2 : STRAND + 6;
    if (w.quelle === QUELLE.linie) {
      for (let j = 1; j < ny - 1; j++) z.erreger.push(ix(xq, j));
    } else {
      // Der Erreger ist eine kleine Scheibe, kein einzelner Punkt: ein einzelner Punkt strahlt kaum etwas ab.
      const a = Math.round(w.abstand / ZELLE / 2);
      const mitten = w.quelle === QUELLE.zwei ? [jMitte - a, jMitte + a] : [jMitte];
      const radius = w.quelle === QUELLE.zwei ? Math.max(1, Math.min(EMITTER, a - 1)) : EMITTER;
      for (const jq of mitten) {
        z.quellen.push([xq, jq]);
        for (let dj = -radius; dj <= radius; dj++) for (let di = -radius; di <= radius; di++) {
          if (di * di + dj * dj <= radius * radius) z.erreger.push(ix(xq + di, jq + dj));
        }
      }
    }
    // Ein Erreger sitzt nie in der Wand.
    for (const e of z.erreger) z.wand[e] = 0;

    // Dämpfung: die innere Reibung überall, am Rand der Strand.
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        let d = DAEMPFUNG;
        if (!w.wand) {
          const rand = Math.min(i, nx - 1 - i, j, ny - 1 - j);
          if (rand < STRAND) d += STRAND_STAERKE * ((STRAND - rand) / STRAND) ** 2;
        }
        z.daempfung[ix(i, j)] = d;
      }
    }
    return z;
  }

  /** Ein Takt. `wert` liefert die Bedienwerte (Frequenz, Abstand, Hindernis, …). */
  rechne(dt: number, wert: (id: string, k: string) => number | undefined): void {
    for (const t of this.wannen) {
      const w = this.werte(t, wert);
      let z = this.zustand.get(t.id);
      // Stellt man im Versuch ein Hindernis oder die Quelle um, wird neu aufgebaut.
      if (!z || z.gestalt !== gestalt(w)) {
        const alt = z;
        z = this.bauAuf(t, w);
        if (alt) z.t = alt.t;
        this.zustand.set(t.id, z);
      }
      z.lambda = z.cTief / w.f;
      const { nx, ny } = z;
      const cMax = C_TIEF;
      const unter = Math.max(1, Math.ceil((dt * cMax) / (COURANT * ZELLE)));
      const h = dt / unter;
      const r = (h / ZELLE) ** 2;
      const sendet = w.a > 0 && (w.perioden <= 0 || z.gesendet < w.perioden / w.f);
      let neu: Float32Array = new Float32Array(nx * ny);
      for (let s = 0; s < unter; s++) {
        for (let j = 0; j < ny; j++) {
          const o = j * nx;
          for (let i = 0; i < nx; i++) {
            const k = o + i;
            if (z.wand[k]) { neu[k] = 0; continue; }
            // Der Fluss über jede der vier Seiten: c² an der Seite ist der Mittelwert der Nachbarn,
            // an einer Wand null. Am Rand der Wanne (Wand) fließt nichts hinaus.
            const c2 = z.c[k] * z.c[k];
            let summe = 0;
            const u0 = z.u[k];
            if (i + 1 < nx && !z.wand[k + 1]) { const c = z.c[k + 1]; summe += 0.5 * (c2 + c * c) * (z.u[k + 1] - u0); }
            if (i > 0 && !z.wand[k - 1]) { const c = z.c[k - 1]; summe += 0.5 * (c2 + c * c) * (z.u[k - 1] - u0); }
            if (j + 1 < ny && !z.wand[k + nx]) { const c = z.c[k + nx]; summe += 0.5 * (c2 + c * c) * (z.u[k + nx] - u0); }
            if (j > 0 && !z.wand[k - nx]) { const c = z.c[k - nx]; summe += 0.5 * (c2 + c * c) * (z.u[k - nx] - u0); }
            neu[k] = 2 * u0 - z.alt[k] + r * summe - z.daempfung[k] * h * (u0 - z.alt[k]);
          }
        }
        // Die Erreger lenken ihre Zellen sinusförmig aus; ein Puls ist danach vorbei und die Zelle wieder frei.
        if (sendet) {
          z.phase += 2 * Math.PI * w.f * h;
          z.gesendet += h;
          const auslenkung = w.a * Math.sin(z.phase);
          for (const e of z.erreger) neu[e] = auslenkung;
        }
        const tausch = z.alt;
        z.alt = z.u;
        z.u = neu;
        neu = tausch;
        z.t += h;
      }
      // Die Intensität: gleitender Mittelwert von u² über etwa zwei Perioden.
      const tau = 2 / Math.max(0.2, w.f);
      const a = Math.min(1, dt / tau);
      for (let k = 0; k < z.u.length; k++) z.intensitaet[k] += a * (z.u[k] * z.u[k] - z.intensitaet[k]);
      // Ist die Welle hinter dem Hindernis angekommen?
      let hinten = 0;
      for (const k of z.messfeld) hinten = Math.max(hinten, Math.abs(z.u[k]));
      z.hinten = hinten;
      if (hinten > 0.1 * w.a && z.hintenSeit < 0) z.hintenSeit = z.t;
    }
  }

  wanne(id: string): Wanne | undefined { return this.zustand.get(id); }
}

function gestalt(w: { quelle: number; hindernis: number; spalt: number; spaltabstand: number; verhaeltnis: number; winkel: number; abstand: number; wand: boolean }): string {
  return [w.quelle, w.hindernis, w.spalt.toFixed(3), w.spaltabstand.toFixed(3), w.verhaeltnis.toFixed(3), w.winkel.toFixed(3), w.abstand.toFixed(3), w.wand ? 1 : 0].join("|");
}
