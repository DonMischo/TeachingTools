/**
 * Induktivität, Wechselspannung, Transformator: der Stromkreis rechnet L und M mit.
 */
import { describe, expect, it } from "vitest";
import { bauplan, fuegeBauplanEin } from "@/lib/physik/kern/bauplan";
import { Beobachter } from "@/lib/physik/kern/ereignis";
import { induktivitaet, K_MAX } from "@/lib/physik/kern/magnetik";
import {
  amTeil, fuegeTeilHinzu, neuerAufbau, verbinde, wand, type Aufbau,
} from "@/lib/physik/kern/modell";
import { standardWerteTeil } from "@/lib/physik/kern/teile";
import { standardWerteVerbinder } from "@/lib/physik/kern/verbinder";
import { TAKT, Welt } from "@/lib/physik/kern/welt";
import { wechselspannung } from "@/lib/physik/kern/strom";

const links = (id: string) => amTeil(id, { x: -0.03, y: 0 });
const rechts = (id: string) => amTeil(id, { x: 0.03, y: 0 });

/** Einbauhelfer: ein Teil, an die Wand geschraubt. */
class Bau {
  a: Aufbau = neuerAufbau();
  teil(art: "batterie" | "wechselquelle" | "widerstand" | "spule" | "schalter", x: number, y: number, werte: Record<string, number> = {}) {
    const r = fuegeTeilHinzu(this.a, art, { x, y }, { ...standardWerteTeil(art), ...werte });
    this.a = verbinde(r.aufbau, "schraube", amTeil(r.id), wand({ x, y }), standardWerteVerbinder("schraube")).aufbau;
    return r.id;
  }
  kabel(a: ReturnType<typeof links>, b: ReturnType<typeof links>) {
    this.a = verbinde(this.a, "kabel", a, b).aufbau;
  }
}

/** Zwei Spulen Seite an Seite auf einer Achse — der offene Eisenkern eines Modelltrafos. */
function trafo(opts: { n1: number; n2: number; last: number | null; quelle: "wechsel" | "gleich"; frequenz?: number; abstand?: number; joch?: boolean }) {
  const b = new Bau();
  const abstand = opts.abstand ?? 0.085;
  const q = opts.quelle === "wechsel"
    ? b.teil("wechselquelle", -0.4, 1, { spitze: 6, frequenz: opts.frequenz ?? 2, innenwiderstand: 0.2 })
    : b.teil("batterie", -0.4, 1, { spannung: 6, innenwiderstand: 0.2 });
  const s1 = b.teil("spule", -abstand / 2, 1, { windungen: opts.n1, durchmesser: 0.05, laenge: 0.08, widerstand: 2, kern: 1, joch: opts.joch ? 1 : 0 });
  const s2 = b.teil("spule", abstand / 2, 1, { windungen: opts.n2, durchmesser: 0.05, laenge: 0.08, widerstand: 2, kern: 1, joch: opts.joch ? 1 : 0 });
  b.kabel(rechts(q), links(s1));
  b.kabel(rechts(s1), links(q));
  let last = "";
  if (opts.last !== null) {
    last = b.teil("widerstand", 0.4, 1, { widerstand: opts.last });
    b.kabel(rechts(s2), links(last));
    b.kabel(rechts(last), links(s2));
  }
  return { aufbau: b.a, q, s1, s2, last };
}

