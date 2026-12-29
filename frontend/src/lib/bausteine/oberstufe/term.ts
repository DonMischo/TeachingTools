/**
 * Terme in x lesen, auswerten, ableiten und als LaTeX schreiben.
 * Die Ableitung merkt sich, welche Regel wann benutzt wurde (»Ableitungsmaschine«).
 */
export type Fkt = "sin" | "cos" | "ln" | "exp" | "sqrt";
export type Term =
  | { k: "n"; v: number }
  | { k: "x" }
  | { k: "+" | "*" | "/" | "^"; a: Term; b: Term }
  | { k: "f"; f: Fkt; a: Term };

export const n = (v: number): Term => ({ k: "n", v });
export const X: Term = { k: "x" };
const op = (k: "+" | "*" | "/" | "^", a: Term, b: Term): Term => ({ k, a, b });
const fk = (f: Fkt, a: Term): Term => ({ k: "f", f, a });
const istN = (t: Term): t is { k: "n"; v: number } => t.k === "n";
const istW = (t: Term, v: number): boolean => t.k === "n" && t.v === v;

/* ── Lesen ─────────────────────────────────────────────── */

const HOCH: Record<string, string> = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁻": "-" };
const WORT = ["sqrt", "sin", "cos", "exp", "ln", "pi", "e", "x"];

function zerlege(s: string): string[] {
  const t = s.toLowerCase().replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g, m => `^(${[...m].map(c => HOCH[c]).join("")})`)
    .replace(/[−–]/g, "-").replace(/[·×]/g, "*").replace(/:/g, "/").replace(/√/g, "sqrt").replace(/π/g, "pi")
    .replace(/\[/g, "(").replace(/\]/g, ")").replace(/,/g, ".").replace(/\s+/g, "");
  const aus: string[] = [];
  for (let i = 0; i < t.length;) {
    const zahl = /^\d+(\.\d+)?/.exec(t.slice(i));
    if (zahl) { aus.push(zahl[0]); i += zahl[0].length; continue; }
    const wort = WORT.find(w => t.startsWith(w, i));
    if (wort) { aus.push(wort); i += wort.length; continue; }
    if ("+-*/^()".includes(t[i])) { aus.push(t[i]); i++; continue; }
    throw new Error(`»${t[i]}« kenne ich nicht`);
  }
  return aus;
}

/** »3x^2 − 2·e^(0,5x)« → Term; null, wenn es kein Term ist. */
export function lies(s: string): Term | null {
  try {
    const t = zerlege(s);
    let i = 0;
    const summe = (): Term => {
      let l = glied();
      while (t[i] === "+" || t[i] === "-") { const m = t[i++] === "-"; const r = glied(); l = op("+", l, m ? op("*", n(-1), r) : r); }
      return l;
    };
    const glied = (): Term => {
      if (t[i] === "-") { i++; return op("*", n(-1), glied()); }
      if (t[i] === "+") { i++; return glied(); }
      let l = potenz();
      for (;;) {
        if (t[i] === "*") { i++; l = op("*", l, faktor()); }
        else if (t[i] === "/") { i++; l = op("/", l, faktor()); }
        else if (i < t.length && !"+-)^".includes(t[i])) l = op("*", l, potenz());
        else return l;
      }
    };
    const faktor = (): Term => { if (t[i] === "-") { i++; return op("*", n(-1), faktor()); } return potenz(); };
    const potenz = (): Term => {
      const start = t[i];
      const b = atom();
      if (t[i] !== "^") return b;
      i++;
      const e = faktor();
      return start === "e" ? fk("exp", e) : op("^", b, e);
    };
    const atom = (): Term => {
      const z = t[i++];
      if (z === undefined) throw new Error("Ende");
      if (z === "(") { const a = summe(); if (t[i++] !== ")") throw new Error("Klammer"); return a; }
      if (z === "x") return X;
      if (z === "e") return n(Math.E);
      if (z === "pi") return n(Math.PI);
      if (/^\d/.test(z)) return n(Number(z));
      if (z === "sin" || z === "cos" || z === "ln" || z === "exp" || z === "sqrt") {
        if (t[i] === "(") return fk(z, atom());
        // »sin 2x« meint sin(2x)
        let a = potenz();
        if (istN(a) && t[i] === "x") a = op("*", a, potenz());
        return fk(z, a);
      }
      throw new Error(z);
    };
    const erg = summe();
    return i === t.length ? erg : null;
  } catch { return null; }
}

