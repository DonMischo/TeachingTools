/** Wellenfunktionskollaps meldet fertige Läufe als Erkunden (ohne Punkte) an die Sitzung. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const stand = vi.fn();
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: (...a: unknown[]) => stand(...a) }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "WFC1", token: null }) }));

import Wellenkollaps from "@/components/wfc/Wellenkollaps";
import { wfcAnsicht } from "@/lib/wfc/sitzung";

// jsdom hat kein Canvas: ein Kontext, der alles schluckt.
const leer: object = new Proxy(() => leer, { get: () => leer, apply: () => leer });
HTMLCanvasElement.prototype.getContext = (() => leer) as unknown as HTMLCanvasElement["getContext"];

afterEach(() => { cleanup(); stand.mockClear(); localStorage.clear(); });
const letzte = () => stand.mock.calls.filter(c => c[1]).at(-1)!;

describe("Wellenfunktionskollaps in der Sitzung", () => {
  it("loggt einen fertig gerechneten Kachel-Lauf", () => {
    render(<Wellenkollaps />);
    fireEvent.click(screen.getByText("⏩ bis zum Ende"));
    const [zugang, daten, aktuell] = letzte();
    expect(zugang).toEqual({ code: "WFC1", token: null });
    expect(aktuell).toBe("Kacheln");
    const a = wfcAnsicht();
    expect(a.spalten.find(s => s.id === "fertig")!.wert(daten)).toBe(1);
    expect(a.aufgaben).toBeUndefined();
    expect(a.log!(daten).at(-1)!.text).toMatch(/^Kacheln ».+«: 16×16 fertig nach \d+ Schritten/);
  });
});
