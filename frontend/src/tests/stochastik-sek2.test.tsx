/** Stochastik Oberstufe: Jede Aufgabe wird anders nachgerechnet (Faltung, Pascalsches Dreieck, Integrieren, Absuchen), dazu Spielregeln und Eichung. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render } from "@testing-library/react";
import StochastikSek2 from "@/components/stochastik-sek2/StochastikSek2";
import { LEKTIONEN } from "@/lib/stochastik-sek2/lektionen";
import { BRETTER, anglerPunkte, CHIPS, deckung, detektivPunkte, fall, fang, galtonPunkte, KUGELN, see, spieleDetektiv } from "@/lib/stochastik-sek2/spiele";
import { dichte, konfidenz, phi, pmf, quantil, ziehe } from "@/lib/stochastik-sek2/verteilung";
import { stimmt, Wuerfel, type Aufgabe, type Stufe } from "@/lib/bausteine/oberstufe/aufgabe";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));
beforeEach(() => localStorage.clear());

/** Verteilung Versuch für Versuch aufgebaut, ohne Binomialkoeffizienten */
const cache = new Map<string, number[]>();
const falte = (n: number, p: number) => { const key = `${n}|${p}`, da = cache.get(key); if (da) return da; let v = [1]; for (let i = 0; i < n; i++) { const u = new Array(v.length + 1).fill(0); v.forEach((x, k) => { u[k] += x * (1 - p); u[k + 1] += x * p; }); v = u; } cache.set(key, v); return v; };
const summe = (v: number[], a: number, b: number) => v.slice(a, b + 1).reduce((s, x) => s + x, 0);
const pascal = (n: number, k: number) => { let z = [1]; for (let i = 0; i < n; i++) z = [...z, 0].map((x, j) => x + (z[j - 1] ?? 0)); return z[k]; };
const zahl = (a: Aufgabe, k: string) => { const f = a.felder.find(x => x.key === k); if (f?.art !== "zahl" && f?.art !== "wahl") throw new Error(k); return f.loesung; };
const nah = (a: number, b: number, stellen = 6) => expect(a).toBeCloseTo(b, stellen);

