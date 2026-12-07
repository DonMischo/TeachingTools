/** Digitale Bilder: Rechnung (Raster, Formate, JPG-Nachbau) und die Lehren des Bildfunk-Spiels. */
import { describe, expect, it } from "vitest";
import {
  abweichung, bmp, farbtiefe, formatBytes, gif, jpgNachbau, lauflaenge, lauflaengeBytes, neuesRaster, skalieren, speicherBytes,
} from "@/lib/bilder/raster";
import { MISSIONEN, bestloesung, funken, sterne, type Wahl } from "@/lib/bilder/bildfunk";
import { verlauf } from "@/lib/bilder/malen";

const mission = (id: string) => MISSIONEN.find(m => m.id === id)!;
const wahl = (a: number, bit: Wahl["bit"], packen: Wahl["packen"] = "ohne", qualitaet = 50): Wahl => ({ aufloesung: a, bit, packen, qualitaet });

describe("Raster", () => {
  it("Speicherbedarf = Breite × Höhe × Bit ÷ 8", () => {
    expect(speicherBytes(512, 512, 24)).toBe(786432);
    expect(speicherBytes(16, 16, 1)).toBe(32);
    expect(formatBytes(786432)).toBe("768 KB");
  });

  it("BMP: 54 Byte Kopf, Zeilen auf 4 Byte aufgefüllt, »BM« vorne", () => {
    const b = bmp(neuesRaster(3, 2, [255, 0, 0]));
    expect(b.length).toBe(54 + 12 * 2);
    expect(String.fromCharCode(b[0], b[1])).toBe("BM");
    expect([b[54], b[55], b[56]]).toEqual([0, 0, 255]); // Blau-Grün-Rot
  });

  it("GIF beginnt mit GIF89a und hat höchstens 256 Farben", () => {
    const r = neuesRaster(32, 32); verlauf(r, [0, 0, 0], [255, 200, 100]);
    const g = gif(r);
    expect(String.fromCharCode(...g.bytes.slice(0, 6))).toBe("GIF89a");
    expect(g.pal.length).toBeLessThanOrEqual(256);
  });

  it("Lauflänge zählt gleiche Werte und deckelt bei 255", () => {
    expect(lauflaenge([1, 1, 1, 2, 2, 1])).toEqual([{ wert: 1, anzahl: 3 }, { wert: 2, anzahl: 2 }, { wert: 1, anzahl: 1 }]);
    expect(lauflaenge(new Array(300).fill(7)).map(l => l.anzahl)).toEqual([255, 45]);
    expect(lauflaengeBytes(lauflaenge([0, 1, 0, 1]), 1)).toBe(8); // Schachbrett: größer als roh
  });

  it("Farbtiefe 1 Bit kennt nur Schwarz und Weiß", () => {
    const r = neuesRaster(8, 1); verlauf(r, [0, 0, 0], [255, 255, 255], 0, 1);
    const { bild } = farbtiefe(r, 1);
    for (let i = 0; i < 8; i++) expect([0, 255]).toContain(bild.d[i * 4]);
  });

  it("JPG: hohe Qualität fast verlustfrei, niedrige kleiner und ungenauer", () => {
    const r = skalieren(MISSIONEN[5].szene(), 64, 64);
    const gut = jpgNachbau(r, 95), schlecht = jpgNachbau(r, 10);
    expect(abweichung(r, gut.bild)).toBeLessThan(abweichung(r, schlecht.bild));
    expect(schlecht.bytes).toBeLessThan(gut.bytes);
  });
});

