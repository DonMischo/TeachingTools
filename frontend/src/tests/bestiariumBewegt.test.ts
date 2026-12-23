import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import BEWEGT from "@/lib/bestiarium/pixelbewegt.json";
import PIXEL from "@/lib/bestiarium/pixelfiguren.json";
import { gangMs, gangSpur, setzeGang } from "@/components/bestiarium/WesenBewegt";

const ORDNER = join(process.cwd(), "public/bestiarium/pixel/bewegt");

describe("Bewegte Pixelfiguren", () => {
  it("jeder Bogen liegt da, passt zu seinen Maßen und hat eine unbewegte Figur als Ersatz", () => {
    const pixel = new Set(PIXEL as string[]);
    for (const [id, [b, h, fuss]] of Object.entries(BEWEGT as unknown as Record<string, number[]>)) {
      const datei = join(ORDNER, `${id}.png`);
      expect(existsSync(datei), id).toBe(true);
      const kopf = readFileSync(datei).subarray(16, 24);
      expect([kopf.readUInt32BE(0), kopf.readUInt32BE(4)], id).toEqual([16 * b, 3 * h]);
      expect(fuss <= h && fuss > h / 2, id).toBe(true);
      expect(pixel.has(id), id).toBe(true);
      expect(gangMs(id) >= 45 && gangMs(id) <= 90, id).toBe(true);
    }
  });

  it("die Marke merkt sich Gehen und Blick; wer hält, behält den Blick", () => {
    const el = { dataset: {} as Record<string, string> } as unknown as HTMLElement;
    setzeGang(el, true, true);
    expect(el.dataset.gang).toBe("1");
    expect(el.dataset.seite).toBe("l");
    setzeGang(el, false);
    expect(el.dataset.gang).toBeUndefined();
    expect(el.dataset.seite).toBe("l");
  });

  it("der Begleiter geht, solange er sich bewegt, und bleibt kurz danach stehen", () => {
    const el = { dataset: {} as Record<string, string> } as unknown as HTMLElement;
    const spur = gangSpur();
    const rechts = (dx: number) => dx;
    spur(el, 0, 0, rechts, 0);
    expect(el.dataset.gang).toBeUndefined();
    spur(el, 0.05, 0, rechts, 16);
    expect([el.dataset.gang, el.dataset.seite]).toEqual(["1", "r"]);
    spur(el, 0, 0, rechts, 32);
    expect(el.dataset.seite).toBe("l");
    spur(el, 0, 0, rechts, 300);
    expect(el.dataset.gang).toBeUndefined();
  });
});