/** Läuft `sekunden` und liefert Spitzen/Effektivwerte der angegebenen Teile aus dem letzten ganzen Zeitfenster. */
function laufe(aufbau: Aufbau, sekunden: number, fenster: number, ids: string[]) {
  const w = new Welt(aufbau);
  const n = Math.round(sekunden / TAKT), ab = n - Math.round(fenster / TAKT);
  const spitzeU = new Map<string, number>(), spitzeI = new Map<string, number>();
  const quadU = new Map<string, number>(), quadI = new Map<string, number>(), pMittel = new Map<string, number>();
  let zaehler = 0;
  const reihe = new Map<string, { u: number[]; i: number[] }>();
  for (let k = 0; k < n; k++) {
    w.schritt();
    for (const id of ids) {
      const m = w.stromMessung(id);
      if (!reihe.has(id)) reihe.set(id, { u: [], i: [] });
      reihe.get(id)!.u.push(m.spannung); reihe.get(id)!.i.push(m.strom);
      if (k >= ab) {
        spitzeU.set(id, Math.max(spitzeU.get(id) ?? 0, Math.abs(m.spannung)));
        spitzeI.set(id, Math.max(spitzeI.get(id) ?? 0, Math.abs(m.strom)));
        quadU.set(id, (quadU.get(id) ?? 0) + m.spannung ** 2);
        quadI.set(id, (quadI.get(id) ?? 0) + m.strom ** 2);
        pMittel.set(id, (pMittel.get(id) ?? 0) + m.leistung);
      }
    }
    if (k >= ab) zaehler++;
  }
  const aus = (m: Map<string, number>, id: string) => m.get(id) ?? 0;
  const eff = (id: string) => ({
    uSpitze: aus(spitzeU, id), iSpitze: aus(spitzeI, id),
    uEff: Math.sqrt(aus(quadU, id) / zaehler), iEff: Math.sqrt(aus(quadI, id) / zaehler),
    p: aus(pMittel, id) / zaehler,
  });
  return { welt: w, eff, reihe, zuEnde: () => w.zerstoere() };
}

describe("Wechselspannung", () => {
  it("û · sin(2π f t): Nulldurchgang bei 0, Spitze bei einer Viertelperiode", () => {
    expect(wechselspannung(6, 2, 0)).toBeCloseTo(0, 12);
    expect(wechselspannung(6, 2, 0.125)).toBeCloseTo(6, 9);
    expect(wechselspannung(6, 2, 0.375)).toBeCloseTo(-6, 9);
  });
  it("an einem Widerstand fließt I = U/R, die Leistung im Mittel ½ · û²/R", () => {
    const b = new Bau();
    const q = b.teil("wechselquelle", -0.2, 1, { spitze: 6, frequenz: 1, innenwiderstand: 0 });
    const r = b.teil("widerstand", 0.2, 1, { widerstand: 10 });
    b.kabel(rechts(q), links(r)); b.kabel(rechts(r), links(q));
    const l = laufe(b.a, 3, 1, [r]);
    expect(l.eff(r).uSpitze).toBeGreaterThan(5.9);
    expect(l.eff(r).uEff).toBeCloseTo(6 / Math.SQRT2, 1);
    expect(l.eff(r).p).toBeCloseTo((6 * 6) / 2 / 10, 1);
    l.zuEnde();
  });
});

describe("Selbstinduktion", () => {
  it("L = μ₀ μ N² A / l", () => {
    const t = fuegeTeilHinzu(neuerAufbau(), "spule", { x: 0, y: 0 }, { ...standardWerteTeil("spule"), windungen: 1000, durchmesser: 0.04, laenge: 0.1, kern: 0 });
    const L = induktivitaet(t.aufbau.teile[0]);
    expect(L).toBeCloseTo((4e-7 * Math.PI * 1000 ** 2 * Math.PI * 0.02 ** 2) / 0.1, 9);
  });
  it("beim Einschalten steigt der Strom wie U/R · (1 − e^(−t/τ)) mit τ = L/R", () => {
    const b = new Bau();
    const bat = b.teil("batterie", -0.3, 1, { spannung: 6, innenwiderstand: 0 });
    const sp = b.teil("spule", 0.3, 1, { windungen: 2000, durchmesser: 0.05, laenge: 0.08, widerstand: 10, kern: 1 });
    b.kabel(rechts(bat), links(sp)); b.kabel(rechts(sp), links(bat));
    const L = induktivitaet(b.a.teile.find(t => t.id === sp)!), tau = L / 10;
    const w = new Welt(b.a);
    let i = 0;
    for (let k = 0; k < Math.round(tau / TAKT); k++) { w.schritt(); i = Math.abs(w.stromMessung(sp).strom); }
    expect(i / 0.6).toBeGreaterThan(0.6);
    expect(i / 0.6).toBeLessThan(0.66);
    for (let k = 0; k < Math.round(6 * tau / TAKT); k++) w.schritt();
    expect(Math.abs(w.stromMessung(sp).strom)).toBeCloseTo(0.6, 2);
    w.zerstoere();
  });
  it("die Spule bremst Wechselstrom: X_L = 2π f L, der Strom bleibt unter U/R", () => {
    const b = new Bau();
    const q = b.teil("wechselquelle", -0.3, 1, { spitze: 6, frequenz: 2, innenwiderstand: 0 });
    const sp = b.teil("spule", 0.3, 1, { windungen: 2000, durchmesser: 0.05, laenge: 0.08, widerstand: 10, kern: 1 });
    b.kabel(rechts(q), links(sp)); b.kabel(rechts(sp), links(q));
    const L = induktivitaet(b.a.teile.find(t => t.id === sp)!);
    const z = Math.hypot(10, 2 * Math.PI * 2 * L);
    const l = laufe(b.a, 6, 1, [sp]);
    expect(l.eff(sp).iSpitze).toBeLessThan(6 / 10);
    // Backward Euler dämpft ein wenig: auf wenige Prozent genau.
    expect(l.eff(sp).iSpitze / (6 / z)).toBeGreaterThan(0.9);
    expect(l.eff(sp).iSpitze / (6 / z)).toBeLessThan(1.1);
    l.zuEnde();
  });
});

