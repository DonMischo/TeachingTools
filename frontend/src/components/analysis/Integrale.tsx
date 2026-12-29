"use client";
/** Lektionen 8 bis 11: Integral, Hauptsatz, Flächen und Bestand, Rotationskörper. */
import { useMemo, useState } from "react";
import { Tex } from "@/components/Tex";
import Plot, { FARBE } from "@/components/bausteine/oberstufe/Plot";
import Raum from "@/components/bausteine/oberstufe/Raum";
import { Karte, Merke, NurEA, Schieber, T, Wahl, Zeile } from "@/components/bausteine/oberstufe/Lernpfad";
import { Integral, MIT_VORZEICHEN } from "@/components/rechenzeichen/Analysis";
import type { Ding } from "@/lib/bausteine/oberstufe/raum";
import { z } from "@/lib/bausteine/zahlen";

export function IntegralBlatt() {
  return <>
    <Karte titel="1. Fläche aus Streifen"><Integral /></Karte>
    <Karte titel="2. Und unter der Achse?"><p className="text-sm">Such bei jeder Funktion Grenzen, für die das Integral genau 0 ist, obwohl man Fläche sieht.</p><Integral funktionen={MIT_VORZEICHEN} start={0} /></Karte>
    <Merke><T>{"Das bestimmte Integral $\\int_a^b f(x)\\,dx$ ist der Grenzwert der Streifensummen und eine Bilanz: Flächen über der Achse zählen positiv, darunter negativ."}</T></Merke>
  </>;
}

const HAUPT = {
  linear: { name: "$f(x) = \\tfrac12x - 1$", f: (x: number) => x / 2 - 1, F: (x: number) => (x * x) / 4 - x },
  kos: { name: "$f(x) = 2\\cos(x)$", f: (x: number) => 2 * Math.cos(x), F: (x: number) => 2 * Math.sin(x) },
  konst: { name: "$f(x) = 1{,}5$", f: () => 1.5, F: (x: number) => 1.5 * x },
} as const;
type HauptId = keyof typeof HAUPT;

export function HauptsatzBlatt() {
  const [id, setId] = useState<HauptId>("linear"), [x, setX] = useState(3.5), [c, setC] = useState(0), h = HAUPT[id], F = (t: number) => h.F(t) - h.F(0), I = F(x);
  const null1 = id === "linear" ? [2] : id === "kos" ? [Math.PI / 2, (3 * Math.PI) / 2] : [], grenzen = [0, ...null1.filter(n => n < x), x];
  return <>
    <Karte titel="Fläche sammeln, Funktion bekommen">
      <p className="text-sm">Zieh die rechte Grenze. Oben wächst oder schrumpft die Flächenbilanz ab 0, unten wird genau dieser Wert eingetragen. Vergleich die Steigung unten mit der Höhe oben.</p>
      <Wahl label="Funktion" wert={id} setze={setId} von={(Object.keys(HAUPT) as HauptId[]).map(k => [k, HAUPT[k].name] as const)} />
      <Plot label="Graph von f mit Fläche ab 0" hoehe={240} x={[-0.3, 6]} y={[-2.5, 2.5]} yName="f" kurven={[{ f: h.f }]} flaechen={grenzen.slice(1).map((g, i) => ({ f: h.f, a: grenzen[i], b: g, farbe: h.f((grenzen[i] + g) / 2) < 0 ? FARBE.minus : FARBE.plus }))} punkte={[{ x, y: h.f(x), name: `Höhe ${z(h.f(x))}` }]} zieh={v => setX(Math.max(0, v))} />
      <Plot label="Integralfunktion" hoehe={240} x={[-0.3, 6]} y={[-3, 6]} yName="F" kurven={[{ f: F, farbe: FARBE.F, von: 0, bis: x }, { f: t => I + h.f(x) * (t - x), farbe: FARBE.gelb, von: x - 0.8, bis: x + 0.8 }]} punkte={[{ x, y: I, farbe: FARBE.F, name: `Steigung ${z(h.f(x))}` }]} zieh={v => setX(Math.max(0, v))} />
      <Schieber name="rechte Grenze x" wert={x} setze={setX} min={0} max={6} step={0.05} sagt={z(x)} />
      <p className="text-center font-bold" aria-live="polite">Bilanz von 0 bis {z(x)}: {z(I)}</p>
    </Karte>
    <Merke><T>{"Hauptsatz: Die Flächenbilanz $F(x) = \\int_a^x f(t)\\,dt$ hat die Ableitung $F' = f$. Deshalb gilt $\\int_a^b f(x)\\,dx = F(b) - F(a)$ mit irgendeiner Stammfunktion $F$."}</T></Merke>
    <Karte titel="Warum +C?">
      <T>{"Alle $F(x) = \\tfrac14x^2 - x + C$ haben dieselbe Ableitung $f(x) = \\tfrac12x - 1$. Schieb $C$ und achte auf den Abstand $F(4) - F(1)$."}</T>
      <Plot label="Stammfunktionen mit verschiedenen Konstanten" hoehe={260} x={[-1, 6]} y={[-4, 6]} kurven={[...[-2, 0, 2, 4].map(k => ({ f: (t: number) => (t * t) / 4 - t + k, farbe: FARBE.grau, breite: 1 })), { f: t => (t * t) / 4 - t + c, farbe: FARBE.F }]} punkte={[1, 4].map(t => ({ x: t, y: (t * t) / 4 - t + c, name: `F(${t}) = ${z((t * t) / 4 - t + c)}` }))} />
      <Schieber name="C" wert={c} setze={setC} min={-2} max={4} step={0.25} />
      <p className="text-center font-bold">F(4) − F(1) = {z(0.75)}, egal wie groß C ist.</p>
    </Karte>
    <Karte titel="Rückwärts ableiten: die wichtigsten Stammfunktionen"><div className="overflow-x-auto overflow-y-hidden py-1"><Tex display tex="\begin{array}{c|c|c|c|c} f(x) & x^n\;(n\neq-1) & e^x & \sin x & \cos x \\ \hline F(x) & \frac{1}{n+1}x^{n+1} & e^x & -\cos x & \sin x \end{array}" /></div></Karte>
    <NurEA><h3 className="font-bold">Warum das so ist, und zwei Regeln mehr</h3><T>{"Rückt $x$ um $h$ weiter, kommt ein schmaler Streifen dazu: $F(x+h) - F(x) \\approx f(x) \\cdot h$. Teilt man durch $h$ und lässt $h \\to 0$, steht links $F'(x)$ und rechts $f(x)$."}</T><Tex display tex="\int \frac{1}{x}\,dx = \ln x + C\;(x>0) \qquad \int f(ax+b)\,dx = \frac{1}{a}F(ax+b) + C" className="overflow-x-auto overflow-y-hidden py-1" /></NurEA>
  </>;
}

