import { describe, expect, it } from "vitest";
import { KARTEN } from "@/lib/bestiarium/daten";
import { dateiName, exportiere, importiere, zusammenfassung } from "@/lib/bestiarium/speicher";
import { leererStand, type Stand } from "@/lib/bestiarium/stand";

const stand = (): Stand => ({
  ...leererStand(), taler: 123, tasche: ["eisenbarren", "stahlhandschuhe"], ausruestung: ["stahlhandschuhe"], region: "forest", hueter: ["village"],
  karten: { [KARTEN[0].id]: "studiert", [KARTEN[1].id]: "getroffen", [KARTEN[2].id]: "geruecht" }, deck: [KARTEN[0].id, KARTEN[1].id, KARTEN[2].id],
});

describe("Spielstand als JSON", () => {
  it("Export und Import ergeben denselben Stand", () => {
    const s = stand();
    const r = importiere(exportiere(s));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.stand.taler).toBe(123);
    expect(r.stand.karten).toEqual(s.karten);
    expect(r.stand.tasche).toEqual(s.tasche);
    expect(r.stand.ausruestung).toEqual(["stahlhandschuhe"]);
    expect(r.stand.region).toBe("forest");
    expect(r.stand.hueter).toEqual(["village"]);
    expect(r.stand.deck).toEqual([KARTEN[0].id, KARTEN[1].id]);   // das Gerücht gehört nicht ins Deck
    expect(r.hinweise).toEqual([]);
    expect(zusammenfassung(r.stand)).toEqual({ gesammelt: 2, studiert: 1, taler: 123, hueter: 1 });
  });
  it("nimmt auch einen blanken Stand und füllt fehlende Felder", () => {
    const { v, karten, tasche, aufgehoben, region } = stand();
    const r = importiere(JSON.stringify({ v, karten, tasche, aufgehoben, region }));
    expect(r.ok && r.stand.taler).toBe(0);
  });
  it("lässt Unbekanntes weg und meldet es", () => {
    const s = stand();
    const r = importiere(exportiere({ ...s, karten: { ...s.karten, gibtsnicht: "studiert", [KARTEN[3].id]: "quatsch" as never }, tasche: [...s.tasche, "zauberbohne"] }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.stand.karten.gibtsnicht).toBeUndefined();
    expect(r.stand.karten[KARTEN[3].id]).toBeUndefined();
    expect(r.stand.tasche).not.toContain("zauberbohne");
    expect(r.hinweise.length).toBe(2);
  });
  it("weist Fremdes zurück, ohne etwas zu verändern", () => {
    for (const t of ["", "kein json", "[]", "42", "{}", JSON.stringify({ spiel: "tetris", version: 1, stand: stand() }), JSON.stringify({ spiel: "bestiarium", version: 99, stand: stand() }),
      JSON.stringify({ spiel: "bestiarium", version: 1, stand: { v: 2 } }), JSON.stringify({ v: 1, karten: [], tasche: [] })]) {
      const r = importiere(t);
      expect(r.ok, t.slice(0, 30)).toBe(false);
    }
  });
  it("Verlies-Gang und ungültige Taler kommen nicht mit", () => {
    const r = importiere(exportiere({ ...stand(), taler: -5, verlies: { key: "forest:1", raum: 2, verbraucht: [] } }));
    expect(r.ok && r.stand.taler).toBe(0);
    expect(r.ok && r.stand.verlies).toBeUndefined();
  });
  it("Dateiname trägt das Datum", () => expect(dateiName(new Date("2026-12-11T10:00:00Z"))).toBe("bestiarium-spielstand-2026-12-11.json"));
});

describe("Karten, die es früher doppelt gab", () => {
  it("Wechselbalg und Irrlicht gibt es nur noch einmal, alte Spielstände werden zusammengeführt", async () => {
    const { KARTEN } = await import("@/lib/bestiarium/daten");
    const { ersetzeAlteKarten, leererStand } = await import("@/lib/bestiarium/stand");
    const namen = KARTEN.map(k => (k.name.de || k.name.en || "").toLowerCase());
    expect(new Set(namen).size).toBe(namen.length);
    const alt = { ...leererStand(), karten: { wechselbalg: "studiert", changeling: "getroffen", wisp: "getroffen" } as Record<string, "getroffen" | "studiert">, deck: ["wechselbalg", "changeling"], favoriten: ["wisp"], kopien: { wechselbalg: 1, changeling: 2 } };
    const neu = ersetzeAlteKarten(alt);
    expect(neu.karten).toEqual({ changeling: "studiert", "will-o-the-wisp": "getroffen" });
    expect(neu.deck).toEqual(["changeling"]);
    expect(neu.favoriten).toEqual(["will-o-the-wisp"]);
    expect(neu.kopien).toEqual({ changeling: 3 });
    expect(ersetzeAlteKarten(neu)).toBe(neu);
  });
});
