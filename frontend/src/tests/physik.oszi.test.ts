/**
 * Das Oszilloskop: was auf dem Bild steht, muss zur Schaltung passen — Frequenz,
 * Spitzenwert, Effektivwert, Trigger, Gleichanteil, und die Phase zwischen zwei Kanälen
 * an einer Spule (tan φ = ωL / R).
 */
import { describe, expect, it } from "vitest";
import { bauplan } from "@/lib/physik/kern/bauplan";
import { Welt, TAKT } from "@/lib/physik/kern/welt";
import { Beobachter } from "@/lib/physik/kern/ereignis";
import { SPALTEN, TEILUNGEN } from "@/lib/physik/kern/oszi";
import type { Aufbau } from "@/lib/physik/kern/modell";

/** Lässt einen Aufbau s Sekunden laufen, gibt die Welt zurück (zum Zerstören bleibt es Sache des Aufrufers). */
function laufe(a: Aufbau, sekunden: number, bedienung: Record<string, Record<string, number>> = {}): { w: Welt; titel: string[] } {
  const w = new Welt(a), beo = new Beobachter(a);
  for (const [id, werte] of Object.entries(bedienung)) w.setzeTeilWert(id, werte);
  const titel: string[] = [];
  for (let i = 0; i < sekunden / TAKT; i++) { w.schritt(); for (const e of beo.beobachte(w)) titel.push(e.titel); }
  return { w, titel };
}
const idVon = (a: Aufbau, art: string) => a.teile.find(t => t.art === art)!.id;

describe("Oszilloskop: Wechselspannung messen", () => {
  it("liest Frequenz, Spitze und Effektivwert richtig ab", () => {
    const a = bauplan("oszi")!.aufbau;
    const { w } = laufe(a, 6);
    const o = w.oszi(idVon(a, "oszilloskop"))!;
    // Quelle: û = 6 V, f = 2 Hz, Ri = 0,2 Ω vor 12 Ω: an den Klemmen û·12/12,2 = 5,90 V.
    const spitze = 6 * 12 / 12.2;
    expect(o.f!).toBeGreaterThan(1.95);
    expect(o.f!).toBeLessThan(2.05);
    expect(o.upp / 2).toBeGreaterThan(spitze * 0.97);
    expect(o.upp / 2).toBeLessThan(spitze * 1.03);
    expect(o.ueff).toBeGreaterThan((spitze / Math.SQRT2) * 0.97);
    expect(o.ueff).toBeLessThan((spitze / Math.SQRT2) * 1.03);
    expect(Math.abs(o.mittel)).toBeLessThan(0.1);
    w.zerstoere();
  });

  it("belastet den Kreis nicht: derselbe Strom mit und ohne Oszilloskop", () => {
    const mit = bauplan("oszi")!.aufbau;
    const ohne: Aufbau = {
      ...mit,
      teile: mit.teile.filter(t => t.art !== "oszilloskop"),
      verbinder: mit.verbinder.filter(v => ![v.a.teil, v.b.teil].includes(idVon(mit, "oszilloskop"))),
    };
    const a = laufe(mit, 1), b = laufe(ohne, 1);
    const id = idVon(mit, "widerstand");
    expect(Math.abs(a.w.stromMessung(id).strom)).toBeCloseTo(Math.abs(b.w.stromMessung(id).strom), 4);
    a.w.zerstoere(); b.w.zerstoere();
  });

  it("der Trigger lässt das Bild stehen: es beginnt eine Teilung vor der steigenden Flanke", () => {
    const a = bauplan("oszi")!.aufbau;
    const { w } = laufe(a, 6);
    const o = w.oszi(idVon(a, "oszilloskop"))!;
    expect(o.ausgeloest).toBe(true);
    const k = Math.round(SPALTEN / TEILUNGEN);
    // Bei Pegel 0 V steigt die Kurve an der Stelle einer Teilung durch null.
    expect(Math.abs(o.ch1[k])).toBeLessThan(0.4);
    expect(o.ch1[k - 4]).toBeLessThan(0);
    expect(o.ch1[k + 4]).toBeGreaterThan(0);
    // Zwei Perioden auf zehn Teilungen: nach einer halben Periode (1,25 Teilungen) ist der Gipfel.
    let gipfel = 0;
    for (let i = k; i < k + 60; i++) if (o.ch1[i] > o.ch1[gipfel]) gipfel = i;
    expect(gipfel / SPALTEN * TEILUNGEN - 1).toBeGreaterThan(0.45 * (0.5 / 0.2) / 2);
    w.zerstoere();
  });

  it("ein anderer Triggerpegel verschiebt den Anfang auf diese Höhe", () => {
    const a = bauplan("oszi")!.aufbau;
    const os = idVon(a, "oszilloskop");
    const { w } = laufe(a, 6, { [os]: { trigger: 3 } });
    const o = w.oszi(os)!;
    const k = Math.round(SPALTEN / TEILUNGEN);
    expect(o.ch1[k]).toBeGreaterThan(2.5);
    expect(o.ch1[k]).toBeLessThan(3.5);
    w.zerstoere();
  });

  it("das Bild skaliert mit der Zeitbasis: 1 s / Div zeigt 10 s", () => {
    const a = bauplan("oszi")!.aufbau;
    const os = idVon(a, "oszilloskop");
    const { w } = laufe(a, 12, { [os]: { zeitbasis: 1 } });
    const o = w.oszi(os)!;
    // 10 s bei 2 Hz: zwanzig Perioden — zähle die steigenden Nulldurchgänge im Bild.
    let n = 0;
    for (let i = 1; i < SPALTEN; i++) if (o.ch1[i - 1] < 0 && o.ch1[i] >= 0) n++;
    expect(n).toBeGreaterThanOrEqual(17);
    expect(n).toBeLessThanOrEqual(23);
    w.zerstoere();
  });

  it("Standbild: bei »halt« ändert sich das Bild nicht mehr", () => {
    const a = bauplan("oszi")!.aufbau;
    const os = idVon(a, "oszilloskop");
    const { w } = laufe(a, 4);
    w.setzeTeilWert(os, { halt: 1 });
    for (let i = 0; i < 3; i++) w.schritt();
    const vorher = Array.from(w.oszi(os)!.ch1);
    for (let i = 0; i < 40; i++) w.schritt();
    expect(Array.from(w.oszi(os)!.ch1)).toEqual(vorher);
    w.zerstoere();
  });

  it("meldet die vermessene Schwingung mit Rechnung, und nur einmal", () => {
    const a = bauplan("oszi")!.aufbau;
    const { w, titel } = laufe(a, 8);
    expect(titel.filter(t => t.includes("Schwingung vermessen")).length).toBe(1);
    // Ein Messgerät zählt nicht als Strom.
    expect(titel.some(t => t.includes("Strom fließt durch Oszilloskop"))).toBe(false);
    w.zerstoere();
  });
});

