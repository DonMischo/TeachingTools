/** Vektoren: Jede Aufgabe wird an ihren Bedingungen geprüft (liegt darauf, steht senkrecht, ist am kürzesten), nicht mit dem Rechenweg der Aufgabe. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render } from "@testing-library/react";
import Vektoren from "@/components/vektoren/Vektoren";
import { LEKTIONEN } from "@/lib/vektoren/lektionen";
import { auftrag, fliege, lagebild, lotsenPunkte, REIHEN, schiesse, schuss, trifft } from "@/lib/vektoren/spiele";
import { ebeneImKasten, imKasten, skalar as sk, type V3 } from "@/lib/bausteine/oberstufe/raum";
import { stimmt, Wuerfel, type Aufgabe, type Stufe } from "@/lib/bausteine/oberstufe/aufgabe";

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ auth: null, ready: true }) }));
beforeEach(() => localStorage.clear());

const P = (a: V3, t: number, r: V3): V3 => [a[0] + t * r[0], a[1] + t * r[1], a[2] + t * r[2]];
const S = (a: V3, b: V3) => P(a, -1, b), L = (a: V3) => Math.sqrt(sk(a, a)), D = (a: V3, b: V3) => L(S(a, b));
const det = (a: V3, b: V3, c: V3) => a[0] * (b[1] * c[2] - b[2] * c[1]) - b[0] * (a[1] * c[2] - a[2] * c[1]) + c[0] * (a[1] * b[2] - a[2] * b[1]);
const cosG = (g: number) => Math.cos((g * Math.PI) / 180);
const zahl = (a: Aufgabe, k: string) => { const f = a.felder.find(x => x.key === k); if (f?.art !== "zahl" && f?.art !== "wahl") throw new Error(k); return f.loesung; };
const vek = (a: Aufgabe, k: string) => { const f = a.felder.find(x => x.key === k); if (f?.art !== "vektor") throw new Error(k); return f.loesung as V3; };
const nah = (a: number, b: number) => expect(a).toBeCloseTo(b, 5);
const gleich = (a: V3, b: V3) => a.forEach((x, i) => nah(x, b[i]));
/** Liegt q auf p + t·r? Über die Dreiecksgleichung statt über das Kreuzprodukt */
const aufG = (p: V3, r: V3, q: V3) => { const t = sk(S(q, p), r) / sk(r, r); return D(P(p, t, r), q) < 1e-6; };

