import { describe, expect, it } from "vitest";
import { erkundet, geloest, leererSimStand } from "@/lib/simStand";
import { erdaufbauAnsicht } from "@/lib/erdaufbau/sitzung";

// Das Schicht-Quiz läuft im WebGL-Keilschnitt; geprüft wird, was es meldet (wie Keil3D.tsx).
describe("Aufbau der Erde: Stand für das Dashboard", () => {
  it("zählt das Schicht-Quiz je Schicht und schreibt den Verlauf", () => {
    let s = leererSimStand();
    s = erkundet(s, "Schicht angesehen: Erdkruste", "schichten");
    s = geloest(s, "schicht-aussenkern", true, "Schicht-Quiz: Äußerer Kern ✓");
    s = geloest(s, "schicht-innenkern", false, "Schicht-Quiz: Äußerer Kern angetippt statt Innerer Kern");
    const a = erdaufbauAnsicht();
    expect(a.geschafft!(s as never, "schicht-aussenkern")).toBe(true);
    expect(a.geschafft!(s as never, "schicht-innenkern")).toBe(false);
    expect(a.spalten.find(x => x.id === "schichten")!.wert(s as never)).toBe(1);
    expect(a.log!(s as never).map(e => e.ok)).toEqual([undefined, true, false]);
  });
});