/* ── Rechnen ───────────────────────────────────────────── */

export function wert(t: Term, x: number): number {
  switch (t.k) {
    case "n": return t.v;
    case "x": return x;
    case "+": return wert(t.a, x) + wert(t.b, x);
    case "*": return wert(t.a, x) * wert(t.b, x);
    case "/": return wert(t.a, x) / wert(t.b, x);
    case "^": return wert(t.a, x) ** wert(t.b, x);
    case "f": {
      const a = wert(t.a, x);
      return t.f === "sin" ? Math.sin(a) : t.f === "cos" ? Math.cos(a) : t.f === "ln" ? Math.log(a) : t.f === "exp" ? Math.exp(a) : Math.sqrt(a);
    }
  }
}

const PROBEN = [-2.7, -1.3, -0.6, 0.35, 0.8, 1.4, 2.2, 3.1];
/** Beschreiben beide Terme dieselbe Funktion? Geprüft an acht Stellen. */
export function gleich(a: Term, b: Term): boolean {
  let gut = 0;
  for (const x of PROBEN) {
    const u = wert(a, x), v = wert(b, x);
    if (!Number.isFinite(v)) continue; // außerhalb des Definitionsbereichs der Lösung
    if (!Number.isFinite(u) || Math.abs(u - v) > 1e-6 * Math.max(1, Math.abs(v))) return false;
    gut++;
  }
  return gut >= 3;
}

const konstant = (t: Term): boolean => t.k === "n" || (t.k === "f" ? konstant(t.a) : t.k === "x" ? false : konstant(t.a) && konstant(t.b));

/** Aufräumen: Zahlen ausrechnen, 0 und 1 weglassen, Zahlfaktoren nach vorn. */
export function einfach(t: Term): Term {
  if (t.k === "n" || t.k === "x") return t;
  if (t.k === "f") {
    const a = einfach(t.a);
    if (t.f === "exp" && istW(a, 0)) return n(1);
    if (t.f === "ln" && istW(a, 1)) return n(0);
    return fk(t.f, a);
  }
  const a = einfach(t.a), b = einfach(t.b);
  if (t.k === "+") {
    if (istN(a) && istN(b)) return n(a.v + b.v);
    if (istW(a, 0)) return b;
    if (istW(b, 0)) return a;
    if (JSON.stringify(a) === JSON.stringify(b)) return einfach(op("*", n(2), a));
    return op("+", a, b);
  }
  if (t.k === "*") {
    let zahl = 1;
    const rest: Term[] = [];
    const sammle = (u: Term) => { if (u.k === "*") { sammle(u.a); sammle(u.b); } else if (istN(u)) zahl *= u.v; else rest.push(u); };
    sammle(a); sammle(b);
    if (zahl === 0) return n(0);
    // gleiche Basis zusammenfassen: x · x² = x³
    const pot = rest.filter(u => u.k === "x" || (u.k === "^" && u.a.k === "x" && istN(u.b)));
    if (pot.length > 1) {
      const e = pot.reduce((s, u) => s + (u.k === "^" ? wert(u.b, 0) : 1), 0);
      rest.splice(0, rest.length, ...(e === 0 ? [] : [e === 1 ? X : op("^", X, n(e))]), ...rest.filter(u => !pot.includes(u)));
    }
    if (!rest.length) return n(zahl);
    const r = rest.reduce((l, u) => op("*", l, u));
    return zahl === 1 ? r : op("*", n(zahl), r);
  }
  if (t.k === "/") {
    if (istW(a, 0)) return n(0);
    if (istW(b, 1)) return a;
    if (istN(a) && istN(b) && Number.isInteger(a.v / b.v)) return n(a.v / b.v);
    return op("/", a, b);
  }
  if (istW(b, 0)) return n(1);
  if (istW(b, 1)) return a;
  if (istN(a) && istN(b)) return n(a.v ** b.v);
  if (a.k === "^" && istN(a.b) && istN(b)) return einfach(op("^", a.a, n(a.b.v * b.v)));
  return op("^", a, b);
}

