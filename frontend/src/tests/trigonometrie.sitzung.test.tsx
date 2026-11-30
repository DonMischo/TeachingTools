/** Trigonometrie meldet geprüfte Dreiecks-Aufgaben und »Welle treffen« an die Sitzung. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import Trigonometrie from "@/components/trigonometrie/Trigonometrie";
import { trigonometrieAnsicht } from "@/lib/trigonometrie/sitzung";

const melden = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: melden }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "TEST1", token: null }) }));
const letzter = () => melden.mock.calls.filter(c => c[1]).at(-1)!;

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); localStorage.clear(); melden.mockClear(); });

describe("Trigonometrie in der Sitzung", () => {
  it("meldet eine leer geprüfte Aufgabe als falsch und eine Welle mit Punkten", () => {
    vi.useFakeTimers();
    render(<Trigonometrie />);
    const zufall = vi.spyOn(Math, "random").mockReturnValue(0); // erste Art: rechtwinklig
    fireEvent.click(screen.getByRole("button", { name: /Aufgaben/ }));
    zufall.mockRestore();
    fireEvent.click(screen.getByRole("button", { name: /Prüfen/ }));
    fireEvent.click(screen.getByRole("button", { name: /Funktionsgraphen/ }));
    fireEvent.click(screen.getByRole("button", { name: /Welle treffen/ }));
    fireEvent.click(screen.getByRole("button", { name: /Prüfen/ }));
    act(() => { vi.advanceTimersByTime(1600); });
    const [, daten, aktuell] = letzter();
    expect(aktuell).toBe("〰️ Funktionsgraphen");
    expect(daten.aufgaben["aufgabe-rechtwinklig"]).toEqual({ richtig: 0, versuche: 1 });
    expect(daten.log).toContainEqual(expect.objectContaining({ text: "Dreiecks-Aufgabe 📐 rechtwinklig", ok: false }));
    expect(typeof daten.spiele.welle).toBe("number");
    expect(daten.log.at(-1).text).toMatch(/^Welle treffen \(sin\): \d+ von 100 Punkten$/);
    const a = trigonometrieAnsicht();
    expect(a.geschafft!(daten, "aufgabe-rechtwinklig")).toBe(false);
    expect(a.spalten.find(s => s.id === "versuche")!.wert(daten)).toBe(1);
  });
});
