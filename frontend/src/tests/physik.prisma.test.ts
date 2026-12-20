import { describe, expect, it } from "vitest";
import { bauplan, fuegeBauplanEin } from "@/lib/physik/kern/bauplan";
import { neuerAufbau, type Aufbau } from "@/lib/physik/kern/modell";
import { Welt, TAKT } from "@/lib/physik/kern/welt";

import { Beobachter } from "@/lib/physik/kern/ereignis";
import { bricht, brechzahl, prismaEcken, wellenlaengeFarbe } from "@/lib/physik/kern/prisma";

function lauf(id: string, sekunden: number, vorher?: (a: Aufbau) => void) {
  const aufbau = fuegeBauplanEin(neuerAufbau(), bauplan(id)!, { x: 0, y: 2 }).aufbau;
  vorher?.(aufbau);
  const bp = { aufbau };
  const w = new Welt(bp.aufbau), beo = new Beobachter(bp.aufbau);
  const titel: string[] = [];
  for (let n = 0; n < Math.round(sekunden / TAKT); n++) {
    w.schritt();
    for (const e of beo.beobachte(w)) titel.push(e.titel);
  }
  const prisma = bp.aufbau.teile.find(t => t.art === "prisma")!;
  return { w, titel, prisma, aufbau: bp.aufbau };
}

describe("Prisma: Brechung und Dispersion", () => {
  it("Cauchy: kurze Wellen haben die größere Brechzahl, Flintglas mehr als Kronglas", () => {
    expect(brechzahl(1, 420)).toBeGreaterThan(brechzahl(1, 680));
    expect(brechzahl(1, 589)).toBeGreaterThan(brechzahl(0, 589));
    expect(brechzahl(0, 589)).toBeCloseTo(1.5168, 2);
    expect(brechzahl(2, 589)).toBeCloseTo(1.333, 2);
  });

  it("Snellius: sin α = n·sin β, und Totalreflexion über dem Grenzwinkel", () => {
    const n = 1.5;
    const a = (30 * Math.PI) / 180;
    const d = bricht({ x: Math.sin(a), y: -Math.cos(a) }, { x: 0, y: 1 }, 1 / n)!;
    expect(Math.abs(d.x)).toBeCloseTo(Math.sin(a) / n, 6);
    const flach = (50 * Math.PI) / 180;
    expect(bricht({ x: Math.sin(flach), y: Math.cos(flach) }, { x: 0, y: -1 }, n)).toBeNull();
  });

  it("die Ecken bilden ein gleichschenkliges Dreieck mit dem gewählten Winkel", () => {
    const [s, l, r] = prismaEcken({ winkel: Math.PI / 3, seite: 0.2 });
    expect(Math.hypot(s.x - l.x, s.y - l.y)).toBeCloseTo(0.2, 6);
    expect(Math.hypot(r.x - l.x, r.y - l.y)).toBeCloseTo(0.2, 6);
  });

  it("Farben: Rot ist rot, Violett bläulich", () => {
    expect(wellenlaengeFarbe(650) >> 16).toBe(255);
    expect(wellenlaengeFarbe(450) & 255).toBe(255);
  });

  it("Spektrum-Bauplan: sieben Farben, Violett wird stärker abgelenkt als Rot, Ereignis meldet es", () => {
    const { w, titel, prisma } = lauf("prisma-spektrum", 0.3);
    const durch = w.prisma(prisma.id);
    expect(durch.length).toBe(7);
    const viol = durch[0], rot = durch[6];
    expect(Math.abs(viol.delta)).toBeGreaterThan(Math.abs(rot.delta));
    const grad = (r: number) => Math.abs((r * 180) / Math.PI);
    // Symmetrischer Durchgang: δ = 2·asin(n·sin 30°) − 60°
    const erwartet = (n: number) => 2 * Math.asin(n * 0.5) * (180 / Math.PI) - 60;
    expect(grad(viol.delta)).toBeGreaterThan(erwartet(viol.n) - 1.5);
    expect(grad(viol.delta)).toBeLessThan(erwartet(viol.n) + 3);
    expect(grad(viol.delta) - grad(rot.delta)).toBeGreaterThan(3);
    expect(titel.some(t => t.includes("zerlegt weißes Licht"))).toBe(true);
    // Die Strahlen sind farbig gekennzeichnet.
    expect(w.strahlen().some(s => s.lambda === 420)).toBe(true);
    w.zerstoere();
  });

  it("Kronglas streut weniger als Flintglas", () => {
    const flint = lauf("prisma-spektrum", 0.2);
    const df = flint.w.prisma(flint.prisma.id);
    const spreizF = Math.abs(df[0].delta - df[6].delta);
    flint.w.zerstoere();
    const krone = lauf("prisma-spektrum", 0.2, a => { a.teile.find(t => t.art === "prisma")!.werte.glas = 0; });
    const dk = krone.w.prisma(krone.prisma.id);
    expect(dk.length).toBe(7);
    expect(Math.abs(dk[0].delta - dk[6].delta)).toBeLessThan(spreizF * 0.6);
    krone.w.zerstoere();
  });

  it("Umkehrprisma: Totalreflexion, das Licht kehrt um (180°)", () => {
    const { w, titel, prisma } = lauf("prisma-total", 0.3);
    const durch = w.prisma(prisma.id);
    expect(durch.length).toBeGreaterThan(0);
    expect(durch[0].total).toBe(2);
    expect(Math.abs((durch[0].delta * 180) / Math.PI)).toBeGreaterThan(170);
    expect(titel.some(t => t.includes("Totalreflexion"))).toBe(true);
    w.zerstoere();
  });
});

