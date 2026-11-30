import { describe, expect, it } from "vitest";
import { kuesteAnsicht, kuesteLeer, kuesteMelden } from "@/lib/kueste/sitzung";

describe("Küste: Stand für das Dashboard", () => {
  it("meldet Quiz, Maßnahme und Bereiche und schreibt den Verlauf", () => {
    let s = kuesteLeer();
    s = kuesteMelden(s, { art: "gesehen", id: "flach" });
    s = kuesteMelden(s, { art: "gesehen", id: "flach" });
    s = kuesteMelden(s, { art: "quiz", begriff: "Düne", ok: true });
    s = kuesteMelden(s, { art: "quiz", begriff: "Riff", ok: false });
    s = kuesteMelden(s, { art: "massnahme", name: "Deich", ergebnis: "Deich erhöht", ok: true });
    const a = kuesteAnsicht();
    expect(a.spalten.find(x => x.id === "quiz")!.wert(s as never)).toBe("1/2");
    expect(a.geschafft!(s as never, "flach")).toBe(true);
    expect(a.rang!.wert(s as never)).toBe(1);
    const log = a.log!(s as never);
    expect(log).toHaveLength(4);
    expect(log[1]).toMatchObject({ text: "Quiz: Düne gefunden", ok: true });
    expect(log[3].text).toContain("Gebaut: Deich");
  });
});
