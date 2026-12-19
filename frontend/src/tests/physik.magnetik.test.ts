/**
 * Magnetismus und Induktion: das Feld stimmt, die Kräfte haben das richtige
 * Vorzeichen, und die Lenzsche Regel ist Energieerhaltung.
 */
import { describe, expect, it } from "vitest";
import { MU0_4PI, Magnetik, dipolFeld } from "@/lib/physik/kern/magnetik";
import { bauplan } from "@/lib/physik/kern/bauplan";
import { fuegeTeilHinzu, neuerAufbau, type Aufbau } from "@/lib/physik/kern/modell";
import { standardWerteTeil } from "@/lib/physik/kern/teile";
import { TAKT, Welt } from "@/lib/physik/kern/welt";

const teil = (a: Aufbau, art: "magnet" | "spule", x: number, y: number, winkel = 0, werte = {}) =>
  fuegeTeilHinzu(a, art, { x, y }, { ...standardWerteTeil(art), ...werte }, winkel);

describe("Dipolfeld", () => {
  it("hat auf der Achse B = μ₀/4π · 2m / r³", () => {
    const B = dipolFeld({ id: "m", pos: { x: 0, y: 0 }, m: { x: 2, y: 0 } }, { x: 0.3, y: 0 });
    expect(B.x).toBeCloseTo((MU0_4PI * 2 * 2) / 0.3 ** 3, 7);
    expect(Math.abs(B.y)).toBeLessThan(1e-12);
  });
  it("kehrt sich seitlich um: B = −μ₀/4π · m / r³", () => {
    const B = dipolFeld({ id: "m", pos: { x: 0, y: 0 }, m: { x: 2, y: 0 } }, { x: 0, y: 0.3 });
    expect(B.x).toBeCloseTo((-MU0_4PI * 2) / 0.3 ** 3, 7);
  });
});

/** Zwei Magnete auf der x-Achse; gefragt ist die Kraft auf den zweiten. */
function kraftAufZweiten(winkel2: number) {
  let a = neuerAufbau();
  const m1 = teil(a, "magnet", 0, 1); a = m1.aufbau;
  const m2 = teil(a, "magnet", 0.15, 1, winkel2); a = m2.aufbau;
  const mag = new Magnetik(a);
  const lagen = new Map(a.teile.map(t => [t.id, { pos: t.pos, winkel: t.winkel }]));
  return mag.kraefte(id => lagen.get(id)!, () => 0).kraefte.get(m2.id)!;
}

describe("Kräfte zwischen Magneten", () => {
  // Zwei Dipole auf einer Achse: |F| = 6 · μ₀/4π · m₁m₂ / r⁴.
  const soll = (6 * MU0_4PI * 2 * 2) / 0.15 ** 4;
  it("Nord vor Süd zieht an — mit der Dipolkraft", () => {
    const f = kraftAufZweiten(0).f.x;
    expect(f).toBeLessThan(0);
    expect(Math.abs(f)).toBeCloseTo(soll, 3);
  });
  it("Nord vor Nord stößt ab", () => {
    expect(kraftAufZweiten(Math.PI).f.x).toBeCloseTo(soll, 3);
  });
  it("nach dem dritten Newtonschen Gesetz gleich und entgegengesetzt", () => {
    let a = neuerAufbau();
    const m1 = teil(a, "magnet", 0, 1); a = m1.aufbau;
    const m2 = teil(a, "magnet", 0.12, 1.03, 0.7); a = m2.aufbau;
    const lagen = new Map(a.teile.map(t => [t.id, { pos: t.pos, winkel: t.winkel }]));
    const w = new Magnetik(a).kraefte(id => lagen.get(id)!, () => 0);
    const f1 = w.kraefte.get(m1.id)!.f, f2 = w.kraefte.get(m2.id)!.f;
    expect(f1.x + f2.x).toBeCloseTo(0, 4);
    expect(f1.y + f2.y).toBeCloseTo(0, 4);
  });
  it("dreht eine quer stehende Nadel in die Feldrichtung", () => {
    let a = neuerAufbau();
    const gross = teil(a, "magnet", 0, 1); a = gross.aufbau;
    const nadel = teil(a, "magnet", 0.2, 1, Math.PI / 2); a = nadel.aufbau;
    const lagen = new Map(a.teile.map(t => [t.id, { pos: t.pos, winkel: t.winkel }]));
    const w = new Magnetik(a).kraefte(id => lagen.get(id)!, () => 0);
    // Nadel zeigt nach oben, das Feld nach rechts: das Drehmoment dreht sie im Uhrzeigersinn.
    expect(w.kraefte.get(nadel.id)!.moment).toBeLessThan(0);
  });
});

