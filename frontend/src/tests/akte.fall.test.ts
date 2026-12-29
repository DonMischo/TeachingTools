// Der Fall lässt sich von Anfang bis Ende lösen, und die Hinweise führen auf genau eine Person.
import { describe, expect, it } from "vitest";
import { AUFGABEN } from "@/lib/akte/aufgaben";
import { bau, moeglich, ohneKasten, sql } from "@/lib/akte/bau";
import { FEST, HINWEISE, PROBE, taeter, verdaechtige } from "@/lib/akte/fall";
import { pruefeAbfrage } from "@/lib/akte/pruefen";
import { frage } from "@/lib/akte/sql/rechnen";
import { ATTRIBUTE, falscheZellen, MODELL, RIESENLISTE, schluesselUrteil } from "@/lib/akte/kaesten";

const z = (i: number) => frage(FEST, HINWEISE[i].ziel.muster).zeilen.length, ok = (i: number, s: string) => pruefeAbfrage(s, HINWEISE[i].ziel, FEST, PROBE);

describe("der Fall", () => {
  it("jeder Hinweis macht den Kreis kleiner, am Ende bleibt genau eine Person", () => {
    expect([0, 1, 2, 3].map(z)).toEqual([23, 12, 8, 6]); expect(z(4)).toBe(8); expect(verdaechtige(FEST)).toHaveLength(3); expect(taeter(FEST)).toHaveLength(1);
    const w = frage(FEST, HINWEISE[6].ziel.muster).zeilen; expect(w.filter(x => x.anzahl === 5)).toHaveLength(3); expect(w[0].anzahl).toBe(5);
    // Ohne den Waffel-Hinweis oder ohne das Podest bliebe der Fall offen
    const satt = w.filter(x => x.anzahl === 5).map(x => FEST.tabellen[0].zeilen[x.herkunft.gaeste[0]].gast_id); expect(satt).toContain(taeter(FEST)[0]); expect(taeter(PROBE)).toHaveLength(1);
  });
  it("durchgespielt mit Blöcken, so wie die Tipps es sagen", () => {
    let b = HINWEISE[0].start; const gast = (s: string, wert: string, op: "=" | ">=" = "=", nicht = false) => ({ spalte: `gaeste.${s}`, op, wert, nicht }), da = (i: number) => { const u = ok(i, sql(b)); expect(u.text, HINWEISE[i].id).toBe(""); expect(u.ok).toBe(true); };
    b = { ...b, reihen: [[gast("kopf", "Kappe")]] }; da(0); expect(HINWEISE[1].start.reihen).toEqual([[expect.objectContaining({ wert: "Kappe" })]]);
    b = { ...b, reihen: [...b.reihen, [gast("shirt", "blau"), gast("shirt", "grün")]] }; da(1); b = { ...b, reihen: [...b.reihen, [gast("klasse", "10", "=", true)]] }; da(2); b = { ...b, reihen: [...b.reihen, [gast("groesse", "155", ">=")]], ordnung: { nach: "gaeste.groesse", ab: true } }; da(3);
    const tat = [[{ spalte: "besuche.stand_id", op: "=" as const, wert: "4" }], [{ spalte: "besuche.zeit", op: "zwischen" as const, wert: "15:40", bis: "16:00" }]];
    b = bau({ von: "besuche", reihen: tat }); da(4); b = { ...HINWEISE[5].start, dazu: ["besuche"], reihen: [...HINWEISE[5].start.reihen, ...tat] }; da(5);
    b = bau({ dazu: ["besuche"], reihen: [[{ spalte: "besuche.stand_id", op: "=", wert: "1" }]], gruppe: "gaeste.name", ordnung: { nach: "COUNT(*)", ab: true } }); da(6);
  });
  it("kein Startbaukasten löst den Hinweis schon, jedes Muster besteht", () => HINWEISE.forEach((h, i) => { expect(ok(i, h.ziel.muster).ok, h.id).toBe(true); expect(ok(i, sql(h.start)).ok, h.id).toBe(false); }));
  it("falsche Antworten bekommen einen passenden Satz", () => {
    expect(ok(1, "SELECT * FROM gaeste WHERE kopf = 'Kappe' AND shirt = 'blau' AND shirt = 'grün'").text).toMatch(/Niemand bleibt/); const u = ok(1, "SELECT * FROM gaeste WHERE kopf = 'Kappe' AND shirt = 'blau' OR shirt = 'grün'"); expect(u.text).toMatch(/zu viel/); expect(u.zuviel!.length).toBeGreaterThan(0);
    expect(ok(3, "SELECT * FROM gaeste WHERE kopf = 'Kappe' AND shirt IN ('blau','grün') AND klasse <> 10 AND groesse >= 155 ORDER BY groesse").text).toMatch(/Reihenfolge/); expect(ok(5, HINWEISE[3].ziel.muster).ok).toBe(false); expect(ok(0, "DELETE FROM besuche").text).toMatch(/SELECT/);
  });
  it("Nummern aufzählen gilt nicht: Auf dem zweiten Fest wären es die Falschen", () => {
    const n = frage(FEST, HINWEISE[0].ziel.muster).zeilen.map(x => x.werte[0]); expect(ok(0, `SELECT * FROM gaeste WHERE gast_id IN (${n.join(",")})`).text).toMatch(/nur zufällig/);
  });
});

