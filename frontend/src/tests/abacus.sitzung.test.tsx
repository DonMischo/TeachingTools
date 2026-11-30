/** Abakus meldet gelegte Zahlen an die Sitzung (Stand + Verlauf). */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import Abakus from "@/components/simulationen/Abakus";
import { abakusAnsicht } from "@/lib/abacus/sitzung";

const melden = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: melden }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "TEST1", token: null }) }));
const letzter = () => melden.mock.calls.filter(c => c[1]).at(-1)!;

afterEach(() => { vi.useRealTimers(); localStorage.clear(); melden.mockClear(); });

describe("Abakus in der Sitzung", () => {
  it("meldet eine gelegte Zahl mit Verlaufseintrag", () => {
    vi.useFakeTimers();
    render(<Abakus />);
    fireEvent.click(screen.getByLabelText("Reihe 10, Kugel 3"));
    act(() => { vi.advanceTimersByTime(1600); });
    const [zugang, daten, aktuell] = letzter();
    expect(zugang).toEqual({ code: "TEST1", token: null });
    expect(daten.zaehler.gelegt).toBe(1);
    expect(daten.log.at(-1).text).toBe("Alle gleich: 3 gelegt");
    expect(aktuell).toBe("Alle gleich: 3");
    const a = abakusAnsicht();
    expect(a.log!(daten)).toHaveLength(1);
    expect(a.spalten[0].wert(daten)).toBe(1);
  });
});
