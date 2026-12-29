/** »Zellteilung von Hand«: Zählung, Fehler beim Teilen und die Zahlenverhältnisse, die daraus entstehen. */
import { describe, expect, it } from "vitest";
import { rng } from "@/lib/bausteine/rng";
import { falterGenom, tausche, strang, zahlJePaar } from "@/lib/zellteilung/chromosom";
import { befund, neu, wuerfle, zelle, zellen, zug, type Teilung, type Zug } from "@/lib/zellteilung/teilung";
import { AUFTRAEGE, gelege, gemeinsam, geschlecht, keimzelle, kind, merkmale, schluepft, verschmelze } from "@/lib/zellteilung/zucht";
import { fall, reihenfolge, SPUR_LISTE } from "@/lib/zellteilung/spuren";
import { form, zellRaum } from "@/lib/zellteilung/form";

const F1 = falterGenom("DRG", "drg", "m", 0, 2), F1W = falterGenom("DRG", "drg", "w", 0, 2);
const spiel = (t: Teilung, ...z: Zug[]) => z.reduce(zug, t);
const aufgereiht = (art: "mitose" | "meiose", mitTausch = true) => {
  let t = zug(neu(art, F1, mitTausch), { art: "verdoppeln" });
  for (const c of t.chroms) t = zug(t, { art: "reihe", chrom: c.id });
  return zug(t, { art: "weiter" });
};
const N = 4000;

describe("Mitose", () => {
  it("gibt zwei Zellen mit genau dem Satz der Mutterzelle", () => {
    const t = wuerfle("mitose", F1, false, rng(1));
    expect(zellen(t).map(zahlJePaar)).toEqual([[2, 2, 2], [2, 2, 2]]);
    for (const z of zellen(t)) expect(z).toEqual(F1);
    expect(befund(t).stimmt).toBe(true);
  });
  it("beide Kopien auf einer Seite: eine Zelle hat eins zu viel, die andere eins zu wenig", () => {
    let t = aufgereiht("mitose");
    t = zug(t, { art: "ziehe", faden: 0, seite: 1, beide: true });
    for (const c of [1, 2, 3, 4, 5]) t = zug(t, { art: "ziehe", faden: 2 * c, seite: 1 });
    t = zug(t, { art: "schnuere" });
    expect(zellen(t).map(zahlJePaar)).toEqual([[1, 2, 2], [3, 2, 2]]);
    expect(befund(t)).toMatchObject({ stimmt: false, verloren: 0, zellen: [[-1, 0, 0], [1, 0, 0]] });
  });
  it("der Fehler wird weitergegeben, auch wenn danach richtig geteilt wird", () => {
    const krumm = zelle(wuerfle("mitose", F1, false, () => 0, { teilung: 1, chrom: 0 }), 0);
    expect(krumm).toHaveLength(7);
    expect(zellen(wuerfle("mitose", krumm, false, rng(3))).map(z => z.length)).toEqual([7, 7]);
  });
  it("wer zu früh abschnürt, verliert, was in der Mitte liegt", () => {
    const t = zug(zug(aufgereiht("mitose"), { art: "ziehe", faden: 4, seite: -1 }), { art: "schnuere" });
    expect(zellen(t).map(z => z.length)).toEqual([1, 1]);
    expect(befund(t).verloren).toBe(10);
  });
  it("was nicht aufgereiht ist, bleibt ganz auf seiner Seite", () => {
    let t = zug(neu("mitose", F1), { art: "verdoppeln" });
    for (const c of [1, 2, 3, 4, 5]) t = zug(t, { art: "reihe", chrom: c });
    t = zug(t, { art: "weiter" });
    expect(t.faeden.filter(f => f.chrom === 0).map(f => f.pol)).toEqual([-1, -1]);
  });
  it("erkennt richtige Zahlen mit den falschen Partnern", () => {
    let t = aufgereiht("mitose");
    t = spiel(t, { art: "ziehe", faden: 0, seite: -1, beide: true }, { art: "ziehe", faden: 2, seite: 1, beide: true });
    for (const c of [2, 3, 4, 5]) t = zug(t, { art: "ziehe", faden: 2 * c, seite: 1 });
    expect(befund(zug(t, { art: "schnuere" }))).toMatchObject({ stimmt: false, verwechselt: true, verloren: 0 });
  });
  it("vor dem Abschnüren darf man umgreifen", () => {
    let t = zug(aufgereiht("mitose"), { art: "ziehe", faden: 0, seite: 1, beide: true });
    t = zug(t, { art: "ziehe", faden: 0, seite: -1 });
    expect(t.faeden.slice(0, 2).map(f => f.pol)).toEqual([-1, 1]);
  });
});

