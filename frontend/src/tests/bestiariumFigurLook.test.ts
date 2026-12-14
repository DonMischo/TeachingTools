import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { HAARFORMEN, KLEIDER, VORLAGEN, ZUBEHOER, kodiere, leseLook, schichten, zufallsLook } from "@/lib/bestiarium/figurLook";

describe("Aussehen der Spielfigur", () => {
  it("Text und Aussehen gehen hin und zurück", () => {
    for (const v of VORLAGEN) expect(leseLook(kodiere(v.look))).toEqual(v.look);
  });
  it("alte Kennungen werden zur Vorlage, Unlesbares zur ersten", () => {
    expect(leseLook("magierin")).toEqual(VORLAGEN.find(v => v.id === "magierin")!.look);
    expect(leseLook("v2.x.99.nix.99.nix.99.99.99.nix").haar).toBe("kurz");
    expect(leseLook(null)).toEqual(VORLAGEN[0].look);
  });
  it("es gibt Vorlagen für Frauen und Männer, und der Zufall folgt dem Geschlecht", () => {
    expect(VORLAGEN.filter(v => v.look.g === "w").length).toBeGreaterThanOrEqual(8);
    expect(VORLAGEN.filter(v => v.look.g === "m").length).toBeGreaterThanOrEqual(8);
    expect(zufallsLook("w").g).toBe("w");
    expect(zufallsLook("m", () => 0.99).kleid).not.toBe("kleid");
  });
  it("jede Schicht gibt es als Datei", () => {
    const dateien = [
      ...["m", "w"].map(g => `koerper_${g}`), ...HAARFORMEN.map(h => `haar_${h.id}`), ...KLEIDER.map(k => `kleid_${k.id}`), ...ZUBEHOER.map(z => `zub_${z.id}`),
    ];
    for (const d of dateien) expect(existsSync(`public/bestiarium/figuren/teile/${d}.png`), d).toBe(true);
    expect(schichten(VORLAGEN[0].look)).toEqual(["koerper_m", "kleid_hemd", "haar_kurz", "zub_keins"]);
  });
});
