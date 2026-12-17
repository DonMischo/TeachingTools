// @vitest-environment node
import { describe, expect, it } from "vitest";
import { erzeuge } from "@/lib/gelaende/gelaende";
import { passendeWahl } from "@/lib/stadt/landschaft";
import { spiele, weiter } from "@/lib/stadt/neu/spieler";
import { abreissbar, baue, bewohner, gebauteStrassen, pruefe, reisseAb, schritt, type Welt } from "@/lib/stadt/neu/welt";
import { alsText, ausText } from "@/lib/stadt/neu/speicher";
import { bau } from "@/lib/stadt/neu/regeln";

const karte = (seed: number) => erzeuge(passendeWahl("europaeisch", seed));
const g = karte(12);
const summe = (w: Welt) => bewohner(w).reduce((a, x) => a + x, 0) + w.obdachlos.reduce((a, h) => a + h.ew, 0);

/** Anteil leerer Felder innerhalb der bewohnten Stadt (Löcher im Stadtbild) */
function leerAnteil(w: Welt) {
  const n = w.g.n, haus = new Uint8Array(n * n), belegt = new Uint8Array(n * n);
  for (const id of w.haeuser.keys()) for (const k of w.nachId.get(id)!.felder) haus[k] = 1;
  for (const b of w.bauten) for (let y = b.j; y < b.j + b.h; y++) for (let x = b.i; x < b.i + b.w; x++) belegt[y * n + x] = 1;
  const morph = (src: Uint8Array, v: number) => {
    const o = src.slice();
    for (let y = 4; y < n - 4; y++) for (let x = 4; x < n - 4; x++) {
      if (src[y * n + x] === v) continue;
      for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) if (src[(y + b) * n + x + a] === v) { o[y * n + x] = v; b = 5; break; }
    }
    return o;
  };
  const huelle = morph(morph(haus, 1), 0);
  let innen = 0, leer = 0;
  for (let k = 0; k < n * n; k++) if (huelle[k]) { innen++; if (!haus[k] && !belegt[k] && !w.strasse[k] && !w.g.wasser[k]) leer++; }
  return leer / Math.max(1, innen);
}

describe("Neuer Aufbau: Parzellen", () => {
  const l = spiele(g, "lehrling", 12, 500);

  it("jedes Feld gehört höchstens zu einer Parzelle, keine Parzelle liegt auf Straße oder Gebäude", () => {
    const gesehen = new Set<number>();
    for (const p of l.w.parzellen) for (const k of p.felder) {
      expect(gesehen.has(k)).toBe(false);
      gesehen.add(k);
      expect(l.w.strasse[k]).toBe(0);
    }
  });

  it("die Stadt wächst ohne Löcher", () => {
    expect(l.w.haeuser.size).toBeGreaterThan(30);
    expect(leerAnteil(l.w)).toBeLessThan(0.05);
  });

  it("ein Neubau mitten in die Häuser verliert keine Bewohner", () => {
    const vorher = summe(l.w);
    l.w.taler += 1000;
    let gebaut = false;
    for (const id of l.w.haeuser.keys()) {
      const p = l.w.nachId.get(id)!;
      const pr = pruefe(l.w, "brunnen", Math.round(p.x) - 1, Math.round(p.y) - 1);
      if (!pr.ok || !pr.verdraengt) continue;
      expect(baue(l.w, "brunnen", Math.round(p.x) - 1, Math.round(p.y) - 1)).toBeTruthy();
      gebaut = true;
      break;
    }
    expect(gebaut).toBe(true);
    expect(summe(l.w)).toBe(vorher);
    for (let t = 0; t < 60 && l.w.obdachlos.length; t++) schritt(l.w);
    expect(l.w.obdachlos.length).toBe(0);
  });

  it("auf Häusern bauen scheitert höchstens an Nachbarn oder Gelände, nie am Wegenetz", () => {
    l.w.taler += 1000;
    l.w.lager.ziegel = l.w.lager.bretter = 100;
    l.w.frei.add("kirche");
    const antworten = [...l.w.haeuser.keys()].map(id => {
      const p = l.w.nachId.get(id)!, pr = pruefe(l.w, "kirche", p.haus.i, p.haus.j);
      return pr.ok ? "geht" : pr.grund!;
    });
    expect(antworten.filter(a => a !== "geht" && a !== "hier steht schon etwas" && a !== "Überschwemmungsgebiet" && a !== "zu steil")).toEqual([]);
    expect(antworten.filter(a => a === "geht").length / antworten.length).toBeGreaterThan(0.4);
  });

  it("Stadtgebäude stehen nicht im Überschwemmungsgebiet (sonst bleiben leere Straßenschleifen)", () => {
    for (const b of l.w.bauten) if (!bau(b.art).draussen)
      for (let y = b.j; y < b.j + b.h; y++) for (let x = b.i; x < b.i + b.w; x++) expect(g.aue[y * g.n + x]).toBe(0);
  });
});

