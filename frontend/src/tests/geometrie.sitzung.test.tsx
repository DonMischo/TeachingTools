/** Geometrie meldet gemessene Winkel (Stand + Verlauf) an die Sitzung. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import Geometrie from "@/components/grundbegriffe/Geometrie";
import { geometrieAnsicht } from "@/lib/geometrie/sitzung";

const melden = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: melden }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "TEST1", token: null }) }));
const letzter = () => melden.mock.calls.filter(c => c[1]).at(-1)!;

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); localStorage.clear(); melden.mockClear(); });

describe("Geometrie in der Sitzung", () => {
  it("meldet einen gemessenen Winkel", () => {
    vi.useFakeTimers();
    render(<Geometrie />);
    vi.spyOn(Math, "random").mockReturnValue(0); // gewürfelt: 10°
    fireEvent.click(screen.getByRole("button", { name: /Messen/ }));
    vi.mocked(Math.random).mockRestore();
    fireEvent.change(screen.getByLabelText("gemessener Winkel"), { target: { value: "10" } });
    fireEvent.click(screen.getByRole("button", { name: /Prüfen/ }));
    act(() => { vi.advanceTimersByTime(1600); });
    const [, daten, aktuell] = letzter();
    expect(aktuell).toBe("📐 Winkel");
    expect(daten.aufgaben["winkel-messen"]).toEqual({ richtig: 1, versuche: 1 });
    expect(daten.log.at(-1)).toMatchObject({ text: "Winkel messen: 10° eingegeben, 10° richtig", ok: true });
    const a = geometrieAnsicht();
    expect(a.geschafft!(daten, "winkel-messen")).toBe(true);
    expect(a.spalten[0].wert(daten)).toBe(1);
  });
});
