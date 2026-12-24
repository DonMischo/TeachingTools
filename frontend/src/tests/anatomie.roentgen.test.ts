/** Röntgen-Detektiv: Fälle gegen die Bilddaten, Rundenregeln, Film und Markierung im Farbbild. */
import { describe, expect, it } from "vitest";
import BILDER from "@/lib/anatomie/roentgen/bilder.json";
import { ladeOrt, ladeSchatten, markiert, markierteNummern } from "@/lib/anatomie/roentgen/bilder";
import { fall, FAELLE } from "@/lib/anatomie/roentgen/faelle";
import { balken, FILM, hoeheCm, leuchtkasten } from "@/lib/anatomie/roentgen/film";
import { beginne, maximum, punkte, rate, schaue, weiter } from "@/lib/anatomie/roentgen/runde";
import type { Klasse } from "@/lib/anatomie/typen";

const KLASSEN: Klasse[] = [6, 8, 10];
function zufall(saat: number) {
  return () => (saat = (saat * 16807) % 2147483647) / 2147483647;
}

describe("Fälle", () => {
  it("passen Eintrag für Eintrag und Blick für Blick zu den Bildern", () => {
    expect(FAELLE).toHaveLength(36);
    expect(FAELLE.map(f => f.id).sort()).toEqual(Object.keys(BILDER).sort());
    for (const f of FAELLE) expect([...f.blicke].sort()).toEqual(Object.keys((BILDER as Record<string, object>)[f.id]).sort());
    expect(KLASSEN.map(k => FAELLE.filter(f => f.klasse === k).length)).toEqual([21, 12, 3]);
  });

  it("haben gültige falsche Antworten, mindestens drei davon in der eigenen Klasse", () => {
    for (const f of FAELLE) {
      expect(f.aehnlich.length).toBeGreaterThanOrEqual(4);
      expect(new Set(f.aehnlich).size).toBe(f.aehnlich.length);
      expect(f.aehnlich).not.toContain(f.id);
      expect(f.aehnlich.filter(id => !fall(id))).toEqual([]);
      expect(f.aehnlich.filter(id => fall(id).klasse <= f.klasse).length, f.id).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("Runde", () => {
  it("acht verschiedene Fälle der Klasse, ab Klasse 8 mindestens drei neuere, je vier Antworten", () => {
    for (const klasse of KLASSEN) {
      for (let saat = 1; saat <= 40; saat++) {
        const r = beginne(klasse, zufall(saat));
        const faelle = r.aufgaben.map(a => fall(a.fall));
        expect(new Set(faelle.map(f => f.id)).size).toBe(8);
        expect(faelle.every(f => f.klasse <= klasse)).toBe(true);
        if (klasse > 6) expect(faelle.filter(f => f.klasse > 6).length).toBeGreaterThanOrEqual(3);
        for (const a of r.aufgaben) {
          expect(new Set(a.wahl).size).toBe(4);
          expect(a.wahl).toContain(a.fall);
          expect(a.wahl.every(id => fall(id).klasse <= klasse)).toBe(true);
          expect(fall(a.fall).blicke).toContain(a.blick);
        }
      }
    }
  });

  it("zählt 1, ½ oder 0 und fragt die Blickrichtung nur bei mehreren Bildern", () => {
    let r = beginne(10, zufall(3));
    let erwartet = 0, art = 0;
    while (r.nr < r.aufgaben.length) {
      const a = r.aufgaben[r.nr];
      const falsch = a.wahl.filter(id => id !== a.fall);
      const mehr = fall(a.fall).blicke.length > 1;
      const versuch = art++ % 3;
      if (versuch > 0) {
        r = rate(r, falsch[0]);
        expect(r.stufe).toBe("name");
        expect(rate(r, falsch[0])).toBe(r);
      }
      r = rate(r, versuch === 2 ? falsch[1] : a.fall);
      erwartet += [1, 0.5, 0][versuch];
      expect(r.stufe).toBe(versuch === 2 || !mehr ? "loesung" : "blick");
      if (r.stufe === "blick") {
        expect(weiter(r)).toBe(r);
        r = schaue(r, a.blick);
        erwartet += 1;
      }
      r = weiter(r);
    }
    expect(punkte(r)).toBe(erwartet);
    expect(maximum(r)).toBe(8 + r.aufgaben.filter(a => fall(a.fall).blicke.length > 1).length);
  });
});

describe("Film", () => {
  const alle = () => Promise.all(FAELLE.flatMap(f => f.blicke.map(async b => ({ id: `${f.id}/${b}`, s: await ladeSchatten(f.id, b) }))));

  it("jedes Bild ist vollständig, passt auf den Film und bekommt einen Maßstab", async () => {
    for (const { id, s } of await alle()) {
      expect(s.werte.length, id).toBe(s.breite * s.hoehe);
      expect(s.werte.reduce((m, w) => Math.max(m, w), 0)).toBeLessThanOrEqual(15);
      expect(s.breite).toBeLessThanOrEqual(FILM.breite);
      expect(s.hoehe).toBeLessThanOrEqual(156);
      expect([1, 2, 5, 10]).toContain(balken(s.mm));
      const bild = leuchtkasten(s);
      expect(bild.farben.length).toBe(bild.breite * bild.hoehe * 4);
    }
  });

  it("zeichnet den Maßstab so lang, wie er sagt", () => {
    const bild = leuchtkasten({ breite: 1, hoehe: 1, mm: 2, werte: new Uint8Array(1) });
    // längste helle Zeile = der Strich: 5 cm bei 2 mm je Punkt
    let laengste = 0, lauf = 0;
    for (let i = 0; i < bild.ids.length; i++) {
      lauf = bild.farben[i * 4] === 238 && bild.farben[i * 4 + 1] === 246 ? lauf + 1 : 0;
      laengste = Math.max(laengste, lauf);
    }
    expect(laengste).toBe(25);
  });

  it("nimmt den größten Maßstab, der in ein Drittel passt, und misst die Höhe des Schattens", () => {
    expect(balken(4.851)).toBe(10);
    expect(balken(1.995)).toBe(5);
    expect(balken(1)).toBe(2);
    expect(balken(0.273)).toBe(1);
    const werte = new Uint8Array(10 * 20);
    werte.fill(7, 30, 130);
    expect(hoeheCm({ breite: 10, hoehe: 20, mm: 5, werte })).toBe(5);
  });
});

describe("Farbbild", () => {
  it("zeigt jeden Fall mit mindestens 20 markierten Punkten, jedes genannte Teil ist darin", async () => {
    for (const f of FAELLE) {
      const bild = await ladeOrt(f.lage.ort);
      const nrs = markierteNummern(bild, f.lage);
      expect(bild.ids.filter(n => nrs.has(n)).length, f.id).toBeGreaterThanOrEqual(20);
      const da = new Set([...nrs].filter(n => bild.ids.includes(n)).map(n => bild.teile[n - 1].teil));
      expect(f.lage.teile.filter(t => !da.has(t)), f.id).toEqual([]);
    }
  });

  it("rahmt ein, ohne etwas abzudunkeln", async () => {
    const bild = await ladeOrt(fall("magen").lage.ort);
    const neu = markiert(bild, fall("magen").lage);
    const nrs = markierteNummern(bild, fall("magen").lage);
    let anders = 0;
    for (let i = 0; i < bild.ids.length; i++) {
      const gleich = [0, 1, 2, 3].every(k => bild.farben[i * 4 + k] === neu.farben[i * 4 + k]);
      if (nrs.has(bild.ids[i])) expect(gleich).toBe(true);
      else if (!gleich) anders++;
    }
    expect(anders).toBeGreaterThan(20);
    expect(anders).toBeLessThan(bild.ids.length / 10);
  });
});
