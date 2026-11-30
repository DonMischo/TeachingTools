/** Bildformate meldet eigene Bilder an die Sitzung und schreibt sie in den Verlauf. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const stand = vi.fn();
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: (...a: unknown[]) => stand(...a) }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "BILD1", token: null }) }));

import Bildformate from "@/components/simulationen/Bildformate";
import { bildformateAnsicht } from "@/lib/bildformate/sitzung";

afterEach(() => { cleanup(); stand.mockClear(); localStorage.clear(); });
const letzte = () => stand.mock.calls.filter(c => c[1]).at(-1)!;

describe("Bildformate in der Sitzung", () => {
  it("meldet ein eigenes PBM-Bild als geschafft und loggt es", () => {
    render(<Bildformate />);
    fireEvent.change(screen.getByLabelText("Bilddatei als Text"), { target: { value: "P1\n2 2\n1 0\n0 1\n" } });
    const [zugang, daten, aktuell] = letzte();
    expect(zugang).toEqual({ code: "BILD1", token: null });
    expect(aktuell).toBe("PBM (P1) · 2 × 2");
    const a = bildformateAnsicht();
    expect(a.geschafft!(daten, "P1")).toBe(true);
    expect(a.geschafft!(daten, "P2")).toBe(false);
    expect(a.log!(daten).at(-1)).toMatchObject({ text: "PBM: eigenes Bild 2 × 2 ✓", ok: true });
  });
});
