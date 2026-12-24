/** Fortpflanzung: Zyklusmodell, Stationen vor der Geburt, Austausch an der Zotte, Bilder. */
import { describe, expect, it } from "vitest";
import { beginn, mitPunkt, station, WEG_EIZELLE, WEG_SPERMIEN, zeichneMaennlich, zeichneWeiblich } from "@/lib/anatomie/fortpflanzung/bildOrgane";
import { zeichneEinnistung, zeichneGebaermutter, zeichneKeimling, zeichneZellen, zottenBild } from "@/lib/anatomie/fortpflanzung/bildWachsen";
import { zyklusBild } from "@/lib/anatomie/fortpflanzung/bildZyklus";
import { FRAGEN } from "@/lib/anatomie/fortpflanzung/fragen";
import { blutzellen, inGefaess, inZotte, schwangerschaftswoche, STATIONEN, teilchen } from "@/lib/anatomie/fortpflanzung/wachsen";
import { blutung, eisprung, eizelle, hormon, LAENGE, schleimhaut, type Hormon } from "@/lib/anatomie/fortpflanzung/zyklus";
import { TEILE } from "@/lib/anatomie/teile";
import type { PixelBild } from "@/lib/anatomie/typen";

const laengen = Array.from({ length: LAENGE.bis - LAENGE.von + 1 }, (_, i) => LAENGE.von + i);
const tage = (l: number) => Array.from({ length: l }, (_, i) => i + 1);
const hoechster = (h: Hormon, l: number) => tage(l).reduce((a, b) => (hormon(h, b, l, false) > hormon(h, a, l, false) ? b : a));

describe("Zyklusmodell", () => {
  it("Eisprung 14 Tage vor dem Ende, LH davor, Östrogen 1 bis 2 Tage davor, Progesteron 7 Tage danach", () => {
    for (const l of laengen) {
      const e = eisprung(l);
      expect(l - e).toBe(14);
      expect(hoechster("lh", l)).toBe(e - 1);
      expect([e - 2, e - 1]).toContain(hoechster("oestrogen", l));
      expect(hoechster("progesteron", l)).toBe(e + 7);
      for (const t of tage(l)) for (const h of ["oestrogen", "lh", "progesteron", "fsh"] as const) {
        expect(hormon(h, t, l, false)).toBeGreaterThanOrEqual(0);
        expect(hormon(h, t, l, false)).toBeLessThanOrEqual(1);
      }
    }
  });

  it("die Schleimhaut wächst von etwa 2 auf etwa 10 mm und wird nur ohne Befruchtung wieder dünner", () => {
    for (const l of laengen) {
      const max = Math.max(...tage(l).map(t => schleimhaut(t, l, false)));
      expect(max).toBe(10);
      expect(schleimhaut(5, l, false)).toBe(2);
      expect(schleimhaut(eisprung(l), l, false)).toBe(10);
      expect(schleimhaut(l, l, false)).toBeLessThan(max);
      expect(schleimhaut(l, l, true)).toBe(max);
    }
  });

  it("Blutung nur an Tag 1 bis 5", () => {
    expect(tage(35).filter(blutung)).toEqual([1, 2, 3, 4, 5]);
  });

  it("die Eizelle gibt es ab dem Eisprung; unbefruchtet verschwindet sie, befruchtet teilt sie sich und nistet sich ab Tag 6 ein", () => {
    const e = eisprung(28);
    expect(eizelle(e - 1, 28, false)).toBeNull();
    expect(eizelle(e + 3, 28, false)).toBeNull();
    expect([0, 1, 2, 3].map(n => eizelle(e + n, 28, true)!.zellen)).toEqual([1, 2, 4, 8]);
    expect(eizelle(e + 5, 28, true)!.weg).toBeLessThan(1);
    expect(eizelle(e + 6, 28, true)!.weg).toBe(1);
  });
});

