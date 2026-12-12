import { describe, expect, it } from "vitest";
import { ERFOLGE_LISTE } from "@/lib/bestiarium/erfolgeListe";
import { pruefeErfolge } from "@/lib/bestiarium/erfolge";
import { leererStand } from "@/lib/bestiarium/stand";
import { KARTEN } from "@/lib/bestiarium/daten";

describe("Erfolge: Liste", () => {
  it("Kennungen sind eindeutig, Texte vorhanden", () => {
    const ids = ERFOLGE_LISTE.map(e => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThan(60);
    for (const e of ERFOLGE_LISTE) { expect(e.name.de && e.name.en && e.text.de && e.text.en, e.id).toBeTruthy(); }
  });
  it("ein frischer Spielstand errungen nichts, volle Sammlung die Sammelerfolge", () => {
    expect(pruefeErfolge(leererStand(), { typ: "stand" }, ERFOLGE_LISTE).neu).toEqual([]);
    const s = { ...leererStand(), karten: Object.fromEntries(KARTEN.map(k => [k.id, "studiert" as const])) };
    const ids = pruefeErfolge(s, { typ: "stand" }, ERFOLGE_LISTE).neu.map(e => e.id);
    expect(ids).toContain("alle_gebiete_komplett");
    expect(ids).toContain("karten_500");
    expect(ids).toContain("studiert_150");
  });
});
