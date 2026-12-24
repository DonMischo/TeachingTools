/** Namen und Angaben der Muskeln: vollständig, eindeutig, und nachgebaute sind als solche bekannt. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ANGEPASST, BEGLEITER, MUSKELN, NACHGEBAUT } from "@/lib/anatomie/muskeln";
import { MUSKELZAHL, TEILE_MUSKELN } from "@/lib/anatomie/muskeln/ansichten";

type Datei = { teil: string; gewebe: string; seite: string | null } | null;
const tabelle = (name: string): Record<string, Datei> => JSON.parse(readFileSync(`../scripts/anatomie/${name}.json`, "utf8"));

describe("Muskeln", () => {
  it("sind 167 mit Ursprung, Ansatz, Bewegung und lateinischem Namen", () => {
    const alle = TEILE_MUSKELN.filter(t => !BEGLEITER.includes(t));
    expect(alle).toHaveLength(167);
    expect(MUSKELZAHL).toBe(167);
    for (const t of alle) {
      expect(t.system, t.id).toBe("muskeln");
      expect(t.la, t.id).toMatch(/^(Muscul(us|i) [a-z]|Diaphragma$)/);
      expect([t.muskel?.ursprung, t.muskel?.ansatz, t.muskel?.bewegung].every(x => x && x.length > 3), t.id).toBe(true);
      expect(t.text, t.id).toMatch(/^[A-ZÄÖÜ].{20,}[.!?]$/);
    }
    // Mehrzahl hat nur, was aus vielen gleichen kleinen Muskeln besteht: Dort steht auch das Verb in der Mehrzahl.
    for (const t of MUSKELN.filter(t => t.la.startsWith("Musculi"))) expect(t.muskel!.bewegung, t.id).toMatch(/^\S+en /);
  });

  it("haben keinen Namen doppelt", () => {
    for (const feld of ["id", "de", "la"] as const) expect(new Set(TEILE_MUSKELN.map(t => t[feld])).size, feld).toBe(TEILE_MUSKELN.length);
  });

  it("kommen alle im Modell vor, und die nachgebauten sind genannt", () => {
    const nachbau = Object.values(tabelle("muskeln-nachbau")).flatMap(e => e?.teil ?? []);
    const modell = Object.values(tabelle("muskeln")).flatMap(e => e?.teil ?? []);
    const da = new Set([...nachbau, ...modell]);
    expect(TEILE_MUSKELN.filter(t => !da.has(t.id)).map(t => t.id)).toEqual([]);
    // Nur im Nachbau = im Modell gar nicht vorhanden; in beiden = im Modell, aber für die Bilder angepasst
    const muskeln = [...new Set(nachbau)].filter(id => id.startsWith("musculus-"));
    expect([...NACHGEBAUT].sort()).toEqual(muskeln.filter(id => !modell.includes(id)).sort());
    expect(Object.keys(ANGEPASST).sort()).toEqual(muskeln.filter(id => modell.includes(id)).sort());
  });
});
