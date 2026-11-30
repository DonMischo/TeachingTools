/** Diagramm-Werkstatt meldet Größe des offenen Diagramms und neue Diagramme an die Sitzung. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const stand = vi.fn();
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: (...a: unknown[]) => stand(...a) }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "D2X", token: null }) }));
vi.mock("@/lib/diagramm/d2laufzeit", () => ({
  zeichne: () => Promise.resolve({ svg: '<svg viewBox="0 0 100 100"></svg>', formen: [{ id: "a" }, { id: "b" }], verbindungen: [{ id: "(a -> b)[0]" }] }),
  fehlerLesen: () => [],
}));

import DiagrammWerkstatt from "@/components/diagramme/DiagrammWerkstatt";
import { diagrammeAnsicht } from "@/lib/diagramme/sitzung";

afterEach(() => { cleanup(); stand.mockClear(); localStorage.clear(); });
const letzte = () => stand.mock.calls.filter(c => c[1]).at(-1)!;

describe("Diagramm-Werkstatt in der Sitzung", () => {
  it("meldet Knoten/Verbindungen und loggt ein neues Diagramm aus einer Vorlage", async () => {
    render(<DiagrammWerkstatt />);
    const neu = screen.getByLabelText("Neues Diagramm") as HTMLSelectElement;
    const vorlage = [...neu.options].find(o => o.value && o.value !== "leer")!;
    fireEvent.change(neu, { target: { value: vorlage.value } });
    const a = diagrammeAnsicht();
    await waitFor(() => expect(a.spalten.find(s => s.id === "knoten")!.wert(letzte()[1])).toBe(2));
    const [zugang, daten] = letzte();
    expect(zugang).toEqual({ code: "D2X", token: null });
    expect(a.spalten.find(s => s.id === "kanten")!.wert(daten)).toBe(1);
    expect(a.log!(daten).at(-1)!.text).toBe(`Neues Diagramm aus Vorlage »${vorlage.textContent}«`);
  });
});
