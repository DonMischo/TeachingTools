// Reiter »Gradnetz«: Bedienung mit nachgestellter Szene (jsdom hat kein WebGL)
import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { GradnetzStand, Ort } from "@/lib/karten/gradnetz";

const { setze, blicke, meld } = vi.hoisted(() => ({ setze: vi.fn(), blicke: vi.fn(), meld: { an: null as null | { onKlick: (o: { breite: number; laenge: number }) => void } } }));
vi.mock("@/components/karten/gradnetzSzene", () => ({
  GradnetzSzene: class {
    constructor(_f: unknown, _s: unknown, m: NonNullable<typeof meld.an>) { meld.an = m; }
    setze = setze; blicke = blicke; drehen() {} tagAblaufen() {} klimaBei() { return null; } entsorge() {}
  },
}));
import Gradnetz from "@/components/karten/Gradnetz";

const letzter = () => setze.mock.calls.at(-1) as [GradnetzStand, Ort[]];

describe("Gradnetz-Reiter", () => {
  it("ein Schritt stellt Linien, Färbung und Blick ein", () => {
    render(<Gradnetz />);
    fireEvent.click(screen.getByRole("button", { name: /Schritt 5/ }));
    expect(letzter()[0].faerbung).toBe("klima");
    expect(letzter()[0].linien).toHaveLength(5);
    expect(blicke).toHaveBeenCalled();
  });
  it("der Regler schaltet die eigene Linie ein", () => {
    render(<Gradnetz />);
    fireEvent.change(screen.getByLabelText("Eigene Länge"), { target: { value: "-112" } });
    expect(letzter()[0]).toMatchObject({ eigeneLaenge: -112, eigeneLaengeAn: true });
    expect(screen.getByText("112° W")).toBeTruthy();
  });
  it("Tippen setzt einen Punkt, nochmal Tippen entfernt ihn, auch über die Datumsgrenze", () => {
    render(<Gradnetz />);
    act(() => meld.an!.onKlick({ breite: 0, laenge: 179.5 }));
    expect(letzter()[1]).toHaveLength(1);
    act(() => meld.an!.onKlick({ breite: 0, laenge: -179.5 }));
    expect(letzter()[1]).toHaveLength(0);
  });
  it("Köppen-Geiger: Hauptzonen, dann alle Typen, mit Quelle", () => {
    render(<Gradnetz />);
    fireEvent.click(screen.getByRole("button", { name: "Köppen-Geiger" }));
    expect(letzter()[0]).toMatchObject({ faerbung: "koeppen", klimaStufe: "haupt" });
    expect(screen.getByText("B – Trockenklima")).toBeTruthy();
    expect(screen.getByText(/Beck et al/)).toBeTruthy();
    fireEvent.click(screen.getByText("30 Klimatypen"));
    expect(letzter()[0].klimaStufe).toBe("typen");
    expect(screen.getByText(/^Cfb/)).toBeTruthy();
  });
  it("Datum und Uhrzeit erscheinen nur bei Tag / Nacht", () => {
    render(<Gradnetz />);
    expect(screen.queryByLabelText("Uhrzeit bei uns")).toBeNull();
    fireEvent.click(screen.getByText("Tag / Nacht"));
    expect(screen.getByLabelText("Uhrzeit bei uns")).toBeTruthy();
  });
});
