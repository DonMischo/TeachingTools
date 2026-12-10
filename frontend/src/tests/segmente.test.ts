import { describe, expect, it } from "vitest";
import { EBENEN, bestZug, hatZug, neu, tausch, treffer, umfaerben, virenAnzahl, type Brett, type Zelle } from "@/lib/hacking/segmente";
import { zufall } from "@/lib/hacking/zufall";

/** Brett aus Zeilen: Ziffer = Farbe, B = blockiert, F = verschmolzen (Farbe 0). */
function brett(zeilen: string[], extra: Partial<Brett["ebene"]> = {}): Brett {
  const w = zeilen[0].length, h = zeilen.length;
  const z: Zelle[] = zeilen.join("").split("").map(c => ({
    art: c === "B" ? "block" : c === "F" ? "fused" : "seg", farbe: /\d/.test(c) ? Number(c) : 0, stufe: 1, virus: 0, bombe: 0,
  }));
  return { ebene: { ...EBENEN[0], w, h, farben: 4, ...extra }, z, ladung: [0, 0, 0, 0], punkte: 0, zuege: 0, viren: 0, bomben: 0, geladen: 0, gesprengt: 0, ende: null, meldung: "" };
}

describe("Segment-Hack", () => {
  it("jede Ebene erzeugt gültige Bretter: keine fertige Reihe, ein Zug möglich", () => {
    for (const e of EBENEN) for (let s = 1; s <= 15; s++) {
      const b = neu(zufall(s), e);
      expect(treffer(b.z, e.w, e.h)).toEqual([]);
      expect(hatZug(b.z, e.w, e.h)).toBe(true);
      expect(b.z.filter(c => c.art === "block")).toHaveLength(e.bloecke);
      expect(b.z.filter(c => c.virus > 0)).toHaveLength(e.viren);
    }
  });

  it("drei verschmelzen zu einem Segment der nächsten Stufe, der Zug kostet Akku", () => {
    const b = brett(["0010", "2303", "3232"]);
    const n = tausch(b, 2, 3, zufall(1));
    expect(n.zuege).toBe(1);
    expect(n.z[2]).toMatchObject({ farbe: 0, stufe: 2 });
    expect(n.punkte).toBeGreaterThanOrEqual(30);
  });

  it("ein Tausch ohne Reihe tut nichts und kostet nichts", () => {
    const b = brett(["0010", "2303", "3232"]);
    const n = tausch(b, 4, 5, zufall(1));
    expect(n.zuege).toBe(0);
    expect(n.z).toEqual(b.z);
  });

  it("vier in einer Reihe laden die Farbe auf, drei Ladungen färben um", () => {
    const b = brett(["00100", "23032", "32323"]);
    const n = tausch(b, 2, 7, zufall(1));
    expect(n.ladung[0]).toBe(1);
    expect(n.geladen).toBe(1);
    const c = brett(["0013", "2332", "3223"]);
    c.ladung[0] = 3;
    const u = umfaerben(c, 2, 0, zufall(1));
    expect(u.ladung[0]).toBe(0);
    expect(u.zuege).toBe(0);
    expect(u.z[2]).toMatchObject({ farbe: 0, stufe: 2 });
    // ohne drei Ladungen passiert nichts
    expect(umfaerben(brett(["0013", "2332", "3223"]), 2, 0, zufall(1)).z[2].farbe).toBe(1);
  });

  it("blockierte Felder bewegen sich nicht, verschmolzene zählen nicht für Reihen", () => {
    expect(treffer(brett(["00F", "123", "231"]).z, 3, 3)).toEqual([]);
    const b = brett(["B010", "2303", "3232"]);
    expect(tausch(b, 0, 1, zufall(1)).zuege).toBe(0);
  });

  it("Viren breiten sich aus und sterben mit dem Segment", () => {
    const b = brett(["0010", "2303", "3232", "1313"], { viren: 1, virenTakt: 3, virenLimit: 20 });
    b.z[15].virus = 1; // unten rechts, zählt nach dem Zug herunter
    const n = tausch(b, 2, 3, zufall(1));
    expect(virenAnzahl(n)).toBeGreaterThanOrEqual(2);
    const k = brett(["0010", "2303", "3232"], { viren: 1, virenTakt: 3, virenLimit: 20 });
    k.z[0].virus = 3;
    const m = tausch(k, 2, 3, zufall(1));
    expect(m.viren).toBe(1);
    expect(virenAnzahl(m)).toBe(0);
  });

  it("Bomben sprengen nach ihrer Zeit die Nachbarn, Blöcke bleiben", () => {
    const b = brett(["0010", "2303", "3B32", "1313"], { bombenTakt: 2 });
    b.z[13].bombe = 1;
    const n = tausch(b, 2, 3, zufall(1));
    expect(n.gesprengt).toBeGreaterThanOrEqual(5);
    expect(n.z[9].art).toBe("block");
  });

  it("Bomben entschärft man durch Verschmelzen", () => {
    const b = brett(["0010", "2303", "3232"]);
    b.z[0].bombe = 4;
    const n = tausch(b, 2, 3, zufall(1));
    expect(n.bomben).toBe(1);
  });

  it("ein einfacher Spieler schafft die erste Ebene meistens", () => {
    let siege = 0;
    for (let s = 1; s <= 20; s++) {
      const r = zufall(s);
      let b = neu(r, EBENEN[0]);
      for (let i = 0; i < 40 && !b.ende; i++) { const z = bestZug(b, r); if (!z) break; b = tausch(b, z[0], z[1], r); }
      if (b.ende === "sieg") siege++;
    }
    expect(siege).toBeGreaterThanOrEqual(14);
  });

  it("achtet auf Ende: Akku leer", () => {
    let b = brett(["0010", "2303", "3232"], { zuege: 1, ziel: { art: "punkte", wert: 99999 } });
    b = tausch(b, 2, 3, zufall(1));
    expect(b.ende).toBe("akku");
  });
});
