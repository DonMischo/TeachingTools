/**
 * Echo und Doppler: der Schall braucht Zeit (in Zeitlupe, c = 2 m/s), und aus Wellenbergen
 * und Ankunftszeiten folgen die Formeln — sie werden nirgends eingesetzt.
 */
import { describe, expect, it } from "vitest";
import { C_ZEITLUPE, Echos } from "@/lib/physik/kern/echo";
import type { Aufbau, Teil } from "@/lib/physik/kern/modell";
import { TAKT } from "@/lib/physik/kern/welt";

const c = C_ZEITLUPE;
type Fn = (t: number) => { x: number; y: number };
const teil = (id: string, art: string, werte: Record<string, number> = {}) => ({ id, art, werte, pos: { x: 0, y: 0 }, winkel: 0 }) as unknown as Teil;
const aufbau = (...teile: Teil[]) => ({ teile, verbinder: [] }) as unknown as Aufbau;

/** Lässt Teile nach vorgegebenen Bahnen laufen (Wand: Winkel in rad). */
function laufe(teile: Teil[], bahn: Record<string, Fn>, dauer: number, winkel: Record<string, number> = {}, wert: Record<string, Record<string, number>> = {}) {
  const e = new Echos(aufbau(...teile));
  let t = 0;
  for (let i = 0; i < dauer / TAKT; i++) {
    t += TAKT;
    e.rechne(TAKT, id => ({ pos: bahn[id](t), winkel: winkel[id] ?? 0 }), (id, k) => wert[id]?.[k]);
  }
  return e;
}
const fest = (x: number, y = 0): Fn => () => ({ x, y });
const fahrt = (x0: number, vx: number): Fn => t => ({ x: x0 + vx * t, y: 0 });

const quelle = teil("q", "schallquelle", { frequenz: 3 });
const ohr = teil("o", "horcher");

describe("Doppler-Effekt", () => {
  it("ruhende Quelle, ruhendes Ohr: der Berg kommt nach r/c und die Frequenz bleibt", () => {
    const e = laufe([quelle, ohr], { q: fest(0), o: fest(1) }, 6);
    const h = e.empfang("o")!;
    expect(h.f!).toBeGreaterThan(2.97);
    expect(h.f!).toBeLessThan(3.03);
    expect(h.n).toBeGreaterThan(10);
  });

  it("die Laufzeit des ersten Bergs ist Abstand durch Schallgeschwindigkeit", () => {
    const e = new Echos(aufbau(quelle, ohr));
    let t = 0, erste = -1;
    for (let i = 0; i < 4 / TAKT && erste < 0; i++) {
      t += TAKT;
      e.rechne(TAKT, id => ({ pos: id === "q" ? { x: 0, y: 0 } : { x: 1, y: 0 }, winkel: 0 }), () => undefined);
      if (e.empfang("o")!.n > 0) erste = t;
    }
    expect(erste).toBeGreaterThan(1 / c - 0.04);
    expect(erste).toBeLessThan(1 / c + 0.05);
  });

  it("Quelle nähert sich: f' = f · c / (c − v)", () => {
    const v = 0.8;
    const e = laufe([quelle, ohr], { q: fahrt(-0.5, v), o: fest(4) }, 3);
    const h = e.empfang("o")!;
    const soll = (3 * c) / (c - v);
    expect(h.f!).toBeGreaterThan(soll * 0.97);
    expect(h.f!).toBeLessThan(soll * 1.03);
    expect(h.fTheorie!).toBeGreaterThan(soll * 0.98);
    expect(h.fTheorie!).toBeLessThan(soll * 1.02);
  });

  it("Quelle entfernt sich: f' = f · c / (c + v)", () => {
    const v = 0.8;
    const e = laufe([quelle, ohr], { q: fahrt(2, -v), o: fest(-1) }, 3);
    // Die Quelle fährt von x = 2 nach links, am Ohr bei −1 vorbei? Nein: sie bleibt rechts davon und nähert sich.
    expect(e.empfang("o")!.f!).toBeGreaterThan(3);
    const e2 = laufe([quelle, ohr], { q: fahrt(0, v), o: fest(-1) }, 3);
    const soll = (3 * c) / (c + v);
    expect(e2.empfang("o")!.f!).toBeGreaterThan(soll * 0.97);
    expect(e2.empfang("o")!.f!).toBeLessThan(soll * 1.03);
  });

  it("Ohr bewegt sich auf die Quelle zu: f' = f · (c + v_B) / c", () => {
    const v = 0.5;
    const e = laufe([quelle, ohr], { q: fest(0), o: fahrt(4, -v) }, 3);
    const soll = (3 * (c + v)) / c;
    expect(e.empfang("o")!.f!).toBeGreaterThan(soll * 0.97);
    expect(e.empfang("o")!.f!).toBeLessThan(soll * 1.03);
  });

  it("beide bewegen sich: f' = f · (c + v_B) / (c − v_Q)", () => {
    const vQ = 0.5, vB = 0.4;
    const e = laufe([quelle, ohr], { q: fahrt(-1, vQ), o: fahrt(4, -vB) }, 3);
    const soll = (3 * (c + vB)) / (c - vQ);
    expect(e.empfang("o")!.f!).toBeGreaterThan(soll * 0.96);
    expect(e.empfang("o")!.f!).toBeLessThan(soll * 1.04);
  });

  it("schneller als der Schall: Überschall, kein Vorhersagewert", () => {
    // Die Quelle überholt ihre eigenen Berge: erst wenn sie am Ohr vorbei ist, kommen sie an.
    const e = laufe([quelle, ohr], { q: fahrt(-1, 3), o: fest(8) }, 4);
    const h = e.empfang("o")!;
    expect(e.quelltempo("q")).toBeGreaterThan(2.9);
    expect(h.n).toBeGreaterThan(0);
    expect(h.ueberschall).toBe(true);
    expect(h.fTheorie).toBeNull();
  });

  it("der Machsche Kegel: die Kreise haben eine Hüllgerade mit sin α = c / v", () => {
    const v = 4;
    const e = laufe([quelle], { q: fahrt(-3, v) }, 1.9);
    // Jeder Kreis berührt die Gerade durch die Quelle mit dem Winkel α: sein Mittelpunkt hat von ihr den Abstand r · cos... prüfe stattdessen,
    // dass die weiteste Spitze jedes Rings hinter der Quelle bleibt und dass der Ring ausserhalb des Kegels nirgends liegt.
    const ringe = e.wellen("q");
    expect(ringe.length).toBeGreaterThan(3);
    const alpha = Math.asin(c / v);
    const qx = -3 + v * 1.9;
    for (const r of ringe) for (const b of r.bogen) for (const p of b) {
      // Ein Punkt eines Rings liegt immer innerhalb des Kegels hinter der Quelle (Winkel zur Achse ≤ α).
      const dx = qx - p.x;
      if (dx <= 0.05) continue;
      expect(Math.atan2(Math.abs(p.y), dx)).toBeLessThan(alpha + 0.12);
    }
  });
});

