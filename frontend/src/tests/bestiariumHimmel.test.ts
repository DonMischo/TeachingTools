import { describe, expect, it } from "vitest";
import { HIMMELSTORE } from "@/lib/bestiarium/himmel";
import { leererStand, type Stand } from "@/lib/bestiarium/stand";
import { gebietStufe } from "@/lib/bestiarium/stufen";
import { SPIELBARE_REGIONEN } from "@/lib/bestiarium/daten";
import { begehbar, DORFLEUTE, erreichbar as zuFuss, KARTEN_DER_REGIONEN, wegOffen, type Punkt } from "@/lib/bestiarium/welt";
import { erweitere } from "@/lib/bestiarium/umland";
import { STANDARD_SAAT, truhen, weltFuer, wesenPlan } from "@/lib/bestiarium/weltbau";
import { KARTEN } from "@/lib/bestiarium/daten";
import { torZustand } from "@/lib/bestiarium/zugang";

const mit = (s: Partial<Stand>): Stand => ({ ...leererStand(), ...s });
const tor = (ort: string) => HIMMELSTORE.find(t => t.ort === ort)!;

/** Alle Felder, die man von `ab` aus zu Fuß erreicht */
function erreichbar(ort: string, ab: Punkt): Set<string> {
  const k = KARTEN_DER_REGIONEN[ort], da = new Set([ab.join()]), offen: Punkt[] = [ab];
  while (offen.length) {
    const [x, y] = offen.pop()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n: Punkt = [x + dx, y + dy];
      if (!da.has(n.join()) && begehbar(k, n)) { da.add(n.join()); offen.push(n); }
    }
  }
  return da;
}

describe("Himmelstor", () => {
  it("führt von einem Gebiet der Stufe 4 in den Himmel und wieder zurück", () => {
    expect(HIMMELSTORE.map(t => [t.ort, t.ziel])).toEqual([["mythic_forest", "sky"], ["sky", "mythic_forest"]]);
    expect(gebietStufe("mythic_forest")).toBe(4);
  });

  it("jeder Bogen steht frei und erreichbar in seiner Karte, und drüben kommt man vor dem Gegenstück an", () => {
    for (const t of HIMMELSTORE) {
      const karte = KARTEN_DER_REGIONEN[t.ort];
      expect(karte.objekte).toContainEqual({ art: "ruinenbogen", x: t.x, y: t.y });
      const da = erreichbar(t.ort, karte.start);
      for (const p of [[t.x, t.y], [t.x + 1, t.y], [t.x + 2, t.y], [t.x + 1, t.y + 1]] as Punkt[]) expect(da.has(p.join()), `${t.ort} ${p}`).toBe(true);
      expect(DORFLEUTE[t.ort].filter(l => Math.abs(l.p[0] - (t.x + 1)) <= 1 && Math.abs(l.p[1] - t.y) <= 1)).toEqual([]);
      const drueben = tor(t.ziel);
      expect(t.ankunft).toEqual([drueben.x + 1, drueben.y + 1]);
    }
  });

  it("ist der einzige Weg: kein Kartenrand führt in den Himmel oder hinaus, die Schätze dort bleiben erreichbar", () => {
    const welt = weltFuer(STANDARD_SAAT);
    expect(welt.orte.sky.ausgaenge).toEqual([]);
    for (const [ort, karte] of Object.entries(welt.orte)) expect((karte.ausgaenge ?? []).map(a => a.ziel), ort).not.toContain("sky");
    expect(wegOffen(mit({ hueter: [...SPIELBARE_REGIONEN] }), "mountains", "sky")).toBe(false);
    expect(truhen(welt, "sky").length).toBeGreaterThan(0);
  });

  it("hinter dem Rundweg bleibt keine Sackgasse zurück, und alles dort ist noch erreichbar", () => {
    const welt = weltFuer(STANDARD_SAAT);
    for (const [ort, ziel] of [["mountains", "sky"], ["sky", "mountains"]]) {
      const karte = welt.orte[ort], pfad = welt.umland[ort].pfade[ziel];
      const [ex, ey] = pfad[pfad.length - 1];
      expect(begehbar(karte, [ex, ey]) && karte.raster[ey][ex] === ",", ort).toBe(false);
      const da = new Set([karte.start.join()]), offen: Punkt[] = [karte.start];
      while (offen.length) {
        const [x, y] = offen.pop()!;
        for (const n of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as Punkt[])
          if (!da.has(n.join()) && begehbar(karte, n)) { da.add(n.join()); offen.push(n); }
      }
      const plaetze = [...truhen(welt, ort).map(t => t.p), ...wesenPlan(welt, ort, KARTEN.filter(k => k.region === ort)).standorte.filter(s => s.ort === ort).map(s => s.p)];
      expect(plaetze.filter(p => !da.has(p.join())), ort).toEqual([]);
    }
  });

  it("schneidet in keiner Klassenwelt beim Zuwachsen etwas vom Rest der Karte ab", () => {
    // 38, 73, 89 und 127 sind Welten, in denen am Stumpf noch anderes hängt
    for (const n of [...Array(30).keys(), 38, 73, 89, 127]) for (const ort of ["mountains", "sky"]) {
      const neu = erweitere(KARTEN_DER_REGIONEN[ort], ort, `klasse${n}`).karte, alt = { ...neu, raster: neu.platzRaster! };
      const vorher = zuFuss(alt), nachher = zuFuss(neu);
      const verloren = [...vorher.keys()].filter(i => vorher[i] && !nachher[i] && begehbar(neu, [i % neu.breite, Math.floor(i / neu.breite)]));
      expect(verloren, `${ort} klasse${n}`).toEqual([]);
    }
  });

  it("öffnet sich mit dem Hüter des Gebirges und den Federschwingen", () => {
    const hinauf = tor("mythic_forest");
    expect(torZustand(mit({}), hinauf)).toBe("zu");
    expect(torZustand(mit({ hueter: ["mountains"] }), hinauf)).toMatchObject({ region: "sky", ding: "federschwingen" });
    expect(torZustand(mit({ hueter: ["mountains"], tasche: ["federschwingen"] }), hinauf)).toBe("offen");
  });

  it("hinunter nur, wer auch sonst in den Mythischen Wald darf (Hainskizze)", () => {
    const hinab = tor("sky");
    expect(torZustand(mit({ hueter: ["mountains"], tasche: ["federschwingen"] }), hinab)).toMatchObject({ ding: "hainskizze" });
    expect(torZustand(mit({ hueter: ["mountains"], tasche: ["federschwingen", "hainskizze"] }), hinab)).toBe("offen");
  });
});