describe("Vor der Geburt", () => {
  it("Werte aus der Faktenliste, Größe und Masse wachsen", () => {
    expect(STATIONEN.map(s => s.woche)).toEqual([0, 1, 4, 8, 12, 20, 28, 38]);
    expect(STATIONEN.filter(s => s.cm).map(s => s.cm)).toEqual([0.5, 3, 9, 19, 27, 36]);
    expect(STATIONEN.filter(s => s.g).map(s => s.g)).toEqual([45, 460, 1300, 3400]);
    expect(schwangerschaftswoche(38)).toBe(40);
  });

  it("beim Austausch bleibt die Zahl der Teilchen gleich und jede Art geht in ihre Richtung", () => {
    const zahl = teilchen(0, true).length;
    for (let takt = 0; takt < 400; takt += 3) {
      const t = teilchen(takt, true);
      expect(t).toHaveLength(zahl);
      for (const p of t) expect(p.x >= -20 && p.x <= 280 && p.y >= -20 && p.y <= 200).toBe(true);
    }
    expect(teilchen(0, false).some(p => p.art === "alkohol")).toBe(false);
    // ein Teilchen über einen Umlauf: Sauerstoff erst bei der Mutter, dann in der Wand, dann beim Kind
    const lauf = (nr: number) => Array.from({ length: 130 }, (_, takt) => teilchen(takt, false)[nr].seite)
      .filter((s, i, a) => s !== a[i - 1]).join(" ");
    const erster = (art: string) => teilchen(0, false).findIndex(p => p.art === art);
    expect(lauf(erster("o2"))).toContain("mutter wand kind");
    expect(lauf(erster("co2"))).toContain("kind wand mutter");
  });

  it("Blut der Mutter bleibt außerhalb der Zotte, Blut des Kindes im Haargefäß", () => {
    /** berührt ein Kreis um den Punkt die Zotte? */
    const stoesst = (x: number, y: number, r: number) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].some(([dx, dy]) => y + dy < 180 && inZotte(x + dx, y + dy));
    const drin = (x: number, y: number) => y > 180 || inGefaess(x, y);
    const falsch: string[] = [];
    for (let takt = 0; takt < 1200; takt++) {
      for (const z of blutzellen(takt)) if (z.seite === "mutter" ? stoesst(z.x, z.y, 4.2) : !drin(z.x, z.y)) falsch.push(`Zelle ${z.seite} ${takt} ${Math.round(z.x)} ${Math.round(z.y)}`);
      for (const p of teilchen(takt, true)) {
        if (p.seite === "mutter" ? stoesst(p.x, p.y, 3) : p.seite === "kind" && !drin(p.x, p.y)) falsch.push(`${p.art} ${p.seite} ${takt} ${Math.round(p.x)} ${Math.round(p.y)}`);
      }
    }
    expect(falsch.slice(0, 8)).toEqual([]);
  });
});

describe("Bilder", () => {
  const bilder: PixelBild[] = [
    zeichneWeiblich(), zeichneMaennlich(), zyklusBild(14, 28, false, 0), zyklusBild(28, 28, true, 0), zeichneZellen(8), zeichneEinnistung(),
    zeichneKeimling(), zottenBild(3, true), ...STATIONEN.filter(s => s.px).map(zeichneGebaermutter),
  ];
  const namen = (b: PixelBild) => new Set([...b.ids].filter(Boolean).map(id => b.teile[id - 1].teil));

  it("nennen nur bekannte Teile", () => {
    const bekannt = new Set(TEILE.map(t => t.id));
    for (const b of bilder) expect([...namen(b)].filter(n => !bekannt.has(n))).toEqual([]);
  });

  it("jede Station zeigt Kind, Mutterkuchen und Nabelschnur; ab 12 Wochen heißt es Fetus", () => {
    for (const s of STATIONEN.filter(s => s.px)) {
      const n = namen(zeichneGebaermutter(s));
      expect(n).toContain(s.woche <= 8 ? "embryo" : "fetus");
      expect(n).toContain("placenta");
      expect(n).toContain("funiculus-umbilicalis");
      expect(n).toContain("ostium-uteri");
    }
  });

  it("der Zyklus zeigt Eibläschen vor und Gelbkörper nach dem Eisprung", () => {
    expect(namen(zyklusBild(12, 28, false, 0))).toContain("folliculus-ovaricus");
    expect(namen(zyklusBild(12, 28, false, 0))).not.toContain("corpus-luteum");
    expect(namen(zyklusBild(20, 28, false, 0))).toContain("corpus-luteum");
  });

  it("die Wege laufen der Reihe nach durch alle Stationen", () => {
    for (const weg of [WEG_EIZELLE, WEG_SPERMIEN]) {
      const folge = Array.from({ length: 101 }, (_, i) => station(weg, i / 100)).filter((s, i, a) => s !== a[i - 1]);
      expect(folge).toEqual(weg.stationen.map((_, i) => i));
      weg.stationen.forEach((_, k) => expect(station(weg, beginn(weg, k))).toBe(k));
    }
    const still = zeichneWeiblich();
    expect(mitPunkt(still, WEG_EIZELLE, 0.5).ids).toEqual(still.ids);
  });

  it("vier Fragen, die richtige Antwort nicht immer an derselben Stelle", () => {
    expect(FRAGEN).toHaveLength(4);
    expect(new Set(FRAGEN.map(f => f.richtig)).size).toBeGreaterThan(1);
    for (const f of FRAGEN) expect(f.antworten[f.richtig].length).toBeLessThan(Math.max(...f.antworten.map(a => a.length)));
  });
});
