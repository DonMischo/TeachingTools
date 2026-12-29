// Die Abfragemaschine: lesen, rechnen, ändern, Fehlertexte; nichts Getipptes wird ausgeführt.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FEST } from "@/lib/akte/fall";
import { frage, fuehreAus, passtMuster } from "@/lib/akte/sql/rechnen";
import { SqlFehler, type Datenbank } from "@/lib/akte/sql/typen";

const DB: Datenbank = { tabellen: [
  { name: "leute", spalten: [{ name: "id", art: "zahl", schluessel: true }, { name: "name", art: "text" }, { name: "alter_j", art: "zahl" }], zeilen: [{ id: 1, name: "Ada", alter_j: 12 }, { id: 2, name: "Bo", alter_j: 15 }, { id: 3, name: "Cleo", alter_j: 12 }, { id: 4, name: "Ole", alter_j: null }] },
  { name: "tiere", spalten: [{ name: "tier_id", art: "zahl", schluessel: true }, { name: "id", art: "zahl", zeigtAuf: "leute" }, { name: "art", art: "text" }], zeilen: [{ tier_id: 1, id: 1, art: "Hund" }, { tier_id: 2, id: 1, art: "Katze" }, { tier_id: 3, id: 3, art: "Hund" }] },
] };
const w = (s: string) => frage(DB, s).zeilen.map(z => z.werte), ids = (wo: string) => w(`SELECT id FROM leute WHERE ${wo}`).flat();
const fehler = (s: string, db = DB) => { try { fuehreAus(db, s); } catch (e) { if (e instanceof SqlFehler) return e; throw e; } throw new Error("kein Fehler: " + s); };

describe("SELECT", () => {
  it("Vergleiche, AND vor OR, Klammern, NOT", () => {
    expect(ids("alter_j = 12")).toEqual([1, 3]); expect(ids("alter_j <> 12")).toEqual([2]); expect(ids("alter_j >= 13")).toEqual([2]);
    expect(ids("name = 'Bo' OR name = 'Ada' AND alter_j = 15")).toEqual([2]); expect(ids("(name = 'Bo' OR name = 'Ada') AND alter_j = 12")).toEqual([1]);
    expect(ids("NOT name = 'Bo' AND alter_j = 12")).toEqual([1, 3]); expect(ids("NOT (name = 'Bo' OR alter_j = 12)")).toEqual([4]);
  });
  it("BETWEEN, IN, LIKE, IS NULL, auch verneint", () => {
    expect(ids("alter_j BETWEEN 12 AND 14")).toEqual([1, 3]); expect(ids("name IN ('Ada', 'Ole')")).toEqual([1, 4]); expect(ids("name NOT IN ('Ada', 'Ole')")).toEqual([2, 3]);
    expect(ids("name LIKE '%o'")).toEqual([2, 3]); expect(ids("name LIKE '_da'")).toEqual([1]); expect(ids("alter_j IS NULL")).toEqual([4]); expect(ids("alter_j IS NOT NULL")).toEqual([1, 2, 3]);
  });
  it("LIKE bleibt auch bei bösen Mustern schnell", () => { const t = performance.now(); expect(passtMuster("a".repeat(400), "%a".repeat(60) + "b")).toBe(false); expect(performance.now() - t).toBeLessThan(500); });
  it("sortiert, begrenzt, benennt um", () => {
    expect(w("SELECT name FROM leute ORDER BY alter_j DESC, name DESC LIMIT 2")).toEqual([["Bo"], ["Cleo"]]); expect(frage(DB, "SELECT name AS wer FROM leute ORDER BY wer LIMIT 1").spalten).toEqual(["wer"]); expect(w("SELECT DISTINCT alter_j FROM leute WHERE alter_j > 0")).toEqual([[12], [15]]);
  });
  it("JOIN: eine Zeile je Paar, mit Herkunft", () => {
    const e = frage(DB, "SELECT leute.name, art FROM leute JOIN tiere ON leute.id = tiere.id"); expect(e.zeilen.map(z => z.werte)).toEqual([["Ada", "Hund"], ["Ada", "Katze"], ["Cleo", "Hund"]]); expect(e.zeilen[1].herkunft).toEqual({ leute: [0], tiere: [1] });
    expect(w("SELECT l.name FROM leute AS l JOIN tiere t ON l.id = t.id WHERE t.art = 'Katze'")).toEqual([["Ada"]]);
  });
  it("zählt, gruppiert, HAVING, MIN und MAX", () => {
    expect(w("SELECT art, COUNT(*) FROM tiere GROUP BY art ORDER BY COUNT(*) DESC")).toEqual([["Hund", 2], ["Katze", 1]]); expect(w("SELECT art FROM tiere GROUP BY art HAVING COUNT(*) > 1")).toEqual([["Hund"]]);
    expect(w("SELECT COUNT(*), COUNT(alter_j), COUNT(DISTINCT alter_j), MIN(name), MAX(name), AVG(alter_j), SUM(alter_j) FROM leute")).toEqual([[4, 3, 2, "Ada", "Ole", 13, 39]]); expect(w("SELECT COUNT(*) FROM leute WHERE id = 99")).toEqual([[0]]);
  });
  it("nimmt jede Art Anführungszeichen und Groß- und Kleinschreibung", () => { expect(ids("name = „ada“")).toEqual([1]); expect(w("select name from LEUTE where ID = 1;")).toEqual([["Ada"]]); });
});

