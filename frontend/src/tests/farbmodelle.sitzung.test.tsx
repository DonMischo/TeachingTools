/** Farbmodelle meldet gemischte Farben an die Sitzung und schreibt sie in den Verlauf. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const stand = vi.fn();
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: (...a: unknown[]) => stand(...a) }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "FARB1", token: null }) }));

import Farbmodelle from "@/components/farbmodelle/Farbmodelle";
import { farbmodelleAnsicht } from "@/lib/farbmodelle/sitzung";

afterEach(() => { cleanup(); stand.mockClear(); localStorage.clear(); });
const letzte = () => stand.mock.calls.filter(c => c[1]).at(-1)!;

describe("Farbmodelle in der Sitzung", () => {
  it("meldet eine gemischte Farbe im Farbmischer und loggt sie", () => {
    render(<Farbmodelle />);
    fireEvent.click(screen.getByRole("button", { name: /Farbmischer/ }));
    fireEvent.click(screen.getByRole("button", { name: /Fertig gemischt/ }));
    const [zugang, daten, aktuell] = letzte();
    expect(zugang).toEqual({ code: "FARB1", token: null });
    expect(aktuell).toBe("Farbmischer");
    const a = farbmodelleAnsicht();
    expect(a.spalten.find(s => s.id === "versuche")!.wert(daten)).toBe(1);
    expect(a.log!(daten).at(-1)!.text).toMatch(/^Farbmischer: #[0-9A-F]{6} als #000000 gemischt/i);
  });
});
