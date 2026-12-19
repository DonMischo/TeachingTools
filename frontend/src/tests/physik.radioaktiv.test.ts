/**
 * Radioaktivität: Zerfall ist Zufall, aber das Gesetz stimmt — N(t) = N₀·2^(−t/T½),
 * die Zählrate fällt mit 1/r², und Abschirmung wirkt je nach Strahlungsart.
 */
import { describe, expect, it } from "vitest";
import { BAUPLAENE, bauplan } from "@/lib/physik/kern/bauplan";
import { Beobachter } from "@/lib/physik/kern/ereignis";
import { fuegeTeilHinzu, neuerAufbau, type Aufbau } from "@/lib/physik/kern/modell";
import { kerneImMittel, lambda, poisson, wuerfel } from "@/lib/physik/kern/radioaktiv";
import { standardWerteTeil } from "@/lib/physik/kern/teile";
import { TAKT, Welt } from "@/lib/physik/kern/welt";

describe("Würfel und Poisson", () => {
  it("derselbe Anfang gibt dieselbe Folge, ein anderer eine andere", () => {
    const a = wuerfel(1), b = wuerfel(1), c = wuerfel(2);
    const fa = [a(), a(), a()], fb = [b(), b(), b()], fc = [c(), c(), c()];
    expect(fa).toEqual(fb);
    expect(fa).not.toEqual(fc);
    expect(fa.every(x => x >= 0 && x < 1)).toBe(true);
  });
  it("Poisson hat Mittel und Varianz gleich dem Parameter (klein und groß)", () => {
    for (const m of [0.5, 4, 200]) {
      const w = wuerfel(7);
      const xs = Array.from({ length: 4000 }, () => poisson(m, w));
      const mittel = xs.reduce((s, x) => s + x, 0) / xs.length;
      const varianz = xs.reduce((s, x) => s + (x - mittel) ** 2, 0) / xs.length;
      expect(mittel).toBeGreaterThan(m * 0.93);
      expect(mittel).toBeLessThan(m * 1.07);
      expect(varianz).toBeGreaterThan(m * 0.8);
      expect(varianz).toBeLessThan(m * 1.2);
    }
    expect(poisson(0, wuerfel(1))).toBe(0);
  });
});

/** Präparat links, Zählrohr rechts im Abstand r; dazwischen optional Teile. */
function aufbau(r: number, art: number, dazwischen: ("brett" | "klotz")[] = [], kerne = 20000, t12 = 8): { a: Aufbau; p: string; z: string } {
  let a = neuerAufbau();
  const p = fuegeTeilHinzu(a, "praeparat", { x: 0, y: 1 }, { ...standardWerteTeil("praeparat"), art, kerne, halbwertszeit: t12 }); a = p.aufbau;
  const z = fuegeTeilHinzu(a, "zaehlrohr", { x: r, y: 1 }, standardWerteTeil("zaehlrohr")); a = z.aufbau;
  dazwischen.forEach((art2, i) => { a = fuegeTeilHinzu(a, art2, { x: r * (0.4 + 0.1 * i), y: 1 }, standardWerteTeil(art2)).aufbau; });
  return { a, p: p.id, z: z.id };
}
function laufe(a: Aufbau, sekunden: number) {
  const w = new Welt(a);
  for (let i = 0; i < sekunden / TAKT; i++) w.schritt();
  return w;
}

