/**
 * Schall: Pegel, Abstandsgesetz, Ausklingen ohne Energieverlust, Resonanz.
 */
import { describe, expect, it } from "vitest";
import { bauplan } from "@/lib/physik/kern/bauplan";
import { Beobachter } from "@/lib/physik/kern/ereignis";
import { fuegeTeilHinzu, neuerAufbau } from "@/lib/physik/kern/modell";
import {
  Schall, aufnahmeflaeche, GUETE, intensitaetImAbstand, pegel, resonanz,
} from "@/lib/physik/kern/schall";
import { standardWerteTeil } from "@/lib/physik/kern/teile";
import { TAKT, Welt } from "@/lib/physik/kern/welt";

describe("Formeln", () => {
  it("die Hörschwelle ist 0 dB, ein Millionstel W/m² sind 60 dB", () => {
    expect(pegel(1e-12)).toBeCloseTo(0, 6);
    expect(pegel(1e-6)).toBeCloseTo(60, 6);
  });
  it("doppelter Abstand: ein Viertel der Intensität, 6 dB weniger", () => {
    const i1 = intensitaetImAbstand(0.01, 1), i2 = intensitaetImAbstand(0.01, 2);
    expect(i1 / i2).toBeCloseTo(4, 9);
    expect(pegel(i1) - pegel(i2)).toBeCloseTo(6.02, 2);
  });
  it("Resonanzkurve: 1 bei f₀, ½ bei der Halbwertsbreite f₀/2Q, klein weit daneben", () => {
    expect(resonanz(440, 440)).toBe(1);
    expect(resonanz(440 * (1 + 1 / (2 * GUETE)), 440)).toBeCloseTo(0.5, 6);
    expect(resonanz(480, 440)).toBeLessThan(0.03);
  });
  it("Aufnahmefläche λ²/4π: bei 440 Hz etwa 0,05 m²", () => {
    expect(aufnahmeflaeche(440)).toBeGreaterThan(0.04);
    expect(aufnahmeflaeche(440)).toBeLessThan(0.06);
  });
});

function gabelUndMikro() {
  let a = neuerAufbau();
  const g = fuegeTeilHinzu(a, "stimmgabel", { x: 0, y: 1 }, { ...standardWerteTeil("stimmgabel"), frequenz: 440 }); a = g.aufbau;
  const m = fuegeTeilHinzu(a, "mikrofon", { x: 0.5, y: 1 }, standardWerteTeil("mikrofon")); a = m.aufbau;
  return { a, g: g.id, m: m.id };
}
const lage = (a: { teile: { id: string; pos: { x: number; y: number } }[] }) => (id: string) => a.teile.find(t => t.id === id)!.pos;

describe("Ausklingen", () => {
  it("die abgestrahlte Energie ist genau die Schwingungsenergie: ∫P dt = E₀", () => {
    const { a, g } = gabelUndMikro();
    const s = new Schall(a);
    s.anrege(g, 1); // 1 J Stoß → 1 % bleiben als Schwingung
    const e0 = s.schwingung(g);
    expect(e0).toBeCloseTo(0.01, 9);
    let abgestrahlt = 0;
    const dt = 1 / 600;
    for (let i = 0; i < 600 * 40; i++) {
      s.rechne(dt, lage(a), () => 0, () => undefined);
      abgestrahlt += s.leistung(g) * dt;
    }
    expect(abgestrahlt / e0).toBeGreaterThan(0.99);
    expect(abgestrahlt / e0).toBeLessThan(1.01);
    expect(s.schwingung(g)).toBeLessThan(e0 * 1e-3);
  });
  it("das Mikrofon hört die Gabel mit dem Pegel aus I = P/4πr²", () => {
    const { a, g, m } = gabelUndMikro();
    const s = new Schall(a);
    s.anrege(g, 1);
    s.rechne(TAKT, lage(a), () => 0, () => undefined);
    const p = s.leistung(g);
    expect(s.hoert(m)!.intensitaet).toBeCloseTo(p / (4 * Math.PI * 0.25), 12);
    expect(s.hoert(m)!.pegel).toBeCloseTo(pegel(p / (4 * Math.PI * 0.25)), 6);
    expect(s.hoert(m)!.lauteste?.abstand).toBeCloseTo(0.5, 9);
  });
  it("ohne Schall hört das Mikrofon nichts", () => {
    const { a, m } = gabelUndMikro();
    const s = new Schall(a);
    s.rechne(TAKT, lage(a), () => 0, () => undefined);
    expect(s.hoert(m)!.pegel).toBe(0);
  });
});

