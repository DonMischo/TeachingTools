import { describe, expect, it } from "vitest";
import { DINGE, KOEDER_REZEPTE, rezeptFuer, schmieden, verkaufen } from "@/lib/bestiarium/gegenstaende";
import { HIMMELSTORE } from "@/lib/bestiarium/himmel";
import { leererStand, type Stand } from "@/lib/bestiarium/stand";
import { SPIELBARE_REGIONEN } from "@/lib/bestiarium/daten";
import { DORFLEUTE, KARTEN_DER_REGIONEN, NACHBARN, STADT, wegOffen } from "@/lib/bestiarium/welt";
import { gebietStufe } from "@/lib/bestiarium/stufen";
import { KUNDE, ZUGAENGE, kundeErhalten, kundeVon, torZustand, zugangFehlt, zugangFuer } from "@/lib/bestiarium/zugang";

const mit = (extra: Partial<Stand>): Stand => ({ ...leererStand(), ...extra });

describe("Zugang zu den höheren Gebieten", () => {
  it("verlangt nur in höheren Gebieten etwas, und jedes Ding gibt es wirklich", () => {
    for (const z of ZUGAENGE) {
      expect(gebietStufe(z.region)).toBeGreaterThanOrEqual(3);
      const d = DINGE[z.ding];
      expect(d, z.ding).toBeDefined();
      expect(d.art).toBe("reise");
      expect(d.einmalig).toBe(true);
      // man bekommt es: beim Fallensteller oder von jemandem, der es weitergibt
      expect(!!rezeptFuer(z.ding) || KUNDE.some(k => k.ding === z.ding), z.ding).toBe(true);
    }
    expect(zugangFehlt(leererStand(), "forest")).toBeNull();
    expect(zugangFehlt(leererStand(), "village")).toBeNull();
  });

  it("lässt hinein, sobald man das Ding dabeihat oder es schon gefertigt hat", () => {
    expect(zugangFehlt(leererStand(), "moor")?.ding).toBe("moorschuhe");
    expect(zugangFehlt(mit({ tasche: ["moorschuhe"] }), "moor")).toBeNull();
    expect(zugangFehlt(mit({ gefertigt: ["fackel"] }), "caves")).toBeNull();
    expect(zugangFehlt(mit({ tasche: ["fackel"] }), "mountains")?.ding).toBe("bergausruestung");
  });

  it("prüft den Hüter getrennt: ein offener Weg kann trotzdem Reisebedarf brauchen", () => {
    const s = mit({ hueter: ["forest"] });
    expect(wegOffen(s, "forest", "moor")).toBe(true);
    expect(zugangFehlt(s, "moor")).not.toBeNull();
  });

  it("jedes Gebiet ist über die Wege am Kartenrand und das Himmelstor erreichbar, nur die Unterwelt nicht", () => {
    // vom Dorf aus: in jedem erreichten Gebiet den Hüter besiegen und durch jeden offenen Ausgang weiter
    const da = new Set<string>(["village"]);
    for (let neu = true; neu;) {
      neu = false;
      const s = mit({ hueter: [...da] });
      for (const hier of da) for (const a of KARTEN_DER_REGIONEN[hier].ausgaenge ?? [])
        if (a.ziel !== STADT && !da.has(a.ziel) && wegOffen(s, hier, a.ziel)) { da.add(a.ziel); neu = true; }
      for (const tor of HIMMELSTORE) if (da.has(tor.ort) && !da.has(tor.ziel) && torZustand(s, tor) !== "zu") { da.add(tor.ziel); neu = true; }
    }
    expect(SPIELBARE_REGIONEN.filter(r => !da.has(r))).toEqual(["underworld"]);
  });

  it("jedes Gebiet ab Stufe 3 hat eine Bedingung, auch die Kulturdörfer", () => {
    const hoch = SPIELBARE_REGIONEN.filter(r => gebietStufe(r) >= 3);
    expect(hoch).toContain("village_china");
    for (const r of hoch) expect(zugangFuer(r), r).toBeDefined();
  });

  it("der Fallensteller fertigt jede Ausrüstung einmal, verkaufen lässt sie sich nicht", () => {
    const mitRezept = ZUGAENGE.filter(z => rezeptFuer(z.ding));
    expect(mitRezept.map(z => z.ding)).toEqual(expect.arrayContaining(["moorschuhe", "bergausruestung", "sonnenhut", "wasserschlauch", "oelpapierschirm"]));
    for (const { ding: id, region } of mitRezept) {
      const r = KOEDER_REZEPTE.find(x => x.id === id)!;
      expect(r.einmalig, id).toBe(true);
      const zutaten = Object.entries(r.zutaten).flatMap(([z, n]) => Array<string>(n).fill(z));
      const s = schmieden(mit({ taler: 500, tasche: [...zutaten, ...zutaten] }), id);
      expect(s.tasche.filter(x => x === id)).toHaveLength(1);
      expect(schmieden(s, id)).toBe(s);   // ein zweites Mal geht nicht
      expect(zugangFehlt(s, region)).toBeNull();
      expect(verkaufen(s, id).tasche).toContain(id);
    }
  });

  it("Wissen gibt jemand, der wirklich dort wohnt, in einem Nachbargebiet des Ziels", () => {
    for (const k of KUNDE) {
      expect(DORFLEUTE[k.ort]?.some(n => n.id === k.person), `${k.ort}:${k.person}`).toBe(true);
      const z = ZUGAENGE.find(x => x.ding === k.ding)!;
      expect(z, k.ding).toBeDefined();
      expect(NACHBARN[z.region], z.region).toContain(k.ort);
    }
  });

  it("der Einsiedler im Gebirge gibt die Skizze des Hainwegs einmal weiter", () => {
    const k = kundeVon("mountains", "einsiedler")!;
    expect(k.ding).toBe("hainskizze");
    expect(DORFLEUTE.mountains.some(n => n.id === "einsiedler")).toBe(true);
    const s = kundeErhalten(leererStand(), k);
    expect(s.tasche).toEqual(["hainskizze"]);
    expect(kundeErhalten(s, k)).toBe(s);
    expect(zugangFehlt(s, "mythic_forest")).toBeNull();
  });
});
