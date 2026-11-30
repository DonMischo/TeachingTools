/** Funktionen meldet geschaffte Koordinaten-Lauf-Level (Stand + Verlauf) an die Sitzung. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import FunktionenWerkzeug from "@/components/simulationen/FunktionenWerkzeug";
import { funktionenAnsicht } from "@/lib/funktionen/sitzung";

const melden = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: melden }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "TEST1", token: null }) }));
const letzter = () => melden.mock.calls.filter(c => c[1]).at(-1)!;
const druecke = (el: Element, key: string, n = 1) => { for (let i = 0; i < n; i++) fireEvent.keyDown(el, { key }); };

afterEach(() => { vi.useRealTimers(); localStorage.clear(); melden.mockClear(); });

describe("Funktionen in der Sitzung", () => {
  it("meldet ein geschafftes Level mit Sternen", () => {
    render(<FunktionenWerkzeug speicherSchluessel="test_koord" />);
    fireEvent.click(screen.getByRole("tab", { name: /Koordinaten-Lauf/ }));
    fireEvent.click(screen.getByRole("button", { name: /Edelsteine sammeln/ }));
    fireEvent.click(screen.getByRole("button", { name: /Zum Level/ }));
    const f = screen.getByLabelText(/Spielfläche/);
    // A(3|2), B(6|4), C(1|5)
    druecke(f, "ArrowRight", 3); druecke(f, "ArrowUp", 2); druecke(f, " ");
    druecke(f, "ArrowRight", 3); druecke(f, "ArrowUp", 4); druecke(f, " ");
    druecke(f, "ArrowLeft", 5); druecke(f, "ArrowUp", 5); druecke(f, " ");
    vi.useFakeTimers();
    act(() => { vi.advanceTimersByTime(1600); });
    const [, daten, aktuell] = letzter();
    expect(aktuell).toBe("🏃 Koordinaten-Lauf");
    expect(daten.aufgaben["lauf-w1-edelsteine"]).toEqual({ richtig: 1, versuche: 1 });
    expect(daten.log.at(-1)).toMatchObject({ text: "Koordinaten-Lauf »Edelsteine sammeln«: 3 Sterne, 0 Fehler", ok: true });
    expect(funktionenAnsicht().geschafft!(daten, "lauf-w1-edelsteine")).toBe(true);
  });
});
