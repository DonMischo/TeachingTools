/** Inhalt des Bergs: Rennen gewinnt, wer soll; Feuer zündet und erlischt; Diagramme und echte Zahlen stimmen. */
import { describe, expect, it } from "vitest";
import { antwort, dauer, faktor, FEUER, HOELZER, KAELTE, lesefall, lesefehler, PEROXID, PEROXID_DH, RENNEN, VERLUSTE, vielfaches, waerme, ZIEL, type Lesefall } from "@/lib/berg/faelle";
import { Landschaft, PASS } from "@/lib/berg/landschaft";
import { LAGE, Relief } from "@/lib/berg/relief";
import { Schar, type Vorgabe } from "@/lib/berg/teilchen";

const zeit = (v: Vorgabe, seed: number, ziel = ZIEL, max = 400) => { const s = new Schar({ ...v, seed }); while (s.drueben < ziel && s.zeit < max) s.rechne(.5); return s.zeit; };
describe("Wettrennen", () => {
  // Rechts gewinnt immer, der Zufall darf nur den Abstand bestimmen; die Zeiten müssen zum Zusehen taugen
  it.each(RENNEN.map(r => [r.id, r] as const))("%s: rechts ist verlässlich schneller", (_, r) => {
    for (let k = 1; k <= 5; k++) { const b = zeit(r.b, 50 + k), a = zeit(r.a, k, ZIEL, b * 1.25 + 1); expect(a, `Runde ${k}: rechts ${b}`).toBeGreaterThan(b * 1.15); expect(b / 6).toBeLessThan(35); expect(b / 6).toBeGreaterThan(1); }
  }, 60000);
});
describe("Zünden", () => {
  const brenne = (verlust: number, holz: number, sek = 150) => { const s = new Schar({ ...FEUER, waerme: { ...FEUER.waerme!, verlust }, seed: 7 }); s.rechne(12); if (holz) s.erwaerme(holz); s.rechne(sek); return s; };
  it("brennt nur mit Streichholz, und nicht bei Sturm", () => {
    expect(brenne(VERLUSTE[0].verlust, 0).drueben).toBeLessThan(5); expect(brenne(VERLUSTE[0].verlust, HOELZER.streichholz).drueben).toBeGreaterThan(200);
    expect(brenne(VERLUSTE[1].verlust, HOELZER.funke).drueben).toBeLessThan(60); expect(brenne(VERLUSTE[2].verlust, HOELZER.streichholz).drueben).toBeLessThan(60);
  }, 60000);
  it("kühlt die Kältepackung", () => { const s = new Schar({ ...KAELTE, seed: 7 }); s.rechne(120); expect(s.T).toBeLessThan(KAELTE.temperatur * .8); expect(s.drueben).toBeGreaterThan(20); });
});
describe("Aufträge", () => {
  const E = { ea: 6, dH: -4, eaKat: 3 }, drueben = (stufe: number, sek: number, n: number, kat: boolean) => { const s = new Schar({ reaktion: E, anzahl: n, temperatur: waerme(stufe), katalysator: kat, seed: 3 }); s.rechne(sek * 6); return s.drueben; };
  it("»Bloß nicht heiß« geht mit Katalysator und ohne nicht, auch nicht mit allen Kugeln", () => { expect(drueben(4, 40, 300, true)).toBeGreaterThan(75); expect(drueben(4, 40, 600, false)).toBeLessThan(45); });
  it("»Hinüber« geht mit Heizen allein", () => { expect(drueben(10, 45, 300, false)).toBeGreaterThan(100); });
});
describe("Diagramme lesen", () => {
  it("liefert lesbare Diagramme mit runden Werten", () => {
    let z = 7; const zufall = () => (z = (z * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 400; i++) { const f = lesefall(zufall, (["ea", "dh", "kat", "zurueck"] as const)[i % 4]);
      expect(f.start + f.ea).toBeLessThanOrEqual(200); expect(f.start + f.dH).toBeGreaterThanOrEqual(0); expect(f.ea).toBeGreaterThan(Math.max(0, f.dH)); expect(antwort(f) % 10 === 0).toBe(true); expect(f.dH).not.toBe(0);
      if (f.kat !== null) { expect(f.kat).toBeLessThan(f.ea); expect(f.kat).toBeGreaterThan(Math.max(0, f.dH)); } expect(lesefehler(f, antwort(f))).toBeNull(); }
  });
  it("erkennt die typischen Fehler", () => {
    const f: Lesefall = { start: 60, ea: 80, dH: -40, kat: null, frage: "dh" };
    expect(lesefehler(f, 40)).toMatch(/Vorzeichen/); expect(lesefehler(f, 20)).toMatch(/Unterschied/); expect(lesefehler({ ...f, frage: "zurueck" }, 80)).toMatch(/von links/); expect(antwort({ ...f, frage: "zurueck" })).toBe(120);
  });
});
describe("Echte Zahlen", () => {
  it("rechnet Peroxid nach Arrhenius", () => {
    expect(PEROXID_DH).toBeCloseTo(-98, 1); const v = faktor(75, 56, 25); expect(v).toBeGreaterThan(1900); expect(v).toBeLessThan(2300);
    expect(PEROXID.map(p => p.ea)).toEqual([75, 58, 56, 49, 23]); expect(dauer(31557600)).toBe("1 Jahr"); expect(dauer(120)).toBe("2 Minuten"); expect(vielfaches(2130)).toBe("2.100");
  });
});
describe("Papierrelief", () => {
  it("ist lückenlos geschnitten: flache Blätter decken die ganze Fläche, die Schnittkante folgt dem Pass", () => {
    const l = new Landschaft({ ea: 6, dH: -4, eaKat: 3 }), r = new Relief(l);
    for (const schnitt of [2.3, PASS, 1.37]) {
      r.baue(schnitt, -7); let flach = 0, hoch = -9; const o = r.orte, n = r.normalen;
      for (let i = 0; i < r.ecken; i += 3) { const p = (k: number, a: number) => o[(i + k) * 3 + a]; if (n[i * 3 + 1] === 1) flach += Math.abs((p(1, 0) - p(0, 0)) * (p(2, 2) - p(0, 2)) - (p(2, 0) - p(0, 0)) * (p(1, 2) - p(0, 2))) / 2; else if (Math.abs(p(0, 2) - schnitt) < 1e-6 && n[i * 3 + 2] === 1 && Math.abs(p(0, 0)) < 1) hoch = Math.max(hoch, p(0, 1), p(1, 1), p(2, 1)); }
      expect(flach).toBeCloseTo(6.2 * (schnitt + 2.3), 2); if (schnitt === PASS) expect(hoch / LAGE).toBeCloseTo(6, 0);
    }
  });
});
