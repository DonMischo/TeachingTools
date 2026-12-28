/** »Säuren und Basen«: Die Rechnung gegen Werte, die in jedem Chemiebuch stehen. */
import { describe, expect, it } from "vitest";
import { BASEN, faelltAus, formelgleichung, gibtEs, neutralisation, SAEUREN, uebrig, wortgleichung, zerfallBase, zerfallSaeure } from "@/lib/saeuren/formeln";
import { bereich, farbe, farbName, INDIKATOR_LISTE, schnitt } from "@/lib/saeuren/indikatoren";
import { leitfaehigkeit, mische, pH, topf, verteilung } from "@/lib/saeuren/loesung";
import { ALLTAG, STOFFE, type StoffId } from "@/lib/saeuren/stoffe";
import { aequivalenz, ausVerbrauch, farbtabelle, kurve, nach, PAARUNGEN, passt, pHTabelle, umschlagMl, unbekannt } from "@/lib/saeuren/titration";
import { kanteH, laenge, reihe, wasserJeIon } from "@/lib/saeuren/wuerfel";

const loese = (s: StoffId, c: number) => pH(topf(100, s, c));

describe("pH aus der Ladungsbilanz", () => {
  it("reines Wasser ist neutral, starke Säuren und Basen treffen den Zehnerlogarithmus", () => {
    expect(pH(topf(100))).toBeCloseTo(7, 3);
    expect(loese("hcl", 0.1)).toBeCloseTo(1, 2);
    expect(loese("hcl", 0.001)).toBeCloseTo(3, 2);
    expect(loese("naoh", 0.1)).toBeCloseTo(13, 2);
    expect(loese("caoh2", 0.02)).toBeCloseTo(12.6, 1);
  });
  it("schwache Säuren und Basen: Lehrbuchwerte", () => {
    expect(loese("essig", 0.1)).toBeCloseTo(2.88, 1);
    expect(loese("nh3", 0.1)).toBeCloseTo(11.12, 1);
    expect(loese("nahco3", 0.1)).toBeCloseTo(8.3, 1);
    expect(loese("h3po4", 0.1)).toBeCloseTo(1.6, 1);
    expect(loese("h2so4", 0.05)).toBeCloseTo(1.24, 1);
  });
  it("Verdünnen führt eine Säure an 7 heran, nie darüber hinaus", () => {
    const r = reihe("hcl", 0.1, 12);
    expect(r[1]).toBeCloseTo(2, 2);
    expect(r[4]).toBeCloseTo(5, 2);
    expect(r[6]).toBeGreaterThan(6.7);
    r.forEach((x, i) => { expect(x).toBeLessThanOrEqual(7.0001); if (i) expect(x).toBeGreaterThan(r[i - 1] - 1e-6); });
    expect(reihe("naoh", 0.1, 12).every(x => x >= 6.9999)).toBe(true);
    // Essigsäure rückt je Schritt nur etwa halb so weit
    const e = reihe("essig", 0.1, 3);
    expect(e[1] - e[0]).toBeGreaterThan(0.45);
    expect(e[1] - e[0]).toBeLessThan(0.6);
  });
  it("Anteile der Stufen: beim pKs halb und halb", () => {
    expect(verteilung([4.76], 4.76)).toEqual([0.5, 0.5]);
    expect(verteilung([2.16, 7.21, 12.32], 7.21)[1]).toBeCloseTo(0.5, 2);
  });
  it("Mischen erhält Volumen und Stoffmenge", () => {
    const m = mische(topf(30, "hcl", 0.1), topf(10, "naoh", 0.3));
    expect(m.ml).toBe(40);
    expect(pH(m)).toBeCloseTo(7, 3);
  });
  it("Leitfähigkeit: Säure leitet gut, Wasser kaum, am Neutralpunkt ist das Minimum", () => {
    expect(leitfaehigkeit(topf(100, "hcl", 0.1))).toBeCloseTo(42.6, 0);
    expect(leitfaehigkeit(topf(100))).toBeLessThan(0.001);
    expect(leitfaehigkeit(topf(100, "essig", 0.1))).toBeLessThan(1);
    const l = [15, 20, 25].map(ml => leitfaehigkeit(nach(PAARUNGEN[0], ml)));
    expect(l[1]).toBeLessThan(l[0]);
    expect(l[1]).toBeLessThan(l[2]);
  });
});

