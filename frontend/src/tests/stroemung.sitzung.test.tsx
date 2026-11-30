import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import type { Daten, LogEintrag } from "@/lib/sitzung/typen";

const meldungen: (Daten | null)[] = [];
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: (_z: unknown, d: Daten | null) => { meldungen.push(d); } }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "TEST01" }) }));
vi.mock("@/lib/api", () => ({ api: { toolSessions: { get: vi.fn(() => new Promise(() => {})) } } }));
// Die Stationen selbst brauchen Canvas und three.js — für die Meldung zählt nur der Wechsel.
for (const n of ["Tauchen", "Wasserturm", "Presse", "Luftdruck", "Rohrnetz", "Venturi", "Heizkreis", "Hausanschluss", "Druckluft", "Baukasten"])
  vi.doMock(`@/components/stroemung/${n}`, () => ({ default: () => <div>{n}</div> }));

import { stroemungAnsicht } from "@/lib/stroemung/sitzung";

describe("Druck & Strömung: Stand für die Sitzung", () => {
  it("meldet geöffnete Stationen und schreibt sie in den Verlauf", async () => {
    const { default: Stroemung } = await import("@/components/stroemung/Stroemung");
    render(<Stroemung />);
    await act(async () => {});
    fireEvent.click(screen.getByRole("button", { name: /Venturi/ }));
    await act(async () => {});
    const d = meldungen.filter(Boolean).at(-1)!;
    expect(d.besucht).toEqual(["tauchen", "venturi"]);
    const a = stroemungAnsicht();
    expect(a.geschafft!(d, "venturi")).toBe(true);
    expect((a.log!(d) as LogEintrag[]).at(-1)?.text).toBe("🌀 Station »Venturi« geöffnet");
  });
});
