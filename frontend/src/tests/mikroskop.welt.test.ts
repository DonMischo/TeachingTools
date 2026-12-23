import { describe, expect, it } from "vitest";
import { erzeugeGewebe, GEWEBE_TEIL, zeichneGewebe } from "@/lib/mikroskop/gewebe";
import { neuerHaushalt, schritt, STANDARD, type Umwelt } from "@/lib/mikroskop/modell";
import { neuesBild, Stift } from "@/lib/mikroskop/raster";
import { symbolBild } from "@/lib/mikroskop/symbole";
import { LUFT_PHASE } from "@/lib/mikroskop/teilchen";
import { neueWelt, type WeltZustand } from "@/lib/mikroskop/welt";

const GEWEBE = { x: 0, y: 0, b: 250 };

/** Welt und Haushalt gemeinsam in 10-Hz-Schritten weiterlaufen lassen. */
function lauf(u: Umwelt, sicht = GEWEBE) {
  const welt = neueWelt();
  let h = neuerHaushalt(), t = 0;
  const z = (ruhig = false): WeltZustand => ({ u, h, t, gewaehlt: 0, ruhig });
  const weiter = (sekunden: number, je?: () => void) => {
    for (let i = 0; i < sekunden * 10; i++) {
      const r = schritt(h, u, 0.1);
      h = r.h;
      t += 0.1;
      welt.schritt(0.1, sicht, r.ereignisse, z());
      je?.();
    }
  };
  const bild = (ruhig = false) => {
    const b = neuesBild();
    welt.zeichne(b, sicht, z(ruhig));
    return b;
  };
  return { welt, z, weiter, bild };
}

describe("mikroskop: bewegte Welt", () => {
  it("läuft bei gleichem Ablauf gleich", () => {
    const [a, b] = [lauf(STANDARD), lauf(STANDARD)];
    a.weiter(5); b.weiter(5);
    expect(a.welt.teilchen()).toEqual(b.welt.teilchen());
    expect(a.bild().farbe).toEqual(b.bild().farbe);
  });

  it("hält die Obergrenzen je Stufe", () => {
    for (const [sicht, stufe, deckel] of [[GEWEBE, 0, 70], [{ x: 8, y: -25.5, b: 72 }, 1, 45], [{ x: 8.2, y: -41.2, b: 6 }, 2, 45]] as const) {
      const l = lauf({ licht: 2000, co2: 1200, temp: 30 }, sicht);
      let meiste = 0;
      l.weiter(30, () => { meiste = Math.max(meiste, l.welt.teilchen().filter((p) => p.stufe === stufe).length); });
      expect(meiste).toBeGreaterThan(5);
      expect(meiste).toBeLessThanOrEqual(deckel);
    }
  }, 60_000);

  it("dreht im Dunkeln die Richtung des Sauerstoffs um", () => {
    const l = lauf({ ...STANDARD, licht: 0 });
    l.weiter(12);
    const vorher = new Map<number, number>();
    let rein = 0, raus = 0;
    l.weiter(60, () => {
      for (const p of l.welt.teilchen()) {
        // unter dem Blatt: steigend heißt hinein
        if (p.art !== "o2" || p.y < 62) continue;
        const alt = vorher.get(p.id);
        if (alt !== undefined && p.y < alt - 0.01) rein++;
        if (alt !== undefined && p.y > alt + 0.01) raus++;
        vorher.set(p.id, p.y);
      }
    });
    expect(raus).toBe(0);
    expect(rein).toBeGreaterThan(0);
  });

  it("lässt kein Teilchen in der Luft durch Zellen laufen", () => {
    const fest = neuesBild(), stift = new Stift(fest, GEWEBE);
    zeichneGewebe(stift, erzeugeGewebe(1), { chloroplasten: false, spalt: false });
    const l = lauf(STANDARD);
    let proben = 0;
    const drin: string[] = [];
    l.weiter(60, () => {
      for (const p of l.welt.teilchen()) {
        if (p.phase !== LUFT_PHASE || p.art === "licht") continue;
        const sx = stift.sx(p.x), sy = stift.sy(p.y);
        if (sx < 0 || sy < 0 || sx >= 384 || sy >= 216) continue;
        proben++;
        const teil = fest.teil[sy * 384 + sx];
        if (teil !== 0 && teil !== GEWEBE_TEIL.ic) drin.push(`${p.art} ${p.x.toFixed(1)} ${p.y.toFixed(1)} Teil ${teil}`);
      }
    });
    expect(proben).toBeGreaterThan(1000);
    expect(drin).toEqual([]);
  }, 30_000);

  it("ändert die Teil-Nummern durch Teilchen und Licht nicht", () => {
    const voll = lauf(STANDARD), leer = lauf(STANDARD);
    voll.weiter(8);
    // gleiche Zeit, aber ohne gelaufene Teilchen
    const b = neuesBild();
    leer.welt.zeichne(b, GEWEBE, voll.z());
    expect(voll.bild().teil).toEqual(b.teil);
  });

  it("steht bei »weniger Bewegung« still", () => {
    const l = lauf(STANDARD);
    const z = l.z(true);
    const [a, b] = [neuesBild(), neuesBild()];
    l.welt.zeichne(a, GEWEBE, z);
    l.welt.schritt(1, GEWEBE, ["co2Rein"], { ...z, t: z.t + 1 });
    l.welt.zeichne(b, GEWEBE, { ...z, t: z.t + 1 });
    expect(a.farbe).toEqual(b.farbe);
  });

  it("liefert die Zeichen für die Legende", () => {
    for (const art of ["co2", "o2", "wasser", "zucker", "licht", "dampf", "energie"] as const) {
      const z = symbolBild(art, 2);
      expect(z.farbe).toHaveLength(z.b * z.h);
      expect(z.b).toBeGreaterThan(2);
    }
  });

  it("misst die bewegte Schicht", () => {
    const l = lauf(STANDARD);
    l.weiter(5);
    const b = neuesBild();
    l.welt.zeichne(b, GEWEBE, l.z());
    const anfang = performance.now();
    for (let i = 0; i < 50; i++) l.welt.zeichne(b, GEWEBE, { ...l.z(), t: 5 + i / 30 });
    console.log(`bewegte Schicht bei 250 µm: ${((performance.now() - anfang) / 50).toFixed(1)} ms`);
  });
});
