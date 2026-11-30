/** Rechenzeichen melden angesehene Zeichen an die Sitzung (nur Erkunden, keine Punkte). */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Rechenzeichen from "@/components/rechenzeichen/Rechenzeichen";
import { rechenzeichenAnsicht } from "@/lib/rechenzeichen/sitzung";

const melden = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/useMeinStand", () => ({ useMeinStand: melden }));
vi.mock("@/contexts/SimSitzungContext", () => ({ useSimZugang: () => ({ code: "TEST1", token: null }) }));
const letzter = () => melden.mock.calls.filter(c => c[1]).at(-1)!;

afterEach(() => { localStorage.clear(); melden.mockClear(); });

describe("Rechenzeichen in der Sitzung", () => {
  it("protokolliert jedes angesehene Zeichen", () => {
    render(<Rechenzeichen />);
    fireEvent.click(screen.getByTitle("Wurzel"));
    const [, daten, aktuell] = letzter();
    expect(daten.log.map((e: { text: string }) => e.text)).toEqual(["Angesehen: + (plus)", "Angesehen: √ (Wurzel)"]);
    expect(aktuell).toBe("√ — Wurzel");
    const a = rechenzeichenAnsicht();
    expect(a.spalten[0].wert(daten)).toBe(2);
    expect(a.geschafft!(daten, "wurzel")).toBe(true);
    expect(a.geschafft!(daten, "mal")).toBe(false);
  });
});
