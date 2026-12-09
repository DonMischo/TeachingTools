/** Strahlensätze: Aufgaben mit Skizze und Rechenweg, die drei Blätter, Meldung an die Sitzung. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import katex from "katex";
import Strahlensaetze from "@/components/strahlensaetze/Strahlensaetze";
import { STRAHL_ARTEN, strahlAufgabe } from "@/lib/strahlensaetze/aufgaben";
import { strahlensaetzeAnsicht } from "@/lib/strahlensaetze/sitzung";

const melden = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: melden }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "TEST1", token: null }) }));

function zufall(seed: number) {
  return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
}

afterEach(() => { vi.useRealTimers(); localStorage.clear(); melden.mockClear(); });

describe("Aufgaben", () => {
  it("haben eine Skizze, deren Verhältnisse zur Lösung passen", () => {
    const r = zufall(3);
    for (const art of ["strahl1", "strahl2"] as const) for (let i = 0; i < 40; i++) {
      const x = strahlAufgabe(art, r);
      expect(Object.values(x.figur.werte).filter(w => !/\d/.test(w))).toHaveLength(1);
      // ZB' = |t| · ZB in der Skizze, wie in der Aufgabe
      if (x.frage.includes("ZB'?")) expect(x.loesung).toBeCloseTo(Math.abs(x.figur.t) * x.figur.zb, 9);
    }
  });
  it("Rechenweg: jede Formel lässt sich setzen, geteilt wird mit Bruch statt »:«", () => {
    const r = zufall(5);
    for (const a of STRAHL_ARTEN) for (let i = 0; i < 30; i++) {
      const x = strahlAufgabe(a.id, r);
      expect(x.loesung).toBeGreaterThan(0);
      for (const zeile of x.weg) {
        const teile = zeile.split("$");
        expect(teile.length % 2).toBe(1);
        teile.forEach((t, j) => {
          if (j % 2) expect(() => katex.renderToString(t, { throwOnError: true })).not.toThrow();
          expect(t).not.toMatch(/\d\s*:\s*\d/);
        });
      }
    }
  });
});

describe("Oberfläche", () => {
  it("Entdecken, Vorführen, Üben mit Skizze", () => {
    render(<Strahlensaetze />);
    expect(screen.getByRole("img", { name: "Strahlensatzfigur" })).toBeTruthy();
    expect(screen.getByText("✔ gleiche Verhältnisse")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /2\. Strahlensatz/ }));
    expect(screen.getAllByText("✔ gleiche Verhältnisse")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: /X-Figur/ }));
    expect(document.body.textContent).toContain("X-Figur: Z liegt zwischen");
    fireEvent.click(screen.getByRole("button", { name: /Vorführen/ }));
    for (let i = 0; i < 3; i++) fireEvent.click(screen.getByRole("button", { name: /Weiter/ }));
    expect(document.body.textContent).toContain("Rechenweg");
    fireEvent.click(screen.getByRole("button", { name: /Weiter/ }));
    expect(document.body.textContent).toContain("| · 1,5 m");
    for (let i = 0; i < 2; i++) fireEvent.click(screen.getByRole("button", { name: /Weiter/ }));
    expect(screen.getByText("Schritt 7 von 7")).toBeTruthy();
    expect(document.querySelectorAll(".katex .mfrac").length).toBeGreaterThan(0);
    expect(document.body.textContent).toMatch(/h=9\s*m/);
    fireEvent.click(screen.getByRole("button", { name: /Üben/ }));
    expect(screen.getByRole("img", { name: /Skizze/ })).toBeTruthy();
  });
  it("meldet geprüfte Übungen an die Sitzung", () => {
    vi.useFakeTimers();
    render(<Strahlensaetze vorgabe={{ reiter: "ueben" }} />);
    fireEvent.change(screen.getByLabelText("Antwort"), { target: { value: "-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Prüfen" }));
    act(() => { vi.advanceTimersByTime(1600); });
    const [, daten, aktuell] = melden.mock.calls.filter(c => c[1]).at(-1)!;
    expect(aktuell).toBe("✍️ Üben");
    expect(daten.aufgaben.strahl1).toEqual({ richtig: 0, versuche: 1 });
    expect(strahlensaetzeAnsicht().aufgaben!.map(a => a.id)).toEqual(["strahl1", "strahl2", "strahlsach"]);
  });
});