function rechneNach(a: Aufgabe) {
  const d = a.daten as Record<string, never>;
  switch (a.daten.typ) {
    case "kette": return expect(zahl(a, "g")).toBe(/bis zum ersten|bis man/.test(d.text) ? 3 : /ohne Zurücklegen|Skat|besser/.test(d.text) ? 2 : /Augenzahl|links, rechts/.test(d.text) ? 1 : 0);
    case "pfad": return nah(zahl(a, "P"), falte(d.a, d.p)[d.a] * falte(d.b, d.p)[0]);
    case "mindestens": return nah(zahl(a, "P"), summe(falte(d.n, d.p), 1, d.n));
    case "binom": return expect(zahl(a, "b")).toBe(pascal(d.n, d.k));
    case "anstossen": { let n = 0, s = 0; while (s < d.s) s += n++; return expect(zahl(a, "n")).toBe(n); }
    case "bereich": return nah(zahl(a, "P"), summe(falte(d.n, d.p), d.a, d.b));
    case "dreimal": { const n = zahl(a, "n"); expect(1 - falte(n, d.p)[0]).toBeGreaterThanOrEqual(d.b - 1e-12); return expect(1 - falte(n - 1, d.p)[0]).toBeLessThan(d.b); }
    case "reicht": { const k = zahl(a, "k"), v = falte(d.n, d.p); expect(summe(v, 0, k)).toBeGreaterThanOrEqual(d.q); return expect(summe(v, 0, k - 1)).toBeLessThan(d.q); }
    case "kenn": { const v = falte(d.n, d.p), m = v.reduce((s, x, k) => s + k * x, 0), q = v.reduce((s, x, k) => s + (k - m) ** 2 * x, 0); for (const f of a.felder) nah(zahl(a, f.key), ({ m, s: Math.sqrt(q), n: d.n, p: m / d.n } as Record<string, number>)[f.key], 5); return; }
    case "sigma": { const x = zahl(a, "a"), y = zahl(a, "b"); nah((x + y) / 2, d.n * d.p); return nah(((y - x) / 2 / d.c) ** 2, d.n * d.p * (1 - d.p)); }
    case "prognose": { const x = zahl(a, "a"), y = zahl(a, "b"); nah((x + y) / 2, d.p); return nah(((y - x) / 2 / d.c) ** 2 * d.n, d.p * (1 - d.p)); }
    case "abweichung": { const z = zahl(a, "z"); nah((z * z * d.n * d.p * (1 - d.p)), (d.k - d.n * d.p) ** 2, 4); return expect(zahl(a, "j")).toBe(z > 1.96 ? 1 : 0); }
    case "wurzel": return nah(zahl(a, "b") ** 2 * d.f, 0.18 ** 2);
    case "umfang": { const n = zahl(a, "n"), ab = (m: number) => 1.96 * Math.sqrt((d.p * (1 - d.p)) / m); expect(ab(n)).toBeLessThanOrEqual(d.d + 1e-9); return expect(ab(n - 1)).toBeGreaterThan(d.d); }
    case "automaten": { const raus = (n: number, h: number) => Math.abs(h - d.p) > 1.96 * Math.sqrt((d.p * (1 - d.p)) / n); return expect(zahl(a, "w")).toBe([["0", "2"], ["1", "3"]][raus(d.nA, d.a) ? 1 : 0].map(Number)[raus(d.nB, d.b) ? 1 : 0]); }
    case "konfidenz": { const h = d.k / d.n; for (const k of ["a", "b"]) { const p = zahl(a, k); nah(Math.abs(h - p), 1.96 * Math.sqrt((p * (1 - p)) / d.n)); } expect(zahl(a, "a")).toBeLessThan(h); expect(zahl(a, "b")).toBeGreaterThan(h); if (d.p !== undefined) expect(zahl(a, "j")).toBe(Math.abs(h - d.p) <= 1.96 * Math.sqrt((d.p * (1 - d.p)) / d.n) ? 0 : 1); return; }
    case "befragen": { const n = zahl(a, "n"); expect(d.c / Math.sqrt(n)).toBeLessThanOrEqual(d.l + 1e-9); return expect(d.c / Math.sqrt(n - 1)).toBeGreaterThan(d.l); }
    case "normal": case "quantil": { const lo = Math.max(d.a ?? -1e9, d.m - 9 * d.s), hi = Math.min(d.b ?? zahl(a, "x"), d.m + 9 * d.s), n = 4000, h = (hi - lo) / n; let s = 0; for (let i = 0; i < n; i++) s += h * dichte(lo + (i + 0.5) * h, d.m, d.s); return nah(a.daten.typ === "normal" ? zahl(a, "P") : d.q, s, 4); }
    default: throw new Error(`kein Prüfer für ${a.daten.typ}`);
  }
}

describe("Aufgaben", () => {
  it.each(LEKTIONEN.map(l => [l.id, l] as const))("%s: 80 Startwerte je Stufe stimmen", (_, l) => {
    for (const st of [1, 2, 3] as Stufe[]) for (let s = 0; s < 80; s++) {
      const a = l.aufgabe(new Wuerfel(s * 43 + st), st, true);
      rechneNach(a);
      const text = [a.frage, ...a.weg, ...a.tipps].join(" ");
      expect(text, `${l.id} ${st} ${s}`).not.toMatch(/NaN|undefined|Infinity|--|\+ -|- -/);
      expect(text.split("$").length % 2, text).toBe(1);
      expect(text.split("$").filter((_, i) => i % 2 === 0).join(" ")).not.toMatch(/\{,\}|\\/);
      for (const f of a.felder) { const ein = f.art === "zahl" ? String(Math.round(f.loesung * 1e4) / 1e4).replace(".", ",") : f.art === "wahl" ? String(f.loesung) : ""; expect(stimmt(f, ein), `${l.id}: ${ein}`).toBe(true); }
    }
  }, 30_000);
});

describe("Verteilungen", () => {
  it("passen zu bekannten Tafelwerten und zueinander", () => {
    for (const [n, p] of [[10, 0.3], [100, 0.5], [400, 0.2]]) falte(n, p).forEach((x, k) => nah(pmf(n, p, k), x, 10));
    nah(phi(1), 0.8413447, 6); nah(phi(1.96), 0.9750021, 6); nah(phi(-2.5), 0.0062097, 6); nah(phi(3.5), 0.9997674, 6); nah(phi(2.9999), phi(3.0001), 5); nah(phi(quantil(0.95)), 0.95, 9);
  });
  it("95-%-Konfidenzintervalle enthalten p in rund 95 % der Stichproben", () => {
    const w = new Wuerfel(3); let drin = 0;
    for (let i = 0; i < 2000; i++) { const [a, b] = konfidenz(ziehe(200, 0.3, w.zufall) / 200, 200); if (a <= 0.3 && b >= 0.3) drin++; }
    expect(drin / 2000).toBeGreaterThan(0.93); expect(drin / 2000).toBeLessThan(0.97);
  });
});

