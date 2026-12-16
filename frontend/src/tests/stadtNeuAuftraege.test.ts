import { describe, expect, it } from "vitest";
import { erzeuge } from "@/lib/gelaende/gelaende";
import { NEU_AUFTRAEGE } from "@/lib/stadt/neu/auftraege";
import { rat } from "@/lib/stadt/neu/rat";
import { BAUTEN, type BauArt } from "@/lib/stadt/neu/regeln";
import { gruende, lehrlingZug, suche } from "@/lib/stadt/neu/spieler";
import { alsText, ausText } from "@/lib/stadt/neu/speicher";
import { baue, bewohner, hatDienst, neueWelt, pruefe, schritt, type Welt } from "@/lib/stadt/neu/welt";

const g = erzeuge({ art: "flusstal", seed: 12, fluss: true, relief: 1 });
const alleZiele = (w: Welt, id: string) => NEU_AUFTRAEGE.find(a => a.id === id)!.ziele.every(z => z.pruefe(w).ok);
const setze = (w: Welt, art: BauArt, i: number, j: number, weit = 220) => { const p = suche(w, art, i, j, 0, weit); return !!p && !!baue(w, art, p[0], p[1]); };

describe("Planungsaufträge (neu)", () => {
  it("auf leerem Land ist kein Ziel erfüllt", () => {
    const w = neueWelt(g, 12);
    for (const a of NEU_AUFTRAEGE) for (const z of a.ziele) expect(z.pruefe(w).ok, `${a.id}/${z.id}`).toBe(false);
  });

  it("jeder Auftrag ist mit den normalen Regeln lösbar", () => {
    const w = neueWelt(g, 12);
    gruende(w);
    const offen = new Set(NEU_AUFTRAEGE.map(a => a.id));
    const spiele = (schritte: number) => {
      for (let t = 1; t <= schritte; t++) {
        if (t % 5 === 0) lehrlingZug(w);
        schritt(w);
        if (t % 30 === 0) for (const id of [...offen]) if (alleZiele(w, id)) offen.delete(id);
      }
    };
    spiele(1800);
    expect([...offen]).toEqual(["neu-wege"]);
    // »kurze Wege« braucht, was der Testspieler nicht tut: zweiter Markt und nachverdichtete Dienste
    for (let runde = 0; runde < 12 && offen.size; runde++) {
      if (w.bauten.filter(b => b.art === "markt").length < 2) setze(w, "markt", w.bauten[0].i, w.bauten[0].j);
      for (const [art, d] of [["brunnen", "wasser"], ["kapelle", "glaube"], ["kirche", "kirche"]] as const) {
        const ohne = [...w.haeuser.keys()].filter(id => !hatDienst(w, w.nachId.get(id)!, d));
        if (ohne.length <= w.haeuser.size * 0.04) continue;
        const p = w.nachId.get(ohne[Math.floor(ohne.length / 2)])!;
        setze(w, art, Math.round(p.x), Math.round(p.y));
      }
      spiele(120);
    }
    expect([...offen]).toEqual([]);
  }, 90_000); // ein ganzes Spiel: unter Last deutlich über der üblichen Grenze
});

describe("Sandkasten (neu)", () => {
  it("alles ist frei und umsonst, Siedler kommen ohne Betriebe, Dienste zählen weiter", () => {
    const w = neueWelt(g, 12, true);
    expect(w.frei.size).toBe(Object.keys(BAUTEN).length);
    expect(w.ereignisse).toEqual([]);
    expect(gruende(w)).toBe(true);
    const m = w.bauten[0];
    const p = suche(w, "dom", m.i + 2, m.j + 2)!;
    expect(pruefe(w, "dom", p[0], p[1])).toMatchObject({ ok: true, taler: 0, zukauf: 0 });
    setze(w, "brunnen", m.i + 2, m.j + 2);
    for (let t = 0; t < 120; t++) schritt(w);
    expect(bewohner(w)[0]).toBeGreaterThan(150);
    expect(bewohner(w)[1]).toBe(0); // ohne Kapelle bleibt es bei Siedlern
    setze(w, "kapelle", m.i + 2, m.j + 2);
    for (let t = 0; t < 300; t++) schritt(w);
    expect(bewohner(w)[1]).toBeGreaterThan(0);
    expect(rat(w).join(" ")).not.toMatch(/Nahrung|unbesetzt|Zeit für den Dom/);
  });

  it("der Spielstand bleibt ein Sandkasten", () => {
    const w = neueWelt(g, 12, true);
    gruende(w);
    const geladen = ausText(alsText(w), g)!;
    expect(geladen.sandkasten).toBe(true);
    expect(ausText(alsText(neueWelt(g, 12)), g)!.sandkasten).toBe(false);
  });
});
