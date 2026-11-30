/** Prozent: geprüfte Übungsaufgaben werden an die Sitzung gemeldet (Stand + Verlauf). */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Prozent from "@/components/prozent/Prozent";
import { prozentAnsicht } from "@/lib/prozent/sitzung";

const melden = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: melden }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "TEST1", token: null }) }));
vi.mock("@/lib/prozent", async orig => ({
  ...(await orig<typeof import("@/lib/prozent")>()),
  erzeugeAufgabe: () => ({ art: "prozentwert", text: "Wie viel sind 20 % von 50 €?", loesung: 10, einheit: "€", weg: [], toleranz: 0.01 }),
}));
const letzter = () => melden.mock.calls.filter(c => c[1]).at(-1)!;

afterEach(() => { localStorage.clear(); melden.mockClear(); });

describe("Prozent in der Sitzung", () => {
  it("meldet eine richtig gelöste Übungsaufgabe mit Verlaufseintrag", () => {
    render(<Prozent />);
    fireEvent.click(screen.getByRole("button", { name: /Üben/ }));
    fireEvent.change(screen.getByLabelText("Deine Antwort"), { target: { value: "10" } });
    fireEvent.click(screen.getByRole("button", { name: "Prüfen" }));
    const [, daten, aktuell] = letzter();
    expect(daten.aufgaben.prozentwert).toEqual({ richtig: 1, versuche: 1 });
    expect(daten.log.at(-1)).toMatchObject({ text: "Wie viel sind 20 % von 50 €? → 10 ✓", ok: true });
    expect(aktuell).toBe("✍️ Üben");
    expect(prozentAnsicht().geschafft!(daten, "prozentwert")).toBe(true);
  });
});
