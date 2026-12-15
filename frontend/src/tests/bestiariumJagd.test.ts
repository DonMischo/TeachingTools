import { describe, expect, it } from "vitest";
import { KARTEN } from "@/lib/bestiarium/daten";
import { auftauchenGeht, EREIGNISSE, freieWesen, NUR_EREIGNIS } from "@/lib/bestiarium/ereignisse";
import { abstand, DAUER_MS, FACKEL_ABSTAND, FANG, GNADE_MS, jagdSchritt, neuerJaeger, SICHTWEITE, startFeld, VERLOREN } from "@/lib/bestiarium/jagd";
import { leererStand } from "@/lib/bestiarium/stand";
import { begehbar, ORTE, type Punkt } from "@/lib/bestiarium/welt";
import { handicap, NACHTEIL_HAND } from "@/components/bestiarium/DuellBrett";

const jagden = EREIGNISSE.filter(e => e.art === "jagd");
const wald = ORTE.forest;
/** gleichmäßiger, vorhersehbarer Zufall */
const zufall = () => 0.5;

describe("Jagden: vier Wesen pirschen sich an", () => {
  it("Slender Man, Wendigo, Minotaurus und Mädchen in Rot: nur über ihre Jagd, mit Hinweisen", () => {
    expect(jagden.map(e => e.wesen).sort()).toEqual(["girl-in-red", "minotaur", "slender-man", "wendigo"]);
    for (const e of jagden) {
      const k = KARTEN.find(x => x.id === e.wesen)!;
      expect(k.region, e.id).toBe(e.ort);
      expect(NUR_EREIGNIS.has(e.wesen), e.id).toBe(true);
      expect(freieWesen(e.ort!).map(x => x.id), e.id).not.toContain(e.wesen);
      expect(e.p, e.id).toBeUndefined();
      expect(e.anlauf, e.id).toBeGreaterThan(0);
      expect(e.schritt, e.id).toBeGreaterThan(300);
      expect(e.pause, e.id).toBeGreaterThan(0);
      for (const z of Object.values(e.hinweis!)) { expect((z.de ?? "").length, e.id).toBeGreaterThan(10); expect((z.en ?? "").length, e.id).toBeGreaterThan(10); }
      expect(ORTE[e.ort!], e.id).toBeDefined();
    }
  });
  it("Zeiten: Slender Man und Wendigo nachts, Mädchen in der Dämmerung, Minotaurus jederzeit; danach Pause", () => {
    const [slender, wendigo, mino, maedchen] = ["slenderman", "wendigo-jagd", "minotaurus", "maedchen-in-rot"].map(id => jagden.find(e => e.id === id)!);
    expect(slender.wann).toBe("nacht");
    expect(wendigo.wann).toBe("nacht");
    expect(maedchen.wann).toBe("daemmerung");
    expect(mino.wann).toBeUndefined();
    const tag = { ...leererStand(), nacht: false }, nacht = { ...leererStand(), nacht: true, nachtNr: 1 };
    expect(auftauchenGeht(tag, slender, 1000)).toEqual({ ok: false, grund: "zeit" });
    expect(auftauchenGeht(nacht, slender, 1000)).toEqual({ ok: true });
    expect(auftauchenGeht(tag, mino, 1000)).toEqual({ ok: true });
    expect(auftauchenGeht({ ...nacht, ereignisse: { slenderman: 1000 } }, slender, 2000)).toEqual({ ok: false, grund: "pause" });
  });
});

