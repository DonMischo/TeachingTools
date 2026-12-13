/**
 * Bauhof (Vierecke-Spiel): Jedes Gehege-Level ist lösbar, die beste Fläche
 * stimmt, Wand-Level lassen sich mit den gierigen Strichen genau streichen,
 * und das Blatt öffnet mit beiden Aufträgen.
 */
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Vierecke from "@/components/simulationen/Vierecke";
import {
  TIERE, aufziehen, besteFlaeche, tierFuer, bewerteGehege, flaeche, gehegeLevel, gehegeSterne, gierigeStriche, passt, umfang, wandLevel, wandSterne, zellen,
} from "@/lib/vierecke-bauhof";

function zufall(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

describe("Gehege bauen", () => {
  it("Rechteck aufziehen geht in jede Richtung", () => {
    expect(aufziehen(5, 4, 2, 1)).toEqual({ x: 2, y: 1, b: 4, h: 4 });
    expect(umfang({ x: 0, y: 0, b: 4, h: 3 })).toBe(14);
    expect(flaeche({ x: 0, y: 0, b: 4, h: 3 })).toBe(12);
  });

  it("beste Fläche: bei 16 Zaun auf freiem Feld das Quadrat 4 × 4", () => {
    expect(besteFlaeche(Array(9).fill("............"), 16)).toBe(16);
    expect(besteFlaeche(Array(9).fill("............"), 14)).toBe(12);
  });

  it("jedes Level ist lösbar: das größte Gehege wird angenommen", () => {
    const r = zufall(4);
    for (let nr = 1; nr <= 40; nr++) {
      const l = gehegeLevel(nr, r);
      expect(l.beste).toBeGreaterThan(0);
      // Ein Rechteck mit der besten Fläche finden und bewerten lassen
      let gefunden = false;
      for (let y = 0; y < l.h && !gefunden; y++) for (let x = 0; x < l.w && !gefunden; x++)
        for (let h = 1; y + h <= l.h && !gefunden; h++) for (let b = 1; x + b <= l.w && !gefunden; b++) {
          const q = { x, y, b, h };
          if (flaeche(q) === l.beste && umfang(q) <= l.zaun && passt(l.gitter, q)) {
            expect(bewerteGehege(l, q)).toEqual({ ok: true });
            gefunden = true;
          }
        }
      expect(gefunden).toBe(true);
    }
  });

  it("Tiere passen zur Gehegegröße: Pinguine klein, Elefanten groß", () => {
    expect(tierFuer(4).name).toBe("Pinguine");
    expect(tierFuer(13).name).toBe("Zebras");
    expect(tierFuer(30).name).toBe("Elefanten");
    const r = zufall(12);
    for (let nr = 1; nr <= 60; nr++) {
      const l = gehegeLevel(nr, r), i = TIERE.indexOf(l.tier);
      expect(l.beste).toBeGreaterThanOrEqual(l.tier.ab);
      if (i < TIERE.length - 1) expect(l.beste).toBeLessThan(TIERE[i + 1].ab);
    }
  });

  it("zu wenig Zaun, Felsen im Gehege oder nicht das größte: nicht ok", () => {
    const l = { nr: 1, w: 6, h: 4, gitter: ["......", "..F...", "......", "......"], tier: { emoji: "🐐", name: "Ziegen", ab: 0 }, zaun: 10, beste: 6 };
    expect(bewerteGehege(l, { x: 0, y: 0, b: 6, h: 1 }).ok).toBe(false); // u = 14 > 10
    expect(bewerteGehege(l, { x: 1, y: 0, b: 2, h: 2 }).ok).toBe(false); // Felsen
    const klein = bewerteGehege(l, { x: 3, y: 0, b: 2, h: 2 }); // A = 4, mit u = 10 gehen 6
    expect(klein.ok).toBe(false);
    expect(klein.grund).toMatch(/noch mehr/);
    expect(bewerteGehege(l, { x: 3, y: 0, b: 3, h: 2 })).toEqual({ ok: true }); // 3 · 2 = 6, u = 10
  });

  it("Sterne nach Fehlversuchen", () => {
    expect(gehegeSterne(0)).toBe(3);
    expect(gehegeSterne(1)).toBe(2);
    expect(gehegeSterne(2)).toBe(2);
    expect(gehegeSterne(3)).toBe(1);
  });
});

describe("Wand streichen", () => {
  it("die gierigen Striche decken die Wand genau einmal ab", () => {
    const r = zufall(8);
    for (let nr = 1; nr <= 30; nr++) {
      const l = wandLevel(nr, r);
      const striche = gierigeStriche(l.gitter);
      const zaehler = new Map<string, number>();
      for (const s of striche) for (const [x, y] of zellen(s)) {
        expect(l.gitter[y][x]).toBe(".");
        zaehler.set(`${x},${y}`, (zaehler.get(`${x},${y}`) ?? 0) + 1);
      }
      expect([...zaehler.values()].every(n => n === 1)).toBe(true);
      expect(zaehler.size).toBe(l.flaeche);
      expect(striche.length).toBe(l.profi);
      expect(l.gitter.join("")).toMatch(/T/);
    }
  });

  it("Sterne nach Strichzahl", () => {
    const l = { nr: 1, w: 1, h: 1, gitter: ["."], flaeche: 1, profi: 4 };
    expect(wandSterne(l, 3)).toBe(3);
    expect(wandSterne(l, 4)).toBe(3);
    expect(wandSterne(l, 5)).toBe(2);
    expect(wandSterne(l, 9)).toBe(1);
  });
});

describe("Blatt Bauhof", () => {
  it("öffnet mit beiden Aufträgen", () => {
    render(<Vierecke />);
    fireEvent.click(screen.getByRole("button", { name: /Bauhof/ }));
    expect(screen.getByRole("application", { name: /Gehege aufziehen/ })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /Gehege bauen/ })).toHaveLength(2); // Auftrag + Bauen-Knopf
    fireEvent.click(screen.getByRole("button", { name: /Wand streichen/ }));
    expect(screen.getByRole("application", { name: /Rollerstrich/ })).toBeTruthy();
  });
});
