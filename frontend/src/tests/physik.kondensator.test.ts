import { describe, expect, it } from "vitest";
import { bauplan, fuegeBauplanEin } from "@/lib/physik/kern/bauplan";
import { neuerAufbau } from "@/lib/physik/kern/modell";
import { Welt, TAKT } from "@/lib/physik/kern/welt";
import { Beobachter } from "@/lib/physik/kern/ereignis";
import { EPSILON0, type Ladungspunkt } from "@/lib/physik/kern/elektrostatik";
import { feldlinien } from "@/lib/physik/kern/feldlinien";

function lauf(id: string, sekunden: number, vorher?: (w: Welt, ids: Record<string, string>) => void) {
  const a = bauplan(id)!.aufbau;
  const w = new Welt(a), beo = new Beobachter(a);
  const ids: Record<string, string> = {};
  for (const t of a.teile) ids[t.art] = t.id;
  vorher?.(w, ids);
  const titel: string[] = [];
  const spur: { t: number; u: number; i: number }[] = [];
  const schritte = Math.round(sekunden / TAKT);
  const kid = ids.kondensator ?? ids.plattenkondensator;
  for (let n = 0; n < schritte; n++) {
    w.schritt();
    for (const e of beo.beobachte(w)) titel.push(e.titel);
    const k = w.kondensator(kid);
    if (k) spur.push({ t: w.t, u: k.u, i: k.i });
  }
  return { w, titel, ids, spur, a };
}
const bei = (spur: { t: number; u: number }[], t: number) => spur.reduce((b, s) => (Math.abs(s.t - t) < Math.abs(b.t - t) ? s : b)).u;

