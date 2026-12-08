import { describe, expect, it } from "vitest";
import { ablaufDauer, ablaufFuer, bildImAblauf, type AnimFigur } from "@/components/ruhesafari/stile/pixel/animiert";
import WOLPERTINGER from "@/lib/pixel/wolpertinger.json";

const F = WOLPERTINGER as AnimFigur;

describe("Ruhe-Safari: animierte Pixel-Figur", () => {
  it("das Wolpertinger-JSON ist vollständig und passt zu seiner Palette", () => {
    expect(F.breite).toBe(64);
    expect(F.alphabet.length).toBe(F.palette.length);
    for (const [name, a] of Object.entries(F.animationen)) {
      expect(a.bilder.length, name).toBe(a.ms.length);
      expect(a.dy.length, name).toBe(a.bilder.length);
      for (const b of a.bilder) expect(F.bilder[b], `${name}/${b}`).toBeDefined();
    }
    for (const [name, zeilen] of Object.entries(F.bilder)) {
      expect(zeilen.length, name).toBe(F.hoehe);
      for (const z of zeilen) for (const c of z) if (c !== ".") expect(F.alphabet.includes(c), `${name}: ${c}`).toBe(true);
    }
    expect(Object.keys(F.animationen).sort()).toEqual(["fliegen", "huepfen", "ruhen", "sitzen"]);
  });

  it("findet das Bild zur Zeit, in Schleife", () => {
    const a = F.animationen.huepfen;
    expect(bildImAblauf(F, "huepfen", 0).bild).toBe(a.bilder[0]);
    expect(bildImAblauf(F, "huepfen", a.ms[0]).bild).toBe(a.bilder[1]);
    expect(bildImAblauf(F, "huepfen", ablaufDauer(a)).bild).toBe(a.bilder[0]);
    // der Bogen: in der Mitte des Sprungs am höchsten
    const hoch = Math.max(...a.dy);
    expect(hoch).toBeGreaterThan(5);
  });

  it("kommt hüpfend an, sitzt dann, döst zwischendurch und fliegt bei Lärm davon", () => {
    expect(ablaufFuer(F, 100, 0, false).name).toBe("huepfen");
    const nachHupf = ablaufDauer(F.animationen.huepfen) * 2;
    expect(ablaufFuer(F, nachHupf + 10, 0, false).name).toBe("sitzen");
    const sitzen = ablaufDauer(F.animationen.sitzen) * 3;
    expect(ablaufFuer(F, nachHupf + sitzen + 10, 0, false).name).toBe("ruhen");
    expect(ablaufFuer(F, 99999, 0, true, 50)).toEqual({ name: "fliegen", zeit: 50 });
  });
});
