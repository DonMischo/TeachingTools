/** Regel-Labor meldet Rätsel-Versuche als Aufgabe und Lehrgangs-Läufe als Erkunden. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const stand = vi.fn();
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: (...a: unknown[]) => stand(...a) }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "REG1", token: null }) }));

import RegelLabor from "@/components/regeln/RegelLabor";
import { RAETSEL } from "@/lib/regeln/lehrgang";
import { regelnAnsicht } from "@/lib/regeln/sitzung";

// jsdom hat kein Canvas: ein Kontext, der alles schluckt.
const leer: object = new Proxy(() => leer, { get: () => leer, apply: () => leer });
HTMLCanvasElement.prototype.getContext = (() => leer) as unknown as HTMLCanvasElement["getContext"];

afterEach(() => { cleanup(); stand.mockClear(); localStorage.clear(); });
const letzte = () => stand.mock.calls.filter(c => c[1]).at(-1)!;

describe("Regel-Labor in der Sitzung", () => {
  it("meldet ein bis zum Ende gelaufenes Rätsel als Versuch und loggt es", () => {
    const r = RAETSEL[0];
    render(<RegelLabor vorgabe={{ reiter: "raetsel", raetsel: r.id }} />);
    fireEvent.click(screen.getByText("⏩ bis zum Ende"));
    const [zugang, daten, aktuell] = letzte();
    expect(zugang).toEqual({ code: "REG1", token: null });
    expect(aktuell).toBe("Rätsel");
    const a = regelnAnsicht();
    expect(a.spalten.find(s => s.id === "versuche")!.wert(daten)).toBe(1);
    expect(a.log!(daten).at(-1)!.text).toMatch(new RegExp(`^Rätsel »${r.titel}«: `));
  });

  it("loggt einen Lehrgangs-Lauf als Erkunden", () => {
    render(<RegelLabor />);
    fireEvent.click(screen.getByText("⏩ bis zum Ende"));
    const daten = letzte()[1];
    expect(regelnAnsicht().spalten.find(s => s.id === "laeufe")!.wert(daten)).toBe(1);
    expect(regelnAnsicht().log!(daten).at(-1)!.text).toMatch(/^Lehrgang ».+«: Programm durchgelaufen/);
  });
});