describe("Kondensator im Stromkreis", () => {
  it("RC-Glied: nach einer Zeitkonstante 63 %, nach fünf voll", () => {
    const { w, spur, ids } = lauf("rc-glied", 6);
    const tau = (470 + 0.5) * 2.2e-3;
    expect(bei(spur, tau)).toBeGreaterThan(9 * 0.632 * 0.96);
    expect(bei(spur, tau)).toBeLessThan(9 * 0.632 * 1.04);
    expect(bei(spur, 5 * tau)).toBeGreaterThan(9 * 0.99 * 0.99);
    w.zerstoere();
    expect(ids.kondensator).toBeTruthy();
  });

  it("Ladung und Energie: Q = C·U, im Widerstand wird genau so viel Wärme wie im Kondensator steckt", () => {
    const { w, ids } = lauf("rc-glied", 8);
    const k = w.kondensator(ids.kondensator)!;
    expect(k.q).toBeCloseTo(k.c * k.u, 9);
    expect(k.energie).toBeCloseTo(0.5 * k.c * k.u * k.u, 9);
    w.zerstoere();
    // Wärme im Widerstand: ∫ I²R dt, einzeln nachgerechnet.
    const a = bauplan("rc-glied")!.aufbau;
    const w2 = new Welt(a);
    const r = a.teile.find(t => t.art === "widerstand")!;
    let waerme = 0;
    for (let n = 0; n < 8 / TAKT; n++) { w2.schritt(); waerme += w2.stromMessung(r.id).leistung * TAKT; }
    const e = w2.kondensator(a.teile.find(t => t.art === "kondensator")!.id)!.energie;
    expect(waerme / e).toBeGreaterThan(0.95);
    expect(waerme / e).toBeLessThan(1.05);
    w2.zerstoere();
  });

  it("meldet: geladen, mit Q und E", () => {
    const { w, titel } = lauf("rc-glied", 10);
    expect(titel.some(t => t.includes("Kondensator ist geladen"))).toBe(true);
    w.zerstoere();
  });

  it("Blitz: die LED leuchtet, die Spannung fällt auf die Flussspannung, es wird »entladen« gemeldet", () => {
    const { w, spur, titel, a } = lauf("blitz", 4);
    const led = a.teile.find(t => t.art === "led")!;
    expect(spur[0].u).toBeLessThan(9.01);
    expect(spur[0].u).toBeGreaterThan(8.5);
    expect(Math.abs(spur[spur.length - 1].u)).toBeLessThan(2.3);
    expect(Math.abs(spur[spur.length - 1].u)).toBeGreaterThan(1.5);
    expect(titel.some(t => t.includes("hat sich entladen"))).toBe(true);
    expect(w.stromMessung(led.id)).toBeTruthy();
    w.zerstoere();
  });

  it("Plattenkondensator: C = ε₀·ε_r·A/d, nach dem Laden stehen 9 V an", () => {
    const { w, ids, spur } = lauf("plattenkondensator", 1);
    const k = w.kondensator(ids.plattenkondensator)!;
    expect(k.c).toBeCloseTo((EPSILON0 * 0.01) / 0.002, 14);
    expect(spur[spur.length - 1].u).toBeGreaterThan(8.9);
    expect(k.feld).toBeCloseTo(9 / 0.002, -1);
    w.zerstoere();
  });

  it("abgeklemmt: Platten auseinander → Q bleibt, C halbiert, U verdoppelt; Glas senkt U wieder", () => {
    const a = bauplan("plattenkondensator")!.aufbau;
    const w = new Welt(a), beo = new Beobachter(a);
    const s = a.teile.find(t => t.art === "schalter")!.id, p = a.teile.find(t => t.art === "plattenkondensator")!.id;
    const titel: string[] = [];
    const lauf2 = (sek: number) => { for (let n = 0; n < sek / TAKT; n++) { w.schritt(); for (const e of beo.beobachte(w)) titel.push(e.titel); } };
    lauf2(1);
    const q0 = w.kondensator(p)!.q;
    w.setzeTeilWert(s, { geschlossen: 0 });
    lauf2(0.5);
    w.setzeTeilWert(p, { abstand: 0.004 });
    lauf2(1);
    const k1 = w.kondensator(p)!;
    expect(k1.q / q0).toBeGreaterThan(0.93);
    expect(k1.q / q0).toBeLessThan(1.02);
    expect(k1.u).toBeGreaterThan(16.5);
    expect(k1.u).toBeLessThan(18.5);
    expect(titel.some(t => t.includes("Kapazität sinkt"))).toBe(true);
    w.setzeTeilWert(p, { epsr: 7 });
    lauf2(1.5);
    const k2 = w.kondensator(p)!;
    expect(k2.u).toBeLessThan(3.1);
    expect(k2.u).toBeGreaterThan(2.2);
    // Die Energie ½·Q·U wuchs beim Auseinanderziehen: Arbeit gegen die Anziehung.
    expect(k1.energie).toBeGreaterThan(0.5 * q0 * 9 * 1.7);
    w.zerstoere();
  });

  it("angeschlossen: Platten auseinander → U bleibt, Q fällt", () => {
    const a = bauplan("plattenkondensator")!.aufbau;
    const w = new Welt(a);
    const p = a.teile.find(t => t.art === "plattenkondensator")!.id;
    for (let n = 0; n < 1 / TAKT; n++) w.schritt();
    const q0 = w.kondensator(p)!.q;
    w.setzeTeilWert(p, { abstand: 0.004 });
    for (let n = 0; n < 1 / TAKT; n++) w.schritt();
    const k = w.kondensator(p)!;
    expect(k.u).toBeGreaterThan(8.9);
    expect(k.q / q0).toBeGreaterThan(0.48);
    expect(k.q / q0).toBeLessThan(0.52);
    w.zerstoere();
  });
});

describe("Feldlinien", () => {
  const kugel = (id: string, x: number, y: number, nc: number): Ladungspunkt => ({ id, pos: { x, y }, q: nc * 1e-9, radius: 0.02 });
  const rand = { x0: -2, y0: -2, x1: 2, y1: 2 };

  it("eine positive Ladung sendet 16 gerade Linien nach außen", () => {
    const l = feldlinien([kugel("a", 0, 0, 5)], rand);
    expect(l.length).toBe(16);
    for (const z of l) {
      const e = z.punkte[z.punkte.length - 1];
      expect(Math.hypot(e.x, e.y)).toBeGreaterThan(1.9);
      expect(z.nach).toBeNull();
      // gerade: Anfang, Mitte und Ende liegen auf einem Strahl
      const m = z.punkte[Math.floor(z.punkte.length / 2)], s = z.punkte[0];
      expect(Math.abs((m.x - s.x) * (e.y - s.y) - (m.y - s.y) * (e.x - s.x))).toBeLessThan(1e-3);
    }
  });

  it("ein Dipol: die Linien laufen von Plus nach Minus, spiegelsymmetrisch", () => {
    const l = feldlinien([kugel("p", -0.3, 0, 5), kugel("m", 0.3, 0, -5)], rand);
    const zu = l.filter(z => z.nach === "m");
    expect(l.length).toBe(16);
    expect(zu.length).toBeGreaterThanOrEqual(8);
    // Jede Linie von + nach − hat ein Spiegelbild an der x-Achse.
    const oben = zu.filter(z => z.punkte[Math.floor(z.punkte.length / 2)].y > 1e-6).length;
    const unten = zu.filter(z => z.punkte[Math.floor(z.punkte.length / 2)].y < -1e-6).length;
    expect(Math.abs(oben - unten)).toBeLessThanOrEqual(1);
  });

  it("doppelte Ladung, doppelt so viele Linien; vom Überschuss laufen sie nach außen", () => {
    const l = feldlinien([kugel("p", -0.3, 0, 10), kugel("m", 0.3, 0, -5)], rand);
    expect(l.filter(z => z.von === "p").length).toBe(16);
    const zuMinus = l.filter(z => z.nach === "m").length;
    expect(zuMinus).toBeGreaterThanOrEqual(6);
    expect(zuMinus).toBeLessThanOrEqual(10);
    expect(l.filter(z => z.nach === null && z.von === "p").length).toBe(16 - zuMinus);
  });

  it("nur Minus: die Linien kommen von außen und enden auf der Ladung", () => {
    const l = feldlinien([kugel("m", 0, 0, -5)], rand);
    expect(l.length).toBe(16);
    expect(l.every(z => z.nach === "m" && z.von === null)).toBe(true);
    const z = l[0];
    expect(Math.hypot(z.punkte[0].x, z.punkte[0].y)).toBeGreaterThan(1.9);
  });
});