export type Regel = "Konstantenregel" | "Potenzregel" | "Faktorregel" | "Summenregel" | "Produktregel" | "Kettenregel" | "e-Funktion" | "Sinus und Kosinus" | "ln-Funktion";
export type Schritt = { regel: Regel; von: string; zu: string };
/** Nur auf erhöhtem Niveau (Lehrplan Thüringen 2026). */
export const NUR_EA: Regel[] = ["Kettenregel", "ln-Funktion"];

/** Ableitung mit Protokoll der benutzten Regeln (von außen nach innen). */
export function ableiten(t0: Term): { d: Term; schritte: Schritt[] } {
  const schritte: Schritt[] = [];
  const merke = (regel: Regel, von: Term, zu: string) => schritte.push({ regel, von: `\\left(${tex(einfach(von))}\\right)'`, zu });
  const kl = (t: Term) => `\\left(${tex(einfach(t))}\\right)`;
  const abl = (t: Term): Term => {
    if (konstant(t)) { return n(0); }
    switch (t.k) {
      case "n": return n(0);
      case "x": return n(1);
      case "+": {
        merke("Summenregel", t, `${kl(t.a)}' + ${kl(t.b)}'`);
        return op("+", abl(t.a), abl(t.b));
      }
      case "*": {
        if (konstant(t.a) || konstant(t.b)) {
          const [c, u] = konstant(t.a) ? [t.a, t.b] : [t.b, t.a];
          if (u.k !== "x") merke("Faktorregel", t, `${tex(einfach(c))} \\cdot ${kl(u)}'`);
          return op("*", c, abl(u));
        }
        merke("Produktregel", t, `${kl(t.a)}' \\cdot ${kl(t.b)} + ${kl(t.a)} \\cdot ${kl(t.b)}'`);
        return op("+", op("*", abl(t.a), t.b), op("*", t.a, abl(t.b)));
      }
      case "/":
        if (konstant(t.b)) return abl(op("*", op("/", n(1), t.b), t.a));
        // ohne Quotientenregel: als Produkt mit negativem Exponenten schreiben
        return abl(einfach(op("*", t.a, op("^", t.b, n(-1)))));
      case "^": {
        if (konstant(t.b)) {
          const e = wert(t.b, 0), aussen = op("*", n(e), op("^", t.a, n(e - 1)));
          if (t.a.k === "x") { merke("Potenzregel", t, tex(einfach(aussen))); return aussen; }
          merke("Kettenregel", t, `${tex(einfach(aussen))} \\cdot ${kl(t.a)}'`);
          return op("*", aussen, abl(t.a));
        }
        // a^x = e^(x·ln a)
        return abl(fk("exp", op("*", fk("ln", t.a), t.b)));
      }
      case "f": {
        const aussen: Term = t.f === "sin" ? fk("cos", t.a) : t.f === "cos" ? op("*", n(-1), fk("sin", t.a)) : t.f === "exp" ? t
          : t.f === "ln" ? op("/", n(1), t.a) : op("/", n(1), op("*", n(2), t));
        const regel: Regel = t.f === "exp" ? "e-Funktion" : t.f === "ln" ? "ln-Funktion" : t.f === "sqrt" ? "Potenzregel" : "Sinus und Kosinus";
        if (t.a.k === "x") { merke(regel, t, tex(einfach(aussen))); return aussen; }
        if (t.f === "ln") merke(regel, fk("ln", X), "\\frac{1}{x}");
        merke("Kettenregel", t, `${tex(einfach(aussen))} \\cdot ${kl(t.a)}'`);
        return op("*", aussen, abl(t.a));
      }
    }
  };
  return { d: einfach(einfach(abl(einfach(t0)))), schritte };
}

