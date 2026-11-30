import { describe, expect, it } from "vitest";
import { erkundet, leererSimStand } from "@/lib/simStand";
import { erosionAnsicht } from "@/lib/erosion/sitzung";

// Die Modi melden über useSimMelden().erkundet(text, bereich) — hier die Auswertung davon.
describe("Erosion: Stand für das Dashboard", () => {
  it("zählt Versuche je Bereich und schreibt den Verlauf ohne Wertung", () => {
    let s = leererSimStand();
    s = erkundet(s, "Küste: Steilküste — Sturmflut ausgelöst", "kueste");
    s = erkundet(s, "Gestein gewählt: Granit", "gestein");
    s = erkundet(s, "Verwittern: Granit (Wüste)", "gestein");
    const a = erosionAnsicht();
    expect(a.geschafft!(s as never, "kueste")).toBe(true);
    expect(a.geschafft!(s as never, "fluss")).toBe(false);
    expect(a.spalten.find(x => x.id === "gestein")!.wert(s as never)).toBe(2);
    expect(a.rang).toBeUndefined();
    expect(a.log!(s as never).map(e => e.text)).toEqual([
      "Küste: Steilküste — Sturmflut ausgelöst", "Gestein gewählt: Granit", "Verwittern: Granit (Wüste)",
    ]);
  });
});
