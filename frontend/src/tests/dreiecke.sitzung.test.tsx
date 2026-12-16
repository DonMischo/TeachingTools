/** Dreiecke meldet geprüfte Übungen und die Dreiecks-Blitz-Runde an die Sitzung. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import Dreiecke from "@/components/dreiecke/Dreiecke";
import { dreieckeAnsicht } from "@/lib/dreiecke/sitzung";
import { gesucht } from "@/lib/bausteine/geometrie/aufgabe";

const melden = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: melden }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "TEST1", token: null }) }));
vi.mock("@/lib/dreiecke-aufgaben", async orig => ({
  ...(await orig<typeof import("@/lib/dreiecke-aufgaben")>()),
  erzeugeUebung: () => ({ art: "winkelsumme", titel: "Dritter Winkel", text: "α = 50°, β = 60°", gesucht: [gesucht("g", "Winkel γ", "°", 70)], hinweise: [], loesung: [] }),
}));
const letzter = () => melden.mock.calls.filter(c => c[1]).at(-1)!;

afterEach(() => { vi.useRealTimers(); localStorage.clear(); melden.mockClear(); });

describe("Dreiecke in der Sitzung", () => {
  it("meldet eine gelöste Übung und das Ende des Dreiecks-Blitzes", () => {
    vi.useFakeTimers();
    render(<Dreiecke />);
    fireEvent.click(screen.getByRole("button", { name: /Übungen/ }));
    fireEvent.change(screen.getByLabelText("Winkel γ"), { target: { value: "70" } });
    fireEvent.click(screen.getByRole("button", { name: /Prüfen/ }));
    fireEvent.click(screen.getByRole("button", { name: /Dreiecks-Blitz/ }));
    fireEvent.click(screen.getByRole("button", { name: /Los geht/ }));
    act(() => { vi.advanceTimersByTime(61_000); });
    act(() => { vi.advanceTimersByTime(1600); });
    const [, daten, aktuell] = letzter();
    expect(aktuell).toBe("⚡ Dreiecks-Blitz");
    expect(daten.aufgaben["uebungen-winkelsumme"]).toEqual({ richtig: 1, versuche: 1 });
    expect(daten.log).toContainEqual(expect.objectContaining({ text: "Dritter Winkel", ok: true }));
    expect(daten.spiele.blitz).toBe(0);
    expect(daten.log.at(-1).text).toBe("Dreiecks-Blitz: 0 Punkte");
    const a = dreieckeAnsicht();
    expect(a.geschafft!(daten, "uebungen-winkelsumme")).toBe(true);
    expect(a.rang!.wert(daten)).toBe(0);
  });
});
