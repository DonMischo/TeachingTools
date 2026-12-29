/**
 * Die Winkel in den Molekülbildern der Sim »Atommodelle«, gemessen an den
 * gezeichneten Koordinaten. Sollwerte: Gasphase, NIST CCCBDB (cccbdb.nist.gov).
 * Räumliche Moleküle (CH₄, CH₃, NH₃) sind Projektionen, siehe lib/pse/winkel.ts.
 */
import { describe, expect, it } from "vitest";
import { dipol, fuegeHinzu, fuegeMolekuelEin, L_BIND, molekuele, MOLEKUELE, neuesLabor, schritt, type LewisLabor } from "@/lib/atome/lewis";
import { stoff } from "@/lib/atome/stoffe";
import { baue } from "@/lib/pse/bindung";
import { zielLuecken } from "@/lib/pse/winkel";

type P = { x: number; y: number };
const winkel = (m: P, a: P, b: P) => {
  const d = Math.abs(Math.atan2(a.y - m.y, a.x - m.x) - Math.atan2(b.y - m.y, b.x - m.x)) * 180 / Math.PI;
  return d > 180 ? 360 - d : d;
};
const neuerZufall = () => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
const vorlage = (l: string) => MOLEKUELE.find(m => m.label === l)!;

/** [Molekül, Mitte, Nachbar, Nachbar, Sollwinkel, Bezeichnung]; Nummern wie in der Vorlage. */
const SOLL: [string, number, number, number, number, string][] = [
  ["H₂O", 0, 1, 2, 104.5, "H–O–H"], ["H₂S", 0, 1, 2, 92.1, "H–S–H"], ["CO₂", 0, 1, 2, 180, "O–C–O"],
  ["NH₃", 0, 1, 3, 106.7, "H–N–H (benachbart)"], ["NH₃", 0, 2, 3, 106.7, "H–N–H (benachbart)"],
  ["CH₃OH", 1, 0, 2, 108.9, "C–O–H"], ["C₂H₅OH", 2, 1, 3, 105.4, "C–O–H"],
  ["CH₃NH₂", 1, 0, 2, 111, "C–N–H"], ["CH₃NH₂", 1, 0, 3, 111, "C–N–H"],
  ["HCHO", 0, 1, 2, 121.9, "O–C–H"], ["HCHO", 0, 2, 3, 116.1, "H–C–H"],
  ["Aceton", 0, 2, 3, 116, "C–C–C"], ["Aceton", 0, 1, 2, 122, "C–C–O"],
  ["Essigsäure", 1, 0, 2, 126.6, "C–C=O"], ["Essigsäure", 1, 0, 3, 110.6, "C–C–O"], ["Essigsäure", 1, 2, 3, 123, "O=C–O"],
  ["C₂H₄", 0, 1, 2, 121.2, "C–C–H"], ["C₂H₄", 0, 2, 3, 117.6, "H–C–H"], ["C₂H₂", 0, 1, 2, 180, "C–C–H"],
  // Tetraeder, flach ein Kreuz
  ["CH₄", 0, 1, 3, 90, "H–C–H (Kreuz)"],
];

/** Mittlerer Winkel über eine Sekunde, nach `s` Sekunden Einschwingen. */
function gemittelt(lab: LewisLabor, m: P, a: P, b: P, s: number) {
  const z = neuerZufall();
  for (let i = 0; i < s * 120; i++) schritt(lab, 1 / 120, z);
  let sum = 0;
  for (let i = 0; i < 120; i++) { schritt(lab, 1 / 120, z); sum += winkel(m, a, b); }
  return sum / 120;
}

