/**
 * Aufgaben und Lernpfad der drei Oberstufen-Sims (analysis, vektoren, stochastik-sek2).
 * Eine Aufgabe entsteht aus einem Startwert: gleicher Startwert, gleiche Aufgabe.
 */
import { leseZahl, z } from "@/lib/bausteine/zahlen";
import { rng } from "@/lib/bausteine/rng";
import { gleich, lies, tex, wert as wertVon } from "./term";

export type Stufe = 1 | 2 | 3;
export type Feld = { key: string; label: string } & (
  | { art: "zahl"; loesung: number; tol?: number }
  | { art: "wahl"; loesung: number; optionen: string[] }
  /** `richtung`: jedes Vielfache (außer 0) zählt, z. B. Normalenvektor */
  | { art: "vektor"; loesung: number[]; richtung?: boolean }
  /** Term in x; `stamm`: eine Konstante darf dazukommen */
  | { art: "term"; loesung: string; stamm?: boolean }
);
export type Aufgabe = {
  frage: string;
  felder: Feld[];
  tipps: string[];
  weg: string[];
  /** Angaben, mit denen ein Test unabhängig nachrechnet */
  daten: Record<string, number | number[] | string>;
};

/** Zufall mit den Griffen, die Aufgaben brauchen. */
export class Wuerfel {
  readonly zufall: () => number;
  constructor(seed: number) { this.zufall = rng(seed); }
  ganz(a: number, b: number) { return a + Math.floor(this.zufall() * (b - a + 1)); }
  /** ganze Zahl außer 0 */
  ohne0(a: number, b: number): number { const x = this.ganz(a, b); return x === 0 ? this.ohne0(a, b) : x; }
  aus<T>(l: readonly T[]): T { return l[Math.floor(this.zufall() * l.length)]; }
  mische<T>(l: readonly T[]): T[] { return l.map(x => [this.zufall(), x] as const).sort((a, b) => a[0] - b[0]).map(p => p[1]); }
}

export type Lektion = {
  id: string; icon: string; titel: string;
  /** eA: nur erhöhtes Anforderungsniveau */
  eA?: boolean;
  /** Lehrplanziel in Kurzform */
  ziel: string;
  aufgabe: (w: Wuerfel, stufe: Stufe, eA: boolean) => Aufgabe;
};
export type SpielInfo = { id: string; icon: string; titel: string; eA?: boolean; ziel: number; text: string };

/** »(1 | −2 | 3)«, »1; -2; 3« oder »1 -2 3« → Zahlen */
export function leseVektor(s: string): number[] | null {
  const teile = s.replace(/[()[\]]/g, " ").trim().split(/\s*[;|]\s*|\s+/).filter(Boolean).map(leseZahlOderBruch);
  return teile.length && teile.every(t => t !== null) ? (teile as number[]) : null;
}

/** Dezimalzahl, Prozent (»12 %« = 0,12) oder Bruch (»3/4«) */
export function leseZahlOderBruch(s: string): number | null {
  const t = s.trim().replace(/[−–]/g, "-");
  const b = /^(-?[\d.,]+)\s*\/\s*(-?[\d.,]+)$/.exec(t);
  if (b) { const p = leseZahl(b[1]), q = leseZahl(b[2]); return p === null || !q ? null : p / q; }
  const w = leseZahl(t);
  return w === null ? null : t.endsWith("%") ? w / 100 : w;
}

const nah = (a: number, b: number, tol = 0.006) => Math.abs(a - b) <= tol + 1e-9;

