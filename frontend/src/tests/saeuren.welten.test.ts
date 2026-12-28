/** »Säuren und Basen«: Schlieren im Kolben, Teilchen unter der Lupe, das blinde Becken. */
import { describe, expect, it } from "vitest";
import { beckenPH, FAELLE, fallNach, FENSTER, imFenster, punkte, sterne, zufallsfall, type Dosis, type Fall } from "@/lib/saeuren/becken";
import { bereich, schnitt } from "@/lib/saeuren/indikatoren";
import { Mischung } from "@/lib/saeuren/mischung";
import { Teilchenwelt } from "@/lib/saeuren/teilchenwelt";

describe("Schlieren im Kolben", () => {
  it("ein Tropfen färbt erst oben, die Menge bleibt erhalten", () => {
    const m = new Mischung();
    m.setze(0.3);
    m.tropfen(0.302);
    expect(m.mittel()).toBeCloseTo(0.302, 4);
    expect(m.unruhe()).toBeGreaterThan(0.2);
    expect(m.feld[Math.floor(m.w / 2)]).toBeGreaterThan(m.feld[(m.h - 1) * m.w + 5]);
    for (let i = 0; i < 60; i++) m.schritt(1 / 60, 0);
    expect(m.mittel()).toBeCloseTo(0.302, 3);
  });
  it("mit Rührfisch ist nach vier Sekunden alles gleich, ohne noch lange nicht", () => {
    const lauf = (ruehren: number) => {
      const m = new Mischung();
      m.setze(0.1);
      for (let i = 1; i <= 20; i++) m.tropfen(0.1 + i * 0.002);
      for (let i = 0; i < 240; i++) m.schritt(1 / 60, ruehren);
      return m.unruhe();
    };
    expect(lauf(1)).toBeLessThan(0.002);
    expect(lauf(0)).toBeGreaterThan(5 * lauf(1));
  });
});

describe("Teilchen unter der Lupe", () => {
  const laufe = (w: Teilchenwelt, s: number, vorher?: () => void) => { for (let i = 0; i < s * 30; i++) { vorher?.(); w.schritt(1 / 30); } };
  it("starke Säure: ein Säurerest und ein H₃O⁺ je Einheit; Lauge macht daraus Wasser", () => {
    const w = new Teilchenwelt();
    for (let i = 0; i < 10; i++) w.gib("hcl");
    expect([w.h3o(), w.zaehle(t => t.text === "Cl⁻")]).toEqual([10, 10]);
    for (let i = 0; i < 4; i++) w.gib("naoh", [0.5, 0.05]);
    laufe(w, 12);
    expect([w.h3o(), w.oh(), w.reaktionen]).toEqual([6, 0, 4]);
    for (let i = 0; i < 9; i++) w.gib("naoh", [0.5, 0.05]);
    laufe(w, 15);
    expect([w.h3o(), w.oh(), w.reaktionen]).toEqual([0, 3, 10]);
    expect(w.zaehle(t => t.text === "Na⁺")).toBe(13);
    // Zuschauer-Ionen bleiben, gebildetes Wasser geht in der Menge unter
    laufe(w, 4);
    expect(w.zaehle(t => t.art === "wasser")).toBe(0);
  });
  it("Schwefelsäure gibt zwei Protonen ab", () => {
    const w = new Teilchenwelt();
    w.gib("h2so4");
    expect([w.h3o(), w.teile[0].text]).toEqual([2, "SO₄²⁻"]);
  });
  it("Essigsäure bleibt meist Molekül, wenige lösen ein Proton; Lauge holt es sich aus dem Molekül", () => {
    const w = new Teilchenwelt();
    for (let i = 0; i < 10; i++) w.gib("essig");
    laufe(w, 3, () => w.gleicheAn(1, 0));
    expect([w.h3o(), w.zaehle(t => t.text === "CH₃COOH"), w.zaehle(t => t.text === "CH₃COO⁻")]).toEqual([1, 9, 1]);
    for (let i = 0; i < 5; i++) w.gib("naoh", [0.5, 0.05]);
    laufe(w, 12, () => w.gleicheAn(0, 0));
    expect(w.oh()).toBe(0);
    expect(w.zaehle(t => t.text === "CH₃COO⁻")).toBe(5);
  });
  it("Ammoniak nimmt Protonen auf, die Ladung stimmt", () => {
    const w = new Teilchenwelt();
    for (let i = 0; i < 6; i++) w.gib("nh3");
    for (let i = 0; i < 4; i++) w.gib("hcl", [0.5, 0.05]);
    laufe(w, 12);
    expect([w.h3o(), w.zaehle(t => t.text === "NH₄⁺"), w.zaehle(t => t.text === "NH₃")]).toEqual([0, 4, 2]);
    expect(w.teile.reduce((q, t) => q + t.ladung, 0)).toBe(0);
  });
  it("Ammoniakwasser behält sein bisschen OH⁻, das NH₄⁺ holt es sich nicht zurück", () => {
    const w = new Teilchenwelt();
    for (let i = 0; i < 20; i++) w.gib("nh3");
    laufe(w, 3, () => w.gleicheAn(0, 1));
    expect(w.oh()).toBe(1);
    expect(w.zaehle(t => t.text === "NH₄⁺")).toBe(1);
    laufe(w, 6, () => w.gleicheAn(0, 1));
    expect(w.oh()).toBe(1);
  });
  it("im Feld wandern positive Ionen nach rechts, negative nach links", () => {
    const w = new Teilchenwelt();
    for (let i = 0; i < 12; i++) w.gib("hcl");
    for (let i = 0; i < 300; i++) w.schritt(1 / 30, 1);
    const x = (f: number) => { const t = w.teile.filter(o => Math.sign(o.ladung) === f); return t.reduce((a, o) => a + o.x, 0) / t.length; };
    expect(x(1)).toBeGreaterThan(x(-1) + 0.2);
  });
});

