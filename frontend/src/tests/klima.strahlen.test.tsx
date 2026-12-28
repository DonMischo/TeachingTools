/** »Klima«, Blatt Strahlen und Luft: Stoffe schalten, Teilchen zählen, erst vermuten, Fortschritt. */
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Strahlen from "@/components/klima/Strahlen";
import { FRAGEN } from "@/components/klima/strahlen/fragen";
import { neueWelt, schritt, sende } from "@/components/klima/strahlen/modell";
import { SimMelden, type Melden } from "@/hooks/useSimStand";
import { FORTSCHRITT, type Fortschritt } from "@/lib/klima/sitzung";
import { schicksal, STOFFE } from "@/lib/klima/strahlen";

let stand: Fortschritt = FORTSCHRITT;
function Blatt({ melden }: { melden: Melden }) {
  const [f, setF] = useState(FORTSCHRITT);
  return <SimMelden.Provider value={melden}><Strahlen fortschritt={f} aendere={neu => setF(alt => (stand = neu(alt)))} /></SimMelden.Provider>;
}
const spion = () => ({ geloest: vi.fn(), gespielt: vi.fn(), erkundet: vi.fn() });
const knopf = (name: string | RegExp) => screen.getByRole("button", { name });
const laufe = () => act(() => { for (let i = 0; i < 120; i++) window.hpKlima!.bild(100); });
const wert = (strahl: string, art: string) =>
  within(screen.getByRole("group", { name: `Ergebnis für ${strahl}` })).getByRole("status", { name: art }).textContent;

beforeEach(() => {
  stand = FORTSCHRITT;
  window.history.replaceState(null, "", "/?takt");
  vi.spyOn(Math, "random").mockReturnValue(0.5);
});
afterEach(() => { vi.restoreAllMocks(); window.history.replaceState(null, "", "/"); });

describe("Daten", () => {
  it("die richtigen Antworten folgen aus der Rechnung", () => {
    for (const f of FRAGEN) {
      const s = schicksal(f.strahlen[0], f.an);
      if (f.id === "himmel") expect(s.gestreut).toBeGreaterThan(schicksal("rot", f.an).gestreut);
      else if (f.id === "gas") expect(s.wer.h2o).toBeGreaterThan(0.9);
      else expect(s[f.richtig as "durch"], f.id).toBeGreaterThan(0.6);
    }
  });

  it("auf der Bühne sind nur die Moleküle der eingeschalteten Gase", () => {
    expect(new Set(neueWelt(["n2", "co2"]).molekuele.map(m => m.stoff))).toEqual(new Set(["n2", "co2"]));
    expect(neueWelt([]).molekuele).toHaveLength(0);
  });

  it("jedes Teilchen zählt genau einmal, auch wenn neu abgestrahlt wird", () => {
    vi.restoreAllMocks();
    for (const strahl of ["uvc", "blau", "ir6", "ir15"] as const) {
      const w = neueWelt(STOFFE.map(s => s.id));
      sende(w, strahl, 20);
      for (let i = 0; i < 100; i++) schritt(w, 0.2);
      const c = w.zaehler[strahl]!;
      expect(c.durch + c.gestreut + c.aufgenommen, strahl).toBe(20);
      expect(w.photonen).toHaveLength(0);
    }
  });
});

describe("Ausprobieren", () => {
  it("Stoffe schalten und 20 Teilchen zählen", () => {
    const m = spion();
    render(<Blatt melden={m} />);
    const co2 = knopf(/Kohlenstoffdioxid/);
    expect(co2).toHaveAttribute("aria-pressed", "false");
    expect(knopf(/Stickstoff und Sauerstoff/)).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(knopf("20 schicken"));
    laufe();
    expect(wert("blau", "durch")).toBe("20");
    expect(screen.getByText(/gerechnet 80 %/)).toBeInTheDocument();
    expect(m.erkundet).toHaveBeenCalledTimes(1);
    expect(m.erkundet).toHaveBeenCalledWith("blau durch Stickstoff und Sauerstoff", "strahlen");

    fireEvent.click(co2);
    expect(co2).toHaveAttribute("aria-pressed", "true");
    expect(wert("blau", "durch")).toBe("0");
    fireEvent.click(knopf("15 µm"));
    fireEvent.click(knopf("20 schicken"));
    laufe();
    expect(wert("15 µm", "aufgenommen")).toBe("20");

    fireEvent.click(knopf("Alles an"));
    expect(knopf(/Wolken/)).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(knopf("Nur N₂ und O₂"));
    expect(co2).toHaveAttribute("aria-pressed", "false");
  });
});

describe("Vermuten", () => {
  it("falsch, dann richtig: Meldung nur beim ersten Mal, Gelöstes gespeichert", () => {
    const m = spion();
    render(<Blatt melden={m} />);
    fireEvent.click(knopf("Vermuten"));
    expect(screen.getByText("0 von 6")).toBeInTheDocument();

    fireEvent.click(knopf("Es wird aufgenommen"));
    expect(m.geloest).not.toHaveBeenCalled();
    laufe();
    expect(m.geloest).toHaveBeenCalledWith("strahl", false, "Wärme und Luft: Es wird aufgenommen");
    expect(screen.getByText(/Noch nicht\. Versuch/)).toBeInTheDocument();
    expect(screen.queryByText(/keine Treibhausgase/)).not.toBeInTheDocument();
    expect(screen.queryByText(/gerechnet/)).not.toBeInTheDocument();

    fireEvent.click(knopf("Es kommt durch"));
    laufe();
    expect(screen.getByText("Richtig!")).toBeInTheDocument();
    expect(screen.getByText(/keine Treibhausgase/)).toBeInTheDocument();
    expect(screen.getByText("1 von 6")).toBeInTheDocument();
    expect(stand.geloest).toEqual(["strahl:luft"]);
    expect(m.geloest).toHaveBeenCalledTimes(1);
  });

  it("Blau gegen Rot schickt beide", () => {
    const m = spion();
    render(<Blatt melden={m} />);
    fireEvent.click(knopf("Vermuten"));
    fireEvent.click(knopf("Frage 4"));
    fireEvent.click(knopf("Blaues Licht"));
    laufe();
    expect(wert("blau", "durch")).toBe("20");
    expect(wert("rot", "durch")).toBe("20");
    expect(m.geloest).toHaveBeenCalledWith("strahl", true, "Blau oder Rot: Blaues Licht");
  });
});
