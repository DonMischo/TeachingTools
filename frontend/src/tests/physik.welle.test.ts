/**
 * Wellenseil: c = √(F/μ), Reflexion fest/lose, stehende Welle bei f = n·c/2L, Interferenz.
 */
import { describe, expect, it } from "vitest";
import { bauplan } from "@/lib/physik/kern/bauplan";
import { Beobachter } from "@/lib/physik/kern/ereignis";
import { fuegeTeilHinzu, neuerAufbau } from "@/lib/physik/kern/modell";
import { standardWerteTeil } from "@/lib/physik/kern/teile";
import { Wellen, zaehleKnoten } from "@/lib/physik/kern/welle";
import { TAKT, Welt } from "@/lib/physik/kern/welt";

function seil(werte: Record<string, number> = {}) {
  const t = fuegeTeilHinzu(neuerAufbau(), "wellenseil", { x: 0, y: 1 }, { ...standardWerteTeil("wellenseil"), ...werte });
  const w = new Welt(t.aufbau);
  return { w, id: t.id, a: t.aufbau };
}
const laufe = (w: Welt, s: number) => { for (let i = 0; i < s / TAKT; i++) w.schritt(); };

describe("Wellengeschwindigkeit", () => {
  it("c = √(F/μ): 0,2 N und 0,05 kg/m geben 2 m/s", () => {
    expect(Wellen.geschwindigkeit(0.2, 0.05)).toBeCloseTo(2, 9);
    const { w, id } = seil();
    laufe(w, 0.1);
    expect(w.seil(id)!.c).toBeCloseTo(2, 9);
  });
  it("der Puls läuft mit c: nach 0,5 s ist die Spitze etwa 1 m vom Erreger entfernt", () => {
    const { w, id } = seil({ perioden: 1, frequenz: 2, amplitude: 0.03 });
    laufe(w, 0.5);
    const s = w.seil(id)!;
    // Der Puls dauert 0,5 s (eine Periode bei 2 Hz): sein Kopf ist bei c·t = 1 m, das Ende bei 0.
    let kopf = 0;
    for (let i = 0; i < s.y.length; i++) if (Math.abs(s.y[i]) > 0.002) kopf = i;
    const x = kopf * s.laenge / (s.y.length - 1);
    expect(x).toBeGreaterThan(0.9);
    expect(x).toBeLessThan(1.1);
  });
  it("mehr Spannung, schnellere Welle: vierfache Kraft verdoppelt c", () => {
    const { w, id } = seil({ spannung: 0.8 });
    laufe(w, 0.1);
    expect(w.seil(id)!.c).toBeCloseTo(4, 9);
  });
});

describe("Reflexion", () => {
  /** Mittlere Auslenkung bei x = 1,5 m, während der zurückgeworfene Kopf des Pulses vorbeikommt (t = 1,3 bis 1,45 s). */
  const rueck = (lose: number) => {
    const { w, id } = seil({ perioden: 1, frequenz: 2, amplitude: 0.03, ende: lose });
    let summe = 0, n = 0;
    for (let i = 0; i < 1.5 / TAKT; i++) {
      w.schritt();
      if (w.t > 1.3 && w.t < 1.45) { const y = w.seil(id)!.y; summe += y[Math.round(y.length * 0.75)]; n++; }
    }
    return summe / n;
  };
  it("am festen Ende kommt der Puls umgekehrt zurück, am losen aufrecht", () => {
    // Der Puls beginnt mit einem positiven Bauch, der Kopf des zurückgeworfenen Pulses ist also
    // am losen Ende positiv, am festen negativ.
    expect(rueck(0)).toBeLessThan(-0.005);
    expect(rueck(1)).toBeGreaterThan(0.005);
  });
  it("ohne Dämpfung bliebe die Energie, mit ihr klingt sie ab, nie wächst sie", () => {
    const { w, id } = seil({ perioden: 1, frequenz: 2, amplitude: 0.03 });
    laufe(w, 1);
    const e1 = w.seilEnergie(id);
    laufe(w, 4);
    const e2 = w.seilEnergie(id);
    expect(e1).toBeGreaterThan(0);
    expect(e2).toBeLessThan(e1);
    expect(e2).toBeGreaterThan(0.05 * e1);
  });
});

