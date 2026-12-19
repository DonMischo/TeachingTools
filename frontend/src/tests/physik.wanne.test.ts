/**
 * Die Wellenwanne: was das Schulbuch zeigt, muss aus der Wellengleichung herausfallen —
 * Wellenlänge λ = c/f, Reflexion, Brechung nach Snellius, Beugung am Spalt, Interferenz.
 * Gemessen wird im Feld selbst, nicht an den Formeln.
 */
import { describe, expect, it } from "vitest";
import { Wannen, C_TIEF, HINDERNIS, QUELLE, ZELLE, type Wanne } from "@/lib/physik/kern/wanne";
import { standardWerteTeil } from "@/lib/physik/kern/teile";
import { bogen } from "@/lib/physik/einheiten";
import { neuerAufbau, type Aufbau, type Teil } from "@/lib/physik/kern/modell";

const TAKT = 1 / 60;

function wanne(werte: Record<string, number> = {}): { aufbau: Aufbau; teil: Teil } {
  const teil: Teil = {
    id: "wanne1", art: "wellenwanne", pos: { x: 0, y: 1 }, winkel: 0,
    werte: { ...standardWerteTeil("wellenwanne"), ...werte },
  };
  return { aufbau: { ...neuerAufbau(), teile: [teil] }, teil };
}

/** Lässt die Wanne s Sekunden laufen und gibt das Feld zurück. */
function laufe(werte: Record<string, number>, sekunden: number, zwischen?: (w: Wanne, t: number) => void): Wanne {
  const { aufbau, teil } = wanne(werte);
  const w = new Wannen(aufbau);
  const n = Math.round(sekunden / TAKT);
  for (let i = 0; i < n; i++) {
    w.rechne(TAKT, () => undefined);
    zwischen?.(w.wanne(teil.id)!, (i + 1) * TAKT);
  }
  return w.wanne(teil.id)!;
}

const idx = (f: Wanne, x: number, y: number) => Math.round(y / ZELLE) * f.nx + Math.round(x / ZELLE);

/** Die Hüllkurve (größte |u| über eine Periode) längs einer Zeile. */
function huelleZeile(werte: Record<string, number>, sekunden: number, y: number): { f: Wanne; h: Float32Array } {
  let h: Float32Array | null = null;
  const periode = 1 / (werte.frequenz ?? 2);
  const f = laufe(werte, sekunden, (w, t) => {
    if (t < sekunden - periode) return;
    h ??= new Float32Array(w.nx);
    for (let i = 0; i < w.nx; i++) h[i] = Math.max(h[i], Math.abs(w.u[idx(w, i * ZELLE, y)]));
  });
  return { f, h: h! };
}

/** Nullstellen mit steigendem Vorzeichen: ihr Abstand ist eine Wellenlänge. */
function wellenlaengeAus(f: Wanne, x0: number, x1: number, y: number): number {
  const stellen: number[] = [];
  for (let i = Math.round(x0 / ZELLE); i < Math.round(x1 / ZELLE) - 1; i++) {
    const a = f.u[idx(f, i * ZELLE, y)], b = f.u[idx(f, (i + 1) * ZELLE, y)];
    if (a < 0 && b >= 0) stellen.push(i + -a / (b - a));
  }
  expect(stellen.length).toBeGreaterThan(1);
  return ((stellen[stellen.length - 1] - stellen[0]) / (stellen.length - 1)) * ZELLE;
}

describe("Wellenwanne: Grundlagen", () => {
  it("rechnet nur mit Teilen dieser Art", () => {
    expect(new Wannen(neuerAufbau()).leer).toBe(true);
    expect(new Wannen(wanne().aufbau).leer).toBe(false);
  });

  it("ebene Wellen haben die Wellenlänge λ = c / f", () => {
    for (const f of [1.5, 2, 3]) {
      const feld = laufe({ quelle: QUELLE.linie, frequenz: f }, 4);
      const lambda = wellenlaengeAus(feld, 0.25, 1.0, 0.4);
      expect(lambda / (C_TIEF / f)).toBeGreaterThan(0.93);
      expect(lambda / (C_TIEF / f)).toBeLessThan(1.07);
    }
  });

  it("die Front läuft mit c: nach der Laufzeit ist die Welle da, vorher nicht", () => {
    const abstand = 0.5;
    let erst = -1;
    laufe({ quelle: QUELLE.linie, frequenz: 2, amplitude: 0.004 }, 3, (w, t) => {
      if (erst < 0 && Math.abs(w.u[idx(w, 0.14 + abstand, 0.4)]) > 0.1 * 0.004) erst = t;
    });
    // Von der Quelle (x = 0,14 m) bis dahin: s / c.
    expect(erst).toBeGreaterThan((abstand / C_TIEF) * 0.85);
    expect(erst).toBeLessThan((abstand / C_TIEF) * 1.2);
  });

  it("am offenen Rand (Strand) kommt wenig zurück, an der Wand fast alles", () => {
    const offen = laufe({ quelle: QUELLE.linie, perioden: 2, rand: 0 }, 9);
    const zu = laufe({ quelle: QUELLE.linie, perioden: 2, rand: 1 }, 9);
    const rest = (f: Wanne) => f.u.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    expect(rest(offen)).toBeLessThan(0.15 * 0.004);
    expect(rest(zu)).toBeGreaterThan(0.5 * 0.004);
  });

  it("ein Puls ist ein einzelner Ring: nach zehn Perioden ist er ausgelaufen", () => {
    const f = laufe({ quelle: QUELLE.punkt, perioden: 1 }, 10);
    expect(f.u.reduce((m, v) => Math.max(m, Math.abs(v)), 0)).toBeLessThan(0.1 * 0.004);
  });
});

