/** KI-Werkstatt meldet den zerlegten Satz an die Sitzung und schreibt ihn in den Verlauf. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const stand = vi.fn();
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: (...a: unknown[]) => stand(...a) }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "KI1", token: null }) }));

import KiWerkstatt from "@/components/ki/KiWerkstatt";
import { kiAnsicht } from "@/lib/ki/sitzung";

afterEach(() => { cleanup(); stand.mockClear(); localStorage.clear(); });
const letzte = () => stand.mock.calls.filter(c => c[1]).at(-1)!;

describe("KI-Werkstatt in der Sitzung", () => {
  it("meldet das Zerlegen als Aufgabe und loggt die Quote", () => {
    render(<KiWerkstatt />);
    fireEvent.click(screen.getByText("Los →"));
    fireEvent.click(screen.getByText("Prüfen"));
    fireEvent.click(screen.getByText("Weiter zum Netz →"));
    const [zugang, daten, aktuell] = letzte();
    expect(zugang).toEqual({ code: "KI1", token: null });
    expect(aktuell).toBe("Sprachmodell");
    const a = kiAnsicht();
    expect(a.spalten.find(s => s.id === "versuche")!.wert(daten)).toBe(1);
    expect(a.log!(daten).at(-1)!.text).toMatch(/^Sprachmodell: Satz zerlegt, \d+ % der Schnitte richtig$/);
  });
});
