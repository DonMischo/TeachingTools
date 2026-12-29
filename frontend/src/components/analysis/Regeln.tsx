"use client";
/** Lektionen 4 und 5: Ableitungsregeln mit der Ableitungsmaschine, die Zahl e. */
import { useMemo, useState } from "react";
import { Tex } from "@/components/Tex";
import Plot, { FARBE } from "@/components/bausteine/oberstufe/Plot";
import { Karte, Merke, NurEA, Schieber, T, usePfad, Zeile } from "@/components/bausteine/oberstufe/Lernpfad";
import { ableiten, lies, NUR_EA, tex, wert } from "@/lib/bausteine/oberstufe/term";
import { z } from "@/lib/bausteine/zahlen";

const KARTEN: { titel: string; tex: string; bsp: string; eA?: boolean }[] = [
  { titel: "Potenzregel", tex: "(x^n)' = n \\cdot x^{n-1}", bsp: "x^5" }, { titel: "Faktorregel", tex: "(c \\cdot u)' = c \\cdot u'", bsp: "4x^3" }, { titel: "Summenregel", tex: "(u + v)' = u' + v'", bsp: "x^3 - 2x + 7" },
  { titel: "Produktregel", tex: "(u \\cdot v)' = u' \\cdot v + u \\cdot v'", bsp: "x^2 * e^x" }, { titel: "Sinus, Kosinus, e", tex: "\\sin' = \\cos,\\; \\cos' = -\\sin,\\; (e^x)' = e^x", bsp: "3sin(x) + e^x" },
  { titel: "Kettenregel", tex: "(u(v(x)))' = u'(v(x)) \\cdot v'(x)", bsp: "sin(x^2 + 1)", eA: true }, { titel: "Logarithmus", tex: "(\\ln x)' = \\tfrac{1}{x}", bsp: "ln(2x + 3)", eA: true },
];