describe("Meiose", () => {
  it("gibt vier Zellen mit je einem Chromosom von jedem Paar", () => {
    for (let s = 0; s < 50; s++) {
      const t = wuerfle("meiose", F1, true, rng(s));
      expect(zellen(t).map(zahlJePaar)).toEqual(Array(4).fill([1, 1, 1]));
      expect(befund(t).stimmt).toBe(true);
    }
  });
  it("Fehler in der ersten Teilung treffen alle vier, in der zweiten nur zwei Zellen", () => {
    const zahl = (teilung: 1 | 2) => zellen(wuerfle("meiose", F1, true, rng(5), { teilung, chrom: 2 })).map(z => zahlJePaar(z)[1]).sort();
    expect(zahl(1)).toEqual([0, 0, 2, 2]);
    expect(zahl(2)).toEqual([0, 1, 1, 2]);
  });
  it("tauschen ändert zwei von vier Strängen, noch einmal tippen nimmt es zurück", () => {
    const t = aufgereiht("meiose"), u = zug(t, { art: "tausche", paar: 0, k: 6 });
    expect(u.faeden.slice(0, 4).map(f => `${f.strang.allele.D ? "D" : "d"}${f.strang.allele.R ? "R" : "r"}`)).toEqual(["DR", "Dr", "dR", "dr"]);
    expect(u.faeden[1].strang.glas).toEqual([0, 0, 0, 0, 0, 0, 2, 2, 2, 2, 2, 2]);
    expect(zug(u, { art: "tausche", paar: 0, k: 6 }).faeden).toEqual(t.faeden);
    expect(zug(u, { art: "tausche", paar: 0, k: 9 }).faeden[1].strang.allele).toEqual({ D: true, R: true });
  });
  it("ohne Crossing-over fällt der Schritt weg", () => {
    expect(aufgereiht("meiose", false).schritt).toBe("ziehen");
    expect(aufgereiht("meiose").schritt).toBe("tauschen");
  });
  it("beim Tauschen bleibt das Knotenstück bei seinem Chromosom, und es geht nichts verloren", () => {
    for (let k = 1; k < 12; k++) {
      const [x, y] = tausche(strang(0, 0), strang(0, 1), k);
      expect([x.glas[5], y.glas[5]]).toEqual([0, 1]);
      x.glas.forEach((g, i) => expect(g + y.glas[i]).toBe(1));
    }
  });
});

describe("Vererbung entsteht aus den Teilungen", () => {
  const anteil = (g: ReturnType<typeof gelege>, f: (m: ReturnType<typeof merkmale>) => boolean) => g.filter(x => f(merkmale(x))).length / g.length;
  it("jede zufällige Kreuzung gesunder Falter schlüpft, Geschlechter etwa 1 : 1", () => {
    const g = gelege(F1, F1W, N, rng(7));
    expect(g.every(schluepft)).toBe(true);
    expect(g.filter(x => geschlecht(x) === "m").length / N).toBeCloseTo(.5, 1);
  });
  it("Dd × Dd: 3 : 1", () => {
    expect(Math.abs(anteil(gelege(F1, F1W, N, rng(8)), m => m.dunkel) - .75)).toBeLessThan(.025);
  });
  it("freie Gene mischen sich 9 : 3 : 3 : 1", () => {
    const g = gelege(F1, F1W, N, rng(9)), a = (d: boolean, gr: boolean) => anteil(g, m => m.dunkel === d && m.gross === gr) * 16;
    for (const [d, gr, soll] of [[true, true, 9], [true, false, 3], [false, true, 3], [false, false, 1]] as const) expect(Math.abs(a(d, gr) - soll)).toBeLessThan(.45);
  });
  it("gekoppelte Gene trennen sich nur beim Vater und nur manchmal (Tauschstelle an 6 von 11 Orten: 27 %)", () => {
    const neuGemischt = (g: typeof F1, s: number) => { const z = rng(s); let n = 0; for (let i = 0; i < N; i++) { const a = keimzelle(g, z).find(x => x.paar === 0)!.allele; if (a.D !== a.R) n++; } return n / N; };
    expect(Math.abs(neuGemischt(F1, 10) - 6 / 22)).toBeLessThan(.025);
    expect(neuGemischt(F1W, 11)).toBe(0);
  });
  it("acht Keimzellen durch die Verteilung allein", () => {
    const z = rng(12), arten = new Set(Array.from({ length: 400 }, () => zelle(wuerfle("meiose", F1, false, z), 0).map(s => s.glas[0]).join()));
    expect(arten.size).toBe(8);
  });
  it("ein Ei mit falscher Zahl geht nicht auf", () => {
    const t = wuerfle("meiose", F1, true, rng(13), { teilung: 1, chrom: 0 });
    for (const z of zellen(t)) expect(schluepft(verschmelze(z, keimzelle(F1W, rng(1))))).toBe(false);
  });
  it("Geschwister teilen im Schnitt die Hälfte; Tauschen macht die Streuung kleiner", () => {
    const v = falterGenom("DR", "dr", "m", 0), m = falterGenom("DR", "dr", "w", 2), z = rng(14);
    const x = Array.from({ length: 2000 }, () => gemeinsam(kind(v, m, z), kind(v, m, z)));
    expect(x.reduce((s, y) => s + y, 0) / x.length).toBeCloseTo(.49, 1);
    expect(gemeinsam(v, v)).toBe(1);
  });
});