describe("Transformator aus zwei Spulen", () => {
  it("auf einem Joch gilt ohne Last U₂/U₁ ≈ k · N₂/N₁ (aufwärts)", () => {
    const t = trafo({ n1: 1000, n2: 3000, last: null, quelle: "wechsel", frequenz: 3, joch: true });
    const l = laufe(t.aufbau, 5, 2 / 3, [t.s1, t.s2]);
    const v = l.eff(t.s2).uEff / l.eff(t.s1).uEff;
    expect(v).toBeGreaterThan(2.6);
    expect(v).toBeLessThan(2.95);
    l.zuEnde();
  });
  it("auf einem Joch gilt ohne Last U₂/U₁ ≈ k · N₂/N₁ (abwärts)", () => {
    const t = trafo({ n1: 3000, n2: 1000, last: null, quelle: "wechsel", frequenz: 3, joch: true });
    const l = laufe(t.aufbau, 5, 2 / 3, [t.s1, t.s2]);
    const v = l.eff(t.s2).uEff / l.eff(t.s1).uEff;
    expect(v).toBeGreaterThan(0.29);
    expect(v).toBeLessThan(0.33);
    l.zuEnde();
  });
  it("ohne Joch, nur nebeneinander auf Stäben, ist die Kopplung schwächer", () => {
    const stab = trafo({ n1: 1000, n2: 1000, last: null, quelle: "wechsel", frequenz: 3 });
    const ring = trafo({ n1: 1000, n2: 1000, last: null, quelle: "wechsel", frequenz: 3, joch: true });
    const a = laufe(stab.aufbau, 5, 2 / 3, [stab.s1, stab.s2]);
    const b = laufe(ring.aufbau, 5, 2 / 3, [ring.s1, ring.s2]);
    const vs = a.eff(stab.s2).uEff / a.eff(stab.s1).uEff;
    const vr = b.eff(ring.s2).uEff / b.eff(ring.s1).uEff;
    expect(vr).toBeGreaterThan(vs);
    expect(vr).toBeGreaterThan(0.85);
    a.zuEnde(); b.zuEnde();
  });
  it("mit Last zieht die Primärseite mehr Strom, und die Leistung wandert hinüber", () => {
    const leer = trafo({ n1: 1000, n2: 1000, last: null, quelle: "wechsel", frequenz: 3, joch: true });
    const ohne = laufe(leer.aufbau, 6, 2 / 3, [leer.s1]);
    const t = trafo({ n1: 1000, n2: 1000, last: 10, quelle: "wechsel", frequenz: 3, joch: true });
    const l = laufe(t.aufbau, 6, 2 / 3, [t.s1, t.s2, t.last]);
    expect(l.eff(t.s1).iEff).toBeGreaterThan(1.5 * ohne.eff(leer.s1).iEff);
    ohne.zuEnde();
    // Stromverhältnis I₁/I₂ ≈ N₂/N₁ = 1 (bei Last ≪ Blindwiderstand)
    expect(l.eff(t.s1).iEff / l.eff(t.s2).iEff).toBeGreaterThan(0.95);
    expect(l.eff(t.s1).iEff / l.eff(t.s2).iEff).toBeLessThan(1.4);
    const pLast = l.eff(t.last).p, pPrim = l.eff(t.s1).p;
    expect(pLast).toBeGreaterThan(0.5);
    expect(pPrim).toBeGreaterThan(pLast);
    expect(pLast / pPrim).toBeGreaterThan(0.6);
    expect(pLast / pPrim).toBeLessThan(1);
    l.zuEnde();
  });
  it("Gleichstrom auf der Primärseite gibt nur einen Stoß beim Einschalten, dann nichts", () => {
    const t = trafo({ n1: 1000, n2: 1000, last: 50, quelle: "gleich", joch: true });
    const l = laufe(t.aufbau, 12, 1, [t.s2, t.last]);
    const spitze = Math.max(...l.reihe.get(t.last)!.u.slice(0, 60).map(Math.abs));
    expect(spitze).toBeGreaterThan(0.5);
    expect(l.eff(t.last).uSpitze).toBeLessThan(0.02);
    l.zuEnde();
  });
  it("die Kopplung nimmt mit dem Abstand ab", () => {
    const nah = trafo({ n1: 1000, n2: 1000, last: null, quelle: "wechsel", frequenz: 3, abstand: 0.085 });
    const fern = trafo({ n1: 1000, n2: 1000, last: null, quelle: "wechsel", frequenz: 3, abstand: 0.3 });
    const a = laufe(nah.aufbau, 5, 2 / 3, [nah.s1, nah.s2]);
    const b = laufe(fern.aufbau, 5, 2 / 3, [fern.s1, fern.s2]);
    const vn = a.eff(nah.s2).uEff / a.eff(nah.s1).uEff;
    const vf = b.eff(fern.s2).uEff / b.eff(fern.s1).uEff;
    expect(vn).toBeGreaterThan(3 * vf);
    a.zuEnde(); b.zuEnde();
  });
  it("die Gegeninduktivität bleibt unter K_MAX · √(L₁ L₂), auch ganz dicht", () => {
    const t = trafo({ n1: 1000, n2: 1000, last: null, quelle: "wechsel", abstand: 0.05 });
    const w = new Welt(t.aufbau);
    w.schritt();
    const L = induktivitaet(t.aufbau.teile.find(x => x.id === t.s1)!);
    expect(Math.abs(w.gegeninduktivitaet(t.s1, t.s2))).toBeLessThanOrEqual(K_MAX * L * 1.0001);
    w.zerstoere();
  });
  it("Energie: Quelle = Wärme in Drähten und Last + Feld (ganze Perioden)", () => {
    const t = trafo({ n1: 1000, n2: 1000, last: 20, quelle: "wechsel", frequenz: 3, joch: true });
    const w = new Welt(t.aufbau);
    let quelle = 0, waerme = 0;
    const n = Math.round(6 / TAKT);
    for (let k = 0; k < n; k++) {
      w.schritt();
      quelle += -w.stromMessung(t.q).leistung * TAKT;
      for (const id of [t.s1, t.s2]) waerme += w.stromMessung(id).strom ** 2 * 2 * TAKT;
      waerme += w.stromMessung(t.last).strom ** 2 * 20 * TAKT;
    }
    const feld = w.feldEnergie(t.s1) + w.feldEnergie(t.s2);
    expect(quelle).toBeGreaterThan(0);
    expect(Math.abs(quelle - waerme - feld) / quelle).toBeLessThan(0.06);
    w.zerstoere();
  });
});

