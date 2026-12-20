/**
 * Teilesätze je Klasse als Oberfläche: Schüler·innen sehen nur das Freigegebene,
 * die Lehrkraft legt es im Panel fest.
 */
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import Baukasten from "@/components/physik/baukasten/Baukasten";
import { KlassePanel } from "@/components/physik/baukasten/KlassePanel";
import { FREI, vorgabeAus, type Vorgabe } from "@/lib/physik/klasse";

vi.mock("@/components/physik/baukasten/buehne", async original => ({
  ...(await original<typeof import("@/components/physik/baukasten/buehne")>()),
  Buehne: { erzeuge: async () => null },
}));
beforeAll(() => {
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
});
beforeEach(() => localStorage.clear());

describe("Baukasten mit Freigabe", () => {
  it("bietet nur die freigegebenen Teile, Baupläne und Aufgaben an", () => {
    const v = vorgabeAus({ teile: ["batterie", "lampe", "schalter"], aufgaben: ["licht-an"] });
    render(<Baukasten speicherSchluessel="klasse1" vorgabe={v} />);
    expect(screen.getByLabelText("Batterie hinstellen")).toBeTruthy();
    expect(screen.queryByLabelText("Magnet hinstellen")).toBeNull();
    expect(screen.queryByLabelText("Brett hinstellen")).toBeNull();
    expect(screen.getByLabelText("Stromkreis einfügen")).toBeTruthy();
    expect(screen.queryByLabelText("Kettenreaktion einfügen")).toBeNull();
    fireEvent.click(screen.getByText(/Aufgaben/, { selector: "button" }));
    expect(screen.getByText(/Licht an/)).toBeTruthy();
    expect(screen.queryByText(/Läute die Glocke/)).toBeNull();
  });

  it("ohne Freigabe ist alles da", () => {
    render(<Baukasten speicherSchluessel="klasse2" />);
    expect(screen.getByLabelText("Magnet hinstellen")).toBeTruthy();
    expect(screen.getByLabelText("Kettenreaktion einfügen")).toBeTruthy();
  });

  it("zeigt der Lehrkraft das Feld »Klasse« und alles zur Auswahl", () => {
    render(<Baukasten speicherSchluessel="klasse3" klasse={{ vorgabe: FREI, festlegen: async () => {} }} />);
    expect(screen.getByLabelText("Magnet hinstellen")).toBeTruthy();
    fireEvent.click(screen.getByText(/Klasse/, { selector: "button" }));
    expect(screen.getByLabelText("Für die Klasse schließen")).toBeTruthy();
  });
});

describe("KlassePanel", () => {
  it("legt die Auswahl fest — nur Abgehaktes, in der Reihenfolge der Palette", async () => {
    const festlegen = vi.fn(async (_v: Vorgabe) => {});
    render(<KlassePanel vorgabe={FREI} festlegen={festlegen} onZu={() => {}} />);
    // Alles ist angehakt; ein Kapitel setzt die Auswahl neu.
    fireEvent.change(screen.getByLabelText("Teile und Aufgaben eines Kapitels übernehmen"), { target: { value: "induktion" } });
    fireEvent.click(screen.getByText("Für die Klasse festlegen"));
    await waitFor(() => expect(festlegen).toHaveBeenCalled());
    const v = festlegen.mock.calls[0][0];
    expect(v.teile).toContain("magnet");
    expect(v.teile).toContain("spule");
    expect(v.teile).not.toContain("kugel");
    expect(v.aufgaben).toEqual(["strom-ohne-batterie", "trafo-lampe", "dynamo-lampe", "oszi-messen", "oszi-phase", "blindleistung-kompensieren", "kondensator-xc", "hochpass-sperrt", "tiefpass-45"]);
  });

  it("gibt mit einem Klick alles wieder frei", async () => {
    const festlegen = vi.fn(async () => {});
    render(<KlassePanel vorgabe={vorgabeAus({ teile: ["batterie"] })} festlegen={festlegen} onZu={() => {}} />);
    fireEvent.click(screen.getByText("Alles freigeben"));
    await waitFor(() => expect(festlegen).toHaveBeenCalledWith(FREI));
  });

  it("alles angehakt heißt: keine Beschränkung", async () => {
    const festlegen = vi.fn(async () => {});
    render(<KlassePanel vorgabe={FREI} festlegen={festlegen} onZu={() => {}} />);
    fireEvent.click(screen.getByText("Für die Klasse festlegen"));
    await waitFor(() => expect(festlegen).toHaveBeenCalledWith({ teile: null, aufgaben: null }));
  });
});