describe("SQL-Aufgaben", () => {
  it.each(AUFGABEN.map(a => [a.id, a] as const))("%s: Muster besteht, leeres Gerüst nicht", (_, a) => { expect(pruefeAbfrage(a.ziel.muster, a.ziel, FEST, PROBE)).toMatchObject({ ok: true }); expect(frage(FEST, a.ziel.muster).zeilen.length).toBeGreaterThan(0); expect(pruefeAbfrage(a.geruest, a.ziel, FEST, PROBE).ok).toBe(false); });
  it("»Die drei Größten« ist eindeutig", () => { for (const db of [FEST, PROBE]) { const g = frage(db, "SELECT groesse FROM gaeste ORDER BY groesse DESC LIMIT 4").zeilen.map(x => x.werte[0]); expect(g[2], "Platz 3 und 4 gleich groß").not.toBe(g[3]); } });
  it("die Klammer im Klassenfoto macht einen Unterschied", () => expect(pruefeAbfrage("SELECT * FROM gaeste WHERE klasse = 5 OR klasse = 6 AND NOT shirt = 'rot'", AUFGABEN[2].ziel, FEST, PROBE).ok).toBe(false));
});

describe("Baukasten", () => {
  it("Klammern nur, wo sie gebraucht werden; Texte werden sicher eingepackt", () => {
    const o = [{ spalte: "gaeste.name", op: "=" as const, wert: "O'X" }, { spalte: "gaeste.klasse", op: "=" as const, wert: "7" }]; expect(sql(bau({ reihen: [o] }))).toBe("SELECT *\nFROM gaeste\nWHERE name = 'O''X' OR klasse = 7"); expect(sql(bau({ reihen: [o, [o[1]]] }))).toContain("WHERE (name = 'O''X' OR klasse = 7)\n  AND klasse = 7");
  });
  it("ein weggelegter Kasten nimmt seine Bedingungen mit", () => {
    const b = bau({ dazu: ["besuche", "staende"], reihen: [[{ spalte: "staende.name", op: "=", wert: "Torwand" }], [{ spalte: "gaeste.klasse", op: "=", wert: "7" }]] }); expect(ohneKasten(b, "besuche")).toMatchObject({ dazu: [], reihen: [[{ spalte: "gaeste.klasse" }]] }); expect(moeglich(bau())).toEqual(["besuche"]);
  });
});

describe("Drei Kästen", () => {
  it("Junas Zeilen, Schlüssel, Modell", () => {
    expect(falscheZellen(new Set([0, 3, 8, 11]))).toEqual({ offen: [], fremd: [] }); expect(RIESENLISTE[0].name).toMatch(/^Juna/);
    expect(schluesselUrteil(FEST, ["besuche.gast_id", "gaeste.gast_id"]).ok).toBe(true); expect(schluesselUrteil(FEST, ["gaeste.gast_id", "staende.stand_id"]).text).toMatch(/zufällig gleich/); expect(schluesselUrteil(FEST, ["gaeste.name", "staende.stand_id"]).text).toMatch(/keinen einzigen/);
    for (const a of ATTRIBUTE) expect(MODELL.map(m => m.id)).toContain(a.ort);
  });
});
