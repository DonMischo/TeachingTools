import { describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useRallye } from "@/components/pse/useRallye";
import { elementAngesehen, leererPseStand, pseAnsicht, rallyeEreignis, type RallyeEreignis } from "@/lib/pse/sitzung";
import { PSE } from "@/lib/pse/elemente";
import type { LogEintrag } from "@/lib/sitzung/typen";

describe("Periodensystem: Stand für die Sitzung", () => {
  it("die Rallye meldet falsche und richtige Antworten", () => {
    const melde = vi.fn<(e: RallyeEreignis) => void>();
    const { result } = renderHook(() => useRallye(melde));
    act(() => result.current.neueRunde());
    const a = result.current.aufgabe!;
    const falsch = PSE.find(e => !a.loesung.includes(e.z))!.z;
    act(() => result.current.antworte(falsch));
    act(() => result.current.antworte(a.loesung[0]));
    expect(melde.mock.calls.map(c => c[0])).toMatchObject([
      { art: "antwort", aufgabe: a.art, ok: false },
      { art: "antwort", aufgabe: a.art, ok: true },
    ]);
  });

  it("zählt Antworten, Runden und Erfolge und schreibt sie in den Verlauf", () => {
    let s = rallyeEreignis(leererPseStand(), { art: "antwort", aufgabe: "symbol", frage: "Welches Element hat das Symbol Na?", element: "Neon", ok: false });
    s = rallyeEreignis(s, { art: "antwort", aufgabe: "symbol", frage: "Welches Element hat das Symbol Na?", element: "Natrium", ok: true });
    s = rallyeEreignis(s, { art: "runde", bereich: "schule", punkte: 24, sterne: 2, erfolge: ["erste-runde"] });
    s = elementAngesehen(s, 11, "Natrium", "Steckbrief");
    s = elementAngesehen(s, 11, "Natrium", "Steckbrief");

    const a = pseAnsicht();
    const wert = (id: string) => (a.spalten.find(x => x.id === id) as { wert: (d: never) => unknown }).wert(s as never);
    expect(wert("richtig")).toBe(1);
    expect(wert("falsch")).toBe(1);
    expect(wert("angesehen")).toBe(1);
    expect(a.geschafft!(s as never, "symbol")).toBe(true);
    expect(a.geschafft!(s as never, "masse")).toBe(false);
    expect(a.rang!.wert(s as never)).toBe(24);
    const log = a.log!(s as never) as LogEintrag[];
    expect(log.map(e => e.ok)).toEqual([false, true, undefined, true, undefined]);
    expect(log[1].text).toBe("Rallye: Welches Element hat das Symbol Na? → Natrium");
    expect(log[2].text).toMatch(/^🏁 Rallye-Runde \(Schulelemente\): 24 von \d+ Punkten, ★★$/);
    expect(log[4].text).toBe("🔎 Steckbrief: Natrium");
  });
});
