import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useLauf, SCHLEICHTEMPO, TEMPO, type WeltObjekt } from "@/components/bestiarium/lauf";
import type { RegionKarte } from "@/lib/bestiarium/welt";

/** Kleine Probekarte: Wiese mit einer Mauer in der Mitte und einem Durchgang */
const karte: RegionKarte = {
  breite: 9, hoehe: 7, gebiete: {}, objekte: [], start: [1, 3], bild: "",
  raster: [
    "TTTTTTTTT",
    "T...T...T",
    "T...T...T",
    "T.......T",
    "T...T...T",
    "T...T...T",
    "TTTTTTTTT",
  ],
};

let zeit = 0;
const bilder = (n: number, ms = 16) => { for (let i = 0; i < n; i++) { zeit += ms; act(() => { vi.advanceTimersByTime(ms); }); } };
const taste = (art: "keydown" | "keyup", key: string, shiftKey = false) => act(() => { window.dispatchEvent(new KeyboardEvent(art, { key, shiftKey })); });

function spiel(objekte: WeltObjekt[] = [], mehr: Partial<Parameters<typeof useLauf>[0]> = {}) {
  const onAnsprechen = vi.fn(), onAufheben = vi.fn(), onPos = vi.fn();
  const h = renderHook(() => useLauf({ karte, objekte, onAnsprechen, onAufheben, onPos, pausiert: false, ...mehr }));
  return { h, onAnsprechen, onAufheben, onPos };
}
const ding = (id: string, p: [number, number], mehr: Partial<WeltObjekt> = {}): WeltObjekt => ({ id, p, art: "ding", label: id, render: () => null, ...mehr });