describe("Kondensator am Wechselstrom", () => {
  function wechsel(id: string, sek: number, werte: Record<string, number> = {}) {
    const a = bauplan(id)!.aufbau;
    const w = new Welt(a), beo = new Beobachter(a);
    const q = a.teile.find(t => t.art === "wechselquelle")!.id;
    if (Object.keys(werte).length) w.setzeTeilWert(q, werte);
    const titel: string[] = [];
    for (let n = 0; n < sek / TAKT; n++) { w.schritt(); for (const e of beo.beobachte(w)) titel.push(e.titel); }
    return { w, a, titel };
  }

  it("X_C = 1/(2π·f·C), I = U/X_C, Strom eilt um 90° voraus, keine Wirkleistung", () => {
    const { w, a, titel } = wechsel("kondensator-wechsel", 8);
    const c = a.teile.find(t => t.art === "kondensator")!.id;
    const x = w.kondensatorWechsel(c)!;
    expect(x.xc).toBeCloseTo(1 / (2 * Math.PI * 1 * 1e-3), 6);
    expect(x.u / x.i).toBeGreaterThan(x.xc * 0.97);
    expect(x.u / x.i).toBeLessThan(x.xc * 1.03);
    expect(x.phi).toBeGreaterThan(86);
    expect(titel.some(t => t.includes("Blindwiderstand"))).toBe(true);
    expect(titel.some(t => t.includes("Phasenverschiebung gemessen"))).toBe(true);
    w.zerstoere();
  });

  it("doppelte Frequenz: halber Blindwiderstand", () => {
    const { w, a } = wechsel("kondensator-wechsel", 6, { frequenz: 2 });
    const x = w.kondensatorWechsel(a.teile.find(t => t.art === "kondensator")!.id)!;
    expect(x.xc).toBeCloseTo(1 / (2 * Math.PI * 2 * 1e-3), 6);
    w.zerstoere();
  });

  it("Tiefpass an der Grenzfrequenz: 71 % und −45°", () => {
    const { w, a } = wechsel("tiefpass", 10);
    const os = w.oszi(a.teile.find(t => t.art === "oszilloskop")!.id)!;
    expect(Math.abs(os.phase!)).toBeGreaterThan(41);
    expect(Math.abs(os.phase!)).toBeLessThan(49);
    const c = a.teile.find(t => t.art === "kondensator")!.id, q = a.teile.find(t => t.art === "wechselquelle")!.id;
    const verhaeltnis = w.effektiv(c)!.u / w.effektiv(q)!.u;
    expect(verhaeltnis).toBeGreaterThan(0.68);
    expect(verhaeltnis).toBeLessThan(0.74);
    w.zerstoere();
  });

  it("Tiefpass: tief kommt durch, hoch wird gesperrt", () => {
    const verh = (f: number) => {
      const { w, a } = wechsel("tiefpass", 14, { frequenz: f });
      const v = w.effektiv(a.teile.find(t => t.art === "kondensator")!.id)!.u / w.effektiv(a.teile.find(t => t.art === "wechselquelle")!.id)!.u;
      w.zerstoere();
      return v;
    };
    expect(verh(0.2)).toBeGreaterThan(0.9);
    expect(verh(5)).toBeLessThan(0.25);
  });
});

