import { beforeEach, describe, expect, it } from "vitest";
import { entdeckt, gesehenAnzahl, ladeSammlung, sammlungSchluessel, speichereSammlung, zaehle } from "@/lib/ruhesafari/sammlung";
import { SZENEN } from "@/lib/ruhesafari/szenen";
import { SAVANNE } from "@/lib/ruhesafari/szenen/savanne";

describe("Ruhe-Safari: Tiersammlung", () => {
  beforeEach(() => localStorage.clear());

  it("zählt Sichtungen je Szene und Tier", () => {
    const s = zaehle(zaehle({}, "savanne", ["zebra", "giraffe"]), "savanne", ["zebra"]);
    expect(gesehenAnzahl(s, "savanne", "zebra")).toBe(2);
    expect(gesehenAnzahl(s, "savanne", "giraffe")).toBe(1);
    expect(gesehenAnzahl(s, "wald", "zebra")).toBe(0);
  });

  it("zählt entdeckte Tiere über Szenen", () => {
    const s = zaehle({}, "savanne", ["zebra", "zebra", "gepard"]);
    expect(entdeckt(s, [SAVANNE])).toEqual({ gesehen: 2, gesamt: SAVANNE.tiere.length });
    expect(entdeckt(s, SZENEN).gesamt).toBe(SZENEN.reduce((n, sz) => n + sz.tiere.length, 0));
  });

  it("speichert je Konto und je Klassensitzung getrennt", () => {
    const ohne = sammlungSchluessel("teacher-1");
    const mit = sammlungSchluessel("teacher-1", "ABC123");
    expect(ohne).not.toBe(mit);
    speichereSammlung(mit, { "wald:fuchs": 3 });
    expect(ladeSammlung(mit)).toEqual({ "wald:fuchs": 3 });
    expect(ladeSammlung(ohne)).toEqual({});
  });

  it("verwirft kaputte Einträge", () => {
    localStorage.setItem("x", '{"wald:fuchs": 2, "wald:igel": "viel", "riff:qualle": -1}');
    expect(ladeSammlung("x")).toEqual({ "wald:fuchs": 2 });
    localStorage.setItem("y", "kein json");
    expect(ladeSammlung("y")).toEqual({});
  });
});