function rechneNach(a: Aufgabe) {
  const d = a.daten as Record<string, never>, hat = (k: string) => a.felder.some(f => f.key === k);
  switch (a.daten.typ) {
    case "lot": { const F = vek(a, "F"); expect(F[d.i]).toBe(0); return nah(D(F, d.P), zahl(a, "a")); }
    case "quader": { const F = vek(a, "F"), M = vek(a, "M"); nah(D(M, F), D(M, [0, 0, 0])); nah(D(M, [d.k[0], 0, 0]), D(M, F)); return nah(sk(F, F), sk(d.k, d.k)); }
    case "pyramide": { const C = vek(a, "C"), s = D(d.A, d.B); nah(D(d.B, C), s); nah(D(d.D, C), s); nah(D(d.A, C), s * Math.SQRT2); const Sp = vek(a, "S"); [d.B, d.D, C].forEach(e => nah(D(Sp, e), D(Sp, d.A))); expect(Sp[2]).toBe(d.h); return nah(zahl(a, "V"), Math.abs(2 * det(S(d.B, d.A), S(d.D, d.A), S(Sp, d.A))) / 6); }
    case "ab": gleich(P(d.A, 1, vek(a, "u")), d.B); return nah(zahl(a, "l"), D(d.A, d.B));
    case "kombi": return gleich(P(P([0, 0, 0], d.r, d.a), d.s, d.b), vek(a, "c"));
    case "parallelogramm": { const q = vek(a, "D"), M = vek(a, "M"); gleich(S(d.B, d.A), S(d.C, q)); nah(D(M, d.A), D(M, d.C)); return nah(D(M, d.B), D(M, q)); }
    case "kollinear": { const b: V3 = [d.b1, zahl(a, "s"), zahl(a, "t")]; return nah(Math.abs(sk(d.a, b)), L(d.a) * L(b)); }
    case "lk": return gleich(P(P([0, 0, 0], zahl(a, "r"), d.a), zahl(a, "s"), d.b), d.c);
    case "komplanar": return nah(det(d.a, d.b, [d.c[0], d.c[1], zahl(a, "t")]), 0);
    case "skalar": { const c = (sk(d.a, d.a) + sk(d.b, d.b) - D(d.a, d.b) ** 2) / 2; nah(zahl(a, "s"), c); return expect(zahl(a, "w")).toBe(c > 1e-9 ? 0 : c < -1e-9 ? 2 : 1); }
    case "dreieckswinkel": { const b = D(d.A, d.C), c = D(d.A, d.B); return nah(cosG(zahl(a, "w")), (b * b + c * c - D(d.B, d.C) ** 2) / (2 * b * c)); }
    case "senkrecht": { const b: V3 = [d.b[0], d.b[1], zahl(a, "t")]; return nah(L(P(d.a, 1, b)), L(P(d.a, -1, b))); }
    case "kreuz": { const n = vek(a, "n"); nah(sk(n, d.a), 0); nah(sk(n, d.b), 0); return nah(det(d.a, d.b, n), sk(n, n)); }
    case "dreieck": { const n = vek(a, "n"), [x, y, z] = [D(d.A, d.B), D(d.B, d.C), D(d.C, d.A)], s = (x + y + z) / 2; nah(sk(n, S(d.B, d.A)), 0); nah(sk(n, S(d.C, d.A)), 0); return nah(zahl(a, "F"), Math.sqrt(s * (s - x) * (s - y) * (s - z))); }
    case "pyramidenvolumen": return nah(zahl(a, "V"), Math.abs(det(S(d.B, d.A), S(d.C, d.A), S(d.S, d.A))) / 6);
    case "gpunkt": return gleich(vek(a, "P"), P(d.p, d.t, d.r));
    case "punktprobe": return expect(zahl(a, "j")).toBe(aufG(d.p, d.r, d.q) ? 0 : 1);
    case "aufgerade": return expect(aufG(d.A, S(d.B, d.A), [d.x, zahl(a, "a"), zahl(a, "b")])).toBe(true);
    case "schar": return expect(aufG(d.p, [d.r[0], d.r[1], zahl(a, "a")], d.q)).toBe(true);
    case "lage": { const par = Math.abs(Math.abs(sk(d.r, d.u)) - L(d.r) * L(d.u)) < 1e-9; return expect(zahl(a, "l")).toBe(par ? (aufG(d.p, d.r, d.q) ? 0 : 1) : Math.abs(det(d.r, d.u, S(d.q, d.p))) < 1e-9 ? 2 : 3); }
    case "schnitt": { const s = vek(a, "S"); expect(aufG(d.p, d.r, s) && aufG(d.q, d.u, s)).toBe(true); if (hat("w")) nah(cosG(zahl(a, "w")), Math.abs(sk(d.r, d.u)) / (L(d.r) * L(d.u))); return; }
    case "inebene": { const l = d.n[0] * d.P[0] + d.n[1] * d.P[1] + d.n[2] * d.P[2]; nah(zahl(a, "l"), l); return expect(zahl(a, "j")).toBe(l === d.d ? 0 : 1); }
    case "koordform": { const [b, c, e] = vek(a, "bcd"), ps: V3[] = [d.A, d.B, d.C]; if (hat("t")) ps.push([d.P[0], d.P[1], zahl(a, "t")]); return ps.forEach(q => nah(d.a * q[0] + b * q[1] + c * q[2], e)); }
    case "gebene": { const s = vek(a, "S"); expect(aufG(d.p, d.r, s)).toBe(true); nah(sk(d.n, s), d.d); if (hat("w")) nah(Math.sin((zahl(a, "w") * Math.PI) / 180), Math.abs(sk(d.r, d.n)) / (L(d.r) * L(d.n))); return; }
    case "schatten": { const s = vek(a, "S"); expect(s[2]).toBe(0); expect(aufG(d.T, d.v, s)).toBe(true); return nah(zahl(a, "l"), D(s, d.F)); }
    case "ebenen": { const r = vek(a, "r"); expect(L(r)).toBeGreaterThan(0); nah(sk(r, d.n), 0); nah(sk(r, d.m), 0); return nah(cosG(zahl(a, "w")), Math.abs(sk(d.n, d.m)) / (L(d.n) * L(d.m))); }
    case "dpe": { const t = (d.d - sk(d.n, d.P)) / sk(d.n, d.n); return nah(zahl(a, "a"), D(d.P, P(d.P, t, d.n))); }
    case "dpg": { const F = vek(a, "F"), l = zahl(a, "a"); expect(aufG(d.p, d.r, F)).toBe(true); nah(D(d.P, F), l); return [-0.3, 0.1, 0.5].forEach(t => expect(D(d.P, P(F, t, d.r))).toBeGreaterThan(l)); }
    case "spiegel": { const F = vek(a, "F"), Q = vek(a, "Q"); nah(sk(d.n, F), d.d); gleich(P(P([0, 0, 0], 0.5, d.P), 0.5, Q), F); nah(Math.abs(sk(S(Q, d.P), d.n)), L(d.n) * D(Q, d.P)); return nah(zahl(a, "a"), D(Q, d.P)); }
    default: throw new Error(`kein Prüfer für ${a.daten.typ}`);
  }
}