describe("Bildfunk: jede Mission ist lösbar und lehrt, was sie verspricht", () => {
  it("jede Mission hat eine Lösung im Budget", () => {
    for (const m of MISSIONEN) {
      const b = bestloesung(m);
      expect(b, m.id).not.toBeNull();
      expect(b!.bytes, m.id).toBeLessThanOrEqual(m.budget);
    }
  });

  it("Landung: 16 × 16 verschluckt das Loch, 32 × 32 zeigt es", () => {
    expect(funken(mission("landung"), wahl(16, 1)).erkannt).toBe(false);
    expect(funken(mission("landung"), wahl(32, 1)).erkannt).toBe(true);
  });

  it("Kristalle: mit 2 Bit (Grau) sind die Farben weg, mit 4 Bit da", () => {
    expect(funken(mission("kristalle"), wahl(32, 2)).erkannt).toBe(false);
    expect(funken(mission("kristalle"), wahl(32, 4)).erkannt).toBe(true);
  });

  it("Kristalle: 32 × 32 mit 4 Bit ist die Bestlösung, bei 16 × 16 verschwimmen die Kristalle", () => {
    const m = mission("kristalle");
    expect(bestloesung(m)!.wahl).toMatchObject({ aufloesung: 32, bit: 4 });
    for (const bit of [4, 8, 24] as const) expect(sterne(m, wahl(16, bit), funken(m, wahl(16, bit))), `16 × 16, ${bit} Bit`).toBeLessThanOrEqual(2);
  });

  it("Inschrift: 32 × 32 ist unlesbar, 64 × 64 mit 1 Bit reicht", () => {
    const m = mission("inschrift");
    for (const bit of [1, 2, 4, 8, 24] as const) expect(funken(m, wahl(32, bit)).erkannt, `32 × 32, ${bit} Bit`).toBe(false);
    expect(bestloesung(m)!.wahl).toMatchObject({ aufloesung: 64, bit: 1 });
  });

  it("Schachbrett: in Grau wird der blaue Himmel dunkel — es braucht Farbe", () => {
    const m = mission("schachbrett");
    expect(funken(m, wahl(32, 1)).erkannt).toBe(false);
    expect(funken(m, wahl(32, 2)).erkannt).toBe(false);
    expect(funken(m, wahl(32, 4)).erkannt).toBe(true);
  });

  it("Dünen: nur mit Lauflänge passt ein Farbbild durch die Antenne", () => {
    const m = mission("wueste");
    expect(bestloesung(m)!.wahl.packen).toBe("lauf");
    expect(funken(m, wahl(32, 8)).bytes).toBeGreaterThan(m.budget);
  });

  it("Schachbrett: Lauflänge macht die Datei größer", () => {
    const m = mission("schachbrett");
    expect(funken(m, wahl(32, 4, "lauf")).bytes).toBeGreaterThan(funken(m, wahl(32, 4)).bytes);
  });

  it("Polarlicht: JPG gewinnt, Comic: JPG verliert", () => {
    expect(bestloesung(mission("polarlicht"))!.wahl.packen).toBe("jpg");
    expect(bestloesung(mission("alien"))!.wahl.packen).not.toBe("jpg");
  });

  it("Sterne: Bestlösung = 3, zu groß = 0", () => {
    const m = mission("landung");
    expect(sterne(m, bestloesung(m)!.wahl, funken(m, bestloesung(m)!.wahl))).toBe(3);
    expect(sterne(m, wahl(128, 1), funken(m, wahl(128, 1)))).toBe(0);
  });

  it("Sterne: einen Schritt neben der Bestlösung gibt es ⭐⭐, auch wenn die Datei viel größer ist", () => {
    const m = mission("landung");
    expect(bestloesung(m)!.wahl.aufloesung).toBe(32);
    const f = funken(m, wahl(64, 1));
    expect(f.bytes).toBeGreaterThan(bestloesung(m)!.bytes * 1.5); // 4-fach: früher nur ⭐
    expect(sterne(m, wahl(64, 1), f)).toBe(2);
    const k = mission("kristalle"); // Bestlösung 32 × 32, 4 Bit: 8 Bit ist einen Schritt daneben und passt ins Budget
    expect(sterne(k, wahl(32, 8), funken(k, wahl(32, 8)))).toBe(2);
    expect(sterne(k, wahl(64, 4), funken(k, wahl(64, 4)))).toBe(0); // viermal so groß: über dem Budget
  });
});

import { drehen, freistellen, spiegeln, FAELSCHUNGEN } from "@/lib/bilder/bearbeiten";
import { lzwSchritte, kanalGrob } from "@/lib/bilder/packen";
import { AUFGABEN, ausBits, ausHex, zuBits, zuHex, VORSCHRIFT_1 } from "@/lib/bilder/codieren";

