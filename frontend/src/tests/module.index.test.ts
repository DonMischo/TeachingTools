// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { ORDNER, erzeuge } from "../../scripts/module-index.mjs";

describe("Modul-Index", () => {
  it("die erzeugten Dateien sind aktuell (sonst: node scripts/module-index.mjs)", () => {
    for (const [datei, inhalt] of Object.entries(erzeuge() as Record<string, string>)) {
      expect(readFileSync(join(ORDNER as string, datei), "utf8").replace(/\r\n/g, "\n"), datei).toBe(inhalt);
    }
  });
});
