/** Schriftlich: Aufgaben auf dem Karopapier werden mit Versuchen an die Sitzung gemeldet. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Schriftlich from "@/components/schriftlich/Schriftlich";
import { schriftlichAnsicht } from "@/lib/schriftlich/sitzung";

const melden = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: melden }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "TEST1", token: null }) }));
vi.mock("@/lib/schriftlich", async orig => ({
  ...(await orig<typeof import("@/lib/schriftlich")>()),
  aufgabe: () => ({ a: 12, b: 5 }),
}));
const letzter = () => melden.mock.calls.filter(c => c[1]).at(-1)!;

afterEach(() => { localStorage.clear(); melden.mockClear(); });

describe("Schriftlich in der Sitzung", () => {
  it("meldet erst den falschen, dann den richtigen Versuch", () => {
    render(<Schriftlich />);
    fireEvent.click(screen.getByRole("button", { name: /Üben/ }));
    fireEvent.click(screen.getByRole("button", { name: "Prüfen" }));
    const spalte = (f: HTMLElement) => Number(f.getAttribute("aria-label")!.replace(/\D/g, ""));
    const felder = (screen.getAllByLabelText(/^Ergebnis Spalte/) as HTMLInputElement[]).sort((x, y) => spalte(y) - spalte(x));
    ["7", "1"].forEach((z, i) => fireEvent.change(felder[i], { target: { value: z } }));
    fireEvent.click(screen.getByRole("button", { name: "Prüfen" }));
    const [, daten, aktuell] = letzter();
    expect(daten.aufgaben["ueben+"]).toEqual({ richtig: 1, versuche: 2 });
    expect(daten.log.map((e: { text: string }) => e.text)).toEqual(["12 + 5: ✗ noch falsch (Versuch 1)", "12 + 5: ✓ richtig (Versuch 2)"]);
    expect(aktuell).toBe("✍️ Üben");
    expect(schriftlichAnsicht().geschafft!(daten, "ueben+")).toBe(true);
  });

  it("protokolliert eingetragene Lösungen ohne Punkte", () => {
    render(<Schriftlich />);
    fireEvent.click(screen.getByRole("button", { name: /Üben/ }));
    fireEvent.click(screen.getByRole("button", { name: "Lösung eintragen" }));
    fireEvent.click(screen.getByRole("button", { name: "Prüfen" }));
    const [, daten] = letzter();
    expect(daten.aufgaben).toEqual({});
    expect(daten.log.at(-1).text).toBe("12 + 5: Lösung eingetragen (nicht selbst gerechnet)");
  });
});
