import { describe, expect, it } from "vitest";
import {
  ALT, DT, MODERN, flugZeit, neueFigur, scheitelHoehe, schritt, sprungKurve, sprungLevel, sprungWerte,
  type Eingabe, type Ereignis, type Figur, type SprungRegeln, type Welt,
} from "@/lib/spielalgo/sprung";

const flach: Welt = { b: 1e9, h: 1e9, fest: (_x, y) => y >= 0 };
/** Boden nur bis x = 10 (Kante), dahinter Abgrund */
const kante: Welt = { b: 100, h: 50, fest: (x, y) => y >= 0 && x < 10 };

function lauf(f: Figur, r: SprungRegeln, w: Welt, schritte: number, eingabe: (k: number, f: Figur) => Partial<Eingabe>): Ereignis[] {
  const alle: Ereignis[] = [];
  for (let k = 0; k < schritte; k++) alle.push(...schritt(f, { links: false, rechts: false, sprung: false, gedrueckt: false, ...eingabe(k, f) }, r, w));
  return alle;
}

describe("Sprung: Höhe und Zeit", () => {
  it("g und v0 ergeben die gewünschte Höhe in der gewünschten Zeit", () => {
    const { g, v0 } = sprungWerte({ hoehe: 3, zeitHoch: 0.4 });
    expect(v0 / g).toBeCloseTo(0.4, 6);
    expect((v0 * v0) / (2 * g)).toBeCloseTo(3, 6);
  });

  it("alte Physik: Kurve symmetrisch, Scheitel bei der eingestellten Höhe", () => {
    const k = sprungKurve(ALT);
    expect(scheitelHoehe(k)).toBeGreaterThan(ALT.hoehe * 0.97);
    expect(scheitelHoehe(k)).toBeLessThan(ALT.hoehe * 1.03);
    expect(flugZeit(k)).toBeCloseTo(2 * ALT.zeitHoch, 1);
  });

  it("schwereres Fallen macht die Landung kürzer", () => {
    const sym = sprungKurve({ ...MODERN, fallFaktor: 1, scheitel: 1 });
    const hart = sprungKurve({ ...MODERN, fallFaktor: 2.5, scheitel: 1 });
    expect(flugZeit(hart)).toBeLessThan(flugZeit(sym) * 0.85);
    expect(scheitelHoehe(hart)).toBeCloseTo(scheitelHoehe(sym), 1);
  });

  it("früh loslassen springt niedriger, nur mit Abbruch-Faktor", () => {
    expect(scheitelHoehe(sprungKurve(MODERN, 0.05))).toBeLessThan(scheitelHoehe(sprungKurve(MODERN)) * 0.6);
    expect(scheitelHoehe(sprungKurve(ALT, 0.05))).toBeCloseTo(scheitelHoehe(sprungKurve(ALT)), 1);
  });
});

describe("Sprung: Coyote-Zeit und Puffer", () => {
  it("Coyote: kurz nach der Kante gilt der Sprung noch, später nicht", () => {
    const versuch = (r: SprungRegeln, spaeter: number) => {
      const f = neueFigur(8, 0);
      let kanteBei = -1;
      const ev = lauf(f, r, kante, 200, (k, fig) => {
        if (kanteBei < 0 && !fig.amBoden) kanteBei = k;
        return { rechts: true, sprung: kanteBei >= 0 && k >= kanteBei + spaeter, gedrueckt: kanteBei >= 0 && k === kanteBei + spaeter };
      });
      return ev.find(e => e.art === "sprung");
    };
    expect(versuch(MODERN, 6)).toMatchObject({ art: "sprung", wie: "coyote" }); // 50 ms nach der Kante
    expect(versuch(MODERN, 20)).toBeUndefined(); // 167 ms: zu spät
    expect(versuch(ALT, 2)).toBeUndefined();
  });

  it("kein zweiter Sprung in der Luft durch die Coyote-Zeit", () => {
    const f = neueFigur(0, 0);
    const ev = lauf(f, MODERN, flach, 30, k => ({ sprung: true, gedrueckt: k === 0 || k === 3 }));
    expect(ev.filter(e => e.art === "sprung")).toHaveLength(1);
  });

  it("Puffer: zu früh gedrückt springt bei der Landung", () => {
    const versuch = (r: SprungRegeln) => {
      const f = neueFigur(0, -2);
      f.amBoden = false; f.gesprungen = true; f.seitBoden = 1;
      const landung = (() => { // wann landet sie ohne Eingabe?
        const g = { ...f };
        for (let k = 0; k < 400; k++) if (schritt(g, { links: false, rechts: false, sprung: false, gedrueckt: false }, r, flach).some(e => e.art === "landung")) return k;
        return -1;
      })();
      const druck = landung - Math.round(0.08 / DT); // 80 ms vorher
      return lauf(f, r, flach, landung + 10, k => ({ sprung: k >= druck, gedrueckt: k === druck })).find(e => e.art === "sprung");
    };
    expect(versuch(MODERN)).toMatchObject({ wie: "puffer" });
    expect(versuch(ALT)).toBeUndefined();
  });

  it("Höchstgeschwindigkeit beim Fallen", () => {
    const f = neueFigur(0, -100);
    f.amBoden = false;
    lauf(f, MODERN, flach, 240, () => ({}));
    expect(f.vy).toBeLessThanOrEqual(MODERN.maxFall + 1e-9);
  });
});

