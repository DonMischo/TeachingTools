/** Kreis meldet geprüfte Übungen (Stand + Verlauf) an die Sitzung. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import Kreis from "@/components/kreis/Kreis";
import { kreisAnsicht } from "@/lib/kreis/sitzung";
import { gesucht } from "@/lib/bausteine/geometrie/aufgabe";

const melden = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: melden }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "TEST1", token: null }) }));
vi.mock("@/lib/kreis-aufgaben", async orig => ({
  ...(await orig<typeof import("@/lib/kreis-aufgaben")>()),
  erzeugeUebung: () => ({ art: "umfang", titel: "Umfang eines Tellers", text: "r = 1", gesucht: [gesucht("u", "Umfang u", "cm", 10)], hinweise: [], loesung: [] }),
}));
const letzter = () => melden.mock.calls.filter(c => c[1]).at(-1)!;

afterEach(() => { vi.useRealTimers(); localStorage.clear(); melden.mockClear(); });

describe("Kreis in der Sitzung", () => {
  it("meldet eine falsch und dann richtig gelöste Übung", () => {
    vi.useFakeTimers();
    render(<Kreis />);
    fireEvent.click(screen.getByRole("button", { name: /Übungen/ }));
    const feld = screen.getByLabelText("Umfang u");
    fireEvent.change(feld, { target: { value: "7" } });
    fireEvent.click(screen.getByRole("button", { name: /Prüfen/ }));
    fireEvent.change(feld, { target: { value: "10" } });
    fireEvent.click(screen.getByRole("button", { name: /Prüfen/ }));
    act(() => { vi.advanceTimersByTime(1600); });
    const [, daten, aktuell] = letzter();
    expect(aktuell).toBe("✍️ Übungen");
    expect(daten.aufgaben["uebungen-umfang"]).toEqual({ richtig: 1, versuche: 2 });
    expect(daten.log.slice(-2)).toMatchObject([{ text: "Umfang eines Tellers", ok: false }, { text: "Umfang eines Tellers", ok: true }]);
    expect(daten.log.some((e: { text: string }) => e.text === "Geöffnet: ✍️ Übungen")).toBe(true);
    const a = kreisAnsicht();
    expect(a.geschafft!(daten, "uebungen-umfang")).toBe(true);
    expect(a.spalten[0].wert(daten)).toBe(1);
    expect(a.log!(daten).length).toBeGreaterThan(2);
  });
});