/** Der Bauplan so, wie ihn jemand auf den Tisch setzt: über dem Boden. */
const aufDenTisch = (id: string): Aufbau => fuegeBauplanEin(neuerAufbau(), bauplan(id)!, { x: 0, y: 2 }).aufbau;

describe("Bauplan Transformator", () => {
  it("halbiert die Spannung, das Lämpchen leuchtet, und das Labor meldet den Transformator", () => {
    const a = aufDenTisch("trafo");
    const [s1, s2] = a.teile.filter(t => t.art === "spule");
    const lampe = a.teile.find(t => t.art === "lampe")!;
    const w = new Welt(a), beo = new Beobachter(a);
    const alle: { titel: string; rechnung: { formel: string; ergebnis: string } }[] = [];
    for (let i = 0; i < 5 / TAKT; i++) { w.schritt(); alle.push(...beo.beobachte(w)); }
    const e1 = w.effektiv(s1.id)!, e2 = w.effektiv(s2.id)!;
    expect(e2.u / e1.u).toBeGreaterThan(0.38);
    expect(e2.u / e1.u).toBeLessThan(0.5);
    expect(w.effektiv(lampe.id)!.p).toBeGreaterThan(0.1);
    const t = alle.find(x => /Transformator/.test(x.titel));
    expect(t).toBeTruthy();
    expect(t!.rechnung.formel).toMatch(/N₂ \/ N₁/);
    // Der Strom geht nicht bei jedem Nulldurchgang als neues Ereignis hinaus.
    expect(alle.filter(x => /Strom fließt durch Lampe/.test(x.titel)).length).toBeLessThanOrEqual(1);
    w.zerstoere();
  });
  it("die Lampe glimmt nicht im Takt: bei Wechselstrom zählt die mittlere Leistung", () => {
    const a = aufDenTisch("trafo");
    const lampe = a.teile.find(t => t.art === "lampe")!;
    const w = new Welt(a);
    for (let i = 0; i < 3 / TAKT; i++) w.schritt();
    const p: number[] = [];
    for (let i = 0; i < 0.5 / TAKT; i++) { w.schritt(); p.push(Math.abs(w.stromMessung(lampe.id).leistung)); }
    // Der Augenblickswert schwankt stark — die Effektivleistung nicht.
    expect(Math.min(...p)).toBeLessThan(0.2 * Math.max(...p));
    w.zerstoere();
  });
});