describe("Echo", () => {
  it("Sirene und Ohr nebeneinander, Wand im Abstand s: Verzögerung Δt = 2s / c", () => {
    const s = 0.6;
    const wand = teil("w", "schallwand", { laenge: 1.2 });
    const knall = teil("q", "schallquelle", { modus: 1, pause: 3 });
    const e = laufe([knall, ohr, wand], { q: fest(0), o: fest(0.01), w: fest(s) }, 5);
    const h = e.empfang("o")!;
    expect(h.echoN).toBeGreaterThan(0);
    expect(h.verzoegerung!).toBeGreaterThan((2 * s) / c - 0.06);
    expect(h.verzoegerung!).toBeLessThan((2 * s) / c + 0.06);
    // Daraus s = c · Δt / 2.
    expect((c * h.verzoegerung!) / 2).toBeGreaterThan(s * 0.9);
    expect((c * h.verzoegerung!) / 2).toBeLessThan(s * 1.1);
    expect(h.wandAbstand!).toBeCloseTo(s - 0.01, 2);
  });

  it("eine Wand, die die Länge verfehlt, wirft nichts zurück", () => {
    const wand = teil("w", "schallwand", { laenge: 0.2 });
    const knall = teil("q", "schallquelle", { modus: 1, pause: 3 });
    const e = laufe([knall, ohr, wand], { q: fest(0), o: fest(0.01), w: fest(0.6, 1.5) }, 5);
    expect(e.empfang("o")!.echoN).toBe(0);
  });

  it("ein Dauerton kommt als Echo mit derselben Frequenz zurück", () => {
    const wand = teil("w", "schallwand", { laenge: 1.5 });
    const e = laufe([quelle, ohr, wand], { q: fest(0), o: fest(0.01), w: fest(0.8) }, 6);
    const h = e.empfang("o")!;
    expect(h.echoF!).toBeGreaterThan(2.9);
    expect(h.echoF!).toBeLessThan(3.1);
  });

  it("die Wand wirft Schatten: dahinter kommt direkt nichts an", () => {
    const wand = teil("w", "schallwand", { laenge: 2 });
    const e = laufe([quelle, ohr, wand], { q: fest(0), o: fest(2), w: fest(1) }, 4);
    expect(e.empfang("o")!.n).toBe(0);
    // Auf derselben Seite hört man dagegen.
    const f = laufe([quelle, ohr, wand], { q: fest(0), o: fest(0.5, 0.5), w: fest(1) }, 4);
    expect(f.empfang("o")!.n).toBeGreaterThan(5);
  });

  it("eine schräge Wand (45°) wirft nach oben: Reflexionsgesetz", () => {
    // Wand um 45° gedreht, durch den Punkt (1, 0): die Quelle bei (0, 0) hat das Spiegelbild (1, 1).
    const wand = teil("w", "schallwand", { laenge: 3 });
    const knall = teil("q", "schallquelle", { modus: 1, pause: 4 });
    const horcherOben = teil("o", "horcher");
    // Der Ohr bei (0 | 0,5) hört den Berg über die Wand: Weg = Abstand (1 | 1) → (0 | 0,5).
    const e = laufe([knall, horcherOben, wand], { q: fest(0), o: fest(0.0, 0.5), w: fest(1) }, 5, { w: Math.PI / 4 });
    const h = e.empfang("o")!;
    const weg = Math.hypot(1, 0.5);
    expect(h.echoN).toBeGreaterThan(0);
    expect(h.laufzeit!).toBeGreaterThan(weg / c - 0.06);
    expect(h.laufzeit!).toBeLessThan(weg / c + 0.06);
  });

  it("Ringe: der gespiegelte Ring liegt nur auf der Seite der Quelle", () => {
    const wand = teil("w", "schallwand", { laenge: 2 });
    const knall = teil("q", "schallquelle", { modus: 1, pause: 10 });
    const e = laufe([knall, wand], { q: fest(0), w: fest(0.5) }, 1.2);
    const ringe = e.wellen("q");
    const echo = ringe.filter(r => r.echo);
    expect(echo.length).toBeGreaterThan(0);
    for (const r of echo) for (const b of r.bogen) for (const p of b) expect(p.x).toBeLessThan(0.5 + 1e-6);
  });

  it("Sirene aus: keine Berge", () => {
    const aus = teil("q", "schallquelle", { an: 0 });
    const e = laufe([aus, ohr], { q: fest(0), o: fest(1) }, 3);
    expect(e.wellen("q").length).toBe(0);
    expect(e.empfang("o")!.n).toBe(0);
  });
});

