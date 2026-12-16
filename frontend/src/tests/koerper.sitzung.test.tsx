/** Körper meldet geprüfte Übungen und gebaute Pläne an die Sitzung. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import Koerper from "@/components/koerper/Koerper";
import { koerperAnsicht } from "@/lib/koerper/sitzung";
import { gesucht } from "@/lib/bausteine/geometrie/aufgabe";

const melden = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: melden }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "TEST1", token: null }) }));
vi.mock("@/lib/koerper-aufgaben", async orig => {
  const echt = await orig<typeof import("@/lib/koerper-aufgaben")>();
  return {
    ...echt,
    erzeugeUebung: () => ({ art: echt.UEBUNG_ARTEN[0].id, titel: "Würfel", text: "a = 2 cm", gesucht: [gesucht("V", "Volumen V", "cm³", 8)], hinweise: [], loesung: [] }),
  };
});
const letzter = () => melden.mock.calls.filter(c => c[1]).at(-1)!;

afterEach(() => { vi.useRealTimers(); localStorage.clear(); melden.mockClear(); });

describe("Körper in der Sitzung", () => {
  it("meldet eine gelöste Übung", async () => {
    const { UEBUNG_ARTEN } = await import("@/lib/koerper-aufgaben");
    vi.useFakeTimers();
    render(<Koerper />);
    fireEvent.click(screen.getByRole("button", { name: /Übungen/ }));
    fireEvent.change(screen.getByLabelText("Volumen V"), { target: { value: "8" } });
    fireEvent.click(screen.getByRole("button", { name: /Prüfen/ }));
    act(() => { vi.advanceTimersByTime(1600); });
    const [, daten, aktuell] = letzter();
    const id = `uebungen-${UEBUNG_ARTEN[0].id}`;
    expect(aktuell).toBe("✍️ Übungen");
    expect(daten.aufgaben[id]).toEqual({ richtig: 1, versuche: 1 });
    expect(daten.log.at(-1)).toMatchObject({ text: "Würfel", ok: true });
    expect(koerperAnsicht().geschafft!(daten, id)).toBe(true);
  });
});