describe("Bestiarium: freies Laufen", () => {
  beforeEach(() => { zeit = 0; vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance", "setTimeout", "clearTimeout"] }); });
  afterEach(() => { vi.useRealTimers(); });

  it("gehaltene Taste läuft mit festem Tempo, Loslassen hält an", () => {
    const { h, onPos } = spiel();
    const x0 = h.result.current.lage.current.x;
    taste("keydown", "d");
    bilder(30);
    const weit = h.result.current.lage.current.x - x0;
    expect(weit).toBeGreaterThan(TEMPO * 0.4);
    expect(weit).toBeLessThan(TEMPO * 0.6);
    expect(h.result.current.geht).toBe(true);
    taste("keyup", "d");
    bilder(5);
    expect(h.result.current.geht).toBe(false);
    expect(onPos).toHaveBeenCalled();
  });

  it("Umschalt schleicht: langsamer, und das Spiel erfährt es", () => {
    const onSchleichen = vi.fn();
    const { h } = spiel([], { onSchleichen });
    const x0 = h.result.current.lage.current.x;
    taste("keydown", "d", true);
    bilder(30);
    const weit = h.result.current.lage.current.x - x0;
    expect(weit).toBeGreaterThan(SCHLEICHTEMPO * 0.4);
    expect(weit).toBeLessThan(SCHLEICHTEMPO * 0.6);
    expect(h.result.current.schleicht).toBe(true);
    expect(onSchleichen).toHaveBeenCalledWith(true);
  });

  it("bleibt nie in einer Wand stecken: gegen die Mauer gelaufen steht die Figur davor und kommt wieder weg", () => {
    const { h } = spiel();
    taste("keydown", "ArrowUp");
    taste("keydown", "ArrowLeft");
    bilder(120);   // in die Ecke oben links
    taste("keyup", "ArrowUp");
    taste("keyup", "ArrowLeft");
    const L = h.result.current.lage.current;
    expect(karte.raster[Math.floor(L.y)][Math.floor(L.x)]).toBe(".");
    expect(L.x).toBeGreaterThan(1.2);
    expect(L.y).toBeGreaterThan(1.2);
    const x = L.x;
    taste("keydown", "d");
    bilder(20);
    expect(h.result.current.lage.current.x).toBeGreaterThan(x + 0.5);
  });

  it("gleitet an einer Mauerecke entlang durch den Durchgang", () => {
    const { h } = spiel();
    // von (1,3) schräg nach rechts oben: stößt an die Mauer bei x = 4 und soll durch die Lücke in Zeile 3 kommen
    act(() => { h.result.current.lage.current.y = 2.75; });
    taste("keydown", "d");
    bilder(140);
    expect(h.result.current.lage.current.x).toBeGreaterThan(5);
  });

  it("Klick sucht den Weg um die Mauer herum", () => {
    const { h } = spiel();
    act(() => { h.result.current.zuPunkt(6.5, 1.5); });
    bilder(260);
    const L = h.result.current.lage.current;
    expect(Math.hypot(L.x - 6.5, L.y - 1.5)).toBeLessThan(0.3);
  });

  it("Maustaste halten: Die Figur läuft dem Zeiger nach, Loslassen hält an", () => {
    const { h } = spiel();
    act(() => { h.result.current.maus.runter([1.5, 3.5]); });
    bilder(15);   // länger als ein Klick
    act(() => { h.result.current.maus.bewegt([3.5, 3.5]); });
    bilder(20);
    expect(h.result.current.lage.current.x).toBeGreaterThan(2.2);
    act(() => { h.result.current.maus.hoch([3.5, 3.5]); });
    const x = h.result.current.lage.current.x;
    bilder(10);
    expect(h.result.current.lage.current.x).toBeCloseTo(x, 1);
  });

  it("Gegenstände löst man im Vorbeigehen aus, Türen nur, wenn man wirklich daraufsteht; ein geplanter Weg meidet Türen", () => {
    const { h, onAufheben } = spiel([ding("apfel", [2, 3]), ding("tuer", [3, 2], { durchgang: true })]);
    act(() => { h.result.current.zuPunkt(3.5, 3.5); });
    bilder(120);
    expect(onAufheben).toHaveBeenCalledWith("apfel");
    expect(onAufheben).not.toHaveBeenCalledWith("tuer");
    act(() => { h.result.current.zuPunkt(3.5, 1.5); });   // Ziel hinter der Tür: der Weg führt außen herum
    bilder(200);
    expect(onAufheben).not.toHaveBeenCalledWith("tuer");
    act(() => { h.result.current.zuObjekt(ding("tuer", [3, 2], { durchgang: true })); });
    bilder(120);
    expect(onAufheben).toHaveBeenCalledWith("tuer");
  });

  it("Wesen versperren ihr Feld und lassen sich aus der Nähe ansprechen", () => {
    const wesen: WeltObjekt = { id: "w", p: [3, 3], art: "wesen", label: "Wesen", render: () => null };
    const { h, onAnsprechen } = spiel([wesen]);
    taste("keydown", "d");
    bilder(120);
    taste("keyup", "d");
    expect(h.result.current.lage.current.x).toBeLessThan(3);
    expect(h.result.current.nah?.id).toBe("w");
    taste("keydown", "e");
    expect(onAnsprechen).toHaveBeenCalledWith("w");
  });

  it("wer im schmalen Durchgang steht, wird nach kurzem Drücken gebeten, Platz zu machen", () => {
    const person: WeltObjekt = { id: "p", p: [4, 3], art: "person", label: "Jorinde", schiebbar: true, render: () => null };
    const onSchieben = vi.fn(() => true);
    spiel([person], { onSchieben });
    taste("keydown", "d");
    bilder(60);   // hinlaufen und gegen sie drücken
    taste("keyup", "d");
    expect(onSchieben).toHaveBeenCalledWith("p", [1, 0]);
    expect(onSchieben).toHaveBeenCalledTimes(1);
  });

  it("ein Klick hinter den versperrten Durchgang plant mitten hindurch und bittet um Platz, Unschiebbares nicht", () => {
    const person: WeltObjekt = { id: "p", p: [4, 3], art: "person", label: "Jorinde", schiebbar: true, render: () => null };
    const onSchieben = vi.fn(() => true);
    const { h } = spiel([person], { onSchieben });
    act(() => { h.result.current.zuPunkt(6.5, 3.5); });
    bilder(150);
    expect(onSchieben).toHaveBeenCalledWith("p", [1, 0]);
    const truhe: WeltObjekt = { id: "k", p: [4, 3], art: "person", label: "Truhe", render: () => null };
    const nein = vi.fn(() => true);
    const zwei = spiel([truhe], { onSchieben: nein });
    act(() => { zwei.h.result.current.zuPunkt(6.5, 3.5); });
    bilder(150);
    expect(nein).not.toHaveBeenCalled();
  });

  it("Begleiter holt Gegenstände in seiner Reichweite, Türen fasst er nicht an", () => {
    const { h, onAufheben } = spiel([ding("perle", [3, 3]), ding("fern", [7, 5]), ding("tuer", [2, 3], { durchgang: true })], { begleiter: { radius: 2.6, bild: null } });
    bilder(90);
    expect(onAufheben).toHaveBeenCalledWith("perle");
    expect(onAufheben).not.toHaveBeenCalledWith("fern");
    expect(onAufheben).not.toHaveBeenCalledWith("tuer");
    expect(h.result.current.lage.current.x).toBeCloseTo(1.5, 1);   // die Figur selbst hat sich nicht bewegt
  });
});
