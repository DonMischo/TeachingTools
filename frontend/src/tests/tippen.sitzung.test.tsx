/** Tippen meldet fertige Lektionen (Anschläge/Min) an die Sitzung und schreibt sie in den Verlauf. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const stand = vi.fn();
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: (...a: unknown[]) => stand(...a) }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "TIP1", token: null }) }));
// Die Lektion selbst ist in tippen.engine.test.ts geprüft; hier zählt nur, was ihr Ergebnis auslöst.
vi.mock("@/components/tippen/Lektionen", () => ({
  default: ({ onErgebnis }: { onErgebnis?: (e: object) => void }) => (
    <button onClick={() => onErgebnis?.({ wert: 142, anschlaege: 120, fehler: 3, dauer_ms: 50_000, kontext: "Grundstellung" })}>fertig</button>
  ),
}));

import Tippen from "@/components/tippen/Tippen";
import { tippenAnsicht } from "@/lib/tippen/sitzung";

afterEach(() => { cleanup(); stand.mockClear(); localStorage.clear(); });
const letzte = () => stand.mock.calls.filter(c => c[1]).at(-1)!;

describe("Tippen in der Sitzung", () => {
  it("meldet eine geschaffte Lektion mit Anschlägen/Min, auch ohne Konto-Verwaltung", () => {
    render(<Tippen />);
    fireEvent.click(screen.getByText("fertig"));
    const [zugang, daten, aktuell] = letzte();
    expect(zugang).toEqual({ code: "TIP1", token: null });
    expect(aktuell).toBe("Lektionen");
    const a = tippenAnsicht();
    expect(a.geschafft!(daten, "Grundstellung")).toBe(true);
    expect(a.rang!.wert(daten)).toBe(142);
    expect(a.log!(daten).at(-1)).toMatchObject({ text: "Lektion »Grundstellung«: 142 Anschläge/Min, 3 Fehler", ok: true });
  });
});