describe("Bauplan Dynamo", () => {
  it("liefert Wechselspannung, deren Frequenz die der Drehung ist, und der Strom bremst die Scheibe", () => {
    const lauf = (zu: number) => {
      const roh = aufDenTisch("dynamo");
      const a: Aufbau = { ...roh, teile: roh.teile.map(t => t.art === "schalter" ? { ...t, werte: { ...t.werte, geschlossen: zu } } : t) };
      const spule = a.teile.find(t => t.art === "spule")!;
      const achse = a.verbinder.find(v => v.art === "achse")!;
      const w = new Welt(a);
      const u: number[] = [];
      const lampe = a.teile.find(t => t.art === "lampe")!;
      let moment = 0, n = 0, pEl = 0;
      for (let i = 0; i < 6 / TAKT; i++) {
        w.schritt();
        if (i >= 2 / TAKT) {
          u.push(w.stromMessung(spule.id).spannung); n++; moment += w.antriebsmoment(achse.id);
          pEl += Math.abs(w.stromMessung(lampe.id).leistung) + w.stromMessung(spule.id).strom ** 2 * (spule.werte.widerstand ?? 0);
        }
      }
      w.zerstoere();
      // Die Periode ist der Versatz, bei dem die Kurve am besten zu sich selbst passt (Autokorrelation).
      let beste = 0, bestePeriode = 0;
      for (let lag = Math.round(0.15 / TAKT); lag <= Math.round(0.8 / TAKT); lag++) {
        let s = 0;
        for (let i = 0; i + lag < u.length; i++) s += u[i] * u[i + lag];
        if (s > beste) { beste = s; bestePeriode = lag * TAKT; }
      }
      return { spitze: Math.max(...u.map(Math.abs)), frequenz: bestePeriode ? 1 / bestePeriode : 0, moment: moment / n, pEl: pEl / n };
    };
    const zu = lauf(1), auf = lauf(0);
    // 20 rad/s ≈ 3,2 Umdrehungen je Sekunde.
    expect(auf.spitze).toBeGreaterThan(0.5);
    expect(auf.frequenz).toBeGreaterThan(2.7);
    expect(auf.frequenz).toBeLessThan(3.7);
    // Mit Last braucht der Antrieb mehr Moment — und die Mehrarbeit ω·ΔM ist die elektrische Leistung (Energieerhaltung).
    expect(Math.abs(zu.moment)).toBeGreaterThan(Math.abs(auf.moment));
    const mechanisch = 20 * Math.abs(zu.moment - auf.moment);
    expect(zu.pEl).toBeGreaterThan(0.005);
    expect(mechanisch / zu.pEl).toBeGreaterThan(0.8);
    expect(mechanisch / zu.pEl).toBeLessThan(1.25);
  });
});
