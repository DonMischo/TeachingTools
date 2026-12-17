/** PC-Werkstatt meldet jedes Einschalten als Bau-Versuch an die Sitzung und schreibt es in den Verlauf. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const stand = vi.fn();
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: (...a: unknown[]) => stand(...a) }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "PCB1", token: null }) }));

import PcWerkstatt from "@/components/pcbau/PcWerkstatt";
import { GERAETE } from "@/lib/pcbau/geraete";
import { pcbauAnsicht } from "@/lib/pcbau/sitzung";

afterEach(() => { cleanup(); stand.mockClear(); localStorage.clear(); });
const letzte = () => stand.mock.calls.filter(c => c[1]).at(-1)!;

describe("PC-Werkstatt in der Sitzung", () => {
  it("meldet ein Einschalten ohne Teile als nicht geschafften Bau und loggt den Grund", () => {
    const pc = GERAETE.find(g => g.id === "pc")!;
    render(<PcWerkstatt />);
    fireEvent.click(screen.getByText("⏻ Einschalten"));
    const [zugang, daten, aktuell] = letzte();
    expect(zugang).toEqual({ code: "PCB1", token: null });
    expect(aktuell).toBe(`Bauen: ${pc.name}`);
    const a = pcbauAnsicht();
    expect(a.geschafft!(daten, "bauen-pc")).toBe(false);
    expect(a.spalten.find(s => s.id === "versuche")!.wert(daten)).toBe(1);
    expect(a.log!(daten).at(-1)).toMatchObject({ ok: false });
    expect(a.log!(daten).at(-1)!.text).toMatch(new RegExp(`^${pc.name} eingeschaltet: `));
  });

  it("führt jede Aufgabe und jedes Spiel genau einmal", () => {
    const ids = pcbauAnsicht().aufgaben!.map(a => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain("evas-kaputt");
  });
});
