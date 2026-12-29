import { describe, expect, it } from "vitest";
import { atomAnsicht, atomEreignis, leererAtomStand } from "@/lib/atome/sitzung";
import type { LogEintrag } from "@/lib/sitzung/typen";

describe("Atommodelle: Stand für die Sitzung", () => {
  it("zählt selbst gebaute Moleküle, nicht die aus Vorlagen, und schreibt alles in den Verlauf", () => {
    let s = atomEreignis(leererAtomStand(), { art: "reiter", id: "lewis" });
    s = atomEreignis(s, { art: "molekuel", formel: "H₂O", name: "Wasser", vorlage: false });
    s = atomEreignis(s, { art: "vorlage", label: "CO₂" });
    s = atomEreignis(s, { art: "molekuel", formel: "CO₂", name: "Kohlenstoffdioxid", vorlage: true });
    s = atomEreignis(s, { art: "reiter", id: "atom" });
    s = atomEreignis(s, { art: "element", z: 5, name: "Bor" });
    s = atomEreignis(s, { art: "element", z: 5, name: "Bor" });
    s = atomEreignis(s, { art: "versuch", text: "Reaktion: Knallgas (2 H₂ + O₂ → 2 H₂O)" });

    s = atomEreignis(s, { art: "reiter", id: "gitter" });
    s = atomEreignis(s, { art: "versuch", text: "Lösen: Kochsalz, ganz gelöst" });

    expect(s.molekuele).toEqual(["H₂O"]);
    const a = atomAnsicht();
    const wert = (id: string) => (a.spalten.find(x => x.id === id) as { wert: (d: never) => unknown }).wert(s as never);
    expect(wert("molekuele")).toBe(1);
    expect(wert("elemente")).toBe(1);
    expect(wert("versuche")).toBe(2);
    expect(a.geschafft!(s as never, "lewis")).toBe(true);
    expect(a.geschafft!(s as never, "teilchen")).toBe(false);
    const log = a.log!(s as never) as LogEintrag[];
    expect(log.map(e => e.text)).toEqual([
      "🧲 Reiter »Lewis-Labor«",
      "🧲 Molekül H₂O (Wasser) gebaut",
      "📋 Vorlage CO₂ eingesetzt",
      "🧲 Molekül CO₂ (Kohlenstoffdioxid) aus der Vorlage",
      "⚛️ Reiter »Atommodelle«",
      "⚛️ Atommodell: Bor",
      "🧊 Reaktion: Knallgas (2 H₂ + O₂ → 2 H₂O)",
      "🧱 Reiter »Gitter«",
      "🧱 Lösen: Kochsalz, ganz gelöst",
    ]);
    expect(log[1].ok).toBe(true);
  });
});
