import { describe, expect, it } from "vitest";
import { AUFTRAEGE } from "@/lib/stadt/regeln";
import { stadtAnsicht, stadtGeprueft, stadtLeer, stadtQuiz } from "@/lib/stadt/sitzung";

// Planen ruft stadtGeprueft nach jedem »✔ Prüfen« (Planen.tsx), das Wachstum-Quiz stadtQuiz.
describe("Stadtentwicklung: Stand für das Dashboard", () => {
  it("merkt das beste Prüfergebnis je Auftrag und schreibt den Verlauf", () => {
    const a = AUFTRAEGE[0];
    const ergebnis = (ok: number, von: number) => Array.from({ length: von }, (_, i) => ({ ok: i < ok }));
    let s = stadtLeer();
    s = stadtGeprueft(s, { auftrag: a.id, titel: a.titel, ergebnis: ergebnis(5, 8) });
    s = stadtGeprueft(s, { auftrag: a.id, titel: a.titel, ergebnis: ergebnis(8, 8) });
    s = stadtGeprueft(s, { auftrag: a.id, titel: a.titel, ergebnis: ergebnis(2, 8) });
    s = stadtGeprueft(s, { titel: "Römische Kolonie", ergebnis: ergebnis(1, 4) });
    s = stadtQuiz(s, "Wo liegt das Forum?", true);
    expect(s.auftraege[a.id]).toEqual({ sterne: 3, ok: 8, von: 8, versuche: 3 });
    const v = stadtAnsicht();
    expect(v.geschafft!(s as never, a.id)).toBe(true);
    expect(v.rang!.wert(s as never)).toBe(3);
    expect(v.spalten.find(x => x.id === "sandkasten")!.wert(s as never)).toBe(1);
    const log = v.log!(s as never);
    expect(log).toHaveLength(5);
    expect(log[1]).toMatchObject({ text: `Auftrag »${a.titel}«: Regelprüfung 8/8 ⭐⭐⭐`, ok: true });
    expect(log[4]).toMatchObject({ text: "Quiz: Wo liegt das Forum? ✓", ok: true });
  });
});