describe("Aufgaben", () => {
  it.each(LEKTIONEN.map(l => [l.id, l] as const))("%s: 80 Startwerte je Stufe und Niveau stimmen", (_, l) => {
    for (const st of [1, 2, 3] as Stufe[]) for (const eA of [false, true]) for (let s = 0; s < 80; s++) {
      const a = l.aufgabe(new Wuerfel(s * 41 + st), st, eA);
      rechneNach(a);
      const text = [a.frage, ...a.weg, ...a.tipps].join(" ");
      expect(text, `${l.id} ${st} ${s}`).not.toMatch(/NaN|undefined|Infinity|--|\+ -|- -/);
      expect(text.split("$").length % 2, text).toBe(1);
      expect(text.split("$").filter((_, i) => i % 2 === 0).join(" ")).not.toMatch(/\{,\}|\\/);
      for (const f of a.felder) {
        const ein = f.art === "wahl" ? String(f.loesung) : f.art === "zahl" ? String(Math.round(f.loesung * 100) / 100).replace(".", ",") : f.art === "vektor" ? f.loesung.join(" | ") : "";
        expect(stimmt(f, ein), `${l.id}: ${ein}`).toBe(true);
        if (f.art === "vektor" && f.richtung) expect(stimmt(f, f.loesung.map(x => -2 * x).join("; "))).toBe(true);
      }
    }
  });
});

describe("Raum", () => {
  it("Geraden und Ebenen bleiben im Kasten und auf sich selbst", () => {
    const w = new Wuerfel(5);
    for (let k = 0; k < 200; k++) {
      const n: V3 = [w.ganz(-3, 3), w.ganz(-3, 3), w.ohne0(-3, 3)], d = w.ganz(-6, 6), e = ebeneImKasten({ n, d }, 6);
      e.forEach(p => { nah(sk(p, n), d); p.forEach(x => expect(Math.abs(x)).toBeLessThanOrEqual(6 + 1e-6)); });
      const g = { p: [w.ganz(-3, 3), 0, 1] as V3, r: n }, s = imKasten(g, 6)!;
      s.forEach(p => { expect(aufG(g.p, g.r, p)).toBe(true); expect(Math.max(...p.map(Math.abs))).toBeCloseTo(6, 5); });
    }
  });
});