describe("Schwingkreis", () => {
  it("freie Schwingung: f = f₀ nach Thomson, die Amplitude klingt ab, das Labor meldet es", () => {
    const a = bauplan("schwingkreis")!.aufbau;
    const w = new Welt(a), beo = new Beobachter(a);
    const c = a.teile.find(t => t.art === "kondensator")!.id;
    const titel: string[] = [];
    const kreuz: number[] = [];
    let vor = 1, spitzen: number[] = [], max = 0;
    for (let n = 0; n < 6 / TAKT; n++) {
      w.schritt();
      for (const e of beo.beobachte(w)) titel.push(e.titel);
      const u = w.kondensator(c)!.u;
      if (Math.sign(u) !== vor && Math.abs(u) > 0.02) { kreuz.push(w.t); vor = Math.sign(u); spitzen.push(max); max = 0; }
      max = Math.max(max, Math.abs(u));
    }
    const sk = w.schwingkreis(c)!;
    expect(sk.f0).toBeGreaterThan(2.8);
    expect(sk.f0).toBeLessThan(3.1);
    const T = (2 * (kreuz[4] - kreuz[0])) / 4;
    expect(1 / T / sk.f0).toBeGreaterThan(0.96);
    expect(1 / T / sk.f0).toBeLessThan(1.04);
    // klingt ab: jede Halbschwingung kleiner als die vorige
    expect(spitzen[3]).toBeLessThan(spitzen[1]);
    // Hüllkurve exp(−R·t/2L): nach zwei Halbschwingungen etwa e^(−R·T/2L)
    const erwartet = Math.exp((-sk.r * (kreuz[3] - kreuz[1])) / (2 * sk.l));
    expect(spitzen[3] / spitzen[1]).toBeGreaterThan(erwartet * 0.8);
    expect(spitzen[3] / spitzen[1]).toBeLessThan(erwartet * 1.25);
    expect(titel.some(t => t.includes("schwingen"))).toBe(true);
    w.zerstoere();
  });

  it("4-faches C halbiert f₀", () => {
    const a = bauplan("schwingkreis")!.aufbau;
    const w = new Welt(a);
    const c = a.teile.find(t => t.art === "kondensator")!;
    for (let n = 0; n < 5; n++) w.schritt();
    const f1 = w.schwingkreis(c.id)!.f0;
    w.setzeTeilWert(c.id, { kapazitaet: 4.7e-3 * 4 });
    w.schritt();
    expect(w.schwingkreis(c.id)!.f0 / f1).toBeCloseTo(0.5, 2);
    w.zerstoere();
  });

  it("Resonanz: bei f₀ ist der Strom am größten, der Kondensator hat mehr Spannung als die Quelle", () => {
    const strom = (f: number) => {
      const a = bauplan("schwingkreis-resonanz")!.aufbau;
      const w = new Welt(a), beo = new Beobachter(a);
      w.setzeTeilWert(a.teile.find(t => t.art === "wechselquelle")!.id, { frequenz: f });
      const titel: string[] = [];
      for (let n = 0; n < 14 / TAKT; n++) { w.schritt(); for (const e of beo.beobachte(w)) titel.push(e.titel); }
      const r = a.teile.find(t => t.art === "widerstand")!.id, c = a.teile.find(t => t.art === "kondensator")!.id, q = a.teile.find(t => t.art === "wechselquelle")!.id;
      const aus = { i: w.effektiv(r)!.i, ueber: w.effektiv(c)!.u / w.effektiv(q)!.u, f0: w.schwingkreis(c)!.f0, titel };
      w.zerstoere();
      return aus;
    };
    const f0 = strom(1).f0;
    const bei = strom(f0), darunter = strom(f0 * 0.5), darueber = strom(f0 * 2);
    expect(bei.i).toBeGreaterThan(darunter.i * 2);
    expect(bei.i).toBeGreaterThan(darueber.i * 2);
    expect(bei.ueber).toBeGreaterThan(1.5);
    expect(bei.titel.some(t => t.includes("Resonanz"))).toBe(true);
    expect(darunter.titel.some(t => t.includes("Resonanz"))).toBe(false);
  });
});