describe("Induktion", () => {
  it("Fluss und Spannung: nähert sich ein Nordpol, wird die Spannung negativ (Lenz)", () => {
    let a = neuerAufbau();
    const spule = teil(a, "spule", 0, 1, 0, { windungen: 1000, durchmesser: 0.05 }); a = spule.aufbau;
    const magnet = teil(a, "magnet", 0.3, 1, 0); a = magnet.aufbau;
    const mag = new Magnetik(a);
    const lage = (x: number) => (id: string) => id === magnet.id ? { pos: { x, y: 1 }, winkel: 0 } : { pos: { x: 0, y: 1 }, winkel: 0 };
    mag.induziere(lage(0.3), () => 0, TAKT);
    const w = mag.induziere(lage(0.29), () => 0, TAKT);
    const A = Math.PI * 0.025 ** 2;
    const bx = (x: number) => (MU0_4PI * 2 * 2) / x ** 3;
    expect(w.fluss.get(spule.id)!).toBeCloseTo(1000 * A * bx(0.29), 5);
    // Fluss wächst um (Φ₂ − Φ₁) in einem Takt: U = −ΔΦ/Δt
    expect(w.emk.get(spule.id)!).toBeCloseTo(-(1000 * A * (bx(0.29) - bx(0.3))) / TAKT, 4);
    expect(w.emk.get(spule.id)!).toBeLessThan(0);
  });
});

/** Pendelnder Magnet über der Spule: Ort und Energie über die Zeit. */
function schwinge(schalterZu: boolean, sekunden: number) {
  const roh = bauplan("induktion")!.aufbau;
  const aufbau: Aufbau = {
    ...roh,
    teile: roh.teile.map(t => t.art === "schalter" ? { ...t, werte: { ...t.werte, geschlossen: schalterZu ? 1 : 0 } } : t),
  };
  const welt = new Welt(aufbau);
  const magnet = aufbau.teile.find(t => t.art === "magnet")!;
  const spule = aufbau.teile.find(t => t.art === "spule")!;
  const last = aufbau.teile.find(t => t.art === "widerstand")!;
  const rGesamt = (spule.werte.widerstand ?? 0) + (last.werte.widerstand ?? 0);
  const energie = () => {
    const z = welt.zustand(magnet.id)!, m = welt.masse(magnet.id);
    return 0.5 * m * (z.vx ** 2 + z.vy ** 2) + 0.5 * welt.traegheit(magnet.id) * z.omega ** 2 + m * 9.81 * z.y;
  };
  const e0 = energie();
  const x: number[] = [];
  let waerme = 0, maxEmk = 0;
  for (let i = 0; i < sekunden / TAKT; i++) {
    welt.schritt();
    x.push(welt.zustand(magnet.id)!.x);
    const strom = welt.stromMessung(spule.id).strom;
    waerme += strom * strom * rGesamt * TAKT;
    maxEmk = Math.max(maxEmk, Math.abs(welt.induktion(spule.id).emk));
  }
  return { x, e0, e1: energie(), waerme, maxEmk, feld: welt.feldEnergie(spule.id) };
}

/** Der größte Ausschlag in einem Fenster von 1,4 s (gut eine Periode). */
const ausschlag = (x: number[], ab: number) => Math.max(...x.slice(ab * 60, ab * 60 + 85).map(Math.abs));