/* ── Schreiben ─────────────────────────────────────────── */

export function zahlTex(v: number): string {
  if (Math.abs(v - Math.E) < 1e-12) return "e";
  if (Math.abs(v - Math.PI) < 1e-12) return "\\pi";
  if (!Number.isInteger(v)) for (const q of [2, 3, 4, 5, 6, 8]) {
    const z = v * q;
    if (Math.abs(z - Math.round(z)) < 1e-9) return `${z < 0 ? "-" : ""}\\frac{${Math.abs(Math.round(z))}}{${q}}`;
  }
  return String(Number(v.toFixed(4))).replace(".", "{,}");
}

export function tex(t: Term): string {
  const rang = (u: Term): number => (u.k === "+" ? 1 : u.k === "*" ? 2 : u.k === "n" && u.v < 0 ? 1.5 : u.k === "/" ? 3 : u.k === "^" ? 4 : 5);
  const kl = (u: Term, min: number) => (rang(u) < min ? `\\left(${tex(u)}\\right)` : tex(u));
  switch (t.k) {
    case "n": return zahlTex(t.v);
    case "x": return "x";
    case "+": {
      const r = tex(t.b);
      return r.startsWith("-") ? `${tex(t.a)} - ${r.slice(1)}` : `${tex(t.a)} + ${r}`;
    }
    case "*": {
      if (istW(t.a, -1)) return `-${kl(t.b, 2)}`;
      const l = istN(t.a) ? tex(t.a) : kl(t.a, 2), r = kl(t.b, 2);
      // Punkt nur, wo sonst zwei Zahlen aneinanderstoßen oder es unklar wird
      const ohne = istN(t.a) && !/^[\d\\-]/.test(r) || (istN(t.a) && /^\\left|^\\(sin|cos|ln|sqrt)/.test(r));
      return `${l}${ohne ? (r.startsWith("\\s") || r.startsWith("\\c") || r.startsWith("\\ln") ? "\\," : "") : " \\cdot "}${r}`;
    }
    case "/": return `\\frac{${tex(t.a)}}{${tex(t.b)}}`;
    case "^": return t.a.k === "f" && t.a.f !== "exp" ? `\\left(${tex(t.a)}\\right)^{${tex(t.b)}}` : `${kl(t.a, 5)}^{${tex(t.b)}}`;
    case "f": return t.f === "exp" ? `e^{${tex(t.a)}}` : t.f === "sqrt" ? `\\sqrt{${tex(t.a)}}` : `\\${t.f}\\left(${tex(t.a)}\\right)`;
  }
}

/** Ganzrationale Funktion aus Koeffizienten, höchste Potenz zuerst: [1, 0, −3] → x² − 3. */
export function polyTex(k: number[]): string {
  const g = k.length - 1;
  let s = "";
  k.forEach((c, i) => {
    if (Math.abs(c) < 1e-12) return;
    const p = g - i, b = Math.abs(c), z = b === 1 && p > 0 ? "" : zahlTex(b);
    s += `${s ? (c < 0 ? " - " : " + ") : c < 0 ? "-" : ""}${z}${p === 0 ? "" : p === 1 ? "x" : `x^{${p}}`}`;
  });
  return s || "0";
}
export const poly = (k: number[], x: number) => k.reduce((s, c) => s * x + c, 0);
export const polyAbl = (k: number[]) => (k.length < 2 ? [0] : k.slice(0, -1).map((c, i) => c * (k.length - 1 - i)));
export const polyStamm = (k: number[]) => [...k.map((c, i) => c / (k.length - i)), 0];
