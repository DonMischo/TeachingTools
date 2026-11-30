/** Daten und Stochastik meldet geprüfte Übungen (Stand + Verlauf) an die Sitzung. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import Stochastik from "@/components/stochastik/Stochastik";
import { stochastikAnsicht } from "@/lib/stochastik/sitzung";

const melden = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: melden }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "TEST1", token: null }) }));
vi.mock("@/lib/stochastik/aufgaben", async orig => ({
  ...(await orig<typeof import("@/lib/stochastik/aufgaben")>()),
  erzeuge: () => ({ lektion: "kenngroessen", frage: "Median von 1, 3, 8?", felder: [{ key: "m", label: "Median", art: "zahl", wert: 3, tol: 0.01 }], tipps: [], weg: [] }),
}));
const letzter = () => melden.mock.calls.filter(c => c[1]).at(-1)!;

afterEach(() => { vi.useRealTimers(); localStorage.clear(); melden.mockClear(); });

describe("Stochastik in der Sitzung", () => {
  it("meldet eine gelöste Übung", () => {
    vi.useFakeTimers();
    render(<Stochastik />);
    fireEvent.click(screen.getByRole("button", { name: /✍️ Üben/ }));
    fireEvent.change(screen.getByLabelText("Median"), { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: /Prüfen/ }));
    act(() => { vi.advanceTimersByTime(1600); });
    const [, daten, aktuell] = letzter();
    expect(aktuell).toBe("✍️ Üben");
    expect(daten.aufgaben["ueben-kenngroessen"]).toEqual({ richtig: 1, versuche: 1 });
    expect(daten.log.at(-1)).toMatchObject({ text: "Übung Kenngrößen", ok: true });
    expect(stochastikAnsicht().geschafft!(daten, "ueben-kenngroessen")).toBe(true);
  });
});
