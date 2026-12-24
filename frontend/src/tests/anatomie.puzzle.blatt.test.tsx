/** Puzzle-Blatt: Bausätze, Stufen, Tippen, Tastatur, Rückmeldung und einmaliges Melden. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { Einstellungen } from "@/components/anatomie/Einstellungen";
import Puzzle from "@/components/anatomie/skelett/Puzzle";
import { SimMelden } from "@/hooks/useSimStand";
import { baue } from "@/lib/anatomie/puzzle/brett";
import { KITS, stueckName, type KitId } from "@/lib/anatomie/puzzle/kits";
import { ladePuzzle } from "@/lib/anatomie/puzzle/laden";
import type { Klasse } from "@/lib/anatomie/typen";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

const melden = { geloest: vi.fn(), gespielt: vi.fn(), erkundet: vi.fn() };
const zeige = (klasse: Klasse = 6) => render(
  <SimMelden.Provider value={melden}>
    <Einstellungen.Provider value={{ namen: "alltag", klasse }}><Puzzle /></Einstellungen.Provider>
  </SimMelden.Provider>,
);
const laden = async (id: KitId) => {
  const kit = KITS.find(k => k.id === id)!;
  const [brett, bilder] = await ladePuzzle(kit.ansicht);
  return baue(kit, brett, bilder);
};
const haufen = () => screen.findByRole("list", { name: "Haufen" });
const knoepfe = async () => within(await haufen()).getAllByRole("button");
const knopf = (name: string) => within(screen.getByRole("list", { name: "Haufen" })).getByRole("button", { name });
const brettEl = () => screen.getByRole("application");

/** Schiebt das Stück mit den Pfeiltasten auf (x, y) und legt es ab. */
function lege(von: { x: number; y: number }, x: number, y: number) {
  const gehe = (d: number, minus: string, plus: string) => {
    const key = d < 0 ? minus : plus;
    let rest = Math.abs(Math.round(d));
    for (; rest >= 8; rest -= 8) fireEvent.keyDown(brettEl(), { key });
    for (; rest > 0; rest--) fireEvent.keyDown(brettEl(), { key, shiftKey: true });
  };
  gehe(x - von.x, "ArrowLeft", "ArrowRight");
  gehe(y - von.y, "ArrowUp", "ArrowDown");
  fireEvent.keyDown(brettEl(), { key: "Enter" });
}

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});

