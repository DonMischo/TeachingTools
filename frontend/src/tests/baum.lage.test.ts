// Baumleben in 3D: Zeit, Größe und Drehbuch des Films (rein rechnerisch, ohne Grafik).
import { describe, expect, it } from "vitest";
import { drehbuch, filmBei, filmlaenge, groesseBei, totBei, wetterBei, type Leben } from "@/lib/baum/drei/lage";

const leben = (deathAge: number, decay: number): Leben => ({
  deathAge, decay, end: deathAge + decay + 4,
  years: Array.from({ length: deathAge + 1 }, (_, i) => ({ H: 30 * (1 - Math.exp(-i / 40)) + .1, D: i * .4 + .2, vital: 1 - i / deathAge * .6 })),
} as unknown as Leben);
const FAELLE: [string, Leben, number][] = [["Buche", leben(300, 45), 50], ["Birke", leben(90, 20), 15], ["früh gestorben", leben(24, 8), 50]];

describe("Größe und Totholz", () => {
  it("wächst ohne Sprünge", () => {
    const l = leben(120, 30); let alt = groesseBei(l, 0).hoehe;
    for (let t = .05; t < 121; t += .05) { const h = groesseBei(l, t).hoehe; expect(h, `t=${t}`).toBeGreaterThanOrEqual(alt - 1e-6); expect(h - alt, `t=${t}`).toBeLessThan(.25); alt = h; }
  });
  it("Zerfall läuft erst nach dem Tod, von 0 über 1", () => {
    const l = leben(120, 30);
    expect(totBei(l, 120.5)).toBe(-1); expect(totBei(l, 121.01)).toBeGreaterThanOrEqual(0); expect(totBei(l, l.end)).toBeGreaterThan(1);
  });
});

describe.each(FAELLE)("Film: %s", (_n, l, reif) => {
  const film = drehbuch(l, { name: "Baum", reif, nadel: false, grund: "Altersschwäche" }), lang = filmlaenge(film);
  it("dauert gut zwei Minuten und endet beim neuen Keimling", () => {
    expect(lang).toBeGreaterThan(120); expect(lang).toBeLessThan(170);
    expect(filmBei(film, lang - .01).ende).toBe(false);
    const e = filmBei(film, lang); expect(e.ende).toBe(true); expect(totBei(l, e.t)).toBeGreaterThan(1);
  });
  it("die Zeit läuft nie rückwärts und bleibt im Leben", () => {
    let alt = -1;
    for (let s = 0; s <= lang; s += .1) { const b = filmBei(film, s); expect(b.t, `Sek ${s.toFixed(1)}`).toBeGreaterThanOrEqual(alt - 1e-9); expect(b.t).toBeLessThanOrEqual(l.end + 1e-9); alt = b.t; }
  });
  it("spielt im Winter nicht im Dunkeln", () => {
    for (let s = 0; s <= lang; s += .25) {
      const b = filmBei(film, s); expect(b.saison).toBeGreaterThanOrEqual(0); expect(b.saison).toBeLessThan(1);
      if (b.saison > .7 && b.saison < .8 && b.szene.stunde[1] < 18.5) { expect(b.stunde).toBeGreaterThan(8.5); expect(b.stunde).toBeLessThan(15.7); }
    }
  });
});

it("Schnee liegt nur im Winter", () => {
  for (let j = 0; j < 40; j++) { expect(wetterBei(.35, j, null).schnee).toBe(0); expect(wetterBei(.88, j, null).schnee).toBeGreaterThan(0); }
});

describe("Untertitel passen zum Baum", () => {
  const text = (l: Leben, nadel: boolean, grund: string) => drehbuch(l, { name: "Baum", reif: 40, nadel, grund }).map(x => x.text).join(" ");
  it("Nadelbäume verlieren keine Blätter", () => { expect(text(leben(250, 35), true, "Altersschwäche")).not.toMatch(/Blätter/); });
  it("Zeitspannen und Reife stimmen", () => {
    expect(text(leben(300, 45), false, "")).toContain("Jahrhundert um Jahrhundert"); expect(text(leben(100, 15), false, "")).toContain("Jahrzehnt um Jahrzehnt");
    const jung = text(leben(24, 8), false, "Lichtmangel im Unterstand"); expect(jung).not.toMatch(/Jahrzehnt|Jahrhundert|Reife\.|Alter\./); expect(jung).toContain("fehlt das Licht");
  });
  it("jede Todesursache der Simulation hat ihren Satz", () => {
    for (const g of ["Borkenkäfer nach Dürre", "Sturmschaden", "Lichtmangel im Unterstand", "Stress durch Trockenheit", "Windwurf (Flachwurzler)"]) expect(text(leben(120, 30), false, g), g).not.toContain("Alter.");
  });
});