export function FlaecheBlatt() {
  const [m, setM] = useState(1), [n, setN] = useState(1), [t, setT] = useState(0);
  // f = x²/2 − 1 und g = m·x + n
  const w = Math.sqrt(m * m + 2 * (n + 1)), r = m - w, s = m + w, f = (x: number) => (x * x) / 2 - 1, g = (x: number) => m * x + n, A = (2 / 3) * w ** 3;
  const rate = (u: number) => 3 * Math.sin((Math.PI * u) / 12), V = (u: number) => 20 + (36 / Math.PI) * (1 - Math.cos((Math.PI * u) / 12)), voll = V(t) / 45;
  return <>
    <Karte titel="Eingeschlossene Fläche">
      <p className="text-sm">Verschieb die Gerade. Die beiden Graphen schließen immer eine Fläche ein, auch wenn sie teilweise unter der x-Achse liegt.</p>
      <Plot label="Fläche zwischen Parabel und Gerade" x={[-5, 6]} y={[-3, 9]} kurven={[{ f }, { f: g, farbe: FARBE.d }]} flaechen={[{ f: g, g: f, a: r, b: s, farbe: FARBE.F }]} punkte={[{ x: r, y: f(r), name: z(r) }, { x: s, y: f(s), name: z(s) }]} />
      <Zeile><Schieber name="Steigung der Geraden" wert={m} setze={setM} min={-1.5} max={1.5} step={0.25} /><Schieber name="Höhe der Geraden" wert={n} setze={setN} min={-0.5} max={3} step={0.25} /></Zeile>
      <p className="text-center text-lg"><Tex tex={`A = \\int_{${z(r).replace(",", "{,}").replace("−", "-")}}^{${z(s).replace(",", "{,}")}} \\big(g(x) - f(x)\\big)\\,dx \\approx ${z(A).replace(",", "{,}")}`} /></p>
    </Karte>
    <Merke>Fläche zwischen zwei Graphen: Schnittstellen sind die Grenzen, dann »oben minus unten« integrieren. Schneiden sie sich dazwischen noch einmal, rechnet man stückweise. Über die x-Achse muss man sich dabei keine Gedanken machen.</Merke>
    <Karte titel="Aus der Rate wird ein Bestand">
      <p className="text-sm">Ein Speichersee: tagsüber fließt Wasser zu, nachts laufen die Turbinen. Am Anfang sind 20 Millionen m³ darin. Wann ist er am vollsten?</p>
      <div className="grid items-center gap-4 lg:grid-cols-[1fr_16rem]">
        <Plot label="Zuflussrate über 24 Stunden" hoehe={260} x={[0, 24]} y={[-4, 4]} xName="t in h" yName="Rate" kurven={[{ f: rate, farbe: FARBE.blau }]} flaechen={[{ f: rate, a: 0, b: Math.min(t, 12) }, { f: rate, a: 12, b: t, farbe: FARBE.minus }]} punkte={[{ x: t, y: rate(t) }]} zieh={v => setT(Math.round(v * 4) / 4)} />
        <svg viewBox="0 0 200 150" role="img" aria-label={`Speichersee, ${z(V(t), 1)} Millionen Kubikmeter`}><path d="M10 20L50 130H150L190 20" fill="none" style={{ stroke: "var(--text-muted)" }} strokeWidth={4} /><clipPath id="see"><path d="M10 20L50 130H150L190 20Z" /></clipPath><rect clipPath="url(#see)" x={0} y={130 - 110 * voll} width={200} height={130} fill={FARBE.blau} fillOpacity={0.7} /><text x={100} y={100} textAnchor="middle" fontWeight={800} fontSize={16} style={{ fill: "var(--text)" }}>{z(V(t), 1)}</text></svg>
      </div>
      <Schieber name="Uhrzeit t" wert={t} setze={setT} min={0} max={24} step={0.25} sagt={`${z(t)} h`} />
      <T>{"Neuer Bestand = Anfangsbestand + Integral der Rate: $V(t) = V(0) + \\int_0^t r(u)\\,du$. Am vollsten ist er, wenn aus Zufluss Abfluss wird, nicht wenn die Rate am größten ist."}</T>
    </Karte>
  </>;
}

