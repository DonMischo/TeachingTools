/**
 * Tag 1 der Modularisierung: die Manifeste sind Abschriften der Register.
 * Fällt weg, sobald die Register aus den Manifesten gebaut werden.
 */
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, existsSync } from "fs";
import { resolve } from "path";
import { SIM_STATIONEN } from "@/components/exitgame/SimStation";
import { STANDARD_FAECHER } from "@/lib/faecher";

const src = resolve(__dirname, "..");
const MODULE = readdirSync(resolve(src, "module"), { withFileTypes: true })
  .filter(e => e.isDirectory())
  .map(e => JSON.parse(readFileSync(resolve(src, "module", e.name, "modul.json"), "utf-8")));

const lies = (pfad: string) => readFileSync(resolve(src, pfad), "utf-8");

describe("Manifeste gleichen den Registern", () => {
  it("Fächer", () => {
    for (const m of MODULE) expect(m.faecher, m.slug).toEqual(STANDARD_FAECHER[m.slug]);
  });

  it("Stationen und Objekte", () => {
    const quelle = lies("lib/gebaeude/exitgame.ts");
    const block = quelle.slice(quelle.indexOf("OBJEKT_FUER_SIM"), quelle.indexOf("};", quelle.indexOf("OBJEKT_FUER_SIM")));
    const objekte = Object.fromEntries([...block.matchAll(/([a-z-]+): "([a-z]+)"/g)].map(m => [m[1], m[2]]));
    for (const m of MODULE) {
      const eintrag = SIM_STATIONEN[m.slug];
      expect(Boolean(eintrag), m.slug).toBe(Boolean(m.station));
      if (!m.station) continue;
      expect(eintrag.name, m.slug).toBe(m.station.name ?? m.titel);
      expect(m.station.objekt, m.slug).toBe(objekte[m.slug]);
    }
  });

  it("Karten", () => {
    const seiten = ["simulationen", "aktivitaeten", "tools"].map(s => lies(`app/${s}/page.tsx`)).join("\n");
    for (const m of MODULE) {
      const da = seiten.includes(`slug: "${m.slug}",`);
      expect(Boolean(m.beschreibung), m.slug).toBe(da);
      if (!da) continue;
      for (const [feld, wert] of [["href", m.pfad], ["icon", m.icon], ["title", m.titel], ["color", m.farbe]]) {
        expect(seiten, `${m.slug} ${feld}`).toContain(`${feld}: "${wert}"`);
      }
      expect(seiten, m.slug).toContain(m.beschreibung.replace(/\\/g, "\\\\").replace(/"/g, '\\"'));
    }
  });

  it("Komponenten und Ansichten zeigen auf Dateien", () => {
    const datei = (p: string) => [".ts", ".tsx"].some(e => existsSync(resolve(src, p.replace("@/", "") + e)));
    for (const m of MODULE) {
      for (const p of [m.komponente, m.station?.komponente]) if (p) expect(datei(p), `${m.slug} ${p}`).toBe(true);
      if (!m.ansicht) continue;
      const [pfad, name] = m.ansicht.split("#");
      expect(lies(`${pfad.replace("@/", "")}.ts`), m.slug).toMatch(new RegExp(`export (function|const) ${name}\\b`));
    }
  });
});