describe("Jagd: Pirsch, Fackel, Fang", () => {
  const spieler: Punkt = wald.start!;
  const hell = { schritt: 700, nacht: false, fackel: false };
  it("beginnt weit weg, außer Sicht, auf einem erreichbaren Feld", () => {
    const p = startFeld(wald, spieler, zufall)!;
    expect(p).not.toBeNull();
    expect(begehbar(wald, p)).toBe(true);
    expect(abstand(p, spieler)).toBeGreaterThan(SICHTWEITE);
    expect(abstand(p, spieler)).toBeLessThan(VERLOREN);
    for (let i = 0; i < 20; i++) expect(abstand(startFeld(wald, spieler)!, spieler)).toBeGreaterThan(SICHTWEITE);
  });
  it("läuft auf die Figur zu, nachts schneller", () => {
    const p = startFeld(wald, spieler, zufall)!;
    const lauf = (nacht: boolean) => {
      let j = neuerJaeger(p, 0), t = 0;
      for (; t < 20_000; t += 100) { const r = jagdSchritt(j, spieler, wald, { jetzt: t, ...hell, nacht }); j = r.jaeger; if (r.ausgang) break; }
      return { abstand: abstand(j.p, spieler), t };
    };
    const tags = lauf(false), nachts = lauf(true);
    expect(tags.abstand).toBeLessThan(abstand(p, spieler));
    expect(nachts.abstand).toBeLessThanOrEqual(tags.abstand);
  });
  it("Fackellicht hält ihn auf Abstand, ohne Fackel holt er einen ein", () => {
    const p = startFeld(wald, spieler, zufall)!;
    const lange = (fackel: boolean) => {
      let j = neuerJaeger(p, 0), ende: string | undefined;
      for (let t = 0; t < 120_000 && !ende; t += 100) { const r = jagdSchritt(j, spieler, wald, { jetzt: t, schritt: 400, nacht: true, fackel }); j = r.jaeger; ende = r.ausgang; }
      return { abstand: abstand(j.p, spieler), ende };
    };
    const mit = lange(true), ohne = lange(false);
    expect(mit.abstand).toBeGreaterThan(FANG);
    expect(mit.abstand).toBeLessThanOrEqual(FACKEL_ABSTAND);
    expect(mit.ende).not.toBe("gefangen");
    expect(ohne.ende).toBe("gefangen");
  });
  it("gefangen erst nach der Gnadenfrist; wer sich vorher entfernt, ist frei", () => {
    const j = { ...neuerJaeger([spieler[0] + 1, spieler[1]], 0), weiter: 1e9 };
    expect(begehbar(wald, [spieler[0] + 1, spieler[1]])).toBe(true);
    const a = jagdSchritt(j, spieler, wald, { jetzt: 100, ...hell });
    expect(a.ausgang).toBeUndefined();
    expect(a.jaeger.nah).toBe(100);
    expect(jagdSchritt(a.jaeger, spieler, wald, { jetzt: 100 + GNADE_MS - 1, ...hell }).ausgang).toBeUndefined();
    expect(jagdSchritt(a.jaeger, spieler, wald, { jetzt: 100 + GNADE_MS, ...hell }).ausgang).toBe("gefangen");
    const weit: Punkt = [spieler[0] + 5, spieler[1]];
    expect(jagdSchritt(a.jaeger, weit, wald, { jetzt: 500, ...hell }).jaeger.nah).toBe(0);
  });
  it("verliert die Spur: weit weg oder zu lange", () => {
    const j = neuerJaeger([1, 1], 0);
    expect(jagdSchritt(j, [1 + VERLOREN, 1], wald, { jetzt: 100, ...hell }).ausgang).toBe("verloren");
    expect(jagdSchritt(neuerJaeger([spieler[0] + 6, spieler[1]], 0), spieler, wald, { jetzt: DAUER_MS + 1, ...hell }).ausgang).toBe("verloren");
  });
});

describe("Nachteil im Duell", () => {
  it("zwei Handkarten weniger (mindestens vier), der Gegner beginnt; sonst unverändert", () => {
    expect(handicap(8, false)).toEqual({ handZiel: [8, 8] });
    expect(handicap(8, true)).toEqual({ handZiel: [8 - NACHTEIL_HAND, 8], beginnt: 1 });
    expect(handicap(5, true).handZiel).toEqual([4, 5]);
  });
});
