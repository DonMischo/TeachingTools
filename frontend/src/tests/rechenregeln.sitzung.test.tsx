/** Rechenregeln melden geprüfte Ergebnisse an die Sitzung (Stand + Verlauf). */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Rechenregeln from "@/components/simulationen/Rechenregeln";
import { rechenregelnAnsicht } from "@/lib/rechenregeln/sitzung";

const melden = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: melden }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "TEST1", token: null }) }));
const letzter = () => melden.mock.calls.filter(c => c[1]).at(-1)!;

afterEach(() => { localStorage.clear(); melden.mockClear(); });

describe("Rechenregeln in der Sitzung", () => {
  it("meldet das richtige Ergebnis im Obstkorb mit Verlaufseintrag", () => {
    render(<Rechenregeln />);
    fireEvent.change(screen.getByLabelText("Dein Ergebnis"), { target: { value: "14" } });
    fireEvent.click(screen.getByRole("button", { name: "Prüfen" }));
    const [, daten, aktuell] = letzter();
    expect(daten.aufgaben.korb).toEqual({ richtig: 1, versuche: 1 });
    expect(daten.log.at(-1)).toMatchObject({ text: "Obstkorb: 2 + 3 · 4 = 14 ✓", ok: true });
    expect(aktuell).toBe("🍎 Obstkorb");
    expect(rechenregelnAnsicht().geschafft!(daten, "korb")).toBe(true);
  });
});
