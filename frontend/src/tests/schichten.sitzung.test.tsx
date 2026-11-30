/** Schichtenmodell meldet Fehlersuche-Fälle an die Sitzung und schreibt sie in den Verlauf. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const stand = vi.fn();
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: (...a: unknown[]) => stand(...a) }));
// Das Katzenfoto malt auf ein Canvas, das jsdom nicht kann.
vi.mock("@/components/schichten/inhalt", async orig => ({ ...(await orig<object>()), katzenFoto: () => new Promise(() => {}) }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "OSI1", token: null }) }));

import Schichtenmodell from "@/components/schichten/Schichtenmodell";
import { schichtenAnsicht } from "@/lib/schichten/sitzung";

afterEach(() => { cleanup(); stand.mockClear(); localStorage.clear(); });
const letzte = () => stand.mock.calls.filter(c => c[1]).at(-1)!;

describe("Schichtenmodell in der Sitzung", () => {
  it("meldet einen beantworteten Fehlersuche-Fall und loggt ihn", () => {
    render(<Schichtenmodell vorgabe={{ reiter: "fehler" }} />);
    fireEvent.click(screen.getAllByRole("button").find(b => /^1 /.test(b.textContent ?? ""))!);
    const [zugang, daten, aktuell] = letzte();
    expect(zugang).toEqual({ code: "OSI1", token: null });
    expect(aktuell).toBe("Fehlersuche · OSI · Einsteiger");
    const a = schichtenAnsicht();
    expect(a.spalten.find(s => s.id === "versuche")!.wert(daten)).toBe(1);
    expect(a.log!(daten).at(-1)!.text).toMatch(/^Fehlersuche ».+«: /);
  });
});
