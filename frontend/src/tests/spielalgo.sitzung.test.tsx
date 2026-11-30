/** Spielalgorithmen loggen selbst angestoßene Läufe je Reiter — den automatischen beim Öffnen nicht. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

const stand = vi.fn();
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: (...a: unknown[]) => stand(...a) }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "ALG1", token: null }) }));

import Spielalgorithmen from "@/components/spielalgo/Spielalgorithmen";
import { spielalgoAnsicht } from "@/lib/spielalgo/sitzung";

afterEach(() => { cleanup(); stand.mockClear(); localStorage.clear(); });
const letzte = () => stand.mock.calls.filter(c => c[1]).at(-1)!;

describe("Spielalgorithmen in der Sitzung", () => {
  it("loggt den zweiten, selbst gestarteten Labyrinth-Lauf", async () => {
    render(<Spielalgorithmen vorgabe={{ reiter: "labyrinth" }} />);
    await act(async () => { fireEvent.click(screen.getByText("⏩ bis zum Ende")); });
    const a = spielalgoAnsicht();
    expect(a.log!(letzte()[1])).toEqual([]);
    await act(async () => { fireEvent.click(screen.getByText("↺ von vorn")); });
    await act(async () => { fireEvent.click(screen.getByText("⏩ bis zum Ende")); });
    const [zugang, daten, aktuell] = letzte();
    expect(zugang).toEqual({ code: "ALG1", token: null });
    expect(aktuell).toBe("Labyrinthe");
    expect(a.spalten.find(s => s.id === "labyrinth")!.wert(daten)).toBe(1);
    expect(a.log!(daten).at(-1)!.text).toMatch(/^Labyrinthe: erzeugt in \d+ Schritten/);
  });
});