describe("Hoch- und Tiefpass", () => {
  function filter(id: string, f: number, sek = 14) {
    const a = bauplan(id)!.aufbau;
    const w = new Welt(a), beo = new Beobachter(a);
    w.setzeTeilWert(a.teile.find(t => t.art === "wechselquelle")!.id, { frequenz: f });
    const titel: string[] = [];
    for (let n = 0; n < sek / TAKT; n++) { w.schritt(); for (const e of beo.beobachte(w)) titel.push(e.titel); }
    const q = a.teile.find(t => t.art === "wechselquelle")!.id;
    const c = a.teile.find(t => t.art === "kondensator")!.id, r = a.teile.find(t => t.art === "widerstand")!.id;
    const aus = {
      tief: w.effektiv(c)!.u / w.effektiv(q)!.u, hoch: w.effektiv(r)!.u / w.effektiv(q)!.u,
      fg: w.rcGlied(c)!.fg, ratio: w.rcGlied(c)!, titel,
      phase: Math.abs(w.oszi(a.teile.find(t => t.art === "oszilloskop")!.id)!.phase ?? NaN),
    };
    w.zerstoere();
    return aus;
  }

  it("Grenzfrequenz f_g = 1/(2π·R·C) und die Formeln für Tief- und Hochpass stimmen mit der Messung", () => {
    const m = filter("hochpass", 1);
    expect(m.fg).toBeCloseTo(1 / (2 * Math.PI * 160 * 1e-3), 6);
    expect(m.hoch).toBeGreaterThan(0.68);
    expect(m.hoch).toBeLessThan(0.74);
    expect(m.hoch).toBeCloseTo(m.ratio.hoch, 1);
    expect(m.tief).toBeCloseTo(m.ratio.tief, 1);
    expect(m.titel.some(t => t.startsWith("RC-Glied: Grenzfrequenz"))).toBe(true);
  });

  it("Hochpass sperrt tiefe, lässt hohe durch; Phase 45° bei f_g", () => {
    expect(filter("hochpass", 0.2).hoch).toBeLessThan(0.25);
    expect(filter("hochpass", 5).hoch).toBeGreaterThan(0.9);
    const p = filter("hochpass", 1).phase;
    expect(p).toBeGreaterThan(40);
    expect(p).toBeLessThan(50);
  });
});

describe("Elko-Durchschlag", () => {
  it("über der Nennspannung schlägt er durch: erst dunkel, dann leuchtet die Lampe, Ereignis meldet es", () => {
    const aufbau = bauplan("elko-durchschlag")!.aufbau;
    const w = new Welt(aufbau);
    const e = new Beobachter(aufbau);
    const titel: string[] = [];
    const lampe = aufbau.teile.find(t => t.art === "lampe")!.id;
    const elko = aufbau.teile.find(t => t.art === "kondensator")!.id;
    let t0 = -1;
    for (let i = 0; i < 180; i++) {
      w.schritt();
      for (const x of e.beobachte(w)) titel.push(x.titel);
      if (t0 < 0 && w.durchschlag(elko)) t0 = i * TAKT;
    }
    expect(w.durchschlag(elko)).toBeDefined();
    expect(t0).toBeLessThan(0.3);
    expect(Math.abs(w.stromMessung(lampe).strom)).toBeGreaterThan(0.7);
    expect(titel.some(t => t.includes("durchgeschlagen"))).toBe(true);
    w.zerstoere();
  });

  it("mit 16 V Nennspannung bleibt der Elko heil", () => {
    const aufbau = bauplan("elko-durchschlag")!.aufbau;
    const elko = aufbau.teile.find(t => t.art === "kondensator")!;
    elko.werte.nennspannung = 16;
    const w = new Welt(aufbau);
    for (let i = 0; i < 120; i++) w.schritt();
    expect(w.durchschlag(elko.id)).toBeUndefined();
    expect(Math.abs(w.stromMessung(aufbau.teile.find(t => t.art === "lampe")!.id).strom)).toBeLessThan(0.05);
    w.zerstoere();
  });
});

