/** Zahlenbereiche melden geprüfte Detektiv-Zahlen an die Sitzung (Stand + Verlauf). */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import Zahlenbereiche from "@/components/zahlenbereiche/Zahlenbereiche";
import { zahlenbereicheAnsicht } from "@/lib/zahlenbereiche/sitzung";

const melden = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: melden }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "TEST1", token: null }) }));
vi.mock("@/lib/zahlenbereiche", async orig => ({
  ...(await orig<typeof import("@/lib/zahlenbereiche")>()),
  wuerfleZahl: () => ({ art: "ganz", n: 7 }),
}));
const letzter = () => melden.mock.calls.filter(c => c[1]).at(-1)!;

afterEach(() => { localStorage.clear(); melden.mockClear(); });

describe("Zahlenbereiche in der Sitzung", () => {
  it("meldet eine richtig eingeordnete Zahl im Zahlen-Detektiv", () => {
    render(<Zahlenbereiche />);
    fireEvent.click(screen.getByRole("button", { name: /Spiele/ }));
    fireEvent.click(screen.getByRole("button", { name: "▶ Los" }));
    const gruppe = within(screen.getByRole("group", { name: "Zahlenbereiche wählen" }));
    for (const z of ["ℕ", "ℤ", "ℚ", "ℝ"]) fireEvent.click(gruppe.getByRole("button", { name: z }));
    fireEvent.click(screen.getByRole("button", { name: "Prüfen" }));
    const [, daten, aktuell] = letzter();
    expect(daten.aufgaben.bereiche).toEqual({ richtig: 1, versuche: 1 });
    expect(daten.log.at(-1)).toMatchObject({ text: "Detektiv: 7 → ℕ, ℤ, ℚ, ℝ ✓", ok: true });
    expect(aktuell).toBe("🎮 Spiele");
    const a = zahlenbereicheAnsicht();
    expect(a.geschafft!(daten, "bereiche")).toBe(true);
    expect(a.log!(daten)).toHaveLength(1);
  });
});