describe("Übungsstrecke", () => {
  const level = sprungLevel();
  /** von x0 nach rechts laufen, bei x = abX springen und `halten` Schritte halten; true = ohne Sturz bis xBis */
  function schafft(r: SprungRegeln, x0: number, abX: number, halten: number, xBis: number): boolean {
    const f = neueFigur(x0, 9);
    let gedrueckt = -1;
    for (let k = 0; k < 2000 && f.x < xBis; k++) {
      if (gedrueckt < 0 && f.x >= abX) gedrueckt = k;
      const ev = schritt(f, { links: false, rechts: true, sprung: gedrueckt >= 0 && k < gedrueckt + halten, gedrueckt: k === gedrueckt }, r, level);
      if (ev.some(e => e.art === "tod")) return false;
    }
    return f.x >= xBis;
  }

  it("Felder: Gras, Stein, Stacheln", () => {
    expect(level.zeilen).toHaveLength(level.h);
    expect(level.fest(0, 9)).toBe(true);
    expect(level.fest(14, 9)).toBe(false);
    expect(level.gefahr!(35.3, 8.5, 35.7, 8.9)).toBe(true);
    expect(level.fest(-1, 3)).toBe(true); // Rand links ist Wand
  });

  it("① Lücke: mit Coyote-Zeit auch nach der Kante noch zu schaffen", () => {
    expect(schafft(MODERN, 9, 13.5, 60, 20)).toBe(true);
    expect(schafft({ ...MODERN, coyote: 0 }, 9, 13.5, 60, 20)).toBe(false);
  });

  it("② Stacheln oben: ein kurzer Hüpfer passt, mit fester Höhe nur ein Sprung genau unter die Lücke", () => {
    const kurz = Array.from({ length: 16 }, (_, i) => i + 1).some(h => [33.6, 33.9, 34.2].some(ab => schafft(MODERN, 29, ab, h, 39)));
    expect(kurz).toBe(true);
    // in der Lücke stößt der Kopf an Stein, die Stacheln links und rechts davon treffen
    expect(level.fest(35, 4)).toBe(true);
    expect(level.gefahr!(34.2, 4.9, 36.8, 5.5)).toBe(false);
    expect(level.gefahr!(32.3, 5, 32.7, 5.3)).toBe(true);
    // wie früher (Höhe fest): schaffbar, aber nur aus einem schmalen Absprungfenster
    const fenster = Array.from({ length: 121 }, (_, i) => 30 + i * 0.05).filter(ab => schafft(ALT, 29, ab, 200, 39));
    expect(fenster.length * 0.05).toBeGreaterThan(0.8);
    expect(fenster.length * 0.05).toBeLessThan(2);
    expect(schafft(ALT, 29, 32, 200, 39)).toBe(false); // zu früh: Kopf in die Stacheln
    expect(schafft(ALT, 29, 34.8, 200, 39)).toBe(false); // zu spät: Füße in den Bodenstachel
  });

  it("④ Stufen: mit gehaltener Taste erreichbar", () => {
    const f = neueFigur(60.5, 9);
    let ziel = false;
    for (let k = 0; k < 1500; k++) {
      // vor der ersten Stufe springen, danach immer, wenn eine Wand bremst
      const vor = (f.x > 62.6 && f.x < 63.2) || f.vx < 0.5;
      schritt(f, { links: false, rechts: true, sprung: true, gedrueckt: vor && f.amBoden && k > 0 }, MODERN, level);
      if (f.x >= level.ziel[0] && f.y <= level.ziel[1] + 0.01) { ziel = true; break; }
    }
    expect(ziel).toBe(true);
  });
});
