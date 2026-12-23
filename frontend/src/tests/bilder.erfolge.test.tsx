/**
 * Erfolge in »Digitale Bilder«: Rechnung und Speicher (lib/bilder/erfolge.ts), Meldungen aus den
 * Blättern landen dort, jeder Erfolg poppt nur einmal auf, /erfolge liest denselben Stand.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: () => undefined }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => undefined }));

import DigitaleBilder from "@/components/bilder/DigitaleBilder";
import { AUFTRAEGE } from "@/components/bilder/IrfanTrainer";
import { ERFOLGE, IRFAN_AUFTRAEGE, SPEICHER, STERNE, lade, loest, merke, sauber, sieht } from "@/lib/bilder/erfolge";
import { MISSIONEN } from "@/lib/bilder/bildfunk";
import { WERKZEUGE } from "@/lib/erfolge/register";

afterEach(() => { cleanup(); localStorage.clear(); });

const erfolg = (id: string) => ERFOLGE.find(e => e.id === id)!;

describe("Rechnung", () => {
  it("zählt nur Richtiges, Verschiedenes nur einmal", () => {
    let s = sauber(null);
    s = loest(s, "irfan", true, "A"); s = loest(s, "irfan", true, "A"); s = loest(s, "irfan", false, "B");
    expect(s.richtig.irfan).toBe(2);
    expect(s.verschieden.irfan).toEqual(["A"]);
    s = sieht(sieht(s, "blatt", "pixel"), "blatt", "pixel");
    expect(s.gesehen.blatt).toEqual(["pixel"]);
  });

  it("kaputter Speicher wird aufgefüllt", () => {
    expect(sauber({ richtig: { a: "x", b: 2 }, gesehen: { blatt: [1, "pixel"] }, gemeldet: "nein" }))
      .toEqual({ gesehen: { blatt: ["pixel"] }, richtig: { b: 2 }, verschieden: {}, gemeldet: [] });
  });

  it("der IrfanView-Erfolg kennt die richtige Zahl Aufträge", () => {
    expect(IRFAN_AUFTRAEGE).toBe(AUFTRAEGE.length);
  });

  it("Bildfunk-Erfolge kommen aus den gespeicherten Sternen, jeder wird nur einmal gemeldet", () => {
    localStorage.setItem(STERNE, JSON.stringify(Object.fromEntries(MISSIONEN.map(m => [m.id, 3]))));
    const neu = merke().map(e => e.id);
    expect(neu).toEqual(expect.arrayContaining(["funk-1", "funk-alle", "sterne-halb", "sterne-alle"]));
    expect(merke()).toEqual([]);
    expect(lade().gemeldet).toEqual(expect.arrayContaining(neu));
  });
});

describe("in der Sim", () => {
  it("das Startblatt zählt, Rundgang poppt nach allen acht Blättern auf", () => {
    render(<DigitaleBilder />);
    expect(lade().gesehen.blatt).toEqual(["aufloesung"]);
    for (const n of [/Farben/, /Pixel & Bits/, /Codieren/, /Formate/, /Bearbeiten/, /Bildfunk/, /Merkblatt/])
      fireEvent.click(screen.getAllByRole("button", { name: n })[0]);
    expect(lade().gesehen.blatt).toHaveLength(8);
    expect(screen.getByText("Erfolg erreicht")).toBeTruthy();
    expect(screen.getByText(erfolg("rundgang").name)).toBeTruthy();
  });

  it("Meldungen der Blätter gehen in die Erfolge: Bits → Bild richtig gemalt", async () => {
    render(<DigitaleBilder start="codieren" />);
    const { AUFGABEN } = await import("@/lib/bilder/codieren");
    AUFGABEN[0].pixel.forEach((p, i) => { if (p) fireEvent.pointerDown(screen.getByRole("button", { name: `Pixel ${i + 1}: weiß` })); });
    fireEvent.click(screen.getByRole("button", { name: "Prüfen" }));
    expect(lade().verschieden.decodieren).toHaveLength(1);
  });

  it("Blatt »Erfolge« zeigt den Fortschritt", async () => {
    localStorage.setItem(SPEICHER, JSON.stringify({ richtig: { speicher: 3 } }));
    render(<DigitaleBilder start="erfolge" />);
    await act(async () => {});
    expect(screen.getByText(erfolg("speicher").name)).toBeTruthy();
    expect(screen.getByText("3 / 5")).toBeTruthy();
  });
});

describe("Übersicht /erfolge", () => {
  it("liest denselben Stand", () => {
    localStorage.setItem(SPEICHER, JSON.stringify({ gesehen: { zoom: ["x"] } }));
    const w = WERKZEUGE.find(x => x.slug === "bilder")!;
    const liste = w.lies();
    expect(liste).toHaveLength(ERFOLGE.length);
    expect(liste.find(e => e.id === "zoom")!.erreicht).toBe(true);
    expect(liste.find(e => e.id === "rundgang")!.erreicht).toBe(false);
  });
});