describe("Beugungsgitter", () => {
  it("Gittergleichung: sin θ = k·λ/g, Rot stärker gebeugt als Violett", async () => {
    const { gitterWinkel } = await import("@/lib/physik/kern/prisma");
    // 300 Striche/mm, 530 nm: sin θ₁ = 0,53 µm / 3,333 µm = 0,159
    expect(Math.sin(gitterWinkel(0, 1, 530, 300)!)).toBeCloseTo(0.159, 3);
    expect(gitterWinkel(0, 1, 680, 300)!).toBeGreaterThan(gitterWinkel(0, 1, 420, 300)!);
    expect(gitterWinkel(0, 2, 680, 1000)).toBeNull();
    // 0. Ordnung geht geradeaus
    expect(gitterWinkel(0.3, 0, 600, 300)).toBeCloseTo(0.3, 9);
  });

  it("Bauplan: Spektren, Rot weiter außen als Violett, Ereignis mit Rechnung", () => {
    const { w, titel, aufbau } = lauf("gitter-spektrum", 0.3);
    const g = aufbau.teile.find(t => t.art === "gitter")!;
    const d = w.gitter(g.id).filter(x => x.erste !== null);
    expect(d.length).toBe(7);
    expect(d[6].erste!).toBeGreaterThan(d[0].erste!);
    expect((d[6].erste! * 180) / Math.PI).toBeGreaterThan(11);
    expect((d[0].erste! * 180) / Math.PI).toBeLessThan(8);
    expect(titel.some(t => t.includes("Spektren auf"))).toBe(true);
    // Weg der 1. Ordnung ist da: es gibt Strahlen, die nicht waagerecht laufen.
    expect(w.strahlen().some(s => Math.abs(s.nach.y - s.von.y) > 0.02 && Math.abs(s.nach.x - s.von.x) > 0.05)).toBe(true);
    w.zerstoere();
  });

  it("Grünes Licht: die Wellenlänge lässt sich aus dem Winkel zurückrechnen", () => {
    const { w, titel, aufbau } = lauf("gitter-gruen", 0.3);
    const g = aufbau.teile.find(t => t.art === "gitter")!;
    const d = w.gitter(g.id)[0];
    const lam = (Math.sin(d.erste!) - Math.sin(d.einfall)) * (1e-3 / 300) * 1e9;
    expect(lam).toBeGreaterThan(525);
    expect(lam).toBeLessThan(535);
    expect(titel.some(t => t.includes("beugt das Licht"))).toBe(true);
    w.zerstoere();
  });

  it("Leistung bleibt erhalten: die Ordnungen zusammen geben, was hineinkam", async () => {
    const { ORDNUNGEN } = await import("@/lib/physik/kern/prisma");
    expect(ORDNUNGEN.reduce((s, o) => s + o.anteil, 0)).toBeCloseTo(1, 9);
  });
});

describe("Glasblock", () => {
  it("Parallelverschiebung: v = d·sin(α − β)/cos β, und die Richtung bleibt", () => {
    const { w, titel, aufbau } = lauf("glasblock", 0.3);
    const b = aufbau.teile.find(t => t.art === "glasblock")!;
    const d = w.prisma(b.id);
    expect(d.length).toBe(1);
    const n = brechzahl(0, 550);
    const alpha = d[0].einfall;
    expect((alpha * 180) / Math.PI).toBeCloseTo(40, 1);
    const beta = Math.asin(Math.sin(alpha) / n);
    const v = (0.12 * Math.sin(alpha - beta)) / Math.cos(beta);
    expect(d[0].versatz).toBeGreaterThan(v * 0.97);
    expect(d[0].versatz).toBeLessThan(v * 1.03);
    // Austrittsrichtung = Einfallsrichtung (Ablenkung 0)
    expect(Math.abs(d[0].delta)).toBeLessThan(1e-6);
    expect(titel.some(t => t.includes("versetzt den Strahl parallel"))).toBe(true);
    w.zerstoere();
  });

  it("senkrecht kein Versatz, Flintglas mehr als Kronglas", () => {
    const senk = lauf("glasblock", 0.2, a => { a.teile.find(t => t.art === "glasblock")!.winkel = 0; });
    const ds = senk.w.prisma(senk.aufbau.teile.find(t => t.art === "glasblock")!.id)[0];
    expect(ds.versatz).toBeLessThan(1e-6);
    senk.w.zerstoere();
    const kron = lauf("glasblock", 0.2), flint = lauf("glasblock", 0.2, a => { a.teile.find(t => t.art === "glasblock")!.werte.glas = 1; });
    const vk = kron.w.prisma(kron.aufbau.teile.find(t => t.art === "glasblock")!.id)[0].versatz;
    const vf = flint.w.prisma(flint.aufbau.teile.find(t => t.art === "glasblock")!.id)[0].versatz;
    expect(vf).toBeGreaterThan(vk);
    kron.w.zerstoere(); flint.w.zerstoere();
  });
});