describe("Lewis-Labor", () => {
  it.each(SOLL)("%s: beim Einsetzen und nach zehn Sekunden (Atom %i, %i, %i: %f° %s)", (label, m, a, b, soll) => {
    const lab = neuesLabor(900, 520);
    const at = fuegeMolekuelEin(lab, vorlage(label), 450, 260, 0.3);
    expect(Math.abs(winkel(at[m], at[a], at[b]) - soll)).toBeLessThan(3);
    expect(Math.abs(gemittelt(lab, at[m], at[a], at[b], 10) - soll)).toBeLessThan(4);
  });

  it("die Bindungslänge bleibt, und kein Molekül treibt von selbst davon", () => {
    for (const v of MOLEKUELE) {
      const lab = neuesLabor(900, 520), z = neuerZufall();
      const at = fuegeMolekuelEin(lab, v, 450, 260, 0.3);
      const mitte = () => [at.reduce((s, a) => s + a.x, 0) / at.length, at.reduce((s, a) => s + a.y, 0) / at.length];
      const [x0, y0] = mitte();
      for (let i = 0; i < 1200; i++) schritt(lab, 1 / 120, z);
      const [x1, y1] = mitte();
      expect(Math.hypot(x1 - x0, y1 - y0), v.label).toBeLessThan(1);
      for (const [i, j] of v.bindungen) expect(Math.abs(Math.hypot(at[i].x - at[j].x, at[i].y - at[j].y) - L_BIND), v.label).toBeLessThan(5);
    }
  });

  it("selbst zusammengeschoben: Wasser gewinkelt, CO₂ gestreckt", () => {
    const wasser = neuesLabor(600, 400);
    const o = fuegeHinzu(wasser, "O", 300, 200)!, h1 = fuegeHinzu(wasser, "H", 300, 120)!, h2 = fuegeHinzu(wasser, "H", 300, 280)!;
    expect(Math.abs(gemittelt(wasser, o, h1, h2, 8) - 104.5)).toBeLessThan(5);
    const co2 = neuesLabor(600, 400);
    const c = fuegeHinzu(co2, "C", 300, 200)!, o1 = fuegeHinzu(co2, "O", 300, 125)!, o2 = fuegeHinzu(co2, "O", 375, 200)!;
    expect(gemittelt(co2, c, o1, o2, 10)).toBeGreaterThan(174);
    expect(molekuele(co2)[0].offen).toEqual([]);
  });

  it("auch zwischen Nachbarn und mit Wärme bleibt Wasser bei rund 105°", () => {
    const lab = neuesLabor(900, 520);
    lab.optionen = { polar: true, zwischen: true, waerme: 0.25 };
    const alle = [0, 1, 2, 3, 4, 5].map(i => fuegeMolekuelEin(lab, vorlage("H₂O"), 320 + (i % 3) * 135, 200 + Math.floor(i / 3) * 125, i));
    const z = neuerZufall();
    let sum = 0;
    for (let i = 0; i < 1200; i++) { schritt(lab, 1 / 120, z); if (i >= 600) for (const [o, a, b] of alle) sum += winkel(o, a, b) / 600 / 6; }
    expect(Math.abs(sum - 104.5)).toBeLessThan(5);
  });
});

describe("Dipol", () => {
  const von = (label: string) => {
    const lab = neuesLabor(900, 520), at = fuegeMolekuelEin(lab, vorlage(label), 450, 260);
    return dipol(lab, at.map(a => a.id));
  };
  it.each(["CO₂", "CH₄", "C₄H₁₀", "N₂", "C₂H₄"])("%s hat keinen", l => expect(von(l)).toBeNull());
  it("Wasser: von den H zum O, genau auf der Achse", () => {
    const d = von("H₂O")!;
    expect(d.dy).toBeLessThan(-0.5);
    expect(Math.abs(d.dx)).toBeLessThan(0.01);
  });
  it("Ammoniak: zum N hin; HCl: zum Cl; Methanal: zum O", () => {
    expect(von("NH₃")!.dy).toBeLessThan(-0.2);
    // HCl: H rechts, Pfeil nach links. Methanal: O rechts.
    expect(von("HCl")!.dx).toBeLessThan(0);
    expect(von("HCHO")!.dx).toBeGreaterThan(0.5);
  });
  it("CO₂ bleibt auch nach zehn Sekunden ohne Dipol und hat keine Dipol-Kontakte", () => {
    const lab = neuesLabor(900, 520), z = neuerZufall();
    lab.optionen = { polar: true, zwischen: true, waerme: 0.25 };
    const a = fuegeMolekuelEin(lab, vorlage("CO₂"), 420, 220), b = fuegeMolekuelEin(lab, vorlage("CO₂"), 440, 310);
    const arten = new Set<string>();
    for (let i = 0; i < 1200; i++) { schritt(lab, 1 / 120, z); for (const k of lab.kontakte) arten.add(k.art); }
    expect(dipol(lab, a.map(x => x.id))).toBeNull();
    expect(dipol(lab, b.map(x => x.id))).toBeNull();
    expect([...arten]).toEqual(["london"]);
  });
});

