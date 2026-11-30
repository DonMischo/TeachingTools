/** LGS meldet geprüfte Systeme (Stand + Verlauf) an die Sitzung. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import Lgs from "@/components/lgs/Lgs";
import { lgsAnsicht } from "@/lib/lgs/sitzung";

const melden = vi.hoisted(() => vi.fn());
const gewuerfelt = vi.hoisted(() => ({ x: 0, y: 0 }));
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: melden }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "TEST1", token: null }) }));
vi.mock("@/lib/lgs", async orig => {
  const echt = await orig<typeof import("@/lib/lgs")>();
  return {
    ...echt,
    wuerfleSystem: (...a: Parameters<typeof echt.wuerfleSystem>) => { const s = echt.wuerfleSystem(...a); gewuerfelt.x = s.x; gewuerfelt.y = s.y; return s; },
  };
});
const letzter = () => melden.mock.calls.filter(c => c[1]).at(-1)!;

afterEach(() => { vi.useRealTimers(); localStorage.clear(); melden.mockClear(); });

describe("LGS in der Sitzung", () => {
  it("meldet ein gelöstes System", () => {
    vi.useFakeTimers();
    render(<Lgs />);
    fireEvent.click(screen.getByRole("button", { name: /✍️ Üben/ }));
    fireEvent.click(screen.getByRole("button", { name: "1" })); // Stufe 1 neu würfeln
    fireEvent.change(screen.getByLabelText("x"), { target: { value: String(gewuerfelt.x) } });
    fireEvent.change(screen.getByLabelText("y"), { target: { value: String(gewuerfelt.y) } });
    fireEvent.click(screen.getByRole("button", { name: "Prüfen" }));
    act(() => { vi.advanceTimersByTime(1600); });
    const [, daten, aktuell] = letzter();
    expect(aktuell).toBe("✍️ Üben");
    expect(daten.aufgaben["rechnen-1"]).toEqual({ richtig: 1, versuche: 1 });
    expect(daten.log.at(-1)).toMatchObject({ text: `System lösen (Stufe 1): x = ${gewuerfelt.x}, y = ${gewuerfelt.y}`, ok: true });
    expect(lgsAnsicht().geschafft!(daten, "rechnen-1")).toBe(true);
  });
});
