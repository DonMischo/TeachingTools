import { describe, expect, it } from "vitest";
import { SZENEN } from "@/lib/ruhesafari/szenen";
import { STILE } from "@/components/ruhesafari/stile";
import { PIXEL_SAETZE } from "@/components/ruhesafari/stile/pixel";
import { SAGEN_IDS } from "@/lib/ruhesafari/szenen/sagen";
import { SELTENHEITEN } from "@/lib/ruhesafari/typen";
import { KREATUREN } from "@/lib/pixel/kreaturen";

describe("Ruhe-Safari: Szenen und Stile", () => {
  it("jede Szene hat 5 häufige, 3 ungewöhnliche, 1 seltenes, 1 episches Tier je Zehnerreihe – mit gültigem Ort", () => {
    expect(SZENEN.map(s => s.id)).toEqual(["savanne", "riff", "wald", "arktis", "dschungel", "urzeit", "fantasie", ...SAGEN_IDS]);
    for (const s of SZENEN) {
      const zahl = (st: string) => s.tiere.filter(t => t.seltenheit === st).length;
      if (SAGEN_IDS.includes(s.id)) {
        // Sagenwelten: so viele Wesen, wie es Bögen gibt – jede Stufe kommt vor, Häufige sind die größte Gruppe
        expect(SELTENHEITEN.every(st => zahl(st) > 0), s.id).toBe(true);
        expect(zahl("haeufig"), s.id).toBeGreaterThanOrEqual(Math.max(zahl("selten"), zahl("episch")));
      } else {
        const reihen = s.tiere.length / 10;
        expect(Number.isInteger(reihen), s.id).toBe(true);
        expect([zahl("haeufig"), zahl("ungewoehnlich"), zahl("selten"), zahl("episch")], s.id).toEqual([5, 3, 1, 1].map(n => n * reihen));
      }
      expect(new Set(s.tiere.map(t => t.id)).size).toBe(s.tiere.length);
      for (const t of s.tiere) {
        for (const [a, b] of [t.ort.x, t.ort.y]) {
          expect(a).toBeGreaterThanOrEqual(0);
          expect(b).toBeLessThanOrEqual(1);
          expect(a).toBeLessThanOrEqual(b);
        }
      }
    }
  });

  it("jedes Tier hat in jedem Stil ein Bild", () => {
    for (const stil of Object.values(STILE)) {
      for (const s of SZENEN) for (const t of s.tiere) {
        expect(stil.hatTier(s.id, t.id), `${stil.id}: ${s.id}/${t.id}`).toBe(true);
      }
    }
  });

  it("jedes Pixel-Zeichen hat eine Farbe in der Palette der Szene", () => {
    for (const [id, satz] of Object.entries(PIXEL_SAETZE)) {
      for (const [tier, zeilen] of Object.entries(satz.tiere)) {
        for (const z of zeilen) for (const c of z) {
          if (c !== ".") expect(satz.palette[c], `${id}/${tier}: »${c}«`).toBeTruthy();
        }
        expect(Object.keys(satz.palette).length).toBeLessThanOrEqual(20);
      }
    }
  });

  it("jedes Fabelwesen mit Gruppe steht in genau einer Sagenwelt, jedes hat seinen Bogen", async () => {
    const { existsSync } = await import("node:fs");
    const ids = SZENEN.filter(s => SAGEN_IDS.includes(s.id)).flatMap(s => s.tiere.map(t => t.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.sort()).toEqual(KREATUREN.filter(k => k.gruppe && SAGEN_IDS.includes(k.gruppe)).map(k => k.id).sort());
    for (const k of KREATUREN) expect(existsSync(`public/pixel/kreaturen/${k.id}.png`), k.id).toBe(true);
    for (const id of SAGEN_IDS) for (const d of [`${id}-tag.webp`, `${id}-nacht.webp`, `${id}-pixel-tag.png`, `${id}-pixel-nacht.png`])
      expect(existsSync(`public/ruhesafari/${d}`), d).toBe(true);
  });

  it("kleine Wesen haben einen eigenen Bühnenbogen, verkleinert wird nie", async () => {
    const { existsSync } = await import("node:fs");
    const { bogenPixel, figurFuer } = await import("@/components/ruhesafari/stile/kreatur");
    for (const k of KREATUREN) {
      if (k.buehne != null) {
        expect(k.buehne, k.id).toBeLessThan(1);
        expect(existsSync(`public/pixel/kreaturen/buehne/${k.id}.png`), k.id).toBe(true);
      }
    }
    expect(KREATUREN.find(k => k.id === "irrlicht")!.buehne).toBeLessThan(0.5);
    const f = figurFuer("drache")!;
    expect(bogenPixel(f, f.mass * 0.3)).toBe(1);
    expect(bogenPixel(f, f.mass * 1.5)).toBe(1);
    expect(bogenPixel(f, f.mass * 2.2)).toBe(2);
  });

  it("Fantasie: alle Wesen als Bogen, nach Größe gestaffelt", () => {
    const fantasie = SZENEN.find(s => s.id === "fantasie")!;
    const boegen = PIXEL_SAETZE.fantasie.boegen ?? {};
    for (const t of fantasie.tiere) expect(boegen[t.id], t.id).toBeTruthy();
    for (const k of KREATUREN.filter(k => k.gruppe === "fantasie")) expect(fantasie.tiere.some(t => t.id === k.id), k.id).toBe(true);
    const g = (id: string) => fantasie.tiere.find(t => t.id === id)!.groesse;
    expect(g("irrlicht")).toBeLessThan(g("einhorn"));
    expect(g("einhorn")).toBeLessThan(g("drache"));
    // gleiche Größe wie der Bogen (sonst passt der Bühnenbogen nicht)
    for (const t of fantasie.tiere) expect(t.groesse, t.id).toBe(KREATUREN.find(k => k.id === boegen[t.id])!.groesse);
    // Menschengroßes überragt die Landschaft nicht, Kleines bleibt klein
    const kg = (id: string) => KREATUREN.find(k => k.id === id)!.groesse;
    expect(kg("elf")).toBeLessThanOrEqual(0.15);
    expect(kg("irrlicht")).toBe(0.05);
    expect(kg("wichtel")).toBeLessThan(kg("goblin"));
    expect(kg("goblin")).toBeLessThan(kg("elf"));
    expect(kg("elf")).toBeLessThan(kg("baumriese"));
    for (const k of KREATUREN) {
      expect(k.mass, k.id).toBeGreaterThan(10);
      expect(k.groesse, k.id).toBeGreaterThan(0);
    }
  });

  it("Bögen in klassischen Szenen: Ziel existiert, Szene ist fein genug, kein altes Sprite daneben", () => {
    for (const [id, satz] of Object.entries(PIXEL_SAETZE)) {
      for (const [tier, bogen] of Object.entries(satz.boegen ?? {})) {
        expect(KREATUREN.some(k => k.id === bogen), `${id}/${tier} → ${bogen}`).toBe(true);
        expect(satz.aufloesung, id).toBe(3);
        expect(satz.tiere[tier], `${id}/${tier}`).toBeUndefined();
      }
    }
    expect(Object.keys(PIXEL_SAETZE.fantasie.boegen ?? {})).toContain("einhorn");
  });
});

