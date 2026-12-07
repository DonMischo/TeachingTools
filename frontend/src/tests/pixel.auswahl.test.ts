import { describe, expect, it } from "vitest";
import { ausschnittAuswahl, drin, kanten, kombinieren, lasso, leeren, zauberstab } from "@/lib/pixel/auswahl";

describe("Auswahl: Lasso", () => {
  it("Dreieck nimmt Pixel innen und den Rand", () => {
    const a = lasso([[0, 0], [6, 0], [0, 6]], 8, 8)!;
    expect([a.x, a.y]).toEqual([0, 0]);
    expect(drin(a, 1, 1)).toBe(true);
    expect(drin(a, 5, 5)).toBe(false);
    expect(drin(a, 6, 0)).toBe(true);
  });
  it("Rechteck-Pfad ohne Lücken ergibt eine volle Auswahl", () => {
    const a = lasso([[1, 1], [4, 1], [4, 3], [1, 3]], 8, 8)!;
    expect([a.x, a.y, a.w, a.h, a.maske]).toEqual([1, 1, 4, 3, null]);
  });
});

describe("Auswahl: Zauberstab", () => {
  // 4×3: zwei getrennte Felder mit Wert 1
  const z = new Uint8Array([1, 1, 0, 1, 1, 0, 0, 1, 0, 0, 2, 2]);
  it("zusammenhängend", () => {
    const a = zauberstab(z, 4, 3, 0, 0)!;
    expect([a.x, a.y, a.w, a.h]).toEqual([0, 0, 2, 2]);
    expect(drin(a, 3, 0)).toBe(false);
  });
  it("überall", () => {
    const a = zauberstab(z, 4, 3, 0, 0, true)!;
    expect(drin(a, 3, 0)).toBe(true);
    expect(drin(a, 3, 1)).toBe(true);
    expect(drin(a, 2, 0)).toBe(false);
  });
});

describe("Auswahl: kombinieren, ausschneiden, leeren", () => {
  it("dazu und weg", () => {
    const a = { x: 0, y: 0, w: 2, h: 2 }, b = { x: 2, y: 0, w: 2, h: 2 };
    const u = kombinieren(a, b, "dazu", 4, 4)!;
    expect([u.x, u.w, u.h, u.maske]).toEqual([0, 4, 2, null]);
    const d = kombinieren(u, { x: 1, y: 0, w: 2, h: 1 }, "weg", 4, 4)!;
    expect(drin(d, 1, 0)).toBe(false);
    expect(drin(d, 1, 1)).toBe(true);
    expect(kombinieren(a, a, "weg", 4, 4)).toBeNull();
  });
  it("Ausschnitt und Leeren folgen der Maske", () => {
    const z = new Uint8Array([1, 2, 3, 4]);
    const a = { x: 0, y: 0, w: 2, h: 2, maske: new Uint8Array([1, 0, 0, 1]) };
    expect([...ausschnittAuswahl(z, 2, a)]).toEqual([1, 0, 0, 4]);
    leeren(z, 2, a);
    expect([...z]).toEqual([0, 2, 3, 0]);
  });
  it("Kanten eines einzelnen Pixels: vier", () => {
    expect(kanten({ x: 1, y: 1, w: 1, h: 1, maske: new Uint8Array([1]) }).length).toBe(4);
  });
});