describe("Zerfallsgesetz", () => {
  it("nach einer Halbwertszeit ist etwa die Hälfte der Kerne übrig", () => {
    // Ohne Zählrohr in der Nähe: nur das Präparat, auf dem Boden festgehalten genügt es nicht, also fix im Raum.
    const { a, p } = aufbau(0.5, 1, [], 20000, 8);
    const w = laufe(a, 8);
    const n = w.praeparat(p)!.kerne;
    expect(n).toBeGreaterThan(kerneImMittel(20000, 8, 8) * 0.95);
    expect(n).toBeLessThan(kerneImMittel(20000, 8, 8) * 1.05);
    expect(w.praeparat(p)!.zerfaelle + n).toBe(20000);
  });

  it("nach drei Halbwertszeiten ist ein Achtel übrig", () => {
    const { a, p } = aufbau(0.5, 1, [], 20000, 4);
    const n = laufe(a, 12).praeparat(p)!.kerne;
    expect(n).toBeGreaterThan(2500 * 0.9);
    expect(n).toBeLessThan(2500 * 1.1);
  });

  it("die Aktivität ist A = λ·N", () => {
    const { a, p } = aufbau(0.5, 1, [], 20000, 8);
    const w = new Welt(a);
    expect(w.aktivitaet(p)).toBeCloseTo(lambda(8) * 20000, 6);
  });

  it("ist bei jedem Durchlauf dasselbe — Voraussetzung fürs Zurückspulen", () => {
    const { a, z } = aufbau(0.15, 1);
    expect(laufe(a, 3).zaehlrohr(z)!.stand).toBe(laufe(a, 3).zaehlrohr(z)!.stand);
  });
});

describe("Zählrohr", () => {
  const zaehlstand = (r: number, art: number, dazwischen: ("brett" | "klotz")[] = []) => {
    const { a, z } = aufbau(r, art, dazwischen);
    return laufe(a, 8).zaehlrohr(z)!.stand;
  };

  it("zählt mit 1/r²: doppelter Abstand, ein Viertel der Impulse", () => {
    const nah = zaehlstand(0.1, 2), fern = zaehlstand(0.2, 2);
    expect(nah / fern).toBeGreaterThan(3.2);
    expect(nah / fern).toBeLessThan(4.8);
  });

  it("α kommt nur wenige Zentimeter weit, γ weit", () => {
    expect(zaehlstand(0.15, 0)).toBe(0);
    expect(zaehlstand(0.04, 0)).toBeGreaterThan(0);
    expect(zaehlstand(0.15, 2)).toBeGreaterThan(50);
  });

  it("Abschirmung: α bleibt an jedem Teil hängen, β wird schwächer, γ kaum", () => {
    expect(zaehlstand(0.04, 0, ["klotz"])).toBe(0);
    const beta = zaehlstand(0.15, 1), betaMit = zaehlstand(0.15, 1, ["brett"]);
    expect(betaMit / beta).toBeGreaterThan(0.2);
    expect(betaMit / beta).toBeLessThan(0.5);
    const gamma = zaehlstand(0.15, 2), gammaMit = zaehlstand(0.15, 2, ["brett"]);
    expect(gammaMit / gamma).toBeGreaterThan(0.65);
    expect(gammaMit / gamma).toBeLessThan(0.95);
  });

  it("ohne Präparat zählt nichts", () => {
    let a = neuerAufbau();
    const z = fuegeTeilHinzu(a, "zaehlrohr", { x: 0, y: 1 }, standardWerteTeil("zaehlrohr")); a = z.aufbau;
    expect(laufe(a, 2).zaehlrohr(z.id)!.stand).toBe(0);
  });
});

describe("Bauplan und Ereignisse", () => {
  it("»Zählrohr am Präparat« zählt, und das Labor meldet Zählen und Halbwertszeit", () => {
    const a = bauplan("zaehlrohr")!.aufbau;
    const w = new Welt(a), beo = new Beobachter(a);
    const alle = [];
    for (let i = 0; i < 12 / TAKT; i++) { w.schritt(); alle.push(...beo.beobachte(w)); }
    const zerfall = alle.filter(e => e.art === "zerfall");
    expect(zerfall.some(e => /zählt/.test(e.titel))).toBe(true);
    const halb = zerfall.find(e => /Hälfte/.test(e.titel));
    expect(halb).toBeTruthy();
    expect(halb!.t).toBeGreaterThan(7);
    expect(halb!.t).toBeLessThan(9.5);
    expect(halb!.rechnung.formel).toContain("2^");
  });

  it("alle Baupläne laufen weiter (Regression: neues Rechenwerk stört nichts)", () => {
    for (const p of BAUPLAENE) {
      const w = new Welt(p.aufbau);
      for (let i = 0; i < 30; i++) w.schritt();
      expect(Number.isFinite(w.t)).toBe(true);
      w.zerstoere();
    }
  });
});