describe("Magnet über Spule (Lenz)", () => {
  it("erzeugt eine Induktionsspannung", () => {
    expect(schwinge(true, 2).maxEmk).toBeGreaterThan(0.5);
  });
  it("wird mit geschlossenem Kreis gebremst, mit offenem nicht", () => {
    const zu = schwinge(true, 8), auf = schwinge(false, 8);
    expect(ausschlag(auf.x, 6)).toBeGreaterThan(0.9 * ausschlag(auf.x, 0));
    expect(ausschlag(zu.x, 6)).toBeLessThan(0.3 * ausschlag(zu.x, 0));
  });
  it("Energieerhaltung: was dem Magneten fehlt, wird im Draht zu Wärme", () => {
    const r = schwinge(true, 6);
    const verlust = r.e0 - r.e1;
    expect(verlust).toBeGreaterThan(0.004);
    // Was dem Magneten fehlt, steckt als Wärme im Draht oder noch im Magnetfeld der Spule. Mit Induktivität
    // schluckt das Zeitschrittverfahren bei kurzen Stromstößen etwas Energie: gut zwei Drittel müssen ankommen.
    expect((r.waerme + r.feld) / verlust).toBeGreaterThan(0.65);
    expect((r.waerme + r.feld) / verlust).toBeLessThan(1.15);
  });
});

describe("Elektromagnet", () => {
  function lauf(schalterZu: boolean) {
    const roh = bauplan("elektromagnet")!.aufbau;
    const a: Aufbau = {
      ...roh,
      teile: roh.teile.map(t => t.art === "schalter" ? { ...t, werte: { ...t.werte, geschlossen: schalterZu ? 1 : 0 } } : t),
    };
    const welt = new Welt(a);
    const kugel = a.teile.find(t => t.art === "kugel")!.id;
    for (let i = 0; i < 1.5 / TAKT; i++) welt.schritt();
    return welt.zustand(kugel)!;
  }
  it("zieht die Stahlkugel an, wenn Strom fließt", () => {
    expect(lauf(true).y).toBeGreaterThan(0.76);
  });
  it("lässt sie liegen, wenn der Schalter offen ist", () => {
    expect(lauf(false).y).toBeLessThan(0.752);
  });
});

describe("Kompass", () => {
  it("richtet die Nadel nach dem Feld aus", () => {
    const a = bauplan("kompass")!.aufbau;
    const welt = new Welt(a);
    const nadel = a.teile.filter(t => t.art === "magnet")[1].id;
    for (let i = 0; i < 12 / TAKT; i++) welt.schritt();
    const winkel = welt.zustand(nadel)!.winkel;
    // Das Feld des großen Magneten zeigt hier nach links (in der Mittelebene entgegen seinem Moment).
    expect(Math.abs(Math.cos(winkel))).toBeGreaterThan(0.9);
  });
});

describe("Ereignisse des Magnetismus", () => {
  it("meldet die Induktionsspannung mit der Rechnung U = −N·ΔΦ/Δt, aber nicht bei jedem Durchgang", async () => {
    const { Beobachter } = await import("@/lib/physik/kern/ereignis");
    const a = bauplan("induktion")!.aufbau;
    const welt = new Welt(a), beo = new Beobachter(a);
    const alle = [];
    for (let i = 0; i < 8 / TAKT; i++) { welt.schritt(); alle.push(...beo.beobachte(welt)); }
    const ind = alle.filter(e => e.art === "induktion");
    expect(ind.length).toBeGreaterThan(0);
    expect(ind[0].rechnung?.formel).toContain("ΔΦ/Δt");
    // Mindestens drei Sekunden zwischen zwei Meldungen: kein Pin-Teppich.
    for (let i = 1; i < ind.length; i++) expect(ind[i].t - ind[i - 1].t).toBeGreaterThanOrEqual(3 - 1e-9);
  });
});
