import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { PHASEN } from "@/lib/wilson/modell";
import { wilsonAnsicht } from "@/lib/wilson/sitzung";

const gemeldet: Record<string, unknown>[] = [];
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "WILS01", token: null }) }));
vi.mock("@/hooks/useMeinStand", () => ({
  useMeinStand: (_z: unknown, d: Record<string, unknown> | null) => { if (d) gemeldet.push(d); },
}));
vi.mock("@/components/wilson/zeichnen", async orig => ({ ...(await orig<object>()), zeichne: () => {} }));

import WilsonZyklus from "@/components/wilson/WilsonZyklus";

describe("Wilson-Zyklus: Stand für das Dashboard", () => {
  it("meldet eine beantwortete Quizfrage mit Verlauf", () => {
    render(<WilsonZyklus vorgabe={{ reiter: "quiz" }} />);
    fireEvent.click(screen.getByRole("button", { name: PHASEN[0].name }));
    const d = gemeldet.at(-1)!;
    const a = wilsonAnsicht();
    expect(a.spalten.find(s => s.id === "versuche")!.wert(d as never)).toBe(1);
    const log = a.log!(d as never);
    expect(log).toHaveLength(1);
    expect(log[0].text).toMatch(/^Welche Phase\?/);
    expect(typeof log[0].ok).toBe("boolean");
    if (log[0].ok) expect(a.geschafft!(d as never, `phase-${PHASEN[0].id}`)).toBe(true);
  });
});