const FORMEN = {
  vase: { name: "Vase", f: (x: number) => 1.4 + 0.7 * Math.sin(1.5 * x + 0.6) }, kegel: { name: "Kegel", f: (x: number) => x / 2 }, kugel: { name: "Kugel", f: (x: number) => Math.sqrt(Math.max(0, 4 - (x - 2) ** 2)) }, kelch: { name: "Kelch √x", f: (x: number) => Math.sqrt(x) },
} as const;
type FormId = keyof typeof FORMEN;
const B = 4;
/** Volumen aus n Zylinderscheiben (Radius in der Mitte jeder Scheibe) */
export const scheiben = (f: (x: number) => number, b: number, n: number) => { let s = 0; for (let i = 0; i < n; i++) s += Math.PI * f(((i + 0.5) * b) / n) ** 2 * (b / n); return s; };

export function RotationBlatt() {
  const [id, setId] = useState<FormId>("vase"), [n, setN] = useState(6), [glatt, setGlatt] = useState(false), f = FORMEN[id].f;
  const dinge = useMemo<Ding[]>(() => {
    const p: [number, number][] = [];
    if (glatt) for (let i = 0; i <= 80; i++) { const x = (i * B) / 80; p.push([x, f(x)]); }
    else for (let i = 0; i < n; i++) { const r = f(((i + 0.5) * B) / n); p.push([(i * B) / n, r], [((i + 1) * B) / n, r]); }
    if (!glatt) { p.unshift([0, 0]); p.push([B, 0]); }
    const kurve: Ding[] = Array.from({ length: 24 }, (_, i) => ({ art: "strecke", von: [0, (i * B) / 24, f((i * B) / 24)], nach: [0, ((i + 1) * B) / 24, f(((i + 1) * B) / 24)], farbe: FARBE.f, dick: 0.05 }));
    return [{ art: "dreh", profil: p, eckig: !glatt, farbe: "#f59e0b", deckkraft: 0.82 }, ...kurve];
  }, [f, n, glatt]);
  const genau = scheiben(f, B, 4000), jetzt = scheiben(f, B, n);
  return <>
    <Karte titel="Vom Graphen auf die Töpferscheibe">
      <p className="text-sm">Der blaue Graph dreht sich um die x-Achse. Zerschneide den Körper in Scheiben: Jede ist ein flacher Zylinder mit Radius f(x).</p>
      <Wahl label="Form" wert={id} setze={setId} von={(Object.keys(FORMEN) as FormId[]).map(k => [k, FORMEN[k].name] as const)} />
      <Raum dinge={dinge} label="Rotationskörper" w={4.5} unten={-2.5} hoehe={420} blick={[11, 6, 5]} achsen="zxy" />
      <Zeile><Schieber name="Scheiben" wert={n} setze={v => { setN(v); setGlatt(false); }} min={2} max={40} /><button type="button" className="btn-secondary" aria-pressed={glatt} onClick={() => setGlatt(!glatt)}>{glatt ? "Scheiben zeigen" : "Unendlich viele Scheiben"}</button></Zeile>
      <p className="text-center text-lg font-bold">{glatt ? <>V ≈ {z(genau, 3)}</> : <>{n} Scheiben: {z(jetzt, 3)} <span className="text-muted">→ {z(genau, 3)}</span></>}</p>
    </Karte>
    <Merke><T>{"$V = \\pi \\int_a^b \\big(f(x)\\big)^2\\,dx$. Erst quadrieren, dann integrieren. Das $\\pi \\cdot f(x)^2$ ist die Kreisfläche einer Scheibe, $dx$ ihre Dicke."}</T></Merke>
  </>;
}
