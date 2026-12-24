/** Herz und Kreislauf: die Rechnung und die Bilder. */
import { describe, expect, it } from "vitest";
import { herzbild, mitTropfen, stellungen, stufen } from "@/lib/anatomie/herz/bilder";
import { BREITE, zeichneHerz } from "@/lib/anatomie/herz/bildHerz";
import { mitKoerperchen, zeichneKarte } from "@/lib/anatomie/herz/bildKreislauf";
import { anteil, mengen, tropfen, WEGE } from "@/lib/anatomie/herz/fluss";
import { ANTEILE, koerperchen, KOERPERCHEN, ort, STATIONEN, umlauf, verteile, ZIELE } from "@/lib/anatomie/herz/kreislauf";
import { zeichneKurve } from "@/lib/anatomie/herz/kurve";
import { abschnittZeit, dauern, faellt, HF_MAX, HF_MIN, kammer, literJeMinute, phase, toene } from "@/lib/anatomie/herz/schlag";
import { HERZ_TEILE } from "@/lib/anatomie/herz/teile";
import { TEILE, teil } from "@/lib/anatomie/teile";
import type { PixelBild } from "@/lib/anatomie/typen";

const RATEN = Array.from({ length: (HF_MAX - HF_MIN) / 5 + 1 }, (_, i) => HF_MIN + i * 5);

describe("Herzschlag", () => {
  it("die Dauer ist 60/hf, keine Teilzeit verschwindet", () => {
    for (const hf of RATEN) {
      const d = dauern(hf);
      const teile = [d.vorhof, d.anspannung, d.auswurf, d.entspannung, d.fuellung];
      expect(d.gesamt).toBeCloseTo(60000 / hf);
      expect(teile.reduce((a, b) => a + b)).toBeCloseTo(d.gesamt);
      expect(Math.min(...teile), `${hf}`).toBeGreaterThan(5);
    }
    expect(dauern(70)).toMatchObject({ vorhof: 100, anspannung: 50, entspannung: 80 });
    expect(dauern(70).auswurf).toBeCloseTo(294);
    expect(dauern(180).fuellung / dauern(70).fuellung).toBeLessThan(dauern(180).auswurf / dauern(70).auswurf);
  });

  it("nie beide Klappenarten offen; Auswurf und offene Taschenklappen passen zum Druck", () => {
    for (const hf of RATEN) for (let t = 0; t < dauern(hf).gesamt; t += 1) {
      const z = phase(t, hf);
      expect(z.segel > 0 && z.taschen > 0).toBe(false);
      if (z.taschen > 0) expect(z.druckKammer).toBeGreaterThanOrEqual(z.druckAorta - 0.01);
      else if (z.teilzeit !== "auswurf") expect(z.druckKammer).toBeLessThan(z.druckAorta + 0.5);
      expect(z.druckAorta).toBeGreaterThanOrEqual(74);
      expect(z.druckAorta).toBeLessThanOrEqual(121);
    }
  });

  it("Volumen und Druck sind stetig und periodisch", () => {
    for (const hf of [40, 70, 180, 200]) {
      const g = dauern(hf).gesamt, k = kammer(hf);
      let vor = phase(-0.5, hf);
      for (let t = 0; t <= g; t += 0.5) {
        const z = phase(t, hf);
        expect(Math.abs(z.volumen - vor.volumen)).toBeLessThan(2);
        expect(Math.abs(z.druckKammer - vor.druckKammer)).toBeLessThan(6);
        expect(Math.abs(z.druckAorta - vor.druckAorta)).toBeLessThan(3);
        expect(z.volumen).toBeGreaterThanOrEqual(k.leer - 0.01);
        expect(z.volumen).toBeLessThanOrEqual(k.voll + 0.01);
        vor = z;
      }
      expect(phase(123 + g, hf).volumen).toBeCloseTo(phase(123, hf).volumen);
    }
    expect(kammer(70)).toEqual({ voll: 130, leer: 60, schlag: 70 });
    expect(kammer(180).schlag).toBe(110);
    expect(literJeMinute(70)).toBeCloseTo(4.9);
  });

  it("die vier Abschnitte und die Herztöne liegen richtig", () => {
    for (const hf of [40, 70, 200]) {
      for (let n = 0; n < 4; n++) expect(phase(abschnittZeit(n, hf), hf).abschnitt).toBe(n);
      const t = toene(hf);
      expect(phase(t.lub + 1, hf).segel).toBe(0);
      expect(phase(t.lub - 1, hf).teilzeit).toBe("vorhof");
      expect(phase(t.dub + 1, hf).taschen).toBe(0);
      expect(phase(t.dub - 1, hf).teilzeit).toBe("auswurf");
    }
    expect(faellt(5, 990, 30, 1000)).toBe(true);
    expect(faellt(50, 990, 30, 1000)).toBe(false);
  });

  it("Tröpfchen gehen nie durch eine geschlossene Klappe", () => {
    let vor = mengen(0, phase(0, 70));
    const d = dauern(70).gesamt;
    let davor = 1;
    for (let t = 2; t < 4 * d; t += 2) {
      const z = phase(t % d, 70), m = mengen(Math.floor(t / d), z);
      expect(m.ein - vor.ein).toBeGreaterThanOrEqual(-1e-9);
      expect(m.aus - vor.aus).toBeGreaterThanOrEqual(-1e-9);
      expect(m.ein - vor.ein).toBeLessThan(0.05);
      expect(m.aus - vor.aus).toBeLessThan(0.05);
      if (!z.segel && !davor) expect(m.ein).toBeCloseTo(vor.ein, 6);
      davor = z.segel;
      // Bei geschlossener Klappe liegt keines an ihr.
      for (const w of WEGE) {
        if (w.art === "zu" || (w.art === "ein" ? z.segel : z.taschen)) continue;
        if (z.teilzeit !== "anspannung" && z.teilzeit !== "entspannung") continue;
        for (let k = 0; k < w.zahl; k++) expect(Math.abs(anteil(w, k, m, 0) - 0.5), w.art).toBeGreaterThan(0.04);
      }
      vor = m;
    }
  });
});

