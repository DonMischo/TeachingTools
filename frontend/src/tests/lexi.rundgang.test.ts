// Lexis Rundgänge: Prüfung der Daten (nur Text, feste Form), Auswahl je Blatt, Vorlesetext.
import { describe, expect, it } from "vitest";
import { GRENZEN, naechster, pruefeLexi, rundgaengeFuer, schaltetWeiter, vorlesetext, type Rundgang } from "@/lib/lexi/rundgang";
import { zuSprache } from "@/lib/lexi/stimme";

const schritt = (extra = {}) => ({ id: "a", text: "Ein Satz.", ...extra });
const datei = (rundgang: Record<string, unknown> = {}) => ({
  rundgaenge: [{ id: "r1", titel: "Rundgang", schritte: [schritt()], ...rundgang }],
});

describe("pruefeLexi", () => {
  it("nimmt eine gute Datei an", () => {
    const { datei: d, fehler } = pruefeLexi(datei({ ort: "farben", schritte: [schritt({ titel: "T", achte: "A", bei: "geloest:speicher", ton: "Anders" })] }));
    expect(fehler).toEqual([]);
    expect(d.rundgaenge[0]).toMatchObject({ id: "r1", ort: "farben" });
    expect(d.rundgaenge[0].schritte[0]).toMatchObject({ bei: "geloest:speicher", ton: "Anders" });
  });

  it("wirft HTML-Tags in jedem Textfeld weg (der Schritt fehlt, der Rest bleibt)", () => {
    for (const feld of ["text", "titel", "achte", "ton"]) {
      const { datei: d, fehler } = pruefeLexi(datei({ schritte: [schritt({ [feld]: "<img src=x onerror=alert(1)>" }), schritt({ id: "b" })] }));
      expect(fehler.length, feld).toBeGreaterThan(0);
      expect(d.rundgaenge[0].schritte.map(s => s.id), feld).toEqual(["b"]);
    }
  });

  it("lässt Vergleichszeichen im Fließtext zu", () => {
    const { fehler } = pruefeLexi(datei({ schritte: [schritt({ text: "Ist 3 < 5 und 7 > 2? Ja." })] }));
    expect(fehler).toEqual([]);
  });

  it("erlaubt als Ereignis nur Art:Kennung, nie Selektoren, Adressen oder Code", () => {
    for (const bei of ["javascript:alert(1)", "geloest:", "geloest:a b", "erkundet:<x>", "#id", "https://x.de", "geloest:" + "a".repeat(41)]) {
      expect(pruefeLexi(datei({ schritte: [schritt({ bei })] })).fehler.length, bei).toBeGreaterThan(0);
    }
  });

  it("prüft Kennungen: klein, Ziffern, Bindestrich; keine Pfade", () => {
    for (const id of ["A", "../x", "a b", "", "a".repeat(GRENZEN.kennung + 1), 5]) {
      expect(pruefeLexi(datei({ id })).datei.rundgaenge, String(id)).toEqual([]);
    }
    expect(pruefeLexi(datei({ ort: "a/b" })).datei.rundgaenge).toEqual([]);
  });

  it("begrenzt Längen und Anzahlen", () => {
    expect(pruefeLexi(datei({ schritte: [schritt({ text: "x".repeat(GRENZEN.text + 1) })] })).datei.rundgaenge).toEqual([]);
    const viele = Array.from({ length: GRENZEN.schritte + 10 }, (_, i) => schritt({ id: `s${i}` }));
    expect(pruefeLexi(datei({ schritte: viele })).datei.rundgaenge[0].schritte).toHaveLength(GRENZEN.schritte);
  });

  it("wirft doppelte Kennungen weg und Rundgänge ohne brauchbaren Schritt", () => {
    expect(pruefeLexi(datei({ schritte: [schritt(), schritt()] })).datei.rundgaenge[0].schritte).toHaveLength(1);
    expect(pruefeLexi({ rundgaenge: [datei().rundgaenge[0], datei().rundgaenge[0]] }).datei.rundgaenge).toHaveLength(1);
    expect(pruefeLexi(datei({ schritte: [] })).datei.rundgaenge).toEqual([]);
  });

  it("verträgt Unsinn statt Datei", () => {
    for (const roh of [null, undefined, 5, "text", [], {}, { rundgaenge: "x" }, { rundgaenge: [null, 3, "x"] }]) {
      expect(() => pruefeLexi(roh)).not.toThrow();
      expect(pruefeLexi(roh).datei.rundgaenge).toEqual([]);
    }
  });

  it("ignoriert unbekannte Felder, statt sie weiterzureichen", () => {
    const { datei: d } = pruefeLexi(datei({ onclick: "x()", href: "https://x.de", schritte: [schritt({ href: "https://x.de", html: "<b>" })] }));
    expect(Object.keys(d.rundgaenge[0]).sort()).toEqual(["id", "schritte", "titel"]);
    expect(Object.keys(d.rundgaenge[0].schritte[0]).sort()).toEqual(["id", "text"]);
  });
});

