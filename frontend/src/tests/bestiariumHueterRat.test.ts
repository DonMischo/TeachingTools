import { describe, expect, it } from "vitest";
import { startkarten } from "@/lib/bestiarium/deck";
import { ERFOLGE_LISTE } from "@/lib/bestiarium/erfolgeListe";
import { HUETER_RANG } from "@/lib/bestiarium/gegner";
import { abstandZu, naechsterHueter, stufeVon } from "@/lib/bestiarium/stufen";
import type { Stand } from "@/lib/bestiarium/stand";

const stand = (x: Partial<Stand>): Stand => ({ region: "village", karten: {}, ...x }) as Stand;
const rang = (r: string) => HUETER_RANG[r] ?? 3;

describe("Rat zum nächsten Hüter", () => {
  it("schickt nicht zur Burgherrin, wenn sie einen Gesellen ablehnt", () => {
    const s = stand({ hueter: ["village", "forest", "waters", "pruefung:1", "dark_forest"] });
    expect(stufeVon(s).nr).toBe(2);
    // Hüter spielen eine Stufe über ihrem Gebiet: Die Burg (Gebiet der Stufe 2) hat Rang 3, ein Geselle fordert sie also noch
    expect(rang("castle")).toBe(3);
    // Wäre ihr Rang zwei Stufen über dem Gesellen, wiese der Rat an ihr vorbei
    const strenger = (r: string) => (r === "castle" ? 5 : rang(r));
    expect(abstandZu(2, strenger("castle"))).toBe("zuhoch");
    const rat = naechsterHueter(s, strenger);
    expect(rat?.region).not.toBe("castle");
    expect(abstandZu(stufeVon(s).nr, strenger(rat!.region))).not.toBe("zuhoch");
  });
  it("ohne Ränge bleibt es bei der Reihenfolge der Gebiete", () => {
    expect(naechsterHueter(stand({ hueter: ["village", "forest", "waters", "pruefung:1", "dark_forest"] }))?.region).toBe("castle");
  });
});

describe("Erster Fang", () => {
  const ersterFang = ERFOLGE_LISTE.find(e => e.id === "karten_1")!;
  it("zählt die geschenkten Startkarten nicht", () => {
    const karten = Object.fromEntries(startkarten("village").map(id => [id, "getroffen"])) as Stand["karten"];
    expect(ersterFang.pruefe(stand({ karten, startkarten: true }), { typ: "stand" })).toBe(false);
  });
  it("gilt, sobald eine Karte dazukommt", () => {
    const start = startkarten("village");
    expect(start.length).toBeGreaterThan(0);
    const karten = Object.fromEntries(start.map(id => [id, "getroffen"])) as Stand["karten"];
    karten["__neu"] = "getroffen";
    expect(ersterFang.pruefe(stand({ karten, startkarten: true }), { typ: "stand" })).toBe(true);
  });
});