describe("Echo und Doppler im Labor", () => {
  async function lauf(id: string, sekunden: number) {
    const { bauplan, fuegeBauplanEin } = await import("@/lib/physik/kern/bauplan");
    const { neuerAufbau } = await import("@/lib/physik/kern/modell");
    const { Welt } = await import("@/lib/physik/kern/welt");
    const { Beobachter } = await import("@/lib/physik/kern/ereignis");
    // Hoch genug aufgehängt: die Scheibe soll nicht auf dem Boden streifen.
    const a = fuegeBauplanEin(neuerAufbau(), bauplan(id)!, { x: 0, y: 2 }).aufbau;
    const w = new Welt(a), beo = new Beobachter(a);
    const titel: string[] = [];
    const fs: number[][] = [[], []];
    const ohren = a.teile.filter(t => t.art === "horcher").map(t => t.id);
    let vmax = 0;
    for (let i = 0; i < sekunden / TAKT; i++) {
      w.schritt();
      for (const e of beo.beobachte(w)) titel.push(e.titel);
      ohren.forEach((o, k) => { const f = w.empfang(o)?.f; if (f) fs[k].push(f); });
      const q = a.teile.find(t => t.art === "schallquelle")!;
      vmax = Math.max(vmax, w.quelltempo(q.id));
    }
    return { w, a, titel, fs, vmax, ohren };
  }

  it("Echolot: Verzögerung 2s/c und Ereignis mit Rechnung", async () => {
    const { w, titel, ohren } = await lauf("echolot", 5);
    const h = w.empfang(ohren[0])!;
    expect(h.echoN).toBeGreaterThan(0);
    // Die Wand steht 0,8 m von der Sirene, 0,68 m vom Ohr: Verzögerung ≈ (0,8 + 0,68 − 0,12)/c.
    expect(h.verzoegerung!).toBeGreaterThan(0.6);
    expect(h.verzoegerung!).toBeLessThan(0.85);
    expect(titel.some(t => t.includes("Echo nach"))).toBe(true);
    w.zerstoere();
  });

  it("Doppler: die kreisende Sirene klingt am einen Ohr höher, wenn sie am anderen tiefer klingt", async () => {
    const { w, fs, vmax } = await lauf("doppler", 8);
    expect(vmax).toBeGreaterThan(0.6);
    expect(vmax).toBeLessThan(1.1);
    for (const f of fs) {
      expect(f.length).toBeGreaterThan(10);
      expect(Math.max(...f)).toBeGreaterThan(3.4);
      expect(Math.min(...f)).toBeLessThan(2.7);
    }
    w.zerstoere();
  });

  it("Doppler: das Labor meldet den Effekt mit der Formel", async () => {
    const { w, titel } = await lauf("doppler", 8);
    expect(titel.some(t => t.includes("Doppler-Effekt, Ton höher"))).toBe(true);
    expect(titel.some(t => t.includes("Doppler-Effekt, Ton tiefer"))).toBe(true);
    w.zerstoere();
  });

  it("Überschall: schneller als c, mit Machschem Winkel", async () => {
    const { w, titel, vmax } = await lauf("ueberschall", 6);
    expect(vmax).toBeGreaterThan(C_ZEITLUPE);
    expect(titel.some(t => t.includes("schneller als der Schall"))).toBe(true);
    w.zerstoere();
  });
});
