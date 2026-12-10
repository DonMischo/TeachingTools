import { describe, expect, it } from "vitest";
import { EBENEN, bestZug, hatZug, neu, senke, tausch, tausche, treffer, umfaerben, virenAnzahl, vorschau, zug, type Brett, type Zelle } from "@/lib/hacking/segmente";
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

  it("Reihen zählen im Ring über die Naht und von innen nach außen", () => {
    const ring = treffer(brett(["032100"]).z, 6, 1);
    expect(ring).toHaveLength(1);
    expect(ring[0].zellen.sort((a, b) => a - b)).toEqual([0, 4, 5]);
    const radial = treffer(brett(["032145", "013245", "054321"]).z, 6, 3);
    expect(radial).toHaveLength(1);
    expect(radial[0].zellen.sort((a, b) => a - b)).toEqual([0, 6, 12]);
  });

  it("zwei beliebige Segmente tauschen, drei gleiche verschmelzen dort, wo der Zug endet", () => {
    const b = brett(["001232", "231230", "323123"]);
    const n = tausch(b, 2, 11, zufall(1)); // Zeile 0 Index 2 ↔ Zeile 1 Index 5 (Wert 0): ganz woanders
    expect(n.zuege).toBe(1);
    expect(n.punkte).toBeGreaterThanOrEqual(30);
    expect(n.z[2]).toMatchObject({ farbe: 0, stufe: 2 });
  });

  it("ein Zug ohne Reihe geht trotzdem und kostet Akku", () => {
    const b = brett(["001232", "231230", "323123"]);
    const n = tausch(b, 3, 4, zufall(1));
    expect(n.zuege).toBe(1);
    expect(n.punkte).toBe(0);
    expect(n.z[3].farbe).toBe(b.z[4].farbe);
    expect(n.z[4].farbe).toBe(b.z[3].farbe);
  });

  it("ein Weg über mehrere Felder passiert so, wie die Vorschau ihn zeigt", () => {
    const b = brett(["001232", "231230", "323123"]);
    const pfad = [3, 4, 10];
    const v = vorschau(b.z, pfad);
    // das Segment vom ersten Feld liegt am Ende, die überquerten rücken zurück
    expect(v[10].id ?? v[10].farbe).toBe(b.z[3].id ?? b.z[3].farbe);
    expect(v[3].farbe).toBe(b.z[4].farbe);
    expect(v[4].farbe).toBe(b.z[10].farbe);
    const n = zug(b, pfad, zufall(1));
    expect(n.zuege).toBe(1);
    expect(n.z.map(c => c.farbe)).toEqual(v.map(c => c.farbe));
    // Blöcke und doppelte Felder sind kein gültiger Weg
    expect(zug(b, [3, 4, 3], zufall(1)).zuege).toBe(0);
    expect(zug(brett(["001B32", "231230", "323123"]), [3, 4], zufall(1)).zuege).toBe(0);
  });

  it("Segmente fallen zum Kern, Blöcke halten sie auf", () => {
    const b = brett(["ccc", "ccc", "ccc"].map(z => z.replace(/c/g, "1")));
    const z = b.z.map(c => ({ ...c }));
    z[0] = { ...z[0], art: "leer" }; z[3] = { ...z[3], art: "leer" };
    z[6] = { ...z[6], farbe: 2 };
    senke(z, 3, 3);
    expect(z[0]).toMatchObject({ art: "seg", farbe: 2 });
    expect(z[3].art).toBe("leer"); expect(z[6].art).toBe("leer");
    const y = b.z.map(c => ({ ...c }));
    y[3] = { ...y[3], art: "block" }; y[0] = { ...y[0], art: "leer" }; y[6] = { ...y[6], farbe: 3 };
    senke(y, 3, 3);
    expect(y[0].art).toBe("leer"); expect(y[3].art).toBe("block"); expect(y[6].farbe).toBe(3);
  });

  it("nach einer Verschmelzung ist das Rad wieder voll", () => {
    const b = brett(["001232", "231230", "323123"]);
    const n = tausch(b, 2, 11, zufall(3));
    expect(n.z.every(c => c.art !== "leer")).toBe(true);
  });

  it("vier in einer Reihe laden die Farbe auf, drei Ladungen färben um", () => {
    const b = brett(["001023", "230131", "321212"]);
    const n = tausch(b, 2, 8, zufall(1));
    expect(n.ladung[0]).toBe(1);
    expect(n.geladen).toBe(1);
    const c = brett(["001323", "230131", "321212"]);
    c.ladung[0] = 3;
    const u = umfaerben(c, 2, 0, zufall(1));
    expect(u.ladung[0]).toBe(0);
    expect(u.zuege).toBe(0);
    expect(u.z[2]).toMatchObject({ farbe: 0, stufe: 2 });
    expect(umfaerben(brett(["001323", "230131", "321212"]), 2, 0, zufall(1)).z[2].farbe).toBe(1);
  });

  it("blockierte Felder bewegen sich nicht, verschmolzene zählen nicht für Reihen", () => {
    expect(treffer(brett(["00F000"]).z, 6, 1)).toHaveLength(1);
    expect(treffer(brett(["00F00F"]).z, 6, 1)).toEqual([]);
    const b = brett(["B01232", "231230", "323123"]);
    expect(tausch(b, 0, 11, zufall(1)).zuege).toBe(0);
  });

  it("Viren breiten sich aus und sterben mit dem Segment", () => {
    const b = brett(["001232", "231230", "323123"], { viren: 1, virenTakt: 3, virenLimit: 20 });
    b.z[17].virus = 1;
    const n = tausch(b, 2, 11, zufall(1));
    expect(virenAnzahl(n)).toBeGreaterThanOrEqual(2);
    const k = brett(["001232", "231230", "323123"], { viren: 1, virenTakt: 3, virenLimit: 20 });
    k.z[0].virus = 3;
    const m = tausch(k, 2, 11, zufall(1));
    expect(m.viren).toBe(1);
    expect(virenAnzahl(m)).toBe(0);
  });

  it("Bomben sprengen nach ihrer Zeit die Nachbarn, Blöcke bleiben", () => {
    const b = brett(["001232", "231230", "32B123"], { bombenTakt: 2 });
    b.z[9].bombe = 1;
    const n = tausch(b, 2, 11, zufall(1));
    expect(n.gesprengt).toBeGreaterThanOrEqual(5);
    expect(n.z[14].art).toBe("block");
  });

  it("Bomben entschärft man durch Verschmelzen", () => {
    const b = brett(["001232", "231230", "323123"]);
    b.z[0].bombe = 4;
    const n = tausch(b, 2, 11, zufall(1));
    expect(n.bomben).toBe(1);
  });

  it("das Rad bleibt immer lösbar: nach jedem Zug gibt es einen weiteren", () => {
    for (const e of EBENEN) for (let s = 1; s <= 8; s++) {
      const r = zufall(s * 7);
      let b = neu(r, e);
      for (let i = 0; i < 25 && !b.ende; i++) {
        const m = tausche(b.z, e.w, e.h);
        expect(m.length).toBeGreaterThan(0);
        const [x, y] = m[Math.floor(r() * m.length)];
        b = tausch(b, x, y, r);
        expect(b.z.every(c => c.art !== "leer")).toBe(true);
      }
    }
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
    let b = brett(["001232", "231230", "323123"], { zuege: 1, ziel: { art: "punkte", wert: 99999 } });
    b = tausch(b, 2, 11, zufall(1));
    expect(b.ende).toBe("akku");
  });
});