const mitteX = (b: PixelBild, id: string) => {
  let s = 0, n = 0;
  b.ids.forEach((nr, i) => { if (nr && b.teile[nr - 1].teil === id) { s += i % b.breite; n++; } });
  return s / n;
};
const punkte = (b: PixelBild, id: string) => {
  let n = 0;
  for (const nr of b.ids) if (nr && b.teile[nr - 1].teil === id) n++;
  return n;
};

describe("Herzbild", () => {
  const offen = zeichneHerz({ vorhof: 0, kammer: 0, segel: 1, taschen: 0 });
  const eng = zeichneHerz({ vorhof: 0, kammer: 1, segel: 0, taschen: 1 });

  it("kennt jedes Teil, und jedes ist groß genug zum Antippen", () => {
    for (const t of offen.teile) {
      expect(teil(t.teil), t.teil).toBeTruthy();
      expect(punkte(offen, t.teil), t.teil).toBeGreaterThan(40);
    }
    for (const id of ["atrium-dextrum", "atrium-sinistrum", "ventriculus-dexter", "ventriculus-sinister", "septum-cordis", "chordae-tendineae",
      "musculi-papillares", "valva-tricuspidalis", "valva-mitralis", "valva-aortae", "valva-trunci-pulmonalis", "vena-cava-superior",
      "vena-cava-inferior", "venae-pulmonales", "truncus-pulmonalis", "aorta-ascendens", "arcus-aortae"]) expect(punkte(offen, id), id).toBeGreaterThan(0);
  });

  it("rechts liegt links im Bild, die linke Wand ist viel dicker, die Farben stimmen", () => {
    expect(mitteX(offen, "atrium-dextrum")).toBeLessThan(mitteX(offen, "atrium-sinistrum"));
    expect(mitteX(offen, "ventriculus-dexter")).toBeLessThan(mitteX(offen, "ventriculus-sinister"));
    // Waagrechter Schnitt: Wanddicke außen rechts und außen links von den Höhlen
    const zeile = 225;
    const art = (x: number) => {
      const i = zeile * BREITE + x, nr = offen.ids[i];
      return !nr ? "leer" : offen.blut[i] ? "blut" : offen.teile[nr - 1].teil;
    };
    const wand = (von: number, schritt: number, id: string) => {
      let x = von;
      while (art(x) !== id) x += schritt;
      let n = 0;
      while (art(x) === id) { n++; x += schritt; }
      return n;
    };
    const rechts = wand(62, 1, "ventriculus-dexter"), links = wand(250, -1, "ventriculus-sinister");
    expect(links / rechts).toBeGreaterThan(2);
    const rot = (b: PixelBild, x: number, y: number) => b.farben[(y * BREITE + x) * 4] > b.farben[(y * BREITE + x) * 4 + 2];
    expect(rot(offen, 123, 120)).toBe(false); // Lungenstamm blau
    expect(rot(offen, 270, 116)).toBe(true); // Lungenvene rot
  });

  it("Klappen sehen offen und zu verschieden aus, die Höhlen werden kleiner", () => {
    const gleich = (a: PixelBild, b: PixelBild, id: string) =>
      a.ids.every((nr, i) => (!!nr && a.teile[nr - 1].teil === id) === (!!b.ids[i] && b.teile[b.ids[i] - 1].teil === id));
    for (const id of ["valva-tricuspidalis", "valva-mitralis", "valva-aortae", "valva-trunci-pulmonalis"]) expect(gleich(offen, eng, id), id).toBe(false);
    const blut = (b: typeof offen) => b.blut.reduce((a, v, i) => a + (v && Math.floor(i / BREITE) > 180 ? 1 : 0), 0);
    expect(blut(eng)).toBeLessThan(blut(offen) * 0.85);
  });

  it("wenige Stellungen; ein Takt ist schnell", () => {
    expect(stellungen(70).length).toBeLessThan(30);
    const bild = herzbild(stufen(phase(0, 70)));
    const start = performance.now();
    for (let i = 0; i < 30; i++) { mitTropfen(bild, tropfen(i * 20, 70, 0, i)); zeichneKurve(i * 20, 70); }
    expect((performance.now() - start) / 30).toBeLessThan(25);
  });
});