describe("Titration", () => {
  const bei = (id: string, ml: number) => pH(nach(PAARUNGEN.find(x => x.id === id)!, ml));
  it("starke Säure mit starker Base: neutral bei 20 mL, davor und danach ein Sprung", () => {
    expect(aequivalenz(PAARUNGEN[0])).toEqual([20]);
    expect(bei("stark", 20)).toBeCloseTo(7, 2);
    expect(bei("stark", 19.9)).toBeLessThan(3.7);
    expect(bei("stark", 20.1)).toBeGreaterThan(10.3);
  });
  it("Essigsäure: halb neutralisiert ist pH = pKs, am Ende leicht basisch", () => {
    expect(bei("essig", 10)).toBeCloseTo(4.76, 1);
    expect(bei("essig", 20)).toBeCloseTo(8.73, 1);
  });
  it("Ammoniak: am Ende leicht sauer", () => expect(bei("ammoniak", 20)).toBeCloseTo(5.28, 1));
  it("Phosphorsäure: zwei Sprünge", () => {
    const ps = PAARUNGEN.find(x => x.id === "phosphor")!;
    expect(aequivalenz(ps)).toEqual([10, 20]);
    expect(bei("phosphor", 10)).toBeCloseTo(4.7, 0);
    expect(bei("phosphor", 20)).toBeCloseTo(9.6, 0);
  });
  it("jede Kurve läuft nur in eine Richtung", () => {
    for (const x of PAARUNGEN) {
      const k = kurve(x, 50, 0.5), auf = k[k.length - 1].pH > k[0].pH ? 1 : -1;
      k.forEach((q, i) => { if (i) expect((q.pH - k[i - 1].pH) * auf, `${x.id} ${q.ml}`).toBeGreaterThan(-1e-6); });
    }
  });
  it("aus dem Verbrauch folgt die Konzentration", () => {
    for (const x of PAARUNGEN) expect(ausVerbrauch(x, aequivalenz(x)[0])).toBeCloseTo(x.vorlage.c, 6);
    for (const r of [0, 0.37, 0.999]) {
      const x = { ...PAARUNGEN[0], vorlage: { stoff: "hcl" as const, c: unbekannt(r) } };
      expect(aequivalenz(x)[0]).toBeGreaterThanOrEqual(10);
      expect(aequivalenz(x)[0]).toBeLessThanOrEqual(40);
    }
  });
  it("passender Indikator: bei starken Partnern fast jeder, bei schwachen nur einer", () => {
    const gut = (id: string) => (["methyl", "btb", "phenol"] as const).filter(i => passt(PAARUNGEN.find(x => x.id === id)!, i));
    expect(gut("stark")).toEqual(["methyl", "btb", "phenol"]);
    expect(gut("lauge")).toEqual(["methyl", "btb", "phenol"]);
    expect(gut("essig")).toEqual(["phenol"]);
    expect(gut("ammoniak")).toEqual(["methyl"]);
    // Methylorange wird bei Essigsäure viel zu früh gelb
    expect(umschlagMl(PAARUNGEN.find(x => x.id === "essig")!, "methyl")!).toBeLessThan(5);
  });
  it("die Farbtabelle springt am Äquivalenzpunkt um", () => {
    const t = farbtabelle(pHTabelle(PAARUNGEN[0]), "phenol");
    const gruen = (anteil: number) => t[Math.round(anteil * 2047) * 3 + 1];
    expect(gruen(0.49)).toBeGreaterThan(230);
    expect(gruen(0.51)).toBeLessThan(60);
  });
});

describe("Indikatoren", () => {
  it("jeder pH-Wert hat eine Farbe mit Namen, Bereiche schließen lückenlos an", () => {
    for (const ind of INDIKATOR_LISTE) for (let ph = 0; ph <= 14; ph += 0.1) {
      expect(farbName(ind.id, ph)).toBeTruthy();
      expect(farbe(ind.id, ph).every(x => x >= 0 && x <= 255)).toBe(true);
      const [von, bis] = bereich(ind.id, ph);
      expect(ph).toBeGreaterThanOrEqual(von - 1e-9);
      expect(ph).toBeLessThanOrEqual(bis + 1e-9);
    }
  });
  it("Umschlag: Phenolphthalein farblos bis 8,2, Methylorange rot im Sauren, Bromthymolblau grün bei 7", () => {
    expect(farbName("phenol", 7)).toBe("farblos");
    expect(farbName("phenol", 11)).toBe("pink");
    expect(farbName("methyl", 2)).toBe("rot");
    expect(farbName("methyl", 7)).toBe("gelb");
    const [r, g, b] = farbe("btb", 7);
    expect(g).toBeGreaterThan(r);
    expect(g).toBeGreaterThan(b);
  });
  it("zwei Blicke engen den pH-Wert ein", () => {
    expect(schnitt([bereich("methyl", 6), bereich("phenol", 6)])).toEqual([4.4, 8.2]);
    expect(schnitt([[0, 3], [5, 7]])).toBeNull();
  });
});

