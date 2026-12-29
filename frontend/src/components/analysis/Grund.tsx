"use client";
/** Lektionen 1 bis 3: mittlere Änderungsrate, Ableitung, f und f′. */
import { useState } from "react";
import Plot, { FARBE, Schild } from "@/components/bausteine/oberstufe/Plot";
import { Karte, Merke, NurEA, Schieber, T, Wahl, Zeile } from "@/components/bausteine/oberstufe/Lernpfad";
import { Ableitung } from "@/components/rechenzeichen/Analysis";
import { z } from "@/lib/bausteine/zahlen";

/** Fahrt durch die Stadt: anfahren, Ampel, weiter. Weg in km nach t Minuten. */
const fahrt = (t: number) => (t < 4 ? 1.44 * (t / 4) ** 2 * (3 - t / 2) : t < 6 ? 1.44 : 1.44 + 0.7 * (t - 6) - 0.7 * Math.sin((t - 6) * 1.2) / 1.2);

export function RateBlatt() {
  const [a, setA] = useState(1), [b, setB] = useState(8), [griff, setGriff] = useState<"a" | "b">("b");
  const lo = Math.min(a, b), hi = Math.max(a, b), ds = fahrt(hi) - fahrt(lo), dt = hi - lo, m = dt ? ds / dt : 0;
  return <>
    <Karte titel="Eine Fahrt durch die Stadt">
      <p className="text-sm">Die Kurve zeigt, wie weit das Auto nach t Minuten gefahren ist. Zieh die beiden Punkte: Wann ist es im Mittel am schnellsten? Und warum ist die Kurve zwischen Minute 4 und 6 flach?</p>
      <Plot label="Weg-Zeit-Diagramm einer Autofahrt" x={[0, 10]} y={[0, 5]} xName="t in min" yName="s in km" kurven={[{ f: fahrt }, ...(dt ? [{ f: (t: number) => fahrt(lo) + m * (t - lo), farbe: FARBE.F, gestrichelt: true }] : [])]}
        punkte={[{ x: a, y: fahrt(a), name: "A", farbe: FARBE.F }, { x: b, y: fahrt(b), name: "B", farbe: FARBE.F }]}
        zieh={(x, _y, neu) => { const g = neu ? (Math.abs(x - a) < Math.abs(x - b) ? "a" : "b") : griff; if (neu) setGriff(g); (g === "a" ? setA : setB)(Math.round(x * 10) / 10); }}>
        {ax => dt > 0.15 && <g><path d={`M${ax.sx(lo)} ${ax.sy(fahrt(lo))}H${ax.sx(hi)}V${ax.sy(fahrt(hi))}`} fill="none" stroke={FARBE.gelb} strokeWidth={2.5} />
          <Schild x={ax.sx((lo + hi) / 2)} y={ax.sy(fahrt(lo)) - 8} text={`Δt = ${z(dt)}`} farbe={FARBE.gelb} /><Schild x={ax.sx(hi) + 6} y={ax.sy((fahrt(lo) + fahrt(hi)) / 2)} text={`Δs = ${z(ds)}`} farbe={FARBE.gelb} anker="start" /></g>}
      </Plot>
      <Zeile><Schieber name="A: Minute" wert={a} setze={setA} min={0} max={10} step={0.1} /><Schieber name="B: Minute" wert={b} setze={setB} min={0} max={10} step={0.1} /></Zeile>
      <p className="text-center text-lg font-bold" aria-live="polite">{dt ? <T>{`$\\frac{\\Delta s}{\\Delta t} = \\frac{${z(ds).replace(",", "{,}")}}{${z(dt).replace(",", "{,}")}} \\approx ${z(m).replace(",", "{,}")}$ km/min, das sind ${z(m * 60, 0)} km/h`}</T> : "Zieh die Punkte auseinander: Bei Δt = 0 darf man nicht teilen."}</p>
    </Karte>
    <Merke><T>{"Der Differenzenquotient $\\frac{f(b)-f(a)}{b-a}$ ist die mittlere Änderungsrate zwischen $a$ und $b$. Im Bild ist er die Steigung der Sekante durch $A$ und $B$."}</T></Merke>
  </>;
}

