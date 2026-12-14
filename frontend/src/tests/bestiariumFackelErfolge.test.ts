import { describe, expect, it } from "vitest";
import { DINGE, KOEDER_REZEPTE, rezeptFehlt, rezeptSchonGefertigt, schmieden, verkaufen } from "@/lib/bestiarium/gegenstaende";
import { FACKEL, fackelAn, leuchtet } from "@/lib/bestiarium/licht";
import { ERFOLGE, hatErfolg, pruefeErfolge, registriere, type ErfolgDef } from "@/lib/bestiarium/erfolge";
import { KARTEN } from "@/lib/bestiarium/daten";
import { leererStand, type Stand } from "@/lib/bestiarium/stand";

const zutaten = (r: { zutaten: Record<string, number> }) => Object.entries(r.zutaten).flatMap(([id, n]) => Array<string>(n).fill(id));

describe("Fackel", () => {
  const rezept = KOEDER_REZEPTE.find(r => r.ergebnis === FACKEL)!;
  it("gibt es als Gegenstand und als einmaliges Rezept; alle Zutaten existieren", () => {
    expect(DINGE[FACKEL]?.einmalig).toBe(true);
    expect(rezept.einmalig).toBe(true);
    for (const id of Object.keys(rezept.zutaten)) expect(DINGE[id], id).toBeDefined();
  });
  it("lässt sich nur einmal fertigen, auch nach dem Verkaufsversuch, und verkaufen geht nicht", () => {
    let s: Stand = { ...leererStand(), taler: 500, tasche: [...zutaten(rezept), ...zutaten(rezept)] };
    expect(rezeptFehlt(s, rezept)).toEqual([]);
    s = schmieden(s, FACKEL);
    expect(s.tasche.filter(x => x === FACKEL).length).toBe(1);
    expect(s.gefertigt).toContain(FACKEL);
    expect(rezeptSchonGefertigt(s, rezept)).toBe(true);
    expect(schmieden(s, FACKEL)).toBe(s);                       // nicht noch einmal
    expect(verkaufen(s, FACKEL)).toBe(s);                       // nicht verkäuflich
    expect(fackelAn(s)).toBe(true);
    expect(fackelAn({ ...s, fackelAus: true })).toBe(false);
    expect(fackelAn(leererStand())).toBe(false);
  });
});

describe("leuchtende Wesen", () => {
  it("nur echte Wesen der Karten leuchten", () => {
    expect(leuchtet("will-o-the-wisp")).toBeDefined();
    expect(leuchtet("vampire")).toBeUndefined();
    for (const id of ["will-o-the-wisp", "fairy", "pixie", "peri", "nature-spirit"]) expect(KARTEN.some(k => k.id === id), id).toBe(true);
  });
});

describe("Erfolge: Gerüst ohne Erfolge", () => {
  it("es sind noch keine Erfolge angelegt, und ein Ereignis ändert nichts", () => {
    expect(ERFOLGE.length).toBe(0);
    const s = leererStand();
    const r = pruefeErfolge(s, { typ: "studiert", id: "x" });
    expect(r.stand).toBe(s);
    expect(r.neu).toEqual([]);
  });
  it("angelegte Erfolge werden bei ihren Ereignissen geprüft, einmal eingetragen und nicht doppelt gemeldet", () => {
    const def: ErfolgDef = { id: "test", name: { de: "T", en: "T" }, text: { de: "t", en: "t" }, icon: "🏆", bei: ["hueter_besiegt"], pruefe: s => (s.hueter?.length ?? 0) >= 1 };
    const liste: ErfolgDef[] = [];
    registriere([def, def], liste);
    expect(liste.length).toBe(1);
    const s0 = { ...leererStand(), hueter: ["village"] };
    expect(pruefeErfolge(s0, { typ: "studiert", id: "x" }, liste).neu).toEqual([]);          // falsches Ereignis
    const r = pruefeErfolge(s0, { typ: "hueter_besiegt", region: "village" }, liste, 123);
    expect(r.neu.map(d => d.id)).toEqual(["test"]);
    expect(r.stand.erfolge).toEqual({ test: 123 });
    expect(hatErfolg(r.stand, "test")).toBe(true);
    expect(pruefeErfolge(r.stand, { typ: "hueter_besiegt", region: "village" }, liste).neu).toEqual([]);   // schon errungen
  });
});
