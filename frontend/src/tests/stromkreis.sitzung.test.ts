import { describe, expect, it } from "vitest";
import { beispielGeoeffnet, leererStromkreisStand, schaltungGebaut, stromkreisAnsicht, zusammensetzung } from "@/lib/stromkreis/sitzung";
import { BEISPIELE } from "@/lib/stromkreis/beispiele";
import type { Schaltung } from "@/lib/stromkreis/modell";
import type { LogEintrag } from "@/lib/sitzung/typen";

const p = { x: 0, y: 0 };
const sch = (...arten: Schaltung["bauteile"][number]["art"][]): Schaltung =>
  ({ version: 1, draehte: [], bauteile: arten.map((art, i) => ({ id: `t${i}`, art, a: p, b: p, werte: {} })) });

describe("Stromkreise: Stand für die Sitzung", () => {
  it("meldet eine gebaute Parallelschaltung und schreibt sie in den Verlauf", () => {
    let s = schaltungGebaut(leererStromkreisStand(), sch("batterie", "lampe", "lampe"));
    expect(s.gebaut).toBe(1);
    expect(s.log.at(-1)?.text).toBe("🔧 Schaltung: 2× Lämpchen, 1× Batterie");
    // dieselbe Zusammensetzung (nur verschoben) zählt nicht noch einmal
    expect(schaltungGebaut(s, sch("lampe", "batterie", "lampe"))).toBe(s);
    s = schaltungGebaut(s, sch("batterie", "lampe", "lampe", "schalter"));
    expect(s.gebaut).toBe(2);
    expect(s.groesste).toBe(4);
    expect(s.teile.sort()).toEqual(["batterie", "lampe", "schalter"]);
    expect(zusammensetzung(sch())).toBe("leer");
  });

  it("hakt geöffnete Beispiele in der Matrix ab", () => {
    const b = BEISPIELE[1];
    const s = beispielGeoeffnet(leererStromkreisStand(), b.id);
    const a = stromkreisAnsicht();
    expect(a.geschafft!(s as never, b.id)).toBe(true);
    expect((a.log!(s as never) as LogEintrag[])[0].text).toContain(b.name);
    // das Beispiel selbst zählt nicht als gebaut
    expect(schaltungGebaut(s, b.schaltung)).toBe(s);
  });
});