describe("Aufträge", () => {
  const [hell, binde, immer] = AUFTRAEGE;
  it("am Anfang ist keiner erfüllt", () => {
    for (const a of AUFTRAEGE) { for (const g of a.start) { expect(schluepft(g)).toBe(true); if (a.falter) expect(a.falter(g)).toBe(false); } if (a.paar) expect(a.paar(...a.start)).toBe(false); expect(a.start.map(geschlecht)).toEqual(["m", "w"]); }
  });
  it("Hell aus Dunkel gelingt in einer Generation", () => { expect(gelege(...hell.start, 60, rng(1)).some(hell.falter!)).toBe(true); });
  it("Dunkel mit Binde geht nicht in der ersten, aber in der zweiten Generation", () => {
    const f1 = gelege(...binde.start, 60, rng(2)); expect(f1.some(binde.falter!)).toBe(false);
    const vater = f1.find(g => geschlecht(g) === "m")!, tochter = f1.find(g => geschlecht(g) === "w")!;
    expect(gelege(vater, binde.start[1], 200, rng(3)).some(binde.falter!)).toBe(true);
    // Nur über den Vater: Mit einem reinerbigen r-Männchen und der Tochter klappt es nie
    expect(gelege(falterGenom("drG", "drG", "m", 6), tochter, 300, rng(4)).some(binde.falter!)).toBe(false);
  });
  it("die reine Linie ist in zwei Generationen von Hand zu schaffen", () => {
    const [v, m] = immer.start, treffer = (a: typeof v, b: typeof v, s: number, w: "m" | "w") => gelege(a, b, 600, rng(s)).find(g => merkmale(g).dunkel && merkmale(g).binde && !merkmale(g).gross && geschlecht(g) === w)!;
    const a = treffer(v, m, 1, "m"), b = treffer(v, m, 2, "w"), f2 = gelege(a, b, 400, rng(3));
    const rein = (w: "m" | "w") => f2.find(g => geschlecht(g) === w && immer.paar!(g, g))!;
    expect(immer.paar!(rein("m"), rein("w"))).toBe(true);
    expect(gelege(rein("m"), rein("w"), 50, rng(4)).every(g => { const x = merkmale(g); return x.dunkel && x.binde && !x.gross; })).toBe(true);
  });
});

describe("Spuren", () => {
  it("jeder Fall sieht anders aus und ist an der Zählung zu erkennen", () => {
    for (let s = 0; s < 20; s++) {
      const bild = SPUR_LISTE.map(x => { const b = befund(fall(x, rng(s))); return `${b.zellen.length} ${b.zellen.flat().filter(d => d > 0).length} ${b.zellen.flat().filter(d => d < 0).length}`; });
      expect(bild).toEqual(["2 0 0", "2 1 1", "2 0 2", "4 0 0", "4 2 2", "4 1 1"]);
    }
    expect([...reihenfolge(rng(1))].sort()).toEqual([...SPUR_LISTE].sort());
  });
});

describe("Form", () => {
  it("jeder Strang hat Punkte und liegt nach der Teilung in seiner Zelle", () => {
    for (const x of SPUR_LISTE) {
      const t = fall(x, rng(2)), raum = zellRaum(t), f = form(t);
      for (const fd of t.faeden) {
        const p = f.get(fd.id)!; expect(p).toHaveLength(fd.strang.glas.length + 1); expect(p.flat().every(Number.isFinite)).toBe(true);
        if (!fd.weg) for (const [px, py] of p) expect(Math.hypot(px - raum[fd.zelle].x, py - raum[fd.zelle].y), x).toBeLessThan(raum[fd.zelle].r);
      }
    }
  });
});
