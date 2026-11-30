/** Quadratische Funktionen meldet geprüfte Übungen (Stand + Verlauf) an die Sitzung. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import Quadratisch from "@/components/quadratisch/Quadratisch";
import { quadratischAnsicht } from "@/lib/quadratisch/sitzung";

const melden = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: melden }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "TEST1", token: null }) }));
vi.mock("@/lib/quadratisch", async orig => ({
  ...(await orig<typeof import("@/lib/quadratisch")>()),
  erzeugeUebung: () => ({ art: "ablesen", frage: "y = (x − 2)² + 1: Scheitel?", felder: [{ key: "xs", label: "x-Wert von S", art: "zahl", wert: 2, tol: 0.01 }], tipps: [], weg: [] }),
}));
const letzter = () => melden.mock.calls.filter(c => c[1]).at(-1)!;

afterEach(() => { vi.useRealTimers(); localStorage.clear(); melden.mockClear(); });

describe("Quadratische Funktionen in der Sitzung", () => {
  it("meldet eine falsche und eine richtige Antwort", () => {
    vi.useFakeTimers();
    render(<Quadratisch />);
    fireEvent.click(screen.getByRole("button", { name: /✍️ Üben/ }));
    const feld = screen.getByLabelText("x-Wert von S");
    fireEvent.change(feld, { target: { value: "-2" } });
    fireEvent.click(screen.getByRole("button", { name: /Prüfen/ }));
    fireEvent.change(feld, { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: /Prüfen/ }));
    act(() => { vi.advanceTimersByTime(1600); });
    const [, daten, aktuell] = letzter();
    expect(aktuell).toBe("✍️ Üben");
    expect(daten.aufgaben["ueben-ablesen"]).toEqual({ richtig: 1, versuche: 2 });
    expect(daten.log.slice(-2)).toMatchObject([{ text: "Üben 📍 S ablesen", ok: false }, { text: "Üben 📍 S ablesen", ok: true }]);
    expect(quadratischAnsicht().geschafft!(daten, "ueben-ablesen")).toBe(true);
  });
});