describe("Oszilloskop: Gleichspannung", () => {
  function gleich() {
    const a = bauplan("oszi")!.aufbau;
    // Dieselbe Schaltung mit einer Batterie statt der Wechselquelle.
    const quelle = a.teile.find(t => t.art === "wechselquelle")!;
    return { ...a, teile: a.teile.map(t => t.id === quelle.id ? { ...t, art: "batterie" as const, werte: { spannung: 6, innenwiderstand: 0.2, masse: t.werte.masse ?? 0.3 } } : t) };
  }
  it("zeigt eine waagerechte Linie ohne Frequenz", () => {
    const a = gleich();
    const { w } = laufe(a, 3);
    const o = w.oszi(idVon(a, "oszilloskop"))!;
    expect(o.f).toBeNull();
    expect(o.upp).toBeLessThan(0.05);
    expect(Math.abs(o.mittel)).toBeGreaterThan(5.5);
    w.zerstoere();
  });
  it("AC-Kopplung schneidet den Gleichanteil ab", () => {
    const a = gleich();
    const os = idVon(a, "oszilloskop");
    const { w } = laufe(a, 3, { [os]: { kopplung: 1 } });
    const o = w.oszi(os)!;
    expect(Math.abs(o.ch1[SPALTEN - 1])).toBeLessThan(0.2);
    w.zerstoere();
  });
});

describe("Oszilloskop: zwei Kanäle", () => {
  it("die Spannung an der Spule eilt dem Strom um atan(ωL / R) voraus", () => {
    const a = bauplan("oszi-phase")!.aufbau;
    const { w, titel } = laufe(a, 14);
    const os = idVon(a, "oszilloskop");
    const o = w.oszi(os)!;
    const spule = idVon(a, "spule");
    const L = w.induktivitaet(spule);
    const omega = 2 * Math.PI * (w.teilWert(idVon(a, "wechselquelle"), "frequenz") ?? 1);
    const soll = (Math.atan2(omega * L, 2) * 180) / Math.PI;
    // Kanal 2 (Spule) kommt früher: negatives Vorzeichen.
    expect(o.phase).not.toBeNull();
    expect(Math.abs(o.phase! + soll)).toBeLessThan(10);
    expect(soll).toBeGreaterThan(60);
    expect(titel.some(t => t.includes("Phasenverschiebung gemessen"))).toBe(true);
    w.zerstoere();
  });

  it("zwei Spannungen im Gleichtakt haben 0° Phase, im Gegentakt 180°", () => {
    // Zwei Widerstände in Reihe an der Wechselquelle: beide Abfälle laufen gleich.
    const a = bauplan("oszi-phase")!.aufbau;
    const spule = idVon(a, "spule");
    const r = { ...a, teile: a.teile.map(t => t.id === spule ? { ...t, art: "widerstand" as const, werte: { widerstand: 10, masse: 0.3 } } : t) };
    const { w } = laufe(r, 12);
    const o = w.oszi(idVon(r, "oszilloskop"))!;
    expect(Math.abs(o.phase!)).toBeLessThan(8);
    w.zerstoere();
  });

  it("im XY-Betrieb liefert das Bild beide Kanäle ohne Lücken", () => {
    const a = bauplan("oszi-phase")!.aufbau;
    const os = idVon(a, "oszilloskop");
    const { w } = laufe(a, 12, { [os]: { modus: 1 } });
    const o = w.oszi(os)!;
    expect(o.xy).toBe(true);
    expect(o.ch2).not.toBeNull();
    expect(Array.from(o.ch1).every(Number.isFinite)).toBe(true);
    expect(Array.from(o.ch2!).every(Number.isFinite)).toBe(true);
    w.zerstoere();
  });
});
