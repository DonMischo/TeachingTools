/** Analysis: Jede Aufgabe wird unabhängig nachgerechnet (numerisch, nicht mit der gespeicherten Lösung), dazu Spielregeln und Bedienung. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Analysis from "@/components/analysis/Analysis";
import { LEKTIONEN } from "@/lib/analysis/lektionen";
import { dammPunkte, fliege, flugPunkte, LAENGE, paar, runden, starte, STRECKEN } from "@/lib/analysis/spiele";
import { loesungText, stimmt, Wuerfel, type Aufgabe, type Stufe } from "@/lib/bausteine/oberstufe/aufgabe";
import { lies, wert } from "@/lib/bausteine/oberstufe/term";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));
beforeEach(() => localStorage.clear());

type Fn = (x: number) => number;
const fn = (s: unknown): Fn => { const t = lies(String(s)); if (!t) throw new Error(`unlesbar: ${s}`); return x => wert(t, x); };
const abl = (f: Fn): Fn => x => (f(x + 1e-4) - f(x - 1e-4)) / 2e-4;
const int = (f: Fn, a: number, b: number) => { const n = 2000, h = (b - a) / n; let s = 0; for (let i = 0; i < n; i++) { const x = a + i * h; s += (h / 6) * (f(x) + 4 * f(x + h / 2) + f(x + h)); } return s; };
const zahl = (a: Aufgabe, k: string) => { const f = a.felder.find(x => x.key === k); if (f?.art !== "zahl" && f?.art !== "wahl") throw new Error(k); return f.loesung; };
const vek = (a: Aufgabe, k: string) => { const f = a.felder.find(x => x.key === k); if (f?.art !== "vektor") throw new Error(k); return f.loesung; };
const term = (a: Aufgabe) => { const f = a.felder.find(x => x.art === "term"); if (f?.art !== "term") throw new Error("term"); return fn(f.loesung); };
const nah = (a: number, b: number, w = "") => expect(Math.abs(a - b), `${w}: ${a} statt ${b}`).toBeLessThan(1e-3 * Math.max(1, Math.abs(b)));
const XS = [0.3, 0.9, 1.7, 2.4];

function rechneNach(a: Aufgabe) {
  const d = a.daten as Record<string, never>, f = d.f ? fn(d.f) : () => NaN;
  switch (a.daten.typ) {
    case "rate": return nah(a.felder[0].art === "zahl" ? a.felder[0].loesung : NaN, (f(d.b) - f(d.a)) / (d.b - d.a));
    case "rate3": { const b = zahl(a, "b"); return nah((f(b) - f(d.a)) / (b - d.a), d.m); }
    case "abl": return nah(zahl(a, "m"), abl(f)(d.x));
    case "tempo": { const t = zahl(a, "t"); nah(abl(f)(t), d.v); return nah(zahl(a, "s"), f(t)); }
    case "vorzeichen": return expect(zahl(a, "a")).toBe(d.v);
    case "monoton": { const g = (x: number) => d.a * (x - d.r) * (x - d.s), m = g((zahl(a, "r") + zahl(a, "s")) / 2); nah(g(zahl(a, "r")), 0); nah(g(zahl(a, "s")), 0); return expect(zahl(a, "m")).toBe(m > 0 ? 0 : 1); }
    case "hochwende": { const g = (x: number) => d.a * (x - d.r) * (x - d.s), h = zahl(a, "h"); expect(g(h - 0.1)).toBeGreaterThan(0); expect(g(h + 0.1)).toBeLessThan(0); return nah(abl(g)(zahl(a, "w")), 0); }
    case "term": return XS.forEach(x => nah(term(a)(x), abl(f)(x), String(a.daten.f)));
    case "euler": nah(zahl(a, "y"), f(0)); return nah(zahl(a, "m"), abl(f)(0));
    case "steigung": return nah(abl(f)(zahl(a, "x")), d.m);
    case "extrem": { const x = zahl(a, "x"); nah(abl(f)(x), 0); return expect(f(x + 0.2) > f(x) ? 1 : 0).toBe(zahl(a, "a")); }
    case "ln": nah(zahl(a, "m"), abl(x => d.a * Math.log(x))(d.x)); return nah(d.a * Math.log(zahl(a, "x")), d.a);
    case "extrempunkt": { const [x, y] = vek(a, "p"); nah(abl(f)(x), 0); nah(f(x), y); return expect(f(x + 0.2) > y ? 1 : 0).toBe(zahl(a, "a")); }
    case "hoch-tief-wende": { const [h, yh] = vek(a, "h"), [t, yt] = vek(a, "t"); nah(f(h), yh); nah(f(t), yt); expect(f(h)).toBeGreaterThan(Math.max(f(h - 0.1), f(h + 0.1))); expect(f(t)).toBeLessThan(Math.min(f(t - 0.1), f(t + 0.1))); const w = zahl(a, "w"); return expect(abl(f)(w)).toBeLessThan(Math.min(abl(f)(w - 0.5), abl(f)(w + 0.5))); }
    case "ortskurve": return XS.forEach(k => nah(term(a)(k), k * k - 2 * k * k + d.c));
    case "parameter": { const g = (x: number) => d.a * x ** 3 - 3 * zahl(a, "k") * x; nah(abl(g)(d.x), 0); return expect(g(d.x)).toBeLessThan(Math.min(g(d.x - 0.1), g(d.x + 0.1))); }
    case "tangente": case "normale": { const m = zahl(a, "m"), n = zahl(a, "n"); nah(m * d.x + n, f(d.x)); return a.daten.typ === "tangente" ? nah(m, abl(f)(d.x)) : nah(m * abl(f)(d.x), -1); }
    case "zaun": { const A = (x: number) => x * (d.L - 2 * x), x = zahl(a, "x"); nah(zahl(a, "A"), A(x)); nah(zahl(a, "y"), d.L - 2 * x); return [x - 0.5, x + 0.5].forEach(u => expect(A(u)).toBeLessThan(A(x))); }
    case "steckbrief": { const g = term(a); nah(g(d.k), d.h); nah(abl(g)(d.k), 0); return XS.forEach(x => nah(g(-x), -g(x))); }
    case "integral": return nah(zahl(a, "I"), int(f, d.a, d.b));
    case "bilanz": nah(zahl(a, "I"), int(f, d.a, d.b)); return nah(zahl(a, "A"), int(x => Math.abs(f(x)), d.a, d.b));
    case "grenze": return nah(int(f, 0, zahl(a, "b")), d.I);
    case "stamm": return XS.forEach(x => nah(abl(term(a))(x), f(x), String(a.daten.f)));
    case "stammC": nah(term(a)(0), d.c); return XS.forEach(x => nah(abl(term(a))(x), f(x)));
    case "zwischen": { const g = fn(d.g); nah(f(d.r), g(d.r)); nah(f(d.s), g(d.s)); return nah(zahl(a, "A"), int(x => Math.abs(f(x) - g(x)), d.r, d.s)); }
    case "bestand": nah(zahl(a, "V"), (d.V0 as number) + int(f, 0, d.T)); return nah(f(zahl(a, "t")), 0);
    case "rotation": return nah(zahl(a, "V"), Math.PI * int(x => f(x) ** 2, 1e-9, d.b));
    default: throw new Error(`kein Prüfer für ${a.daten.typ}`);
  }
}

describe("Aufgaben", () => {
  it.each(LEKTIONEN.map(l => [l.id, l] as const))("%s: 60 Startwerte je Stufe und Niveau stimmen", (_, l) => {
    for (const st of [1, 2, 3] as Stufe[]) for (const eA of [false, true]) for (let s = 0; s < 60; s++) {
      const a = l.aufgabe(new Wuerfel(s * 37 + st), st, eA);
      rechneNach(a);
      const text = [a.frage, ...a.weg, ...a.tipps].join(" ");
      expect(text, `${l.id} ${st} ${s}`).not.toMatch(/NaN|undefined|Infinity|--|\+ -|- -/);
      expect(text.split("$").length % 2, text).toBe(1);
      expect(text.split("$").filter((_, i) => i % 2 === 0).join(" ")).not.toMatch(/\{,\}|\\/);
      for (const f of a.felder) {
        // Die angezeigte Lösung muss man auch so eintippen können
        const ein = f.art === "wahl" ? String(f.loesung) : f.art === "zahl" ? String(Math.round(f.loesung * 100) / 100).replace(".", ",") : f.art === "vektor" ? f.loesung.join(" | ") : f.loesung;
        expect(stimmt(f, ein), `${l.id}: ${ein} für ${loesungText(f)}`).toBe(true);
        expect(stimmt(f, "")).toBe(false);
      }
      if (!eA) expect(JSON.stringify(a.weg)).not.toContain("Kettenregel");
    }
  });
});

describe("Spiele", () => {
  it("Pilot: Wer f′ (oder f″) genau steuert, trifft alles; wer nichts tut, nicht", () => {
    for (const s of STRECKEN) for (const dt of [1 / 60, 1 / 20]) {
      let gut = starte(s), faul = starte(s);
      while (gut.x < LAENGE) { const v = s.stick === "f′" ? s.d(gut.x) : s.dd(gut.x); expect(Math.abs(v)).toBeLessThanOrEqual(s.max); gut = fliege(s, gut, v, dt); faul = fliege(s, faul, 0, dt); }
      expect(flugPunkte(gut), s.name).toBe(100);
      expect(flugPunkte(faul), s.name).toBeLessThan(50);
    }
  });
  it("Staudamm: R ist das Integral von r, die Bestellung ist erreichbar und bringt volle Punkte", () => {
    for (let k = 0; k < 40; k++) for (const r of runden(new Wuerfel(k))) {
      nah(r.R(7), int(r.r, 0, 7), r.name); nah(r.R(0), 0, r.name);
      expect(dammPunkte(r.R(r.t), r.ziel)).toBe(20);
      expect(r.ziel).toBeGreaterThan(1.5); expect(r.t).toBeLessThan(10);
    }
    expect(dammPunkte(0, 10)).toBe(0);
  });
  it("Paare: genau die markierte Karte ist die Ableitung", () => {
    for (let k = 0; k < 200; k++) {
      const p = paar(new Wuerfel(k)), d = abl(p.f), fehler = p.wahl.map(g => XS.concat(-1.1, -2.2).reduce((s, x) => s + Math.abs(g(x) - d(x)), 0));
      expect(p.wahl).toHaveLength(4);
      expect(fehler[p.richtig]).toBeLessThan(0.25);
      fehler.forEach((f, i) => { if (i !== p.richtig) expect(f, `${k}/${i}`).toBeGreaterThan(0.25); });
    }
  });
});

describe("Bedienung", () => {
  it("Stern gibt es für die richtige Lösung im ersten Versuch, und das Konto merkt ihn sich", () => {
    render(<Analysis vorgabe={{ reiter: "ableitung" }} />);
    const d = JSON.parse(document.querySelector("form[data-daten]")!.getAttribute("data-daten")!);
    fireEvent.change(document.querySelector("form[data-daten] input")!, { target: { value: String(Math.round(abl(fn(d.f))(d.x))) } });
    fireEvent.click(screen.getByRole("button", { name: "Prüfen" }));
    expect(screen.getByText(/gleich beim ersten Mal/)).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("hp_modul_analysis")!).sterne).toEqual({ ableitung: 1 });
  });
  it("jede Lektion und jedes Spiel öffnet sich vom Lernpfad aus", () => {
    render(<Analysis />);
    // Nicht getByRole: jsdom stolpert beim Berechnen der Namen über MathML in den Knöpfen
    const klick = (re: RegExp) => { const b = [...document.querySelectorAll("button")].find(b => re.test(b.getAttribute("aria-label") ?? b.textContent ?? "")); if (!b) throw new Error(String(re)); fireEvent.click(b); };
    for (const l of LEKTIONEN) { klick(/Lernpfad$/); klick(new RegExp(`\\. ${l.titel}`)); expect(document.querySelector("h2")!.textContent).toContain(l.titel); }
    klick(/^✈️/); expect(document.querySelector("canvas")).not.toBeNull();
    klick(/^🌊/); klick(/Schicht beginnen/); klick(/Tor auf/); expect(document.body.textContent).toContain("Runde 1 von 5");
    klick(/^🃏/); klick(/^Los$/); klick(/^Graph A$/); klick(/^Weiter$/);
  }, 30_000);
});