export function stimmt(f: Feld, eingabe: string | undefined): boolean {
  const e = (eingabe ?? "").trim().replace(f.art === "term" && f.stamm ? /\+\s*c\s*$/i : /$^/, "");
  if (!e) return false;
  switch (f.art) {
    case "wahl": return Number(e) === f.loesung;
    case "zahl": { const v = leseZahlOderBruch(e); return v !== null && nah(v, f.loesung, f.tol); }
    case "vektor": {
      const v = leseVektor(e);
      if (!v || v.length !== f.loesung.length) return false;
      if (!f.richtung) return v.every((x, i) => nah(x, f.loesung[i]));
      const i = f.loesung.findIndex(x => x !== 0), k = v[i] / f.loesung[i];
      return Math.abs(k) > 1e-6 && v.every((x, j) => nah(x, k * f.loesung[j], 0.01 * Math.max(1, Math.abs(k))));
    }
    case "term": {
      const t = lies(e), l = lies(f.loesung);
      if (!t || !l) return false;
      if (!f.stamm) return gleich(t, l);
      // F und die Eingabe dürfen sich um eine Konstante unterscheiden
      const c = [1, 2, 3].map(x => evalDiff(e, f.loesung, x));
      return c.every(x => x !== null && Math.abs(x - (c[0] as number)) < 1e-6 * Math.max(1, Math.abs(x)));
    }
  }
}
function evalDiff(a: string, b: string, x: number): number | null {
  const s = lies(`(${a})-(${b})`);
  if (!s) return null;
  const v = wertVon(s, x);
  return Number.isFinite(v) ? v : null;
}

export function loesungText(f: Feld): string {
  switch (f.art) {
    case "wahl": return f.optionen[f.loesung];
    case "zahl": return `$${zt(f.loesung, 4)}$`;
    case "vektor": return `$(${f.loesung.map(x => zt(x)).join("\\,|\\,")})$${f.richtung ? " oder ein Vielfaches" : ""}`;
    case "term": { const t = lies(f.loesung); return `$${t ? tex(t) : f.loesung}${f.stamm ? " + C" : ""}$`; }
  }
}

/** Zahl für LaTeX: Komma ohne Abstand, normales Minus. */
export const zt = (x: number, nk = 2) => z(x, nk).replace("−", "-").replace(",", "{,}").replace(/\u202f/g, "\\,");
/** wie zt, aber negative Zahlen in Klammern */
export const zk = (x: number, nk = 2) => (x < 0 ? `(${zt(x, nk)})` : zt(x, nk));
/** Glied einer Summe: pm(-1, "t") = "- t", pm(2, "t") = "+ 2t" */
export const pm = (k: number, v: string) => `${k < 0 ? "-" : "+"} ${Math.abs(k) === 1 ? "" : zt(Math.abs(k))}${v}`;
/** Spaltenvektor in LaTeX */
export const vt = (v: readonly (number | string)[]) => `\\begin{pmatrix}${v.map(x => (typeof x === "number" ? zt(x) : x)).join("\\\\")}\\end{pmatrix}`;

/* ── Von Zero bis Hero ─────────────────────────────────── */

export type Pfad = { niveau: "gA" | "eA"; sterne: Record<string, number>; best: Record<string, number> };
export const START: Pfad = { niveau: "gA", sterne: {}, best: {} };

export const RAENGE = [
  { ab: 0, icon: "🥚", name: "Zero" },
  { ab: 0.08, icon: "🐣", name: "Einsteiger" },
  { ab: 0.25, icon: "🧭", name: "Entdecker" },
  { ab: 0.5, icon: "🛠️", name: "Könner" },
  { ab: 0.75, icon: "🎓", name: "Profi" },
  { ab: 1, icon: "🦸", name: "Hero" },
] as const;

/** Sterne auf dem gewählten Niveau: 3 je Lektion, 1 je Spiel mit erreichtem Ziel. */
export function fortschritt(p: Pfad, lektionen: readonly Lektion[], spiele: readonly SpielInfo[]) {
  const zaehlt = (x: { eA?: boolean }) => p.niveau === "eA" || !x.eA;
  const l = lektionen.filter(zaehlt), s = spiele.filter(zaehlt);
  const hat = l.reduce((k, x) => k + Math.min(3, p.sterne[x.id] ?? 0), 0) + s.filter(x => (p.best[x.id] ?? 0) >= x.ziel).length;
  const max = l.length * 3 + s.length;
  const i = RAENGE.reduce((r, x, j) => (hat / max >= x.ab ? j : r), 0);
  const naechster = RAENGE[i + 1];
  return { hat, max, rang: RAENGE[i], naechster, fehlen: naechster ? Math.ceil(naechster.ab * max) - hat : 0 };
}
