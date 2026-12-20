import { describe, expect, it } from "vitest";
import { BAUPLAENE, bauplan } from "@/lib/physik/kern/bauplan";
import { AUFGABEN } from "@/lib/physik/aufgaben";
import {
  FREI, alsEinstellungen, aufgabeErlaubt, aufgabenDesKapitels, bauplanErlaubt, teilErlaubt, teileDesKapitels, vorgabeAus,
} from "@/lib/physik/klasse";
import { KAPITEL } from "@/lib/physik/lehrplan";

describe("Teilesätze je Klasse", () => {
  it("ohne Einstellungen ist alles frei", () => {
    for (const s of [undefined, null, {}, "x", 3, { teile: 5 }]) expect(vorgabeAus(s)).toEqual(FREI);
    expect(teilErlaubt(FREI, "magnet")).toBe(true);
    expect(BAUPLAENE.every(p => bauplanErlaubt(FREI, p))).toBe(true);
  });

  it("liest nur bekannte Teile und Aufgaben und macht sie rund wieder zu Einstellungen", () => {
    const v = vorgabeAus({ teile: ["batterie", "lampe", "gibtsnicht", 4], aufgaben: ["licht-an", "x"] });
    expect(v).toEqual({ teile: ["batterie", "lampe"], aufgaben: ["licht-an"] });
    expect(vorgabeAus(alsEinstellungen(v))).toEqual(v);
    expect(alsEinstellungen(FREI)).toEqual({});
  });

  it("filtert Teile, Baupläne und Aufgaben", () => {
    const v = vorgabeAus({ teile: ["batterie", "lampe", "schalter"], aufgaben: ["licht-an"] });
    expect(teilErlaubt(v, "magnet")).toBe(false);
    expect(teilErlaubt(v, "lampe")).toBe(true);
    expect(bauplanErlaubt(v, bauplan("stromkreis")!)).toBe(true);
    expect(bauplanErlaubt(v, bauplan("induktion")!)).toBe(false);
    expect(AUFGABEN.filter(a => aufgabeErlaubt(v, a)).map(a => a.id)).toEqual(["licht-an"]);
  });

  it("eine leere Auswahl sperrt wirklich alles", () => {
    const v = vorgabeAus({ teile: [] });
    expect(teilErlaubt(v, "kugel")).toBe(false);
  });

  it("übernimmt Teile und Aufgaben eines Kapitels aus dem Lehrplan", () => {
    const induktion = teileDesKapitels("induktion");
    expect(induktion).toContain("magnet");
    expect(induktion).toContain("spule");
    expect(induktion.every(t => !t.startsWith("~"))).toBe(true);
    expect(aufgabenDesKapitels("induktion")).toEqual(["strom-ohne-batterie", "trafo-lampe", "dynamo-lampe", "oszi-messen", "oszi-phase", "blindleistung-kompensieren", "kondensator-xc", "hochpass-sperrt", "tiefpass-45"]);
    expect(teileDesKapitels("gibtsnicht")).toEqual([]);
    expect(KAPITEL.some(k => teileDesKapitels(k.id).length > 0)).toBe(true);
  });
});
