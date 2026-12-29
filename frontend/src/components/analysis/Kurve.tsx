"use client";
/** Lektionen 6 und 7: Extrem- und Wendepunkte, Tangente, Extremwertaufgabe, Steckbrief. */
import { useState } from "react";
import { Tex } from "@/components/Tex";
import Plot, { FARBE, type Punkt } from "@/components/bausteine/oberstufe/Plot";
import { Karte, Merke, NurEA, Schieber, T, usePfad, Wahl, Zeile } from "@/components/bausteine/oberstufe/Lernpfad";
import { zt } from "@/lib/bausteine/oberstufe/aufgabe";
import { poly, polyAbl, polyTex } from "@/lib/bausteine/oberstufe/term";
import { z } from "@/lib/bausteine/zahlen";

export function KurveBlatt() {
  const { eA } = usePfad();
  const [a, setA] = useState(1), [c, setC] = useState(-3), [an, setAn] = useState<Record<string, boolean>>({ d: true, dd: false }), [x, setX] = useState(-1);
  const k = [a / 2, 0, c / 2, 1], d = polyAbl(k), dd = polyAbl(d), q = -c / (3 * a);
  const extrema: Punkt[] = q > 1e-9 ? [-Math.sqrt(q), Math.sqrt(q)].map(e => ({ x: e, y: poly(k, e), name: poly(dd, e) < 0 ? "H" : "T", farbe: FARBE.d })) : [];
  const wende: Punkt = { x: 0, y: 1, name: Math.abs(c) < 1e-9 ? "Sattel" : "W", farbe: FARBE.dd };
  const [s, setS] = useState(1), [spur, setSpur] = useState(false);
  return <>
    <Karte titel="Achterbahn bauen">
      <p className="text-sm">Verändere die Bahn und schalte f′ und f″ dazu. Was passiert mit f′ genau dort, wo f einen Gipfel hat? Stell den zweiten Regler auf 0: Was wird aus Gipfel und Tal?</p>
      <Zeile>{([["d", "f′ zeigen"], ["dd", "f″ zeigen"]] as const).map(([i, t]) => <label key={i} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!an[i]} onChange={e => setAn({ ...an, [i]: e.target.checked })} />{t}</label>)}</Zeile>
      <Plot label="Funktion mit Extrem- und Wendepunkten" x={[-3, 3]} y={[-5, 6]} kurven={[...(an.dd ? [{ f: (t: number) => poly(dd, t), farbe: FARBE.dd, gestrichelt: true, breite: 2 }] : []), ...(an.d ? [{ f: (t: number) => poly(d, t), farbe: FARBE.d, gestrichelt: true, breite: 2 }] : []), { f: t => poly(k, t), breite: 4 }]} punkte={[...extrema, wende, { x, y: poly(k, x), farbe: FARBE.gelb }]} zieh={v => setX(v)} />
      <Zeile><Schieber name="x³-Anteil" sagt={z(a / 2)} wert={a} setze={v => setA(v || 0.5)} min={-2} max={2} step={0.5} /><Schieber name="x-Anteil" sagt={z(c / 2)} wert={c} setze={setC} min={-6} max={6} step={0.5} /></Zeile>
      <Tex tex={`f(x) = ${polyTex(k)} \\qquad f'(x) = ${polyTex(d)} \\qquad f''(x) = ${polyTex(dd)}`} className="overflow-x-auto overflow-y-hidden py-1" />
      <p className="text-sm" aria-live="polite">Gelber Punkt bei x = {z(x)}: f′ = {z(poly(d, x))} ({Math.abs(poly(d, x)) < 0.15 ? "waagerecht" : poly(d, x) > 0 ? "steigt" : "fällt"}), f″ = {z(poly(dd, x))} ({Math.abs(poly(dd, x)) < 0.15 ? "Wechsel der Krümmung" : poly(dd, x) > 0 ? "Linkskurve" : "Rechtskurve"}).</p>
      <div className="overflow-x-auto overflow-y-hidden py-1"><table className="text-sm"><tbody>
        <tr><th className="pr-4 text-left">Extremstelle</th><td><T>{"notwendig: $f'(x) = 0$. Hinreichend: dazu $f''(x) \\neq 0$, bei $f'' < 0$ Hochpunkt, bei $f'' > 0$ Tiefpunkt."}</T></td></tr>
        <tr className="border-t border-line"><th className="pr-4 text-left">Wendestelle</th><td><T>{"notwendig: $f''(x) = 0$. Hinreichend: dazu $f'''(x) \\neq 0$. Ist auch $f'(x) = 0$, ist es ein Sattelpunkt."}</T></td></tr>
      </tbody></table></div>
    </Karte>
    <Merke>f″ ist die Krümmung. Stell dir vor, du fährst Rad auf dem Graphen: f″ positiv heißt Lenker nach links, f″ negativ nach rechts, im Wendepunkt ist er gerade.</Merke>
    <Karte titel="Ein Parameter verschiebt den Tiefpunkt">
      <T>{"$f_k(x) = x^2 - 2kx + 2$. Schieb $k$ und beobachte, wohin der Tiefpunkt wandert."}</T>
      <Plot label="Parabelschar mit Parameter k" hoehe={300} x={[-4, 4]} y={[-5, 6]} kurven={[...(spur || eA ? [-2, -1, 0, 1, 2].map(i => ({ f: (t: number) => t * t - 2 * i * t + 2, farbe: FARBE.grau, breite: 1 })) : []), ...(spur ? [{ f: (t: number) => 2 - t * t, farbe: FARBE.gelb, gestrichelt: true }] : []), { f: t => t * t - 2 * s * t + 2 }]} punkte={[{ x: s, y: 2 - s * s, name: `T(${z(s)} | ${z(2 - s * s)})`, farbe: FARBE.d }]} />
      <Schieber name="k" wert={s} setze={setS} min={-2.5} max={2.5} step={0.25} />
      <T>{"$f_k'(x) = 2x - 2k = 0$ liefert $x = k$ und $y = 2 - k^2$."}</T>
    </Karte>
    <NurEA><h3 className="font-bold">Ortskurve</h3><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={spur} onChange={e => setSpur(e.target.checked)} />Alle Tiefpunkte verbinden</label><T>{"Aus $x = k$ und $y = 2 - k^2$ wird $y = 2 - x^2$. Auf dieser Kurve liegen die Tiefpunkte der ganzen Schar."}</T></NurEA>
  </>;
}