describe("Spiele sind geeicht", () => {
  const mittel = (f: (i: number) => number, n = 200) => { let s = 0; for (let i = 0; i < n; i++) s += f(i); return s / n; };
  it("Galton-Wette: nach der Formel gewettet reicht es sicher, gleichmäßig verteilt nicht", () => {
    const w = new Wuerfel(1), kugeln = (n: number, p: number) => { const f = new Array(n + 1).fill(0); for (let i = 0; i < KUGELN; i++) f[ziehe(n, p, w.zufall)]++; return f; };
    const partie = (chips: (n: number, p: number) => number[]) => mittel(() => BRETTER.reduce((s, { n, p }) => s + galtonPunkte(deckung(chips(n, p), kugeln(n, p))), 0));
    const klug = partie((n, p) => falte(n, p).map(x => Math.round(x * CHIPS))), gleich = partie(n => new Array(n + 1).fill(1)), spitze = partie((n, p) => falte(n, p).map((_, k) => (k === Math.round(n * p) ? 1 : 0)));
    expect(klug).toBeGreaterThan(80); expect(gleich).toBeLessThan(40); expect(spitze).toBeLessThan(20);
  });
  it("Intervall-Angler: bestes Netz 20 Punkte, σ-Regel fast, geraten wenig", () => {
    for (let k = 0; k < 40; k++) for (let nr = 0; nr < 5; nr++) {
      const s = see(new Wuerfel(k * 5 + nr), nr), m = s.n * s.p, g = Math.sqrt(m * (1 - s.p));
      expect(fang(s, ...s.best)).toBeGreaterThanOrEqual(0.95); expect(anglerPunkte(s, ...s.best)).toBe(20);
      expect(fang(s, s.best[0] + 1, s.best[1])).toBeLessThan(0.95); expect(fang(s, s.best[0], s.best[1] - 1)).toBeLessThan(0.95);
      expect(anglerPunkte(s, Math.round(m - 1.96 * g), Math.round(m + 1.96 * g)), `${s.n} ${s.p}`).toBeGreaterThanOrEqual(15);
      expect(anglerPunkte(s, Math.round(m - g), Math.round(m + g))).toBe(0); expect(anglerPunkte(s, 0, s.n)).toBeLessThanOrEqual(12);
    }
  });
  it("Würfel-Detektiv: Wer auf das Intervall wartet, holt den Stern, wer sofort rät, nicht", () => {
    const w = new Wuerfel(9), sterne = (fallPunkte: () => number) => mittel(() => { let s = 0; for (let i = 0; i < 5; i++) s = Math.max(0, s + fallPunkte()); return s >= 60 ? 1 : 0; }, 1500);
    const klug = sterne(() => spieleDetektiv(fall(w), w.zufall)), raten = sterne(() => detektivPunkte(fall(w), true, 1));
    expect(klug).toBeGreaterThan(0.6); expect(raten).toBeLessThan(0.25);
  });
});

describe("Bedienung", () => {
  const klick = (re: RegExp) => { const b = [...document.querySelectorAll("button")].find(b => re.test(b.getAttribute("aria-label") ?? b.textContent ?? "")); if (!b) throw new Error(String(re)); fireEvent.click(b); };
  it("jede Lektion und jedes Spiel öffnet sich", () => {
    render(<StochastikSek2 />);
    klick(/^eA$/);
    for (const l of LEKTIONEN) { klick(/Lernpfad$/); klick(new RegExp(`\\. ${l.titel}`)); expect(document.querySelector("h2")!.textContent).toContain(l.titel); }
    klick(/^🎰/); klick(/Zum Brett/); klick(/Chip auf Fach 2/); expect(document.body.textContent).toContain("19 Chips");
    klick(/^🎣/); klick(/In See stechen/); klick(/Netz auswerfen/); expect(document.body.textContent).toMatch(/von 5/);
    klick(/^🕵️/); klick(/Fall übernehmen/); klick(/50-mal würfeln/); klick(/^Fair/); expect(document.body.textContent).toMatch(/Punkte/);
  }, 30_000);
});