describe("Auswahl und Ablauf", () => {
  const r = (id: string, ort?: string): Rundgang => ({ id, titel: id, ort, schritte: [{ id: "a", text: "x" }, { id: "b", text: "y", bei: "geloest:q" }] });

  it("zeigt zuerst die Rundgänge des Blatts, dann die ohne Ort, nie die anderer Blätter", () => {
    const alle = [r("allg"), r("f", "farben"), r("p", "pixel")];
    expect(rundgaengeFuer(alle, "farben").map(x => x.id)).toEqual(["f", "allg"]);
    expect(rundgaengeFuer(alle, null).map(x => x.id)).toEqual(["allg"]);
  });

  it("geht weiter und endet am letzten Schritt", () => {
    expect(naechster(r("x"), 0)).toBe(1);
    expect(naechster(r("x"), 1)).toBeNull();
  });

  it("schaltet nur bei genau dem erwarteten Ereignis weiter", () => {
    const [a, b] = r("x").schritte;
    expect(schaltetWeiter(a, "geloest:q")).toBe(false);
    expect(schaltetWeiter(b, "geloest:q")).toBe(true);
    expect(schaltetWeiter(b, "geloest:andere")).toBe(false);
  });
});

describe("Vorlesen", () => {
  it("nimmt den eigenen Wortlaut, sonst Titel, Text und Achte-darauf", () => {
    expect(vorlesetext({ id: "a", text: "T", ton: "Anders" })).toBe("Anders");
    expect(vorlesetext({ id: "a", titel: "Titel", text: "Text.", achte: "Schau hin." })).toBe("Titel. Text. Achte darauf: Schau hin.");
    expect(vorlesetext({ id: "a", titel: "Hallo!", text: "Ist das Echt?", achte: "Schau hin" })).toBe("Hallo! Ist das Echt? Achte darauf: Schau hin.");
  });

  it("spricht Zeichen aus und lässt Emoji weg", () => {
    expect(zuSprache("🎨 8 × 8 Pixel")).toBe("8 mal 8 Pixel");
    expect(zuSprache("Breite × Höhe ÷ 8")).toBe("Breite mal Höhe geteilt durch 8");
    expect(zuSprache("Klicke »Prüfen«.")).toBe("Klicke Prüfen.");
    expect(zuSprache("Bits → Bild")).toBe("Bits nach Bild");
    expect(zuSprache("Hex ↔ Dez und #RRGGBB, ↹ Aufräumen")).toBe("Hex und Dez und Raute R R G G B B, Aufräumen");
    expect(zuSprache("#FF8000 und 50 %")).toBe("Hex-Wert FF8000 und 50 Prozent");
    expect(zuSprache("Im Format PNG oder JPG")).toBe("Im Format P N G oder J P G");
  });
});