describe("Bearbeiten, Packen, Codieren", () => {
  it("drehen tauscht Breite und Höhe, zweimal spiegeln ist wie vorher", () => {
    const r = neuesRaster(4, 2); r.d[0] = 7;
    const d = drehen(r, true);
    expect([d.w, d.h]).toEqual([2, 4]);
    expect(d.d[(0 * 2 + 1) * 4]).toBe(7); // oben links wandert nach oben rechts
    expect(Array.from(spiegeln(spiegeln(r, true), true).d)).toEqual(Array.from(r.d));
    expect([freistellen(r, 1, 0, 2, 2).w, freistellen(r, 1, 0, 2, 2).h]).toEqual([2, 2]);
  });

  it("jede Fälschung verändert das Bild", () => {
    const r = skalieren(MISSIONEN[7].szene(), 128, 128);
    for (const f of FAELSCHUNGEN) expect(abweichung(r, f.machen(r)), f.id).toBeGreaterThan(0);
  });

  it("LZW: Wiederholungen werden zu wenigen Nummern", () => {
    const { codes, start } = lzwSchritte("ABABABAB");
    expect(start).toEqual(["A", "B"]);
    expect(codes).toEqual([1, 2, 3, 5, 2]);
  });

  it("Augen-Trick: Farbe grob ändert weniger als Helligkeit grob", () => {
    const r = skalieren(MISSIONEN[5].szene(), 64, 64);
    expect(abweichung(r, kanalGrob(r, 8, "farbe"))).toBeLessThan(abweichung(r, kanalGrob(r, 8, "hell")));
  });

  it("Bits und Hex-Code: hin und zurück", () => {
    const herz = AUFGABEN[0];
    expect(ausBits(zuBits(herz.pixel, VORSCHRIFT_1).join("\n"), VORSCHRIFT_1)).toEqual(herz.pixel);
    const pilz = AUFGABEN.find(a => a.name === "Pilz")!;
    expect(ausHex(zuHex(pilz.pixel))).toEqual(pilz.pixel);
    expect(ausHex("ABC")).toBeNull();
  });
});

import { ausschneiden, autokorrektur, einfuegen, farbeErsetzen, schaerfen } from "@/lib/bilder/bearbeiten";

describe("IrfanView-Befehle", () => {
  it("Ausschneiden füllt die Markierung weiß, außerhalb füllt den Rest", () => {
    const r = neuesRaster(4, 4, [10, 20, 30]);
    const innen = ausschneiden(r, { x: 1, y: 1, w: 2, h: 2 });
    expect([innen.d[(1 * 4 + 1) * 4], innen.d[0]]).toEqual([255, 10]);
    const aussen = ausschneiden(r, { x: 1, y: 1, w: 2, h: 2 }, false);
    expect([aussen.d[(1 * 4 + 1) * 4], aussen.d[0]]).toEqual([10, 255]);
  });

  it("Einfügen setzt das Stück an die Ecke und schneidet am Rand ab", () => {
    const r = einfuegen(neuesRaster(4, 4), neuesRaster(3, 3, [1, 2, 3]), 2, 2);
    expect(r.d[(2 * 4 + 2) * 4]).toBe(1);
    expect(r.d[(3 * 4 + 3) * 4]).toBe(1);
    expect(r.d[0]).toBe(255);
  });

  it("Auto-Korrektur streckt ein flaues Bild auf 0 bis 255", () => {
    const r = neuesRaster(1, 10); verlauf(r, [100, 100, 100], [150, 150, 150]);
    const k = autokorrektur(r);
    expect(k.d[0]).toBe(0);
    expect(k.d[9 * 4]).toBe(255);
  });

  it("Farbe ersetzen nimmt mit Toleranz ähnliche Töne mit", () => {
    const r = neuesRaster(2, 1, [200, 0, 0]); r.d[4] = 180;
    expect(farbeErsetzen(r, [200, 0, 0], [0, 0, 255], 0).d[4]).toBe(180);
    expect(farbeErsetzen(r, [200, 0, 0], [0, 0, 255], 30).d[4]).toBe(0);
  });

  it("Schärfen lässt Flächen gleich", () => {
    const r = neuesRaster(3, 3, [100, 100, 100]);
    expect(Array.from(schaerfen(r).d)).toEqual(Array.from(r.d));
  });
});