describe("Wellenwanne: Brechung", () => {
  // Messen: der Winkel der Wellenfronten im Flachen gegen den im Tiefen.
  function frontwinkel(f: Wanne, x0: number, x1: number, y0: number, y1: number): number {
    // Die Fronten sind Linien gleicher Phase. Wir folgen einem Nulldurchgang in x für zwei Zeilen.
    const stelle = (y: number) => {
      const s: number[] = [];
      for (let i = Math.round(x0 / ZELLE); i < Math.round(x1 / ZELLE); i++) {
        const a = f.u[idx(f, i * ZELLE, y)], b = f.u[idx(f, (i + 1) * ZELLE, y)];
        if (a < 0 && b >= 0) s.push((i + -a / (b - a)) * ZELLE);
      }
      return s;
    };
    const a = stelle(y0), b = stelle(y1);
    expect(a.length).toBeGreaterThan(0);
    expect(b.length).toBeGreaterThan(0);
    // Jede Front aus der ersten Zeile zur nächsten in der zweiten: der mittlere Versatz in x je Versatz in y.
    const naechste = a.map(x => b.map(q => q - x).reduce((m, d) => Math.abs(d) < Math.abs(m) ? d : m, 1e9));
    const versatz = naechste.reduce((s, d) => s + d, 0) / naechste.length;
    // Eine Front mit Normale unter dem Winkel θ gegen die x-Achse liegt in y1 um tan θ·(y1−y0) verschoben.
    return Math.atan2(versatz, y1 - y0) * 180 / Math.PI;
  }

  it("im Flachen schrumpft die Wellenlänge mit c₂/c₁, die Frequenz bleibt", () => {
    // Grenze senkrecht (winkel 0): λ₂ / λ₁ = c₂ / c₁.
    const f = laufe({ quelle: QUELLE.linie, frequenz: 2, hindernis: HINDERNIS.flach, winkel: 0, verhaeltnis: 0.5 }, 6);
    const l1 = wellenlaengeAus(f, 0.2, 0.52, 0.4);
    const l2 = wellenlaengeAus(f, 0.65, 0.95, 0.4);
    expect(l2 / l1).toBeGreaterThan(0.45);
    expect(l2 / l1).toBeLessThan(0.56);
  });

  it("schräg einfallend: sin α / sin β = c₁ / c₂ (Snellius)", () => {
    // Die Grenze ist um 30° gegen das Lot gedreht; die ebene Welle läuft in x und trifft sie unter α = 30°.
    const v = 0.5, alpha = 30;
    const f = laufe({ quelle: QUELLE.linie, frequenz: 2, hindernis: HINDERNIS.flach, winkel: bogen(alpha), verhaeltnis: v }, 7);
    // Vor der Grenze stört die zurückgeworfene Welle das Bild; gemessen wird dahinter, wo nur die durchgelassene läuft.
    // Der Strahl läuft dort unter β zum Lot; das Lot liegt um α gegen x gedreht, also gegen x gemessen α − β.
    const hinter = Math.abs(frontwinkel(f, 0.78, 1.0, 0.35, 0.45));
    const beta = Wannen.brechung(alpha, v);
    expect(hinter).toBeGreaterThan(0.8 * (alpha - beta));
    // Im Flachen liegen nur sieben Zellen auf einer Wellenlänge und die Grenze ist eine Treppe: ±25 % sind das Gitter,
    // nicht die Physik. Ohne Brechung läge der Winkel bei 30°, mit ihr bei 15,5°.
    expect(hinter).toBeLessThan(1.3 * (alpha - beta));
    expect(hinter).toBeLessThan(0.75 * alpha);
  });

  it("brechung() rechnet nach Snellius", () => {
    expect(Wannen.brechung(30, 0.5)).toBeCloseTo(14.48, 1);
    expect(Wannen.brechung(0, 0.5)).toBe(0);
  });
});