describe("INSERT, UPDATE, DELETE", () => {
  it("ändert eine Kopie und vergibt Nummern", () => {
    const e = fuehreAus(DB, "INSERT INTO leute (name) VALUES ('Uwe')"); if (e.art !== "aenderung") throw new Error(); expect(e.db.tabellen[0].zeilen.at(-1)).toEqual({ id: 5, name: "Uwe", alter_j: null }); expect(DB.tabellen[0].zeilen).toHaveLength(4);
    const u = fuehreAus(DB, "UPDATE leute SET alter_j = 13 WHERE id = 1"); if (u.art !== "aenderung") throw new Error(); expect(u.anzahl).toBe(1); expect(u.db.tabellen[0].zeilen[0].alter_j).toBe(13); expect(DB.tabellen[0].zeilen[0].alter_j).toBe(12);
    const d = fuehreAus(DB, "DELETE FROM leute WHERE name = 'Bo'"); if (d.art !== "aenderung") throw new Error(); expect(d.db.tabellen[0].zeilen.map(z => z.id)).toEqual([1, 3, 4]);
  });
  it("Schlüssel bleiben eindeutig, Verweise zeigen nie ins Leere", () => {
    expect(fehler("INSERT INTO leute (id, name) VALUES (1, 'X')").message).toMatch(/nur einmal/); expect(fehler("DELETE FROM leute WHERE id = 1").message).toMatch(/lässt das nicht zu/); expect(fehler("INSERT INTO tiere (id, art) VALUES (9, 'Hund')").message).toMatch(/lässt das nicht zu/);
  });
});

describe("Fehler helfen weiter", () => {
  it.each([
    ["SELECT * FROM leutee", /gibt es nicht/, 14], ["SELECT * FROM leute WHERE name = Ada", /Anführungszeichen/, 33], ["SELECT * FROM leute WHERE id = '1'", /ohne Anführungszeichen/, 31], ["SELECT * FROM leute WHERE name = 'Ada", /zweite Anführungszeichen/, 33],
    ["SELECT * FROM leute ORDER BY id WHERE id = 1", /falschen Stelle/, 32], ["SELECT id FROM leute JOIN tiere ON leute.id = tiere.id", /mehreren Tabellen/, 7], ["SELECT name, COUNT(*) FROM leute GROUP BY alter_j", /nicht überall gleich/, 7], ["SELECT * FROM leute WHERE COUNT(*) > 1", /HAVING/, 26], ["", /Fang mit SELECT an/, 0], ["DROP TABLE leute", /beginnt mit SELECT/, 0],
  ] as const)("%s", (s, text, pos) => { const f = fehler(s); expect(f.message).toMatch(text); expect(f.pos).toBe(pos); });
  it("Namen aus dem Innenleben von JavaScript sind nur unbekannte Spalten", () => { for (const n of ["constructor", "__proto__", "toString"]) expect(fehler(`SELECT ${n} FROM leute`).message).toMatch(/gibt es nicht/); });
  it("zu lang, zu tief, zu viele Zeilen", () => {
    expect(fehler("SELECT " + "a".repeat(3000)).message).toMatch(/zu lang/); expect(fehler("SELECT * FROM leute WHERE " + "(".repeat(60) + "id = 1").message).toMatch(/Klammern/);
    expect(fehler("SELECT * FROM besuche a JOIN besuche b ON a.besuch_id > 0", FEST).message).toMatch(/zu viele Zeilen/);
  });
  it("führt nichts Getipptes aus", () => {
    for (const d of readdirSync(join(process.cwd(), "src/lib/akte/sql"))) expect(readFileSync(join(process.cwd(), "src/lib/akte/sql", d), "utf8").replace(/\/\*[\s\S]*?\*\//g, ""), d).not.toMatch(/\beval\(|new Function|Function\(|import\(|new RegExp/);
  });
});
