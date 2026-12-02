import { describe, expect, it, vi } from "vitest";
import { fireEvent, render } from "@testing-library/react";
import { SzeneBild } from "@/components/szene/SzeneBild";
import { perKlick, SZENEN_VORLAGEN, zielIds, type Szene } from "@/lib/szene";

const PARALLELE = SZENEN_VORLAGEN.find(v => v.name === "Parallele Geraden")!.szene;

describe("Szene statt Bild", () => {
  it("kennt ihre Klickziele", () => {
    expect(zielIds(PARALLELE)).toEqual(["g", "h", "k"]);
    expect(zielIds({ art: "graph", terme: [{ term: "x", id: "f" }], punkte: [{ x: 1, y: 1, id: "P" }] })).toEqual(["f", "P"]);
  });

  it("per Klick nur, wenn jede Antwort ein Ziel hat", () => {
    expect(perKlick([{ ziel: "h" }, { ziel: "k" }])).toBe(true);
    expect(perKlick([{ ziel: "h" }, {}])).toBe(false);
    expect(perKlick([])).toBe(false);
  });

  it("meldet den Klick auf ein Ziel und markiert die Auswahl", () => {
    const onKlick = vi.fn();
    const { container, rerender } = render(
      <SzeneBild szene={PARALLELE} ziele={{ zustand: { h: "waehlbar", k: "waehlbar" }, onKlick }} />,
    );
    fireEvent.click(container.querySelector('[data-ziel="k"]')!);
    expect(onKlick).toHaveBeenCalledWith("k");
    // g ist kein Ziel dieser Frage, also nicht anklickbar
    expect(container.querySelector('[data-ziel="g"]')).toBeNull();

    rerender(<SzeneBild szene={PARALLELE} ziele={{ zustand: { h: "richtig", k: "falsch" } }} />);
    expect(container.querySelector('[data-ziel="h"]')!.getAttribute("data-zustand")).toBe("richtig");
    expect(container.querySelector('[data-ziel="k"]')!.getAttribute("role")).toBeNull();
  });

  it("zeichnet Geraden mit Pfeilen an beiden Enden und Strahlen mit einem", () => {
    const s: Szene = { art: "skizze", skizze: { strecken: [
      { a: { x: 0, y: 0 }, b: { x: 4, y: 0 }, ende: "gerade" },
      { a: { x: 0, y: 2 }, b: { x: 4, y: 2 }, ende: "strahl" },
    ] } };
    const { container } = render(<SzeneBild szene={s} />);
    expect(container.querySelectorAll("polygon")).toHaveLength(3);
  });

  it("zeichnet einen Funktionsgraphen und meldet fehlerhafte Terme", () => {
    const { container } = render(<SzeneBild szene={{ art: "graph", terme: [{ term: "x^2", id: "f" }, { term: "x+*" }] }} />);
    expect(container.querySelectorAll("polyline").length).toBeGreaterThan(0);
    expect(container.textContent).toContain("x+*");
  });
});

describe("Küste als Szene", () => {
  it("jede Küsten-Vorlage nennt nur Ziele, die es in der frischen Küste gibt", async () => {
    const { kuestenBegriffe } = await import("@/components/szene/KuesteSzene");
    for (const v of SZENEN_VORLAGEN) {
      if (v.szene.art !== "kueste") continue;
      const gibt = kuestenBegriffe(v.szene.kueste).map(b => b.id);
      expect(gibt, v.name).toEqual(expect.arrayContaining(v.szene.ziele ?? []));
    }
  });

  it("die Ziele einer Küsten-Szene sind ihre Klickziele", () => {
    expect(zielIds({ art: "kueste", kueste: "marsch", ziele: ["watt", "koog"] })).toEqual(["watt", "koog"]);
  });
});

describe("Periodensystem, Diagramm, PC, Vulkan, Bild als Szene", () => {
  it("die Vorlagen nennen nur Ziele, die es gibt", async () => {
    const { pseSymbole } = await import("@/components/szene/PseSzene");
    const { pcTeile } = await import("@/components/szene/PcSzene");
    const { VULKAN_TEILE } = await import("@/components/szene/VulkanSzene");
    for (const { name, szene: s } of SZENEN_VORLAGEN) {
      const gibt = s.art === "pse" ? pseSymbole(s.ausschnitt ?? "haupt")
        : s.art === "pc" ? pcTeile(s.geraet, s.schicht).map(t => t.id)
        : s.art === "vulkan" ? VULKAN_TEILE[s.typ].map(t => t.id) : null;
      if (gibt) expect(gibt, name).toEqual(expect.arrayContaining((s as { ziele?: string[] }).ziele ?? []));
    }
  });

  it.each([
    ["pse", { art: "pse", ausschnitt: "haupt", ziele: ["Cl", "Na"] } as Szene, "Cl"],
    ["diagramm", { art: "diagramm", typ: "saeulen", werte: [{ name: "A", wert: 2, id: "a" }, { name: "B", wert: 3, id: "b" }] } as Szene, "b"],
    ["vulkan", { art: "vulkan", typ: "schicht", ziele: ["schlot", "krater"] } as Szene, "schlot"],
    ["bild", { art: "bild", src: "/x.png", flaechen: [{ id: "kern", form: "rechteck", x: 1, y: 1, w: 5, h: 5 }] } as Szene, "kern"],
  ])("%s: Klick auf ein Ziel wird gemeldet", (_art, s, id) => {
    const onKlick = vi.fn();
    const { container } = render(<SzeneBild szene={s} ziele={{ zustand: Object.fromEntries(zielIds(s).map(z => [z, "waehlbar"])), onKlick }} />);
    fireEvent.click(container.querySelector(`[data-ziel="${id}"]`)!);
    expect(onKlick).toHaveBeenCalledWith(id);
  });

  it("Klimadiagramm zeichnet Temperaturlinie und Niederschlagssäulen", () => {
    const v = SZENEN_VORLAGEN.find(x => x.name.startsWith("Klimadiagramm"))!.szene;
    const { container } = render(<SzeneBild szene={v} />);
    expect(container.querySelectorAll("polyline")).toHaveLength(1);
    expect(container.querySelectorAll("rect").length).toBeGreaterThanOrEqual(12);
  });
});
