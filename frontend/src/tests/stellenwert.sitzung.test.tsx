/** Stellenwerttafeln melden geprüfte Übungsaufgaben an die Sitzung (Stand + Verlauf). */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Stellenwert from "@/components/stellenwert/Stellenwert";
import { stellenwertAnsicht } from "@/lib/stellenwert/sitzung";

const melden = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: melden }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "TEST1", token: null }) }));
vi.mock("@/lib/stellenwert", async orig => ({
  ...(await orig<typeof import("@/lib/stellenwert")>()),
  erzeugeAufgabe: () => ({ art: "binZuDez", frage: "101₂ = ?₁₀", basis: 10, loesung: 5, weg: [] }),
}));
const letzter = () => melden.mock.calls.filter(c => c[1]).at(-1)!;

afterEach(() => { localStorage.clear(); melden.mockClear(); });

describe("Stellenwerttafeln in der Sitzung", () => {
  it("meldet eine richtig gelöste Übungsaufgabe mit Verlaufseintrag", () => {
    render(<Stellenwert />);
    fireEvent.click(screen.getByRole("button", { name: /Üben/ }));
    fireEvent.change(screen.getByLabelText("Deine Antwort"), { target: { value: "5" } });
    fireEvent.click(screen.getByRole("button", { name: "Prüfen" }));
    const [, daten, aktuell] = letzter();
    expect(daten.aufgaben.binZuDez).toEqual({ richtig: 1, versuche: 1 });
    expect(daten.log.at(-1)).toMatchObject({ text: "101₂ = ?₁₀ → 5 ✓", ok: true });
    expect(aktuell).toBe("✍️ Üben");
    const a = stellenwertAnsicht();
    expect(a.geschafft!(daten, "binZuDez")).toBe(true);
    expect(a.log!(daten)).toHaveLength(1);
  });
});