describe("Wellenwanne: Reflexion, Beugung, Interferenz", () => {
  it("die Spiegelwand wirft schräg zurück: Ausfallswinkel gleich Einfallswinkel", () => {
    // Ebene Welle auf eine um 20° gedrehte Wand: die reflektierte Welle läuft um 2·20° = 40° nach oben/unten.
    const f = laufe({ quelle: QUELLE.linie, perioden: 3, hindernis: HINDERNIS.spiegel, winkel: bogen(20) }, 4.2);
    // Rückläufige Welle: im Streifen vor der Wand, abseits der Mittellinie muss etwas zurückkommen.
    let oben = 0, unten = 0;
    for (let j = 0; j < f.ny; j++) {
      for (let i = Math.round(0.35 / ZELLE); i < Math.round(0.5 / ZELLE); i++) {
        const v = Math.abs(f.u[j * f.nx + i]);
        if (j > f.ny / 2) oben = Math.max(oben, v); else unten = Math.max(unten, v);
      }
    }
    // Die Wand ist gegen das Lot gedreht, die Rückstrahlung läuft deshalb zu einer Seite.
    expect(Math.max(oben, unten)).toBeGreaterThan(0.3 * 0.004);
    expect(Math.abs(oben - unten)).toBeGreaterThan(0.1 * 0.004);
  });

  it("hinter einem engen Spalt (b < λ) entsteht eine Kreiswelle; ist er weit, bleibt der Strahl", () => {
    // Das Maß: wie breit ist das Wellenband hinter dem Spalt, in Spaltbreiten, bei halber Höhe des Maximums.
    const breite = (b: number) => {
      const { f, h } = huelleZeile({ quelle: QUELLE.linie, hindernis: HINDERNIS.spalt, spalt: b, frequenz: 2 }, 7, 0.4);
      void h;
      // Eine Spalte hinter dem Spalt, 0,35 m davon entfernt.
      const x = 0.42 * f.breite + 0.35;
      let m = 0;
      const gr = new Float32Array(f.ny);
      for (let j = 0; j < f.ny; j++) { gr[j] = f.intensitaet[j * f.nx + Math.round(x / ZELLE)]; m = Math.max(m, gr[j]); }
      const ueber = gr.map(v => v > 0.5 * m ? 1 : 0).reduce((s: number, v) => s + v, 0 as number);
      return ueber * ZELLE;
    };
    const eng = breite(0.05), weit = breite(0.25);
    // λ = 0,15 m: der enge Spalt (0,05) streut zu einem breiten Fächer (mehr als 0,4 m),
    // der weite (0,25) bleibt nahe an seiner Breite.
    expect(eng).toBeGreaterThan(0.3);
    expect(weit).toBeLessThan(0.45);
    expect(eng).toBeGreaterThan(1.3 * weit);
  });

  it("zwei Erreger: die Knotenlinie liegt dort, wo der Gangunterschied (k + ½)·λ ist", () => {
    const d = 0.3, lambda = C_TIEF / 2;
    // Entlang einer Querlinie im Abstand L: Maxima bei sin α = kλ/d.
    const { f } = huelleZeile({ quelle: QUELLE.zwei, abstand: d, frequenz: 2, hindernis: HINDERNIS.frei }, 8, 0.4);
    const xq = f.quellen[0][0] * ZELLE;
    const x = xq + 0.5;
    const jm = f.ny / 2;
    const I = (y: number) => f.intensitaet[Math.round(y / ZELLE) * f.nx + Math.round(x / ZELLE)];
    // Die Mitte ist ein Maximum (k = 0), das erste Maximum seitlich bei α₁ mit sin α₁ = λ/d.
    const mitte = I(jm * ZELLE);
    const a1 = Math.asin(lambda / d);
    const y1 = jm * ZELLE + Math.tan(a1) * 0.5;
    // Das erste Minimum liegt dazwischen, bei sin α = λ/(2d).
    const am = Math.asin(lambda / (2 * d));
    const ym = jm * ZELLE + Math.tan(am) * 0.5;
    expect(I(ym)).toBeLessThan(0.35 * mitte);
    expect(I(y1)).toBeGreaterThan(0.5 * mitte);
  });

  it("Zahl der Maxima: 2·⌊d/λ⌋ + 1", () => {
    expect(Wannen.maxima(0.3, 0.15)).toBe(5);
    expect(Wannen.maxima(0.2, 0.15)).toBe(3);
    expect(Wannen.maxima(0.1, 0.15)).toBe(1);
  });

  it("erstesMinimum: sin α = λ/b, und keins bei engem Spalt", () => {
    expect(Wannen.erstesMinimum(0.15, 0.3)).toBeCloseTo(30, 5);
    expect(Wannen.erstesMinimum(0.15, 0.1)).toBeNull();
  });

  it("der Doppelspalt macht dasselbe Muster wie zwei Erreger", () => {
    const lambda = C_TIEF / 2, a = 0.3;
    const { f } = huelleZeile({ quelle: QUELLE.linie, hindernis: HINDERNIS.doppel, spalt: 0.04, spaltabstand: a, frequenz: 2 }, 8, 0.4);
    const L = 0.4, x = 0.42 * f.breite + L;
    const I = (y: number) => f.intensitaet[Math.round(y / ZELLE) * f.nx + Math.round(x / ZELLE)];
    const jm = (f.ny / 2) * ZELLE;
    const am = Math.asin(lambda / (2 * a));
    const a1 = Math.asin(lambda / a);
    expect(I(jm + Math.tan(am) * L)).toBeLessThan(0.4 * I(jm));
    expect(I(jm + Math.tan(a1) * L)).toBeGreaterThan(0.3 * I(jm));
  });

  it("meldet, ab wann die Welle hinter dem Hindernis ankommt", () => {
    const f = laufe({ quelle: QUELLE.linie, hindernis: HINDERNIS.spalt, spalt: 0.1 }, 6);
    expect(f.hintenSeit).toBeGreaterThan(0.5 / C_TIEF * 0.5);
    expect(f.hintenSeit).toBeLessThan(5);
  });

  it("baut neu auf, wenn man im Versuch das Hindernis umstellt, ohne die Zeit zu verlieren", () => {
    const { aufbau, teil } = wanne({ quelle: QUELLE.linie });
    const w = new Wannen(aufbau);
    let hindernis = 0;
    for (let i = 0; i < 120; i++) w.rechne(TAKT, (id, k) => k === "hindernis" ? hindernis : undefined);
    const t1 = w.wanne(teil.id)!.t;
    hindernis = HINDERNIS.spalt;
    w.rechne(TAKT, (id, k) => k === "hindernis" ? hindernis : undefined);
    const f = w.wanne(teil.id)!;
    expect(f.t).toBeGreaterThan(t1);
    expect(f.wand.some(x => x === 1)).toBe(true);
  });
});

