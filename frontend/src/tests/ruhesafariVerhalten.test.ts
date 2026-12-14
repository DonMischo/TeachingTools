import { describe, expect, it } from "vitest";
import { ABKLINGEN_MS, spielraum, Wandel, ZEILE, type Tun } from "@/lib/ruhesafari/verhalten";
import { kreaturBildJetzt, figurFuer, spiegeln } from "@/components/ruhesafari/stile/kreatur";
import { KREATUREN, KREATUR_SPALTEN as S, ZEILEN_MS } from "@/lib/pixel/kreaturen";

const BODEN = { ort: { x: [0.3, 0.7] as [number, number], y: [0.85, 0.95] as [number, number] }, groesse: 0.2, ruhe: "atmen" as const };
const LUFT = { ...BODEN, ruhe: "schweben" as const };

function verlauf(w: Wandel, bisMs: number, schritt = 100) {
  const out = [];
  for (let t = 0; t <= bisMs; t += schritt) out.push(w.stand(t));
  return out;
}

describe("Ruhe-Safari: was Fabelwesen tun", () => {
  it("es kommt laufend an und tut danach alles vier: ruhig, laufen, Spezialaktion, ausruhen", () => {
    const w = new Wandel(5, BODEN, 0.5, 1200, true);
    const v = verlauf(w, 600_000);
    expect(v[0].tun).toBe("laufen");
    const taten = new Set<Tun>(v.map(s => s.tun));
    expect([...taten].sort()).toEqual(["ausruhen", "laufen", "ruhig", "spezial"]);
  });

  it("es bewegt sich nur beim Laufen, bleibt im Spielraum und im eigenen Bereich", () => {
    const x = 0.68; // nah am rechten Rand des Bereichs
    const v = verlauf(new Wandel(11, BODEN, x, 1200, false), 300_000);
    for (let i = 1; i < v.length; i++) {
      if (v[i].tun !== "laufen" && v[i - 1].tun !== "laufen") expect(v[i].dx).toBeCloseTo(v[i - 1].dx, 9);
      expect(Math.abs(v[i].dx)).toBeLessThanOrEqual(spielraum(false) + 1e-9);
      expect(x + v[i].dx).toBeLessThanOrEqual(0.7 + 1e-9);
    }
    expect(new Set(v.map(s => s.dx.toFixed(3))).size).toBeGreaterThan(5);
  });

  it("beim Laufen schaut es in Laufrichtung", () => {
    const v = verlauf(new Wandel(3, BODEN, 0.5, 1200, true), 300_000, 50);
    for (let i = 1; i < v.length; i++) {
      if (v[i].tun === "laufen" && v[i - 1].tun === "laufen" && v[i].zeit > v[i - 1].zeit && v[i].dx !== v[i - 1].dx) expect(v[i].rechts).toBe(v[i].dx > v[i - 1].dx);
    }
  });

  it("Fliegendes hat mehr Spielraum und treibt auf und ab", () => {
    const v = verlauf(new Wandel(8, LUFT, 0.5, 1200, true), 300_000);
    expect(Math.max(...v.map(s => Math.abs(s.dx)))).toBeGreaterThan(spielraum(false));
    expect(Math.max(...v.map(s => Math.abs(s.dy)))).toBeGreaterThan(0);
  });

  it("gleiche Sichtung, gleicher Ablauf", () => {
    const a = verlauf(new Wandel(42, BODEN, 0.5, 1200, true), 60_000);
    const b = verlauf(new Wandel(42, BODEN, 0.5, 1200, true), 60_000);
    expect(a).toEqual(b);
  });

  it("jede Tätigkeit spielt ihre Zeile im Bogen, Flucht die schnellste Bewegung", () => {
    const f = figurFuer("einhorn")!;
    for (const tun of ["ruhig", "laufen", "spezial", "ausruhen"] as Tun[]) {
      const { k } = kreaturBildJetzt(f, { tun, zeit: 0, dx: 0, dy: 0, rechts: true }, false, 0);
      expect(Math.floor(k / S)).toBe(ZEILE[tun]);
    }
    expect(Math.floor(kreaturBildJetzt(f, null, true, 500).k / S)).toBe(ZEILE.laufen);
    // wer rennen oder fliegen kann, flieht damit; ohne Stand (reduzierte Bewegung) das Ruhebild
    expect(Math.floor(kreaturBildJetzt(figurFuer("goblin")!, null, true, 500).k / S)).toBe(ZEILE.eilen);
    expect(kreaturBildJetzt(f, null, false, 0).k).toBe(0);
    // fehlt dem Bogen eine Zeile, bleibt das Wesen ruhig stehen
    expect(Math.floor(kreaturBildJetzt(figurFuer("goblin")!, { tun: "ausruhen", zeit: 0, dx: 0, dy: 0, rechts: true }, false, 0).k / S)).toBe(0);
    expect(Math.floor(kreaturBildJetzt(f, { tun: "eilen", zeit: 0, dx: 0, dy: 0, rechts: true }, false, 0).k / S)).toBe(0);
  });

  it("Ruhe und Bewegung laufen in Schleife, die Spezialaktion einmal und dann zurück in die Ruhe", () => {
    const f = figurFuer("einhorn")!;
    const bild = (tun: Tun, zeit: number, dauer?: number) => kreaturBildJetzt(f, { tun, zeit, dauer, dx: 0, dy: 0, rechts: true }, false, 0).k;
    const einmal = (tun: Tun) => S * ZEILEN_MS[ZEILE[tun]];
    expect(bild("spezial", einmal("spezial") - 10)).toBe(ZEILE.spezial * S + S - 1);
    expect(bild("spezial", einmal("spezial") + 10)).toBe(0); // weiter mit der Ruhe
    expect(bild("spezial", einmal("spezial") + 10 + 3 * ZEILEN_MS[0])).toBe(3);
    expect(bild("ruhig", einmal("ruhig") + 10)).toBe(0);
    expect(bild("ruhig", einmal("ruhig") + 10 + ZEILEN_MS[0])).toBe(1);
    expect(bild("laufen", einmal("laufen") + 10)).toBe(ZEILE.laufen * S);
  });

  it("wer ausruht, legt sich hin, verweilt in den letzten beiden Bildern und steht rechtzeitig wieder auf", () => {
    const f = figurFuer("einhorn")!;
    const dauer = 8000;
    const spalte = (zeit: number) => {
      const k = kreaturBildJetzt(f, { tun: "ausruhen", zeit, dauer, dx: 0, dy: 0, rechts: true }, false, 0).k;
      expect(Math.floor(k / S)).toBe(ZEILE.ausruhen);
      return k % S;
    };
    const ms = ZEILEN_MS[ZEILE.ausruhen];
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(i => spalte(i * ms + 5))).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    const mitte = new Set<number>();
    for (let t = S * ms; t < dauer - 2000; t += 100) mitte.add(spalte(t));
    expect([...mitte].sort()).toEqual([S - 2, S - 1]);
    // die letzten Bilder vor dem Ende: rückwärts bis zum ersten
    const ende = [];
    for (let t = dauer - 800; t < dauer; t += 50) ende.push(spalte(t));
    for (let i = 1; i < ende.length; i++) expect(ende[i]).toBeLessThanOrEqual(ende[i - 1]);
    expect(ende[0]).toBeLessThanOrEqual(S - 3);
    expect(ende[ende.length - 1]).toBe(0);
  });

  it("Schwebendes wippt mit der Bildfolge", () => {
    const luft = figurFuer("fee")!;
    const dy = [0, 1, 2, 3, 4].map(i => kreaturBildJetzt(luft, { tun: "ruhig", zeit: i * ZEILEN_MS[0] + 10, dx: 0, dy: 0, rechts: true }, false, 0).dy);
    expect(new Set(dy).size).toBeGreaterThan(2);
    expect(kreaturBildJetzt(figurFuer("einhorn")!, { tun: "ruhig", zeit: 500, dx: 0, dy: 0, rechts: true }, false, 0).dy).toBe(0);
  });

  it("Bewegungen dauern ganze Durchläufe ihrer Bildfolge", () => {
    const takt = { laufen: 800, eilen: 680 };
    for (const nr of [2, 7, 19]) {
      const w = new Wandel(nr, BODEN, 0.5, 960, true, { zweit: "rennen", takt });
      let vor = w.stand(0);
      let beginn = 0;
      for (let t = 10; t <= 400_000; t += 10) {
        const s = w.stand(t);
        if (s.zeit < vor.zeit || s.tun !== vor.tun) {
          if (vor.tun === "laufen" || vor.tun === "eilen") expect((t - beginn) % takt[vor.tun]).toBeLessThanOrEqual(10);
          beginn = t;
        }
        vor = s;
      }
    }
  });

  it("wer rennen kann, rennt weite Wege; wer nicht ausruht, lässt es", () => {
    const taten = new Set<Tun>();
    for (const nr of [1, 2, 3, 4, 5, 6]) verlauf(new Wandel(nr, BODEN, 0.5, 960, true, { ruht: false, zweit: "rennen" }), 600_000).forEach(s => taten.add(s.tun));
    expect([...taten].sort()).toEqual(["eilen", "laufen", "ruhig", "spezial"]);
  });

  it("wer vom Boden aus fliegen kann, landet beim Ankommen und hebt ab und zu ab", () => {
    const v = verlauf(new Wandel(4, BODEN, 0.5, 960, true, { zweit: "fliegen" }), 600_000, 50);
    expect(v[0].tun).toBe("eilen");
    expect(v[0].dy).toBeLessThan(-0.05); // kommt von oben
    const fluege = v.filter(s => s.tun === "eilen");
    expect(fluege.length).toBeGreaterThan(40);
    expect(Math.min(...v.map(s => s.dy))).toBeLessThan(-0.08);
    // außerhalb der Flüge steht es am Boden; kein Flug endet in der Luft
    for (let i = 1; i < v.length; i++) {
      if (v[i].tun !== "eilen") expect(v[i].dy).toBe(0);
      if (v[i].tun !== "eilen" && v[i - 1].tun === "eilen") expect(Math.abs(v[i - 1].dy)).toBeLessThan(0.03);
    }
    // ist die normale Bewegung ein Flug (Vogel Roch), ist jeder Weg ein Bogen
    const roch = verlauf(new Wandel(4, BODEN, 0.5, 960, true, { flug: true }), 300_000, 50);
    expect(roch.some(s => s.tun === "eilen")).toBe(false);
    expect(roch.filter(s => s.tun === "laufen").some(s => s.dy < -0.03)).toBe(true);
    for (const s of roch) if (s.tun !== "laufen") expect(s.dy).toBe(0);
  });

  it("die Liste passt zu den Abläufen: Schwebende brauchen keinen Flug vom Boden", () => {
    for (const k of KREATUREN) {
      if (k.zweit) expect(["fliegen", "rennen"], k.id).toContain(k.zweit);
      if (k.flug) expect(k.fliegt, k.id).toBeFalsy();
    }
    // Geflügelte mit Standbild leben am Boden und fliegen als Bewegung
    for (const id of ["pegasus", "drache", "roc", "mantikor", "eisdrache"]) {
      const k = KREATUREN.find(x => x.id === id)!;
      expect(k.fliegt, id).toBeFalsy();
      expect(k.zweit === "fliegen" || k.flug, id).toBe(true);
    }
    // jedes Wesen hat Ruhe, Bewegung und Aktion; die meisten ruhen sich auch aus
    expect(KREATUREN.filter(k => k.ruht).length).toBeGreaterThan(70);
  });

  it("nach einer Spezialaktion dauert es, bis die nächste kommt", () => {
    for (const nr of [1, 2, 3, 5, 8, 13]) {
      const v = verlauf(new Wandel(nr, BODEN, 0.5, 600, true), 900_000, 100);
      const starts: number[] = [];
      v.forEach((s, i) => { if (s.tun === "spezial" && (i === 0 || v[i - 1].tun !== "spezial" || s.zeit < v[i - 1].zeit)) starts.push(i * 100); });
      expect(starts.length).toBeGreaterThan(1);
      for (let i = 1; i < starts.length; i++) expect(starts[i] - starts[i - 1]).toBeGreaterThanOrEqual(ABKLINGEN_MS[0]);
    }
  });

  it("Bögen mit Blick nach links werden zum Rechtslaufen gespiegelt", () => {
    expect(spiegeln(figurFuer("einhorn")!, true)).toBe(false);
    expect(spiegeln(figurFuer("einhorn")!, false)).toBe(true);
    expect(spiegeln(figurFuer("kokatrix")!, true)).toBe(true);
  });
});