describe("Spiele", () => {
  it("Drohnenkurier: lösbar, die Faktoren sind eindeutig, die Reihenfolge zählt", () => {
    for (let k = 0; k < 40; k++) for (let nr = 0; nr < 5; nr++) {
      const a = auftrag(new Wuerfel(k * 7 + nr), nr), enden = REIHEN.map(r => fliege(a, a.loesung, r).ende);
      expect(enden).toContain("ziel");
      if (nr) expect(new Set(enden).size).toBeGreaterThan(1);
      let treffer = 0;
      for (let r = -4; r <= 4; r++) for (let s = -4; s <= 4; s++) for (let t = -4; t <= 4; t++) if (D(P(P(P(a.start, r, a.triebwerke[0]), s, a.triebwerke[1]), t, a.triebwerke[2]), a.ziel) < 1e-9) treffer++;
      expect(treffer).toBe(1);
    }
    expect(trifft([0, 0, 1], [4, 0, 1], { p: [2, 0, 0], b: 1, h: 3 })).toBe(true);
    expect(trifft([0, 0, 5], [4, 0, 5], { p: [2, 0, 0], b: 1, h: 3 })).toBe(false);
  });
  it("Spiegellaser: Die Antwort und jedes positive Vielfache trifft, der gerade Weg nicht", () => {
    for (let k = 0; k < 60; k++) for (let nr = 0; nr < 5; nr++) for (const eA of [false, true]) {
      const s = schuss(new Wuerfel(k * 11 + nr), nr, eA), r = schiesse(s, s.antwort);
      expect(r.treffer).toBe(true);
      expect(schiesse(s, P([0, 0, 0], 0.5, s.antwort)).treffer).toBe(true);
      expect(schiesse(s, P([0, 0, 0], -1, s.antwort)).treffer).toBe(false);
      expect(schiesse(s, S(s.ziel, s.laser)).treffer).toBe(false);
      // Einfallswinkel gleich Ausfallswinkel
      const [a, b, c] = r.ecken, u = S(a, b), v = S(c, b); nah(Math.abs(sk(u, s.spiegel.n)) / L(u), Math.abs(sk(v, s.spiegel.n)) / L(v));
    }
  });
  it("Fluglotse: Der kleinste Abstand der Flugzeuge passt zum Urteil", () => {
    const zahl = [0, 0, 0, 0];
    for (let k = 0; k < 200; k++) {
      const l = lagebild(new Wuerfel(k)); zahl[l.urteil]++;
      const zusammen = D(P(l.a.p, l.frist, l.a.r), P(l.b.p, l.frist, l.b.r));
      if (l.urteil === 3) nah(zusammen, 0); else for (let t = 0; t <= 9; t += 0.5) expect(D(P(l.a.p, t, l.a.r), P(l.b.p, t, l.b.r))).toBeGreaterThan(0.2);
      if (l.urteil < 2) for (let t = 0; t <= 9; t++) expect(aufG(l.b.p, l.b.r, P(l.a.p, t, l.a.r))).toBe(false);
      expect(lotsenPunkte(l, l.urteil, 0)).toBe(20); expect(lotsenPunkte(l, (l.urteil + 1) % 4, 0)).toBe(0);
    }
    zahl.forEach(z => expect(z).toBeGreaterThan(20));
  });
});

describe("Bedienung", () => {
  const klick = (re: RegExp) => { const b = [...document.querySelectorAll("button")].find(b => re.test(b.getAttribute("aria-label") ?? b.textContent ?? "")); if (!b) throw new Error(String(re)); fireEvent.click(b); };
  it("jede Lektion öffnet sich, und die Spiele laufen ohne 3D", () => {
    render(<Vektoren />);
    klick(/^eA$/);
    for (const l of LEKTIONEN) { klick(/Lernpfad$/); klick(new RegExp(`\\. ${l.titel.replace("?", "\\?")}`)); expect(document.querySelector("h2")!.textContent).toContain(l.titel); expect(document.querySelector("svg[role=img]")).not.toBeNull(); }
    klick(/^🚁/); klick(/Schicht beginnen/); klick(/Triebwerk 1 öfter/); klick(/^Abflug/);
    klick(/^🔦/); klick(/^Los/);
    klick(/^🗼/); klick(/Dienst antreten/); klick(/^parallel$/); expect(document.body.textContent).toMatch(/von 5/);
  }, 30_000);
});