describe("Stehende Welle", () => {
  const knotenBei = (f: number, s = 12) => {
    const { w, id } = seil({ frequenz: f });
    laufe(w, s);
    return { k: w.seil(id)!.knoten, hub: Math.max(...w.seil(id)!.huelle), w, id };
  };
  it("bei f = n·c/2L entstehen n−1 Knoten: 1 Hz → 1, 1,5 Hz → 2, 2 Hz → 3", () => {
    expect(knotenBei(1).k).toBe(1);
    expect(knotenBei(1.5).k).toBe(2);
    expect(knotenBei(2).k).toBe(3);
  });
  it("bei einer Eigenfrequenz schaukelt sich das Seil höher als der Erreger", () => {
    const r = knotenBei(1);
    expect(r.hub).toBeGreaterThan(2 * 0.03);
  });
  it("verstimmt (0,75 Hz) gibt es keine stehende Welle und nur kleine Auslenkung", () => {
    const r = knotenBei(0.75);
    expect(r.hub).toBeLessThan(2 * 0.03);
  });
  it("der Knoten in der Mitte liegt wirklich bei L/2, der Bauch bei L/4", () => {
    const { w, id } = seil({ frequenz: 1 });
    laufe(w, 12);
    const s = w.seil(id)!, n = s.y.length;
    expect(s.huelle[Math.round(n / 2)]).toBeLessThan(0.25 * Math.max(...s.huelle));
    expect(s.huelle[Math.round(n / 4)]).toBeGreaterThan(0.8 * Math.max(...s.huelle));
  });
  it("loses Ende: die Eigenfrequenzen sind (2n−1)·c/4L: 0,25 Hz gibt keinen Knoten, 0,75 Hz einen", () => {
    const eins = seil({ frequenz: 0.25, ende: 1 });
    laufe(eins.w, 25);
    expect(eins.w.seil(eins.id)!.knoten).toBe(0);
    expect(Math.max(...eins.w.seil(eins.id)!.huelle)).toBeGreaterThan(0.06); // das lose Ende schwingt groß
    const drei = seil({ frequenz: 0.75, ende: 1 });
    laufe(drei.w, 25);
    expect(drei.w.seil(drei.id)!.knoten).toBe(1);
  });
  it("zaehleKnoten findet in einem gleichmäßigen Seil keinen Knoten", () => {
    expect(zaehleKnoten(new Float64Array(100).fill(0.03))).toBe(0);
  });
});

describe("Interferenz und Labor", () => {
  it("zwei gleiche Erreger bei 0,25 Hz: ein Muster ohne Knoten, in der Mitte größer als an den Enden (a / cos 45° = 1,41 a)", () => {
    const { w, id } = seil({ frequenz: 0.25, frequenz2: 0.25, amplitude: 0.02, amplitude2: 0.02 });
    laufe(w, 25);
    const s = w.seil(id)!;
    expect(s.knoten).toBe(0);
    expect(s.huelle[Math.round(s.y.length / 2)]).toBeGreaterThan(0.025);
    expect(s.huelle[Math.round(s.y.length / 2)]).toBeLessThan(0.032);
  });
  it("das Labor meldet Ende erreicht, stehende Welle mit Formel, und Interferenz bei zwei Erregern", () => {
    const a = bauplan("wellenseil")!.aufbau;
    const w = new Welt(a), beo = new Beobachter(a);
    const alle: { titel: string; rechnung: { formel: string; ergebnis: string } }[] = [];
    for (let i = 0; i < 12 / TAKT; i++) { w.schritt(); alle.push(...beo.beobachte(w)); }
    expect(alle.some(e => /erreicht das Ende/.test(e.titel) && /Phasensprung/.test(e.rechnung.ergebnis))).toBe(true);
    const st = alle.find(e => /Stehende Welle/.test(e.titel));
    expect(st).toBeTruthy();
    expect(st!.rechnung.formel).toMatch(/n · c \/ \(2L\)/);
    w.zerstoere();
    const z = fuegeTeilHinzu(neuerAufbau(), "wellenseil", { x: 0, y: 1 }, { ...standardWerteTeil("wellenseil"), amplitude2: 0.02, frequenz2: 1.3 });
    const w2 = new Welt(z.aufbau), b2 = new Beobachter(z.aufbau);
    const e2: { titel: string; rechnung: { ergebnis: string } }[] = [];
    for (let i = 0; i < 3 / TAKT; i++) { w2.schritt(); e2.push(...b2.beobachte(w2)); }
    expect(e2.some(e => /Interferenz/.test(e.titel) && /Schwebung/.test(e.rechnung.ergebnis))).toBe(true);
    w2.zerstoere();
  });
});
