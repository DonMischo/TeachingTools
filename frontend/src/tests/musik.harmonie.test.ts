import { describe, expect, it } from "vitest";
import { kurve, taeler, cent, LEITERN, rauheit, akkordFrequenzen, REIN } from "@/lib/musik/harmonie";
import { falte, linkZiele, zerlege } from "@/lib/musik/text";

const nah = (t: { c: number }[], c: number) => t.some(p => Math.abs(p.c - c) <= 12);
describe("Rauheit", () => {
  it("hat mit harmonischen Obertönen Täler bei Quarte, Quinte, großer Sexte und Oktave", () => {
    const t = taeler(kurve("saite"));
    for (const c of [498, 702, 884, 1200]) expect(nah(t, c), `${c} Cent in ${t.map(p => p.c)}`).toBe(true);
  });
  it("kennt beim reinen Ton keine bevorzugten Abstände und beim Bonang kein Tal an der Quinte", () => {
    expect(taeler(kurve("sinus"))).toEqual([]);
    expect(nah(taeler(kurve("bonang")), 702)).toBe(false);
  });
  it("findet einen reinen Durakkord glatter als einen gleichstufigen", () => {
    expect(rauheit(akkordFrequenzen("dur", true), "saite")).toBeLessThan(rauheit(akkordFrequenzen("dur", false), "saite"));
  });
  it("Leitern steigen und beginnen beim Grundton; reine Stimmung passt zu den Brüchen", () => {
    for (const l of LEITERN) { expect(l.cent[0]).toBe(0); expect([...l.cent].sort((a, b) => a - b)).toEqual(l.cent); }
    expect(Math.round(cent(REIN[7][0] / REIN[7][1]))).toBe(702);
  });
});
describe("Text", () => {
  it("zerlegt Querverweise", () => {
    expect(zerlege("Die [[kora|Stegharfe]] und [[mbira]].")).toEqual(["Die ", { id: "kora", text: "Stegharfe" }, " und ", { id: "mbira" }, "."]);
    expect(linkZiele("[[a]] [[b|c]]")).toEqual(["a", "b"]);
    expect(falte("Shō")).toBe("sho");
  });
});