/** Spielt nur mit dem, was auch Lernende sehen: Farbnamen. Sucht mit immer kleineren Portionen. */
function bot(fall: Fall) {
  const dosen: Dosis[] = [];
  let blicke = 0, stufe = 0, seite = 0;
  for (let n = 0; n < 40; n++) {
    const ph = beckenPH(fall, dosen);
    blicke += fall.indikatoren.length;
    const weiss = schnitt(fall.indikatoren.map(i => bereich(i, ph)))!;
    if (weiss[0] >= FENSTER[0] && weiss[1] <= FENSTER[1]) return { ok: imFenster(ph), dosen: dosen.length, blicke, ph };
    const mitte = (weiss[0] + weiss[1]) / 2, will = mitte < (FENSTER[0] + FENSTER[1]) / 2 ? 1 : -1;
    if (seite && will !== seite) stufe = Math.min(stufe + 1, fall.mengen.length - 1);
    seite = will;
    dosen.push({ stoff: will > 0 ? "naoh" : "hcl", liter: fall.mengen[stufe] });
  }
  return { ok: false, dosen: dosen.length, blicke, ph: beckenPH(fall, dosen) };
}

describe("Das blinde Becken", () => {
  it("jeder Fall beginnt weit außerhalb des Fensters", () => {
    for (const f of [...FAELLE, ...Array.from({ length: 40 }, (_, i) => zufallsfall(i + 1))]) {
      const ph = beckenPH(f);
      expect(ph < 5.5 || ph > 9.5, `${f.id} ${f.inhalt[0].stoff} ${ph}`).toBe(true);
    }
  });
  it("jeder Fall ist nur mit den Farben zu schaffen", () => {
    for (const f of [...FAELLE, ...Array.from({ length: 40 }, (_, i) => zufallsfall(i + 1))]) {
      const e = bot(f);
      expect(e.ok, `${f.id} ${JSON.stringify(e)} ${f.indikatoren} ${JSON.stringify(f.inhalt[0])}`).toBe(true);
    }
  });
  it("Kennung führt immer zum selben Fall", () => {
    expect(fallNach("gurken").titel).toBe("Die Gurkenfabrik");
    expect(fallNach("zufall-7")).toEqual(zufallsfall(7));
  });
  it("Punkte sinken mit Blicken, Zugaben und Fehlversuchen", () => {
    expect(punkte({ blicke: 2, dosen: 3, fehlversuche: 0 })).toBe(100);
    expect(punkte({ blicke: 6, dosen: 8, fehlversuche: 1 })).toBe(57);
    expect([sterne(100), sterne(50), sterne(10)]).toEqual([3, 2, 1]);
  });
});