type Teil = "tangente" | "schachtel" | "steckbrief";
export function AnwendenBlatt() {
  const [teil, setTeil] = useState<Teil>("schachtel");
  return <><Wahl label="Thema" wert={teil} setze={setTeil} von={[["schachtel", "📦 Extremwert: Schachtel"], ["tangente", "📏 Tangente"], ["steckbrief", "🔎 Steckbrief"]]} />
    {teil === "schachtel" ? <Schachtel /> : teil === "tangente" ? <TangenteTeil /> : <Steckbrief />}</>;
}

function Schachtel() {
  const L = 30, B = 20, [x, setX] = useState(1), [auf, setAuf] = useState(false), V = (t: number) => t * (L - 2 * t) * (B - 2 * t), xm = (50 - Math.sqrt(700)) / 6;
  const s = 9, w = L * s, h = B * s, e = x * s;
  // Schrägbild der fertigen Schachtel
  const l = (L - 2 * x) * 7, b = (B - 2 * x) * 3.2, ho = x * 7;
  return <>
    <Karte titel="Welche Schachtel fasst am meisten?">
      <p className="text-sm">Aus einem Karton von 30 cm mal 20 cm werden an den Ecken Quadrate herausgeschnitten, dann klappt man die Seiten hoch. Wie groß müssen die Quadrate sein?</p>
      <div className="grid items-center gap-4 lg:grid-cols-2">
        <div className="flex flex-wrap items-center justify-center gap-6">
          <svg viewBox={`-4 -4 ${w + 8} ${h + 8}`} className="w-56" role="img" aria-label={`Karton mit Eckquadraten von ${z(x)} cm`}>
            <rect width={w} height={h} fill="#c08a53" /><g fill="var(--surface)" stroke={FARBE.d} strokeDasharray="4 3">{[[0, 0], [w - e, 0], [0, h - e], [w - e, h - e]].map(([a, c]) => <rect key={`${a}-${c}`} x={a} y={c} width={e} height={e} />)}</g>
            <rect x={e} y={e} width={w - 2 * e} height={h - 2 * e} fill="none" stroke="#5b3a1a" strokeDasharray="6 4" /></svg>
          <svg viewBox="0 0 290 170" className="w-64" role="img" aria-label="gefaltete Schachtel"><g stroke="#5b3a1a" strokeLinejoin="round" transform={`translate(${(290 - l - b) / 2} ${150})`}>
            <path d={`M${b} ${-b * 0.7}h${l}v${-ho}h${-l}z`} fill="#a87443" /><path d={`M0 0l${b} ${-b * 0.7}v${-ho}l${-b} ${b * 0.7}z`} fill="#b57f4b" /><path d={`M${l} 0l${b} ${-b * 0.7}v${-ho}l${-b} ${b * 0.7}z`} fill="#b57f4b" fillOpacity={0.75} /><path d={`M0 0h${l}v${-ho}h${-l}z`} fill="#d19a62" fillOpacity={0.85} /></g></svg>
        </div>
        <Plot label="Volumen in Abhängigkeit von der Seitenlänge" hoehe={270} x={[0, 10]} y={[0, 1200]} xName="x in cm" yName="V in cm³" kurven={[{ f: V, breite: auf ? 3 : 1, gestrichelt: !auf }]} punkte={[{ x, y: V(x), name: `${z(V(x), 0)} cm³`, farbe: FARBE.gelb }, ...(auf ? [{ x: xm, y: V(xm), farbe: FARBE.d }] : [])]} zieh={v => setX(Math.round(v * 20) / 20)} />
      </div>
      <Schieber name="Seite x der Quadrate in cm" wert={x} setze={setX} min={0} max={10} step={0.05} sagt={`${z(x)} cm`} />
      <button type="button" className="btn-secondary self-start" onClick={() => setAuf(!auf)} aria-expanded={auf}>{auf ? "Rechnung verbergen" : "Jetzt genau rechnen"}</button>
      {auf && <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm"><li><T>{"Zielfunktion: $V(x) = x(30-2x)(20-2x) = 4x^3 - 100x^2 + 600x$ für $0 \\le x \\le 10$"}</T></li><li><T>{"$V'(x) = 12x^2 - 200x + 600 = 0$ liefert $x_1 \\approx 3{,}92$ und $x_2 \\approx 12{,}74$ (zu groß, nicht möglich)"}</T></li><li><T>{"$V''(3{,}92) < 0$, also Maximum. An den Rändern ist $V = 0$."}</T></li><li><T>{`Das größte Volumen ist etwa $${z(V(xm), 0)}$ cm³.`}</T></li></ol>}
    </Karte>
    <Merke>Extremwertaufgabe in vier Schritten: Was soll groß oder klein werden? Welche Nebenbedingung verbindet die Größen? Zielfunktion mit nur einer Variablen aufstellen. Ableitung null setzen und die Ränder prüfen.</Merke>
  </>;
}

function TangenteTeil() {
  const { eA } = usePfad(), [x0, setX0] = useState(1), [nor, setNor] = useState(false), f = (x: number) => 0.25 * x * x - 1, m = 0.5 * x0, y0 = f(x0), n = y0 - m * x0;
  return <Karte titel="Eine Gerade, die sich anschmiegt">
    <Plot label="Parabel mit Tangente" breite={560} hoehe={400} x={[-5, 5]} y={[-3, 4]} kurven={[{ f }, { f: x => m * x + n, farbe: FARBE.d }, ...(eA && nor && m ? [{ f: (x: number) => y0 - (x - x0) / m, farbe: FARBE.F, gestrichelt: true }] : [])]} punkte={[{ x: x0, y: y0, name: "B" }, { x: 0, y: n, farbe: FARBE.d, name: "n" }]} zieh={v => setX0(Math.round(v * 4) / 4)} />
    <Schieber name="Berührstelle x₀" wert={x0} setze={setX0} min={-4} max={4} step={0.25} />
    {eA && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={nor} onChange={e => setNor(e.target.checked)} />Normale zeigen (senkrecht zur Tangente)</label>}
    <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm"><li><T>{`$f(x) = \\tfrac14x^2 - 1$, Berührpunkt $(${zt(x0)}\\,|\\,${zt(y0, 3)})$`}</T></li><li><T>{`Steigung: $m = f'(${zt(x0)}) = ${zt(m, 3)}$`}</T></li><li><T>{`$n = f(x_0) - m \\cdot x_0 = ${zt(n, 3)}$, also $y = ${polyTex([m, n])}$`}</T></li>
      {eA && nor && <li><T>{m ? `Normale: $m_n = -\\frac{1}{m} = ${zt(-1 / m, 3)}$` : "Bei waagerechter Tangente ist die Normale senkrecht: $x = 0$. Sie hat keine Steigung."}</T></li>}</ol>
  </Karte>;
}

function Steckbrief() {
  const [xh, setXh] = useState(1), [yh, setYh] = useState(3), b = yh / (xh * xh); // f = −b x² + 2 b xh x … durch (0|0) mit Hochpunkt (xh|yh)
  const [grad, setGrad] = useState<"2" | "3">("3"), k = grad === "2" ? [-b, 2 * b * xh, 0] : [yh / xh ** 3, -3 * yh / xh ** 2, 3 * yh / xh, 0];
  return <><Karte titel="Aus Eigenschaften wird eine Funktion">
    <p className="text-sm">Der Graph soll durch den Ursprung gehen und in P eine waagerechte Tangente haben. Zieh P. Je mehr Eigenschaften, desto höher der Grad.</p>
    <Wahl label="Grad" wert={grad} setze={setGrad} von={[["2", "Grad 2: P ist Hochpunkt"], ["3", "Grad 3: P ist Sattelpunkt"]]} />
    <Plot label="Gesuchte Funktion" x={[-2, 5]} y={[-3, 6]} kurven={[{ f: x => poly(k, x) }]} punkte={[{ x: 0, y: 0, name: "O" }, { x: xh, y: yh, name: "P", farbe: FARBE.d }]} zieh={(x, y) => { setXh(Math.max(0.5, Math.round(x * 2) / 2)); setYh(Math.max(0.5, Math.round(y * 2) / 2)); }} />
    <div className="grid gap-3 text-sm md:grid-cols-2"><div><b>Eigenschaft → Gleichung</b><ul className="mt-1 flex list-disc flex-col gap-1 pl-5"><li><T>{"durch $(0\\,|\\,0)$: $f(0) = 0$"}</T></li><li><T>{`durch $P$: $f(${zt(xh)}) = ${zt(yh)}$`}</T></li><li><T>{`waagerecht in $P$: $f'(${zt(xh)}) = 0$`}</T></li>{grad === "3" && <li><T>{`Wendepunkt in $P$: $f''(${zt(xh)}) = 0$`}</T></li>}</ul></div>
      <div><b>Ansatz und Lösung</b><p className="mt-1"><Tex tex={grad === "2" ? "f(x) = ax^2 + bx + c" : "f(x) = ax^3 + bx^2 + cx + d"} /></p><p className="mt-1"><Tex tex={`f(x) = ${k.reduce((s, c, i) => { const g = k.length - 1 - i; return !c ? s : `${s}${s && c > 0 ? " + " : c < 0 ? " - " : ""}${zt(Math.abs(c), 3)}${g ? `x${g > 1 ? `^{${g}}` : ""}` : ""}`; }, "")}`} /></p></div></div>
  </Karte><Merke>Für n + 1 unbekannte Koeffizienten braucht man n + 1 Gleichungen. Am Ende immer prüfen, ob die Funktion die gesuchte Art hat. Die Gleichungen allein sagen nicht, ob es ein Hoch- oder ein Tiefpunkt ist.</Merke></>;
}