describe("Verbindungen (Schalenbild und Valenzstrichformel)", () => {
  const um = (symbole: string[]) => {
    const v = baue(symbole), m = v.atome[v.zentrum!], n = v.atome.filter(a => a !== m);
    return n.flatMap((a, i) => n.slice(i + 1).map(b => winkel(m, a, b)));
  };
  it.each([
    [["O", "H", "H"], [104.5]], [["S", "H", "H"], [92.1]], [["C", "O", "O"], [180]],
    [["B", "F", "F", "F"], [120, 120, 120]],
    // Pyramiden: zwei Winkel stimmen, der dritte ist die Folge des flachen Bilds.
    [["N", "H", "H", "H"], [106.7, 106.7, 146.6]], [["N", "F", "F", "F"], [102.4, 102.4, 155.2]],
    [["P", "H", "H", "H"], [93.3, 93.3, 173.4]],
    [["C", "H", "H", "H", "H"], [90, 90, 90, 90, 180, 180]],
  ])("%j", (symbole, soll) => {
    const ist = um(symbole).sort((a, b) => a - b);
    soll.forEach((s, i) => expect(ist[i]).toBeCloseTo(s, 0));
  });
  it("Methanal: O–C–H weiter als H–C–H", () => {
    const [ohOderHh] = um(["C", "O", "H", "H"]);
    expect(ohOderHh).toBeCloseTo(121.7, 0);
  });
});

describe("Teilchenmodell", () => {
  it.each([
    ["h2o", 0, 1, 2, 104.5], ["methanol", 1, 0, 2, 108.9], ["ethanol", 1, 0, 2, 107.8], ["ethanol", 2, 1, 3, 105.4],
    ["aceton", 0, 1, 2, 116], ["aceton", 0, 1, 3, 122], ["co2", 1, 0, 2, 180], ["nh3", 0, 1, 2, 106.7], ["nh3", 0, 2, 3, 106.7],
    ["essigsaeure", 1, 0, 2, 126.6], ["essigsaeure", 1, 0, 3, 110.6], ["essigsaeure", 1, 2, 3, 123],
    ["propan", 1, 0, 2, 112.4], ["octan", 3, 2, 4, 112.4], ["ether", 2, 1, 3, 111.2], ["butanol", 4, 3, 5, 107],
  ] as const)("%s (Atom %i, %i, %i): %f°", (id, m, a, b, soll) => {
    const p = stoff(id).formen[0].atome.map(([, x, y]) => ({ x, y }));
    expect(Math.abs(winkel(p[m], p[a], p[b]) - soll)).toBeLessThan(3);
  });
  it("jedes Bild passt in sein Teilchen", () => {
    for (const id of ["h2o", "nh3", "ethanol", "butanol", "octan", "ether", "essigsaeure", "glycerin"])
      for (const [s, x, y] of stoff(id).formen[0].atome) expect(Math.hypot(x, y), `${id} ${s}`).toBeLessThan(1.1);
  });
});

it("die Lücken rundherum ergeben immer 360°", () => {
  const h = { symbol: "H", grad: 1 }, o = { symbol: "O", grad: 2 }, c = { symbol: "C", grad: 1 };
  for (const [z, ring, paare] of [["O", [h, h], 2], ["N", [h, h, h], 1], ["C", [o, h, h], 0], ["C", [o, c, c], 0], ["C", [h, h, h, c], 0]] as const)
    expect(zielLuecken(z, [...ring], paare).reduce((s, x) => s + x, 0)).toBeCloseTo(360, 6);
});