export function AbleitungBlatt() {
  const [x0, setX0] = useState(1), [k, setK] = useState(0);
  const hs = [1, 0.5, 0.1, 0.01, 0.001], f = (x: number) => x * x, zoom = 2 ** k;
  return <>
    <Karte titel="Von der Sekante zur Tangente"><p className="text-sm">Schieb den Abstand h immer näher an null und beobachte, wie sich die lila Sekante auf die rote Tangente legt.</p><Ableitung /></Karte>
    <Karte titel="Derselbe Vorgang in Zahlen">
      <T>{"Für $f(x) = x^2$: Rechne die Sekantensteigung für immer kleinere $h$ aus."}</T>
      <Schieber name="Stelle x₀" wert={x0} setze={setX0} min={-3} max={3} step={0.5} />
      <div className="overflow-x-auto overflow-y-hidden py-1"><table className="text-sm tabular-nums"><tbody>
        <tr><th className="pr-3 text-left">h</th>{hs.map(h => <td key={h} className="border-l border-line px-3 py-1 text-center">{z(h, 3)}</td>)}<td className="border-l border-line px-3 font-bold">→ 0</td></tr>
        <tr className="border-t border-line"><th className="pr-3 text-left">Steigung</th>{hs.map(h => <td key={h} className="border-l border-line px-3 py-1 text-center">{z((f(x0 + h) - f(x0)) / h, 3)}</td>)}<td className="border-l border-line px-3 font-bold text-accent">{z(2 * x0)}</td></tr>
      </tbody></table></div>
      <T>{"$\\frac{(x_0+h)^2 - x_0^2}{h} = \\frac{2x_0h + h^2}{h} = 2x_0 + h$. Für $h \\to 0$ bleibt $f'(x_0) = 2x_0$."}</T>
    </Karte>
    <Merke><T>{"Die Ableitung $f'(x_0) = \\lim\\limits_{h \\to 0} \\frac{f(x_0+h)-f(x_0)}{h}$ ist die Änderungsrate in einem Augenblick: die Steigung der Tangente, beim Weg die Geschwindigkeit auf dem Tacho."}</T></Merke>
    <NurEA>
      <h3 className="font-bold">Unter der Lupe wird jede glatte Kurve gerade</h3>
      <p className="text-sm">Vergrößere den Graphen von x² um den Punkt (1 | 1). Der Unterschied zwischen Kurve und Tangente schrumpft schneller als der Ausschnitt. Deshalb ist die Tangente die beste lineare Näherung.</p>
      <Plot label="Parabel unter der Lupe" hoehe={280} x={[1 - 2 / zoom, 1 + 2 / zoom]} y={[1 - 2 / zoom, 1 + 2 / zoom]} kurven={[{ f: x => 2 * x - 1, farbe: FARBE.d, gestrichelt: true }, { f }]} punkte={[{ x: 1, y: 1 }]} />
      <Schieber name="Vergrößerung" wert={k} setze={setK} min={0} max={6} sagt={`${zoom}-fach`} />
      <p className="text-sm"><T>{`Am Rand des Ausschnitts liegen Kurve und Tangente noch $${z((1 / zoom) ** 2 * 4, 5).replace(",", "{,}")}$ auseinander: $f(1+h) \\approx f(1) + f'(1) \\cdot h$.`}</T></p>
    </NurEA>
  </>;
}

const PAARE = {
  welle: { name: "Berg und Tal", f: (x: number) => (x ** 3 - 9 * x) / 5, d: (x: number) => (3 * x * x - 9) / 5 },
  parabel: { name: "Parabel", f: (x: number) => 0.5 * x * x - 2, d: (x: number) => x },
  sinus: { name: "Sinus", f: (x: number) => 2 * Math.sin(x), d: (x: number) => 2 * Math.cos(x) },
  sattel: { name: "Sattel", f: (x: number) => x ** 3 / 6, d: (x: number) => (x * x) / 2 },
} as const;
type PaarId = keyof typeof PAARE;

export function GraphBlatt() {
  const [id, setId] = useState<PaarId>("welle"), [x, setX] = useState(-3), [weit, setWeit] = useState(-3), [tipp, setTipp] = useState<string | null>(null);
  const p = PAARE[id], m = p.d(x), art = Math.abs(m) < 0.12 ? "flach" : m > 0 ? "steigt" : "fällt", farbe = art === "flach" ? FARBE.gelb : m > 0 ? FARBE.dd : FARBE.d;
  const geh = (v: number) => { setX(v); setWeit(w => Math.max(w, v)); };
  return <>
    <Karte titel="Zeichne die Ableitung mit dem Finger">
      <p className="text-sm">Fahr oben auf dem Graphen von links nach rechts. Unten entsteht f′: Jeder Punkt dort ist die Steigung der Tangente oben. Überleg vorher: Wo wird f′ die Achse schneiden?</p>
      <Wahl label="Funktion" wert={id} setze={k => { setId(k); setX(-3); setWeit(-3); setTipp(null); }} von={(Object.keys(PAARE) as PaarId[]).map(k => [k, PAARE[k].name] as const)} />
      <Plot label="Graph von f mit Tangente" hoehe={250} x={[-3.5, 3.5]} y={[-3, 3]} yName="f(x)" kurven={[{ f: p.f }, { f: t => p.f(x) + m * (t - x), farbe, von: x - 1, bis: x + 1, breite: 4 }]} punkte={[{ x, y: p.f(x), farbe }]} zieh={v => geh(Math.max(-3, Math.min(3, v)))} />
      <Plot label="Graph der Ableitung" hoehe={250} x={[-3.5, 3.5]} y={[-3, 4.5]} yName="f′(x)" kurven={[{ f: p.d, farbe: FARBE.d, von: -3, bis: weit }]} punkte={[{ x, y: m, farbe }]} zieh={v => geh(Math.max(-3, Math.min(3, v)))} />
      <Schieber name="Stelle x" wert={x} setze={geh} min={-3} max={3} step={0.05} sagt={z(x)} />
      <p className="text-center font-bold" aria-live="polite" style={{ color: farbe }}>f {art === "flach" ? "ist hier waagerecht" : art}, f′({z(x)}) = {z(m)}</p>
    </Karte>
    <Karte titel="Und rückwärts?"><T>{"Du kennst nur $f'(x) = 2x$. Welche dieser Funktionen passt dazu?"}</T>
      <Wahl label="Antwort" wert={tipp ?? ""} setze={setTipp} von={[["a", "$x^2$"], ["b", "$x^2 + 3$"], ["c", "$x^2 - 1$"], ["d", "alle drei"]]} />
      {tipp && <p role="status" className={`text-sm font-bold ${tipp === "d" ? "text-ok" : "text-warn"}`}>{tipp === "d" ? "Genau. Ein nach oben oder unten verschobener Graph hat überall dieselbe Steigung. f′ verrät die Form, nicht die Höhe." : "Die passt, aber nicht nur die. Leite auch die anderen ab."}</p>}
    </Karte>
    <Merke>f steigt, wo f′ positiv ist, und fällt, wo f′ negativ ist. Wechselt f′ das Vorzeichen, hat f ein Extremum. Hat f′ ein Extremum, hat f einen Wendepunkt.</Merke>
  </>;
}