export function RegelBlatt() {
  const { eA } = usePfad();
  const [text, setText] = useState("x^2 * e^x"), [zeig, setZeig] = useState(0);
  const t = useMemo(() => lies(text), [text]), erg = useMemo(() => (t ? ableiten(t) : null), [t]);
  const nimm = (s: string) => { setText(s); setZeig(0); };
  const brauchtEA = !eA && erg?.schritte.some(s => NUR_EA.includes(s.regel));
  return <>
    <Karte titel="Die Regeln. Klick auf eine, um sie in der Maschine zu sehen.">
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">{KARTEN.filter(k => eA || !k.eA).map(k => <button key={k.titel} type="button" onClick={() => nimm(k.bsp)} className="rounded-xl border border-line bg-page p-3 text-left hover:border-accent"><b className="text-sm">{k.titel}</b><Tex tex={k.tex} className="mt-1 block" /></button>)}</div>
    </Karte>
    <Karte titel="⚙️ Ableitungsmaschine">
      <label className="flex flex-col gap-1 text-sm font-bold">Deine Funktion f(x) =<input className="input max-w-md" value={text} onChange={e => nimm(e.target.value)} spellCheck={false} autoComplete="off" /></label>
      <p className="text-xs text-muted">Hochzahl mit ^, Wurzel als sqrt(x), dazu sin, cos, ln und e^(…).</p>
      {!erg || !t ? <p className="text-sm text-warn">Das kann die Maschine noch nicht lesen. Fehlt eine Klammer oder eine Zahl?</p> : <>
        <p className="text-lg"><Tex tex={`f(x) = ${tex(t)}`} /></p>
        {brauchtEA && <p className="text-sm text-info">Dafür braucht man die Kettenregel oder den Logarithmus. Das gehört zum erhöhten Niveau.</p>}
        <ol className="flex flex-col gap-2">{erg.schritte.slice(0, zeig).map((s, i) => <li key={i} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-page px-3 py-2"><span className="rounded-full bg-accent/15 px-2 py-0.5 text-xs font-bold text-accent">{s.regel}</span><Tex tex={`${s.von} = ${s.zu}`} /></li>)}</ol>
        {zeig < erg.schritte.length ? <div className="flex flex-wrap gap-2"><button type="button" className="btn-primary" onClick={() => setZeig(zeig + 1)}>{zeig ? "Nächster Schritt" : "Welche Regel zuerst?"}</button><button type="button" className="btn-secondary" onClick={() => setZeig(99)}>Alles zeigen</button></div>
          : <p className="text-lg font-bold text-ok"><Tex tex={`f'(x) = ${tex(erg.d)}`} /></p>}
        <Plot label="Graph von f und f′" hoehe={280} x={[-4, 4]} y={[-5, 5]} kurven={[{ f: x => wert(t, x) }, ...(zeig >= erg.schritte.length ? [{ f: (x: number) => wert(erg.d, x), farbe: FARBE.d }] : [])]} />
        <p className="text-xs text-muted">Blau: f. Rot: f′, sobald alle Schritte aufgedeckt sind.</p></>}
    </Karte>
    <Merke>Frag dich zuerst, was zuletzt gerechnet wird: eine Summe, ein Produkt{eA ? " oder eine Verkettung" : ""}? Diese Regel kommt als Erste dran.</Merke>
  </>;
}

export function EulerBlatt() {
  const [a, setA] = useState(2), l = Math.log(a), nah = Math.abs(a - Math.E) < 0.006;
  const [n, setN] = useState(0), zins = 10 ** n;
  return <>
    <Karte titel="Gibt es eine Funktion, die ihre eigene Ableitung ist?">
      <p className="text-sm">Blau ist a hoch x, rot gestrichelt die Ableitung. Stell a so ein, dass beide Kurven übereinander liegen.</p>
      <Plot label="Exponentialfunktion und ihre Ableitung" x={[-3, 3]} y={[-0.5, 7]} kurven={[{ f: x => a ** x, breite: 5 }, { f: x => l * a ** x, farbe: FARBE.d, gestrichelt: true }]} punkte={[{ x: 0, y: 1, name: "1" }, { x: 0, y: l, farbe: FARBE.d }]} />
      <Schieber name="Basis a" wert={a} setze={setA} min={1.5} max={4} step={0.01} />
      <p className="text-center font-bold" aria-live="polite" ><T>{`$f'(x) \\approx ${z(l, 3).replace(",", "{,}")} \\cdot ${z(a).replace(",", "{,}")}^x$`}</T></p>
      {nah ? <p className="text-center font-bold text-ok">Gefunden! Das ist die Eulersche Zahl e = 2,71828…</p> : <p className="text-center text-sm text-muted">{l < 1 ? "Die Ableitung liegt noch darunter: a muss größer werden." : "Die Ableitung liegt schon darüber: a muss kleiner werden."}</p>}
    </Karte>
    <Karte titel="Dieselbe Zahl im Sparschwein">
      <p className="text-sm">Jakob Bernoulli fragte sich im 17. Jahrhundert: Ein Euro bringt 100 % Zinsen im Jahr. Was, wenn man sie öfter in kleinen Teilen gutschreibt? Wird man unendlich reich?</p>
      <Schieber name="Gutschriften im Jahr" wert={n} setze={setN} min={0} max={6} sagt={z(zins, 0)} />
      <p className="text-center text-lg"><T>{`$\\left(1 + \\frac{1}{n}\\right)^n = ${z((1 + 1 / zins) ** zins, 5).replace(",", "{,}")}$ €`}</T></p>
    </Karte>
    <Merke><T>{"$f(x) = e^x$ ist ihre eigene Ableitung: $f'(x) = e^x$. Die Steigung ist an jeder Stelle so groß wie der Funktionswert."}</T></Merke>
    <NurEA>
      <h3 className="font-bold">ln macht e hoch rückgängig</h3>
      <Plot label="e-Funktion, ln und die Winkelhalbierende" hoehe={300} breite={420} x={[-3, 4]} y={[-3, 4]} kurven={[{ f: Math.exp }, { f: x => (x > 0 ? Math.log(x) : NaN), farbe: FARBE.F }, { f: x => x, farbe: FARBE.grau, gestrichelt: true, breite: 1.5 }]} punkte={[{ x: 0, y: 1 }, { x: 1, y: 0, farbe: FARBE.F }]} />
      <Zeile><T>{"Gespiegelt an $y = x$ wird aus $(0\\,|\\,1)$ der Punkt $(1\\,|\\,0)$ und aus der Steigung $m$ die Steigung $\\frac{1}{m}$. Deshalb ist $\\ln'(x) = \\frac{1}{e^{\\ln x}} = \\frac{1}{x}$. ln ist nur für $x > 0$ definiert."}</T></Zeile>
    </NurEA>
  </>;
}