describe("Blindleistung und Kompensation", () => {
  it("Spule allein: cos φ ≈ 0,72, Leistungsdreieck S² = P² + Q²", () => {
    const { w, titel, a } = lauf("leistungsfaktor", 4);
    const q = a.teile.find(t => t.art === "wechselquelle")!.id;
    const e = w.effektiv(q)!;
    const S = e.u * e.i, P = Math.abs(e.p);
    expect(P / S).toBeGreaterThan(0.68);
    expect(P / S).toBeLessThan(0.76);
    expect(titel.some(t => t.includes("Leistungsdreieck: cos φ = 0,7"))).toBe(true);
    w.zerstoere();
  });

  it("Mit Kondensator parallel: cos φ über 0,9 und weniger Quellstrom bei gleicher Wirkleistung", () => {
    const ohne = lauf("leistungsfaktor", 4), mit = lauf("kompensation", 4);
    const qo = ohne.a.teile.find(t => t.art === "wechselquelle")!.id, qm = mit.a.teile.find(t => t.art === "wechselquelle")!.id;
    const eo = ohne.w.effektiv(qo)!, em = mit.w.effektiv(qm)!;
    expect(Math.abs(em.p) / (em.u * em.i)).toBeGreaterThan(0.9);
    expect(em.i).toBeLessThan(eo.i * 0.85);
    expect(Math.abs(em.p)).toBeGreaterThan(Math.abs(eo.p) * 0.9);
    expect(mit.titel.some(t => t.includes("Blindleistung kompensiert"))).toBe(true);
    ohne.w.zerstoere(); mit.w.zerstoere();
  });
});

describe("Messgeräte: Voltmeter und Amperemeter", () => {
  it("Amperemeter in Reihe zeigt den Strom, Voltmeter parallel die Lampenspannung; die Schaltung bleibt unverändert", () => {
    const { w, a } = lauf("stromkreis-messen", 1);
    const lampe = a.teile.find(t => t.art === "lampe")!.id;
    const am = a.teile.find(t => t.art === "amperemeter")!.id;
    const vm = a.teile.find(t => t.art === "voltmeter")!.id;
    const i = 4.5 / 12.5;
    expect(Math.abs(w.stromMessung(am).strom)).toBeGreaterThan(i * 0.99);
    expect(Math.abs(w.stromMessung(am).strom)).toBeLessThan(i * 1.01);
    expect(Math.abs(w.stromMessung(am).spannung)).toBeLessThan(1e-6);
    expect(w.stromMessung(vm).spannung).toBeGreaterThan(i * 12 * 0.99);
    expect(w.stromMessung(vm).spannung).toBeLessThan(i * 12 * 1.01);
    // das Voltmeter stört nicht: der Lampenstrom ist derselbe
    expect(Math.abs(w.stromMessung(lampe).strom)).toBeGreaterThan(i * 0.99);
    w.zerstoere();
  });
});

describe("Thermometer", () => {
  it("das Thermometer am Heizwiderstand erwärmt sich mit, bleibt aber hinter ihm zurück", () => {
    const bp = bauplan("thermometer-heizen")!;
    const a = fuegeBauplanEin(neuerAufbau(), bp, { x: 0, y: 2 }).aufbau;
    const w = new Welt(a);
    const th = a.teile.find(t => t.art === "thermometer")!.id, r = a.teile.find(t => t.art === "widerstand")!.id;
    const t0 = w.temperatur(th);
    for (let i = 0; i < 60 * 30; i++) w.schritt();
    expect(w.temperatur(r)).toBeGreaterThan(t0 + 3);
    expect(w.temperatur(th)).toBeGreaterThan(t0 + 1);
    expect(w.temperatur(th)).toBeLessThanOrEqual(w.temperatur(r) + 1e-6);
    w.zerstoere();
  });
});

describe("Stromzähler", () => {
  it("zählt P = U·I, summiert die Energie und rechnet auf Tag und Kosten hoch; das Ereignis nennt die Rechnung", () => {
    const a = fuegeBauplanEin(neuerAufbau(), bauplan("zaehler-alltag")!, { x: 0, y: 2 }).aufbau;
    const w = new Welt(a);
    const b = new Beobachter(a);
    const z = a.teile.find(t => t.art === "zaehler")!.id;
    let ereignisse: { titel: string }[] = [];
    for (let i = 0; i < 120; i++) { w.schritt(); ereignisse = ereignisse.concat(b.beobachte(w)); }
    const info = w.zaehler(z)!;
    expect(info.p).toBeGreaterThan(50);
    expect(info.p).toBeLessThan(65);
    expect(info.energie).toBeGreaterThan(info.p * 1.5);
    expect(info.energie).toBeLessThan(info.p * 2.1);
    expect(info.kwhTag).toBeCloseTo((info.p * 24) / 1000, 6);
    expect(info.kostenTag).toBeCloseTo(info.kwhTag * 0.35, 6);
    expect(ereignisse.some(e => e.titel.includes("kWh am Tag"))).toBe(true);
    w.zerstoere();
  });
});