describe("Resonanz im Bauplan", () => {
  const lauf = (frequenz?: number, sekunden = 3) => {
    const a = bauplan("resonanz")!.aufbau;
    const gabeln = a.teile.filter(t => t.art === "stimmgabel").sort((x, y) => (x.werte.frequenz ?? 0) - (y.werte.frequenz ?? 0));
    const ls = a.teile.find(t => t.art === "lautsprecher")!;
    const w = new Welt(a);
    if (frequenz) w.setzeTeilWert(ls.id, { frequenz });
    for (let i = 0; i < sekunden / TAKT; i++) w.schritt();
    return { w, tief: gabeln[0], hoch: gabeln[1], ls, a };
  };
  it("440 Hz erregt die 440-Hz-Gabel, nicht die 480-Hz-Gabel", () => {
    const { w, tief, hoch } = lauf();
    expect(w.schwingungsenergie(tief.id)).toBeGreaterThan(20 * w.schwingungsenergie(hoch.id));
    expect(w.schwingungsenergie(tief.id)).toBeGreaterThan(1e-4);
  });
  it("auf 480 Hz gedreht tauschen die Gabeln", () => {
    const { w, tief, hoch } = lauf(480);
    expect(w.schwingungsenergie(hoch.id)).toBeGreaterThan(20 * w.schwingungsenergie(tief.id));
  });
  it("die Gabel nimmt höchstens zu, bis Aufnahme und Abstrahlung gleich sind (Gleichgewicht, nie darüber)", () => {
    const { w, tief } = lauf(undefined, 20);
    const e20 = w.schwingungsenergie(tief.id);
    const w2 = lauf(undefined, 30).w;
    expect(w2.schwingungsenergie(tief.id) / e20).toBeLessThan(1.02);
  });
  it("die Gabel strahlt nie mehr ab, als der Lautsprecher aufbringt", () => {
    const { w, tief, ls } = lauf();
    expect(w.schallLeistung(tief.id)).toBeLessThan(w.schallLeistung(ls.id));
    expect(w.schallLeistung(ls.id)).toBeGreaterThan(1e-3);
  });
  it("der Lautsprecher macht aus Strom ein wenig Schall, den Rest Wärme: P_Schall = η·P_el", () => {
    const { w, ls } = lauf(undefined, 0.5);
    expect(w.schallLeistung(ls.id)).toBeCloseTo(0.005 * w.stromMessung(ls.id).leistung, 6);
  });
  it("das Labor meldet Spielen, Resonanz und Pegel mit ihren Formeln", () => {
    const a = bauplan("resonanz")!.aufbau;
    const w = new Welt(a), beo = new Beobachter(a);
    const alle = [];
    for (let i = 0; i < 4 / TAKT; i++) { w.schritt(); alle.push(...beo.beobachte(w)); }
    expect(alle.some(e => /spielt/.test(e.titel) && e.rechnung.formel.includes("η"))).toBe(true);
    expect(alle.some(e => /schwingt mit/.test(e.titel) && e.rechnung.formel.includes("Resonanz"))).toBe(true);
    expect(alle.some(e => /hört/.test(e.titel) && e.rechnung.formel.includes("lg"))).toBe(true);
    // Die falsche Gabel (480 Hz) meldet keine Resonanz.
    const hoch = a.teile.find(t => t.art === "stimmgabel" && t.werte.frequenz === 480)!;
    expect(alle.some(e => /schwingt mit/.test(e.titel) && e.von === hoch.id)).toBe(false);
  });
  it("fällt eine Gabel auf den Boden, klingt sie: ein Bruchteil der Stoßenergie bleibt als Schwingung, und das Labor meldet es", () => {
    let a = neuerAufbau();
    const g = fuegeTeilHinzu(a, "stimmgabel", { x: 0, y: 1 }, standardWerteTeil("stimmgabel")); a = g.aufbau;
    const w = new Welt(a), beo = new Beobachter(a);
    const alle = [];
    let hoechst = 0;
    for (let i = 0; i < 1.2 / TAKT; i++) { w.schritt(); alle.push(...beo.beobachte(w)); hoechst = Math.max(hoechst, w.schwingungsenergie(g.id)); }
    // Aus 1 m Höhe: E_kin ≈ m·g·h ≈ 0,1 J·9,81 ≈ 1 J, davon 1 % als Schwingung.
    expect(hoechst).toBeGreaterThan(0.004);
    expect(hoechst).toBeLessThan(0.0125);
    expect(alle.some(e => e.art === "schwingung" && /Stimmgabel klingt/.test(e.titel))).toBe(true);
    w.zerstoere();
  });
});
