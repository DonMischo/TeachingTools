/** Brüche melden geprüfte Übungsaufgaben an die Sitzung (Stand + Verlauf). */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Brueche from "@/components/brueche/Brueche";
import { bruecheAnsicht } from "@/lib/brueche/sitzung";

const melden = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: melden }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "TEST1", token: null }) }));
vi.mock("@/lib/brueche", async orig => ({
  ...(await orig<typeof import("@/lib/brueche")>()),
  rechenAufgabe: () => ({ a: { z: 1, n: 4 }, b: { z: 1, n: 4 } }),
}));
const letzter = () => melden.mock.calls.filter(c => c[1]).at(-1)!;

afterEach(() => { localStorage.clear(); melden.mockClear(); });

describe("Brüche in der Sitzung", () => {
  it("meldet eine gelöste Additionsaufgabe mit Verlaufseintrag", () => {
    render(<Brueche />);
    fireEvent.click(screen.getByRole("button", { name: /Rechnen/ }));
    fireEvent.change(screen.getByLabelText("Deine Antwort"), { target: { value: "1/2" } });
    fireEvent.click(screen.getByRole("button", { name: "Prüfen" }));
    const [, daten, aktuell] = letzter();
    expect(daten.aufgaben["rechnen+"]).toEqual({ richtig: 1, versuche: 1 });
    expect(daten.log.at(-1)).toMatchObject({ text: "1/4 + 1/4 = 1/2 ✓", ok: true });
    expect(aktuell).toBe("🧮 Rechnen");
    expect(bruecheAnsicht().geschafft!(daten, "rechnen+")).toBe(true);
  });
});