describe("Skelett zusammensetzen", () => {
  it("beginnt je Klasse mit dem passenden Bausatz; schwer ohne Seiten und mit Startstück", async () => {
    zeige(6);
    expect(await knoepfe()).toHaveLength(14);
    expect(knopf("Beinknochen, links")).toBeInTheDocument();
    cleanup();
    zeige(10);
    expect(await knoepfe()).toHaveLength(33);
    fireEvent.click(screen.getByRole("button", { name: "Schwer" }));
    const schwer = await knoepfe();
    expect(schwer).toHaveLength(32);
    expect(schwer.map(k => k.textContent).filter(t => /links|rechts/.test(t!))).toEqual([]);
  });

  it("legt ein gewähltes Teil durch Antippen des Platzes ab", async () => {
    const p = await laden("hand");
    zeige();
    fireEvent.click(screen.getByRole("button", { name: "Hand" }));
    await haufen();
    const brett = screen.getByTestId("brett");
    vi.spyOn(brett, "getBoundingClientRect").mockReturnValue({ left: 0, top: 0, width: p.brett.breite, height: p.brett.hoehe } as DOMRect);
    const { x, y } = p.stuecke.get("finger-3")!.mitte;
    fireEvent.click(knopf("Mittelfinger"), { detail: 1 });
    expect(knopf("✓ Mittelfinger").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(brett, { clientX: x, clientY: y });
    expect(screen.getByRole("status").textContent).toMatch(/^✓ Mittelfinger\./);
    expect(await knoepfe()).toHaveLength(17);
  });

  it("führt mit den Tasten: ablegen, abbrechen, Spiegelhinweis, Umriss ab dem dritten Fehler", async () => {
    const p = await laden("gross");
    zeige();
    await haufen();
    const mitte = { x: p.brett.breite / 2, y: p.brett.hoehe / 2 };
    const bein = knopf("Beinknochen, links");
    fireEvent.click(bein);
    expect(document.activeElement).toBe(brettEl());
    fireEvent.keyDown(brettEl(), { key: "Escape" });
    expect(document.activeElement).toBe(bein);
    expect(bein.getAttribute("aria-pressed")).toBe("false");

    const falsch = p.stuecke.get("bein-rechts")!.mitte;
    for (let i = 0; i < 3; i++) {
      fireEvent.click(knopf("Beinknochen, links"));
      lege(mitte, falsch.x, falsch.y);
      expect(screen.getByRole("status").textContent).toContain("andere Bildseite");
      expect(document.activeElement).toBe(knopf("Beinknochen, links"));
    }
    expect(screen.getByRole("status").textContent).toContain("Platz ist jetzt umrandet");

    fireEvent.click(knopf("Beinknochen, links"));
    const richtig = p.stuecke.get("bein-links")!.mitte;
    lege(mitte, richtig.x, richtig.y);
    expect(screen.getByRole("status").textContent).toContain("✓ Beinknochen, links");
    expect(await knoepfe()).toHaveLength(13);
  });

  it("legt ein gezogenes Teil ab; ein kurzer Ruck ist nur ein Tipp", async () => {
    vi.stubGlobal("PointerEvent", class extends MouseEvent {});
    const p = await laden("hand");
    zeige();
    fireEvent.click(screen.getByRole("button", { name: "Hand" }));
    await haufen();
    vi.spyOn(screen.getByTestId("brett"), "getBoundingClientRect")
      .mockReturnValue({ left: 0, top: 0, width: p.brett.breite, height: p.brett.hoehe } as DOMRect);
    const { x, y } = p.stuecke.get("finger-3")!.mitte;
    const ziehe = (bis: { clientX: number; clientY: number }) => {
      const k = knopf("Mittelfinger");
      fireEvent.pointerDown(k, { clientX: 500, clientY: 500 });
      fireEvent.pointerMove(k, bis);
      fireEvent.pointerUp(k, bis);
      fireEvent.click(k, { detail: 1 });
    };
    ziehe({ clientX: 503, clientY: 500 });
    expect(knopf("✓ Mittelfinger").getAttribute("aria-pressed")).toBe("true");
    const k = knopf("✓ Mittelfinger");
    fireEvent.pointerDown(k, { clientX: 500, clientY: 500 });
    fireEvent.pointerMove(k, { clientX: x, clientY: y });
    fireEvent.pointerUp(k, { clientX: x, clientY: y });
    expect(screen.getByRole("status").textContent).toMatch(/^✓ Mittelfinger\./);
    expect(await knoepfe()).toHaveLength(17);
    vi.unstubAllGlobals();
  });

  it("meldet einen fertigen Bausatz genau einmal und bietet den nächsten an", async () => {
    const p = await laden("schaedel");
    zeige();
    fireEvent.click(screen.getByRole("button", { name: "Schädel" }));
    fireEvent.click(screen.getByRole("button", { name: "Schwer" }));
    expect(await knoepfe()).toHaveLength(8);
    const mitte = { x: p.brett.breite / 2, y: p.brett.hoehe / 2 };
    for (const s of p.stuecke.values()) {
      if (s.id === "os-sphenoidale") continue;
      fireEvent.click(knopf(stueckName(s.id, "alltag").name));
      lege(mitte, s.mitte.x, s.mitte.y);
    }
    expect(melden.geloest.mock.calls).toEqual([["puzzle", true, "Schädel, schwer: 8 von 8 Teilen beim ersten Versuch"]]);
    expect(screen.getByRole("region", { name: "Ergebnis" }).textContent).toContain("von selbst dazugekommen");
    expect(screen.queryByRole("button", { name: "Nächster Bausatz" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Noch einmal" }));
    expect(await knoepfe()).toHaveLength(8);
  });
});