describe("Kreislauf", () => {
  it("die Anteile ergeben je 100 %, beim Sport mehr in die Muskeln", () => {
    for (const lage of ["ruhe", "sport"] as const) {
      expect(ZIELE.reduce((s, z) => s + ANTEILE[lage][z.id], 0)).toBe(100);
      expect(Object.values(verteile(KOERPERCHEN, lage)).reduce((a, b) => a + b)).toBe(KOERPERCHEN);
    }
    expect(ANTEILE.sport.muskeln).toBe(80);
    expect(koerperchen(0, "sport").filter(k => k.weg === "muskeln").length).toBeGreaterThan(koerperchen(0, "ruhe").filter(k => k.weg === "muskeln").length * 3);
  });

  it("blau durch die rechte Herzhälfte, rot nach der Lunge, blau nach den Organen", () => {
    for (const weg of ["gehirn", "darm", "leber", "niere", "muskeln", "rest"] as const) for (const seite of ["links", "rechts"] as const) {
      const u = umlauf(seite, weg);
      expect(u.stationen).toHaveLength(STATIONEN.length);
      const farbe = u.stationen.map(s => ort(u, s + 1).rot);
      expect(farbe.slice(0, 4)).toEqual([false, false, false, false]);
      expect(farbe.slice(5, 9)).toEqual([true, true, true, true]);
      expect(ort(u, u.stationen[9] + 3).rot).toBe(false);
    }
  });

  it("die Karte: alle Teile bekannt und zu treffen, die Silhouette ist kein Teil", () => {
    const karte = zeichneKarte();
    for (const t of karte.teile.filter(t => t.teil)) {
      expect(teil(t.teil), t.teil).toBeTruthy();
      expect(punkte(karte, t.teil), t.teil).toBeGreaterThan(30);
    }
    expect(punkte(karte, "")).toBe(0);
    expect(mitteX(karte, "vena-cava-superior")).toBeLessThan(mitteX(karte, "aorta-abdominalis"));
    const start = performance.now();
    for (let i = 0; i < 30; i++) mitKoerperchen(karte, koerperchen(i / 15, "ruhe"), null);
    expect((performance.now() - start) / 30).toBeLessThan(25);
  });

  it("kein Weg verlässt die Bahnen, und die Karte ist höchstens 320 hoch", () => {
    const karte = zeichneKarte();
    expect(karte.hoehe).toBeLessThanOrEqual(320);
    const drin = (x: number, y: number) => [-2, -1, 0, 1, 2].some(dx => [-2, -1, 0, 1, 2].some(dy => karte.ids[(Math.round(y) + dy) * karte.breite + Math.round(x) + dx]));
    const daneben = new Set<string>();
    for (const weg of ["gehirn", "darm", "leber", "niere", "muskeln", "rest"] as const) for (const seite of ["links", "rechts"] as const) {
      const u = umlauf(seite, weg);
      for (let s = 0; s < u.gesamt; s += 2) {
        const [x, y] = ort(u, s).p;
        if (!drin(x, y)) daneben.add(`${weg} ${seite} ${Math.round(x)},${Math.round(y)}`);
      }
    }
    expect([...daneben]).toEqual([]);
  });

  it("die neuen Teile gibt es nur einmal", () => {
    for (const t of HERZ_TEILE) expect(TEILE.filter(x => x.id === t.id)).toHaveLength(1);
  });
});