describe("Zehnmal mehr", () => {
  it("ein Schritt auf der Skala ist zehnmal so viel Platz je Ion", () => {
    expect(kanteH(0)).toBeCloseTo(1.18, 1);
    expect(kanteH(7)).toBeGreaterThan(250);
    expect(kanteH(7)).toBeLessThan(260);
    expect((kanteH(8) / kanteH(7)) ** 3).toBeCloseTo(10, 6);
    expect(wasserJeIon(7) / 1e6).toBeCloseTo(553, 0);
    expect(laenge(kanteH(7))).toBe("255 nm");
    expect(laenge(kanteH(14))).toBe("55 µm");
  });
});

describe("Formeln", () => {
  const s = (id: string) => SAEUREN.find(x => x.id === id)!, b = (id: string) => BASEN.find(x => x.id === id)!;
  it("Salze und Gleichungen", () => {
    expect(formelgleichung(s("hcl"), b("naoh"))).toBe("HCl + NaOH → NaCl + H₂O");
    expect(formelgleichung(s("h2so4"), b("naoh"))).toBe("H₂SO₄ + 2 NaOH → Na₂SO₄ + 2 H₂O");
    expect(formelgleichung(s("hcl"), b("caoh2"))).toBe("2 HCl + Ca(OH)₂ → CaCl₂ + 2 H₂O");
    expect(formelgleichung(s("h2so4"), b("caoh2"))).toBe("H₂SO₄ + Ca(OH)₂ → CaSO₄ + 2 H₂O");
    expect(formelgleichung(s("h3po4"), b("caoh2"))).toBe("2 H₃PO₄ + 3 Ca(OH)₂ → Ca₃(PO₄)₂ + 6 H₂O");
    expect(formelgleichung(s("hno3"), b("aloh3"))).toBe("3 HNO₃ + Al(OH)₃ → Al(NO₃)₃ + 3 H₂O");
    expect(formelgleichung(s("h3po4"), b("aloh3"))).toBe("H₃PO₄ + Al(OH)₃ → AlPO₄ + 3 H₂O");
    expect(wortgleichung(s("hcl"), b("naoh"))).toBe("Salzsäure + Natriumhydroxid → Natriumchlorid + Wasser");
    expect(zerfallSaeure(s("h2so4"))).toBe("H₂SO₄ → 2 H⁺ + SO₄²⁻");
    expect(zerfallBase(b("caoh2"))).toBe("Ca(OH)₂ → Ca²⁺ + 2 OH⁻");
  });
  it("in jeder Paarung bleibt nichts übrig, und kleiner geht es nicht", () => {
    for (const a of SAEUREN) for (const c of BASEN) {
      const n = neutralisation(a, c);
      expect(uebrig(a, c, n.saeuren, n.basen)).toEqual({ wasser: n.wasser, h: 0, oh: 0 });
      for (let i = 1; i < n.saeuren; i++) for (let k = 1; k <= n.basen; k++) {
        const u = uebrig(a, c, i, k);
        expect(u.h + u.oh, `${a.id} ${c.id}`).toBeGreaterThan(0);
      }
    }
    expect(faelltAus(s("h2so4"), b("baoh2"))).toBe(true);
    expect(gibtEs(s("h2co3"), b("aloh3"))).toBe(false);
  });
});

describe("Stoffe", () => {
  it("Alltagsliste steht nach pH geordnet, Kennungen sind eindeutig", () => {
    expect(ALLTAG.map(a => a.pH)).toEqual([...ALLTAG.map(a => a.pH)].sort((x, y) => x - y));
    expect(new Set(ALLTAG.map(a => a.id)).size).toBe(ALLTAG.length);
  });
  it("Stufen passen zu den pKs-Werten", () => {
    for (const x of Object.values(STOFFE)) if (x.pks) expect(x.stufen).toHaveLength(x.pks.length + 1);
  });
});
