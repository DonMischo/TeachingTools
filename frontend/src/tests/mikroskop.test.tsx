import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import Mikroskop from "@/components/mikroskop/Mikroskop";
import { mountBaumleben } from "@/lib/baum";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));

// jsdom zeichnet nicht: ohne Canvas läuft nur Zustand und Oberfläche
beforeAll(() => { vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => null); });
afterEach(() => localStorage.clear());

describe("mikroskop", () => {
  it("zeigt Regler, Stationen und die Teile der gewählten Station", async () => {
    render(<Mikroskop />);
    await waitFor(() => screen.getByRole("slider", { name: "Zoom" }), { timeout: 10_000 });
    for (const name of ["Licht", "CO₂", "Temperatur"]) expect(screen.getByRole("slider", { name })).toBeInTheDocument();
    for (const name of ["Baum", "Zweig", "Blatt", "Gewebe", "Zelle", "Chloroplast"]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
    expect(screen.queryByRole("button", { name: "Palisadengewebe" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Gewebe" }));
    fireEvent.click(screen.getByRole("button", { name: "Palisadengewebe" }));
    expect(screen.getByText(/Hauptort der Fotosynthese/)).toBeInTheDocument();
  });
});

describe("Baumleben: Fotosynthese", () => {
  it("beginnt mit »Ins Blatt«, die anderen Blätter zeichnen weiter", () => {
    localStorage.setItem("baumleben:tab", JSON.stringify("foto"));
    const wurzel = document.body.appendChild(document.createElement("div"));
    wurzel.className = "baumleben";
    const aus = mountBaumleben(wurzel);
    const reiter = () => [...wurzel.querySelectorAll<HTMLButtonElement>("#view-foto .subtabs button")];
    expect(reiter()[0].textContent).toBe("🔬 Ins Blatt");
    expect(reiter()[0].getAttribute("aria-selected")).toBe("true");
    expect(wurzel.querySelectorAll(".mk")).toHaveLength(1);
    // die Verweise unter dem Bild wechseln den Reiter und räumen das Mikroskop weg
    fireEvent.click(wurzel.querySelector<HTMLButtonElement>('[data-blatt="Lichtreaktion"]')!);
    expect(reiter().find(b => b.textContent === "Lichtreaktion")!.getAttribute("aria-selected")).toBe("true");
    expect(wurzel.querySelector(".mk")).toBeNull();
    for (const [name, da] of [["Überblick", "#ph-part"], ["Pigmente und Licht", "#pg-svg"], ["Calvin-Zyklus", "#cv-svg"], ["Quiz", ".quiz-q"]]) {
      fireEvent.click(reiter().find(b => b.textContent === name)!);
      expect(wurzel.querySelector(da), name).not.toBeNull();
    }
    fireEvent.click(reiter()[0]);
    expect(wurzel.querySelectorAll(".mk")).toHaveLength(1);
    aus();
    expect(document.querySelector(".mk")).toBeNull();
    wurzel.remove();
  });
});
