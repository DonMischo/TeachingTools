/** Vierecke meldet die eingezäunte Weide, geprüfte Übungen und das Flächen-Duell an die Sitzung. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import Vierecke from "@/components/simulationen/Vierecke";
import { viereckeAnsicht } from "@/lib/vierecke/sitzung";
import { gesucht } from "@/lib/bausteine/geometrie/aufgabe";

const melden = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: melden }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "TEST1", token: null }) }));
vi.mock("@/lib/vierecke-aufgaben", async orig => ({
  ...(await orig<typeof import("@/lib/vierecke-aufgaben")>()),
  erzeugeUebung: () => ({ art: "flaeche", titel: "Rechteck", text: "a = 3, b = 4", gesucht: [gesucht("A", "Fläche A", "cm²", 12)], hinweise: [], loesung: [] }),
}));
const letzter = () => melden.mock.calls.filter(c => c[1]).at(-1)!;

afterEach(() => { vi.useRealTimers(); localStorage.clear(); melden.mockClear(); });

describe("Vierecke in der Sitzung", () => {
  it("meldet Weide, Übung und Duell", () => {
    vi.useFakeTimers();
    const { container } = render(<Vierecke />);
    fireEvent.click(screen.getByRole("button", { name: /Umfang/ }));
    const weide = container.querySelector('[aria-label="Weide zum Einzäunen"]')!;
    weide.querySelectorAll('rect[fill="transparent"]').forEach(r => fireEvent.pointerDown(r));
    fireEvent.click(screen.getByRole("button", { name: /Übungen/ }));
    fireEvent.change(screen.getByLabelText("Fläche A"), { target: { value: "11" } });
    fireEvent.click(screen.getByRole("button", { name: /Prüfen/ }));
    fireEvent.click(screen.getByRole("button", { name: /Flächen-Duell/ }));
    fireEvent.click(screen.getByRole("button", { name: /Los geht/ }));
    act(() => { vi.advanceTimersByTime(61_000); });
    act(() => { vi.advanceTimersByTime(1600); });
    const [, daten, aktuell] = letzter();
    expect(aktuell).toBe("⚔️ Flächen-Duell");
    expect(daten.aufgaben.umfang).toEqual({ richtig: 1, versuche: 1 });
    expect(daten.aufgaben["uebungen-flaeche"]).toEqual({ richtig: 0, versuche: 1 });
    expect(daten.log).toContainEqual(expect.objectContaining({ text: "Rechteck", ok: false }));
    expect(daten.spiele.duell).toBe(0);
    const a = viereckeAnsicht();
    expect(a.geschafft!(daten, "umfang")).toBe(true);
    expect(a.geschafft!(daten, "uebungen-flaeche")).toBe(false);
  });
});
