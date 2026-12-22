// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "fs";
import { join } from "path";
import sharp from "sharp";
import { KLIMA_BILD, KLIMA_HAUPT, KLIMA_TYPEN, klimaVon, pixelBei } from "@/lib/karten/koeppen";

describe("Köppen-Geiger auf dem Globus", () => {
  let bild: Buffer, b = 0, h = 0;
  beforeAll(async () => {
    const r = await sharp(join(process.cwd(), "public", KLIMA_BILD)).extractChannel(0).raw().toBuffer({ resolveWithObject: true });
    bild = r.data; b = r.info.width; h = r.info.height;
  });
  const typ = (breite: number, laenge: number) => klimaVon(bild[pixelBei(breite, laenge, b, h)], "typen")?.id ?? null;

  it("bekannte Orte haben ihr Klima", () => {
    expect(typ(50.98, 11.03)).toBe("Cfb"); // Erfurt
    expect(typ(23, 10)).toBe("BWh"); // Sahara
    expect(typ(-3, -62)).toMatch(/^A[fm]$/); // Amazonas
    expect(typ(-89, 0)).toBe("EF");
    expect(typ(0, -30)).toBeNull(); // Atlantik
  });
  it("jeder Typ gehört zu einer Hauptzone", () => {
    expect(KLIMA_TYPEN).toHaveLength(30);
    KLIMA_TYPEN.forEach((t, i) => expect(klimaVon(i + 1, "haupt")?.id).toBe(t.id[0]));
  });
  const katalog = join(process.cwd(), "../data/karten/ebenen.json");
  it.runIf(existsSync(katalog))("Farben und Reihenfolge wie im Atlas", () => {
    const ebenen = JSON.parse(readFileSync(katalog, "utf8")).ebenen as { id: string; darstellung?: { werte: { wert: string; text: string; farbe: string }[] } }[];
    for (const [id, liste] of [["welt-klima-haupt", KLIMA_HAUPT], ["welt-klima-typen", KLIMA_TYPEN]] as const)
      expect(ebenen.find((e) => e.id === id)!.darstellung!.werte.map((w) => ({ id: w.wert, name: w.text, farbe: w.farbe }))).toEqual(liste);
  });
});
