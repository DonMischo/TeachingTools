/** Ähnlichkeit meldet geprüfte Übungen (Stand + Verlauf) an die Sitzung. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import Aehnlichkeit from "@/components/aehnlichkeit/Aehnlichkeit";
import { aehnlichkeitAnsicht } from "@/lib/aehnlichkeit/sitzung";

const melden = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: melden }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "TEST1", token: null }) }));
vi.mock("@/lib/aehnlichkeit", async orig => ({
  ...(await orig<typeof import("@/lib/aehnlichkeit")>()),
  aufgabe: () => ({ frage: "Strecke 2 cm wird 6 cm. k = ?", loesung: 3, einheit: "", weg: [] }),
}));
const letzter = () => melden.mock.calls.filter(c => c[1]).at(-1)!;

afterEach(() => { vi.useRealTimers(); localStorage.clear(); melden.mockClear(); });

describe("Ähnlichkeit in der Sitzung", () => {
  it("meldet eine falsche und eine richtige Antwort", () => {
    vi.useFakeTimers();
    render(<Aehnlichkeit />);
    fireEvent.click(screen.getByRole("button", { name: /Üben/ }));
    const feld = screen.getByLabelText("Antwort");
    fireEvent.change(feld, { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Prüfen" }));
    fireEvent.change(feld, { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "Prüfen" }));
    act(() => { vi.advanceTimersByTime(1600); });
    const [, daten, aktuell] = letzter();
    expect(aktuell).toBe("✍️ Üben");
    expect(daten.aufgaben.faktor).toEqual({ richtig: 1, versuche: 2 });
    expect(daten.log.slice(-2)).toMatchObject([{ text: "Streckfaktor: 2", ok: false }, { text: "Streckfaktor: 3", ok: true }]);
    expect(aehnlichkeitAnsicht().geschafft!(daten, "faktor")).toBe(true);
  });
});