describe("Wellenwanne: im Labor", () => {
  const erwartet: [string, string][] = [
    ["wanne", "Kreiswellen breiten sich aus"],
    ["wanne-zwei", "Interferenz"],
    ["wanne-spalt", "Beugung am Spalt"],
    ["wanne-doppel", "Interferenz"],
    ["wanne-brechung", "Brechung"],
    ["wanne-spiegel", "Reflexion"],
  ];
  for (const [id, titel] of erwartet) {
    it(`Bauplan »${id}« meldet: ${titel}`, async () => {
      const { bauplan } = await import("@/lib/physik/kern/bauplan");
      const { Welt } = await import("@/lib/physik/kern/welt");
      const { Beobachter } = await import("@/lib/physik/kern/ereignis");
      const a = bauplan(id)!.aufbau;
      const welt = new Welt(a), beo = new Beobachter(a);
      const titel_ = new Set<string>();
      for (let i = 0; i < 9 / TAKT; i++) { welt.schritt(); for (const e of beo.beobachte(welt)) titel_.add(e.titel); }
      welt.zerstoere();
      expect([...titel_].some(t => t.includes(titel))).toBe(true);
    });
  }

  it("die Messgrößen nennen λ = c / f und bei Flachwasser λ₂", async () => {
    const { Welt } = await import("@/lib/physik/kern/welt");
    const { bauplan } = await import("@/lib/physik/kern/bauplan");
    const { messgroessen } = await import("@/lib/physik/kern/messen");
    const a = bauplan("wanne-brechung")!.aufbau;
    const welt = new Welt(a);
    for (let i = 0; i < 30; i++) welt.schritt();
    const wanne = a.teile.find(t => t.art === "wellenwanne")!;
    const gr = messgroessen(a).filter(m => m.id.includes(wanne.id));
    const lies = (k: string) => gr.find(m => m.id.endsWith(k))?.lies(welt);
    expect(lies("lambda")).toBeCloseTo(C_TIEF / 2, 6);
    expect(lies("lambdaflach")).toBeCloseTo((C_TIEF / 2) * 0.5, 6);
    expect(lies("beugung")).toBeUndefined();
    welt.zerstoere();
  });
});