describe("Neuer Aufbau: Spielfluss", { timeout: 120000 }, () => {
  // 1 Schritt = 1 Sekunde; eine Schulstunde hat 2700
  it.each([12, 3, 7])("Karte %i: flink gespielt steht der Dom nach 20 bis 35 Minuten", seed => {
    const l = spiele(karte(seed), "lehrling", seed, 3600, 5);
    expect(l.w.bauten.find(b => b.art === "dom")?.fort).toBe(1);
    expect(l.w.tick).toBeGreaterThan(20 * 60);
    expect(l.w.tick).toBeLessThan(35 * 60);
    expect(l.durststrecke).toBeLessThan(9 * 60);
  });

  it.each([12, 3])("Karte %i: gemütlich gespielt (ein Entschluss je halbe Minute) reicht eine Schulstunde", seed => {
    const l = spiele(karte(seed), "lehrling", seed, 3600, 30);
    expect(l.w.bauten.find(b => b.art === "dom")?.fort).toBe(1);
    expect(l.w.tick).toBeLessThan(45 * 60);
  });

  it.each([12, 7])("Karte %i: wer wahllos gebaut hat, kann die Stadt noch retten", seed => {
    const wirr = spiele(karte(seed), "chaot", seed, 1200);
    const l = weiter(wirr.w, "lehrling", seed, 2400, 5);
    expect(l.w.bauten.find(b => b.art === "dom")?.fort).toBe(1);
  });

  it("wer nur den Markt setzt, kommt nicht voran", () => {
    const l = spiele(g, "nichtstuer", 12, 1800);
    expect(summe(l.w)).toBeLessThan(100);
    expect(bewohner(l.w)[1]).toBe(0);
  });
});

describe("Neuer Aufbau: Spielstand", () => {
  it("gespeichert und geladen läuft die Stadt genauso weiter", () => {
    const a = spiele(g, "lehrling", 12, 700, 5).w;
    const b = ausText(alsText(a), g)!;
    expect(b).not.toBeNull();
    expect(bewohner(b)).toEqual(bewohner(a));
    expect(b.bauten).toEqual(a.bauten);
    expect(gebauteStrassen(b)).toEqual(gebauteStrassen(a));
    for (let t = 0; t < 300; t++) { schritt(a); schritt(b); }
    expect(bewohner(b)).toEqual(bewohner(a));
    expect(Math.round(b.taler)).toBe(Math.round(a.taler));
    expect(b.haeuser.size).toBe(a.haeuser.size);
  });

  it("unlesbare oder alte Stände werden verworfen statt falsch gelesen", () => {
    expect(ausText("kein JSON", g)).toBeNull();
    expect(ausText(JSON.stringify({ v: 0, bauten: [], haeuser: [] }), g)).toBeNull();
  });
});

describe("Neuer Aufbau: Abreißen", () => {
  it("der letzte Marktplatz bleibt stehen, alles andere lässt sich abreißen, ohne Bewohner zu verlieren", () => {
    const w = spiele(g, "lehrling", 12, 700, 5).w;
    const markt = w.bauten.filter(b => b.art === "markt");
    expect(markt.length).toBe(1);
    expect(abreissbar(w, markt[0])).toBe(false);
    expect(reisseAb(w, markt[0].id)).toBe(false);
    const vorher = summe(w);
    for (const b of w.bauten.filter(x => x.art !== "markt")) expect(reisseAb(w, b.id)).toBe(true);
    expect(w.bauten.length).toBe(1);
    expect(summe(w)).toBe(vorher);
    for (let t = 0; t < 120; t++) schritt(w);
    expect(w.obdachlos.length).toBe(0);
  });
});

describe("Neuer Aufbau: andere Landschaften", { timeout: 200000 }, () => {
  const wahl = passendeWahl("europaeisch", 12);
  it.each([
    ["Küste", { ...wahl, art: "kueste" as const }],
    ["Ebene ohne Fluss", { ...wahl, art: "ebene" as const, fluss: false }],
    ["Hügelland", { ...wahl, art: "huegel" as const }],
  ])("%s: der Dom ist erreichbar", (_name, x) => {
    const l = spiele(erzeuge(x), "lehrling", 12, 3600, 10);
    expect(l.w.bauten.find(b => b.art === "dom")?.fort).toBe(1);
  });
});
