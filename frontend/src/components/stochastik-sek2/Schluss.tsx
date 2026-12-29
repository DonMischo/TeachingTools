"use client";
/** Lektionen 6 bis 9 (eA): Prognose, Wurzeltrichter, Konfidenzintervall, Normalverteilung. */
import { useState } from "react";
import { Tex } from "@/components/Tex";
import Plot, { FARBE } from "@/components/bausteine/oberstufe/Plot";
import { Karte, Merke, Schieber, T, Wahl, Zeile } from "@/components/bausteine/oberstufe/Lernpfad";
import { zt } from "@/lib/bausteine/oberstufe/aufgabe";
import { dichte, konfidenz, mu, phi, pmf, prognose, SICHER, sigma, ziehe, zwischen } from "@/lib/stochastik-sek2/verteilung";
import { z } from "@/lib/bausteine/zahlen";
import { Saeulen } from "./Binomial";

type S = "90" | "95" | "99";
const SW = ({ wert, setze }: { wert: S; setze: (s: S) => void }) => <Wahl label="Sicherheit" wert={wert} setze={setze} von={SICHER.map(([p, c]) => [String(p) as S, `${p} % (${z(c)} σ)`] as const)} />;
const cVon = (s: S) => SICHER.find(x => String(x[0]) === s)![1];

export function PrognoseBlatt() {
  const [n, setN] = useState(100), [p, setP] = useState(0.4), [s, setS] = useState<S>("95"), [werte, setWerte] = useState<number[]>([]), c = cVon(s), m = mu(n, p), sg = sigma(n, p), lo = m - c * sg, hi = m + c * sg, drin = werte.filter(k => k >= lo && k <= hi).length, [a, b] = prognose(p, n, c);
  const neu = (f: () => void) => { f(); setWerte([]); };
  return <>
    <Karte titel="Vorhersagen, was der Zufall tun wird">
      <p className="text-sm">p ist bekannt. In welchem Bereich landet die nächste Versuchsreihe? Lass 100 Reihen laufen und zähl, wie viele im gelben Bereich landen.</p>
      <SW wert={s} setze={setS} />
      <Zeile><Schieber name="n" wert={n} setze={v => neu(() => setN(v))} min={20} max={400} step={10} /><Schieber name="p" wert={p} setze={v => neu(() => setP(v))} min={0.1} max={0.9} step={0.05} /><button type="button" className="btn-primary" onClick={() => setWerte(Array.from({ length: 100 }, () => ziehe(n, p)))}>100 Reihen laufen lassen</button></Zeile>
      <Saeulen label="Binomialverteilung mit Prognoseintervall" n={n} p={p} x={[Math.max(0, Math.floor(m - 4.5 * sg)), Math.min(n, Math.ceil(m + 4.5 * sg))]} farbe={k => (k >= lo && k <= hi ? FARBE.gelb : undefined)}>
        {ax => werte.map((k, i) => { const stapel = werte.slice(0, i).filter(x => x === k).length; return <circle key={i} cx={ax.sx(k)} cy={ax.sy(0) - 5 - stapel * 9} r={4} fill={k >= lo && k <= hi ? FARBE.dd : FARBE.d} style={{ stroke: "var(--surface)" }} />; })}
      </Saeulen>
      <p className="text-center"><T>{`$\\mu \\pm ${zt(c)}\\sigma$: von $${zt(lo)}$ bis $${zt(hi)}$ Treffer. Als relative Häufigkeit: $[${zt(a, 3)};\\,${zt(b, 3)}]$`}</T></p>
      <p className="text-center text-sm">Genau gerechnet hat dieser Bereich die Wahrscheinlichkeit {z(zwischen(n, p, Math.ceil(lo), Math.floor(hi)) * 100, 1)} %. {werte.length > 0 && <b>Von deinen 100 Reihen landeten {drin} darin.</b>}</p>
    </Karte>
    <Merke><T>{"σ-Regeln: In $\\mu \\pm 1\\sigma$ liegen etwa 68,3 %, in $\\mu \\pm 2\\sigma$ etwa 95,4 %, in $\\mu \\pm 3\\sigma$ etwa 99,7 %. Für runde Prozente: 90 % bei 1,64σ, 95 % bei 1,96σ, 99 % bei 2,58σ. Die Regeln sind Näherungen und brauchbar, wenn $\\sigma > 3$ ist."}</T></Merke>
  </>;
}

const reihe = (p: number) => { const w: number[] = []; let k = 0; for (let i = 1; i <= 1000; i++) { if (Math.random() < p) k++; w.push(k / i); } return w; };
export function TrichterBlatt() {
  const [p, setP] = useState(0.5), [n, setN] = useState(100), [reihen, setReihen] = useState<number[][]>([]), d = 1.96 * Math.sqrt((p * (1 - p)) / n), FARBEN = [FARBE.f, FARBE.F, FARBE.dd, FARBE.blau, FARBE.gelb];
  return <>
    <Karte titel="Der Zufall wird zahm, aber langsam">
      <p className="text-sm">Jede Linie zeigt, wie sich die relative Häufigkeit einer Versuchsreihe entwickelt. Der rote Trichter ist das 95-%-Prognoseintervall zu jedem n.</p>
      <Zeile><Schieber name="p" wert={p} setze={v => { setP(v); setReihen([]); }} min={0.1} max={0.9} step={0.05} /><Schieber name="Blick auf n" wert={n} setze={setN} min={10} max={1000} step={10} /><button type="button" className="btn-primary" onClick={() => setReihen(r => [...r.slice(-4), reihe(p)])}>Neue Versuchsreihe</button></Zeile>
      <Plot label="Wurzeltrichter mit Versuchsreihen" x={[0, 1000]} y={[Math.max(0, p - 0.35), Math.min(1, p + 0.35)]} xName="n" yName="h" kurven={[{ f: () => p, farbe: FARBE.grau, gestrichelt: true, breite: 2 }, { f: x => p + 1.96 * Math.sqrt((p * (1 - p)) / Math.max(x, 1)), farbe: FARBE.d, von: 2 }, { f: x => p - 1.96 * Math.sqrt((p * (1 - p)) / Math.max(x, 1)), farbe: FARBE.d, von: 2 }]} zieh={v => setN(Math.max(10, Math.round(v / 10) * 10))}>
        {ax => <>{reihen.map((r, i) => <polyline key={i} points={r.map((h, j) => `${ax.sx(j + 1).toFixed(1)},${ax.sy(h).toFixed(1)}`).join(" ")} fill="none" stroke={FARBEN[i % 5]} strokeWidth={2} strokeOpacity={0.85} />)}<line x1={ax.sx(n)} x2={ax.sx(n)} y1={ax.sy(p - d)} y2={ax.sy(p + d)} stroke={FARBE.gelb} strokeWidth={6} strokeLinecap="round" /></>}
      </Plot>
      <p className="text-center font-bold" aria-live="polite">Bei n = {n}: höchstens {z(d * 100, 1)} Prozentpunkte Abweichung nach oben oder unten. Bei n = {n * 4} noch {z((d * 100) / 2, 1)}.</p>
    </Karte>
    <Merke><T>{"Das $\\frac{1}{\\sqrt n}$-Gesetz: Wer doppelt so genau sein will, braucht viermal so viele Versuche. Für zehnfache Genauigkeit sind es hundertmal so viele. Deshalb schwanken kleine Stichproben so stark, dass man ihnen wenig glauben darf."}</T></Merke>
  </>;
}

export function KonfidenzBlatt() {
  const [n, setN] = useState(100), [h, setH] = useState(0.4), [s, setS] = useState<S>("95"), c = cVon(s), [a, b] = konfidenz(h, n, c), g = (p: number) => c * Math.sqrt((p * (1 - p)) / n), nh = c * Math.sqrt((h * (1 - h)) / n);
  const [wahr] = useState(0.35), [proben, setProben] = useState<number[]>([]), [breite, setBreite] = useState(0.06), um = Math.ceil((c / breite) ** 2 - 1e-9);
  return <>
    <Karte titel="Rückwärts schließen: Welche p passen zu meiner Stichprobe?">
      <p className="text-sm">Jetzt ist p unbekannt. Waagerecht stehen alle denkbaren p, senkrecht die Häufigkeit h in der Stichprobe. Zu jedem p zeigt die Ellipse, welche h zu erwarten sind. Zieh die waagerechte Linie auf dein h: Alle p zwischen den Schnittpunkten sind mit der Stichprobe verträglich.</p>
      <SW wert={s} setze={setS} />
      <div className="mx-auto w-full max-w-2xl"><Plot label="Konfidenzellipse" breite={520} hoehe={460} max="70vh" x={[0, 1]} y={[0, 1]} xName="p" yName="h" kurven={[{ f: p => p, farbe: FARBE.grau, gestrichelt: true, breite: 1.5 }]} flaechen={[{ f: p => p + g(p), g: p => p - g(p), a: 0, b: 1, farbe: FARBE.F }]} punkte={[{ x: a, y: h, name: z(a, 3) }, { x: b, y: h, name: z(b, 3) }]} zieh={(_x, y) => setH(Math.max(0.02, Math.min(0.98, Math.round(y * 100) / 100)))}>
        {ax => <><line x1={ax.sx(0)} x2={ax.sx(1)} y1={ax.sy(h)} y2={ax.sy(h)} stroke={FARBE.f} strokeWidth={2} /><line x1={ax.sx(a)} x2={ax.sx(b)} y1={ax.sy(h)} y2={ax.sy(h)} stroke={FARBE.gelb} strokeWidth={6} /><path d={`M${ax.sx(a)} ${ax.sy(h)}V${ax.sy(0)}M${ax.sx(b)} ${ax.sy(h)}V${ax.sy(0)}`} stroke={FARBE.gelb} strokeDasharray="5 5" strokeWidth={2} /><line x1={ax.sx(a)} x2={ax.sx(b)} y1={ax.sy(0)} y2={ax.sy(0)} stroke={FARBE.gelb} strokeWidth={7} /></>}
      </Plot></div>
      <Zeile><Schieber name="Stichprobenumfang n" wert={n} setze={setN} min={20} max={1000} step={10} /><Schieber name="Häufigkeit h" wert={h} setze={setH} min={0.02} max={0.98} step={0.01} /></Zeile>
      <p className="text-center text-lg font-bold"><T>{`Konfidenzintervall: $[${zt(a, 3)};\\,${zt(b, 3)}]$`}</T></p>
      <p className="text-center text-sm"><T>{`Die Grenzen lösen $|h - p| = ${zt(c)} \\cdot \\sqrt{\\frac{p(1-p)}{n}}$. Die schnelle Näherung $h \\pm ${zt(c)}\\sqrt{\\frac{h(1-h)}{n}}$ ergibt $[${zt(h - nh, 3)};\\,${zt(h + nh, 3)}]$.`}</T></p>
    </Karte>
    <Karte titel="Was heißt »95 % sicher«?">
      <p className="text-sm">Hier ist p in Wahrheit {z(wahr)}. Zwanzig Teams ziehen je eine Stichprobe mit n = {n} und rechnen ihr Intervall aus. Wie viele verfehlen p?</p>
      <button type="button" className="btn-primary self-start" onClick={() => setProben(Array.from({ length: 20 }, () => ziehe(n, wahr) / n))}>20 Teams losschicken</button>
      {proben.length > 0 && <><Plot label="Zwanzig Konfidenzintervalle" hoehe={300} x={[0, 0.8]} y={[0, 21]} xName="p" yName="Team">{ax => <><line x1={ax.sx(wahr)} x2={ax.sx(wahr)} y1={0} y2={ax.sy(0)} stroke={FARBE.f} strokeWidth={3} />{proben.map((x, i) => { const [u, o] = konfidenz(x, n, c), ok = u <= wahr && o >= wahr; return <g key={i} stroke={ok ? FARBE.dd : FARBE.d} fill={ok ? FARBE.dd : FARBE.d}><line x1={ax.sx(u)} x2={ax.sx(o)} y1={ax.sy(i + 1)} y2={ax.sy(i + 1)} strokeWidth={4} strokeLinecap="round" /><circle cx={ax.sx(x)} cy={ax.sy(i + 1)} r={4} /></g>; })}</>}</Plot>
        <p className="text-sm font-bold" role="status">{proben.filter(x => { const [u, o] = konfidenz(x, n, c); return u > wahr || o < wahr; }).length} von 20 verfehlen den wahren Wert. Auf lange Sicht sind es etwa {100 - Number(s)} von 100.</p></>}
    </Karte>
    <Merke>Die Sicherheit gehört zum Verfahren, nicht zu einem einzelnen Intervall: Von vielen so berechneten 95-%-Intervallen überdecken etwa 95 % den wahren Wert. Ob gerade deines dabei ist, weißt du nicht.</Merke>
    <Karte titel="Wie viele muss ich fragen?">
      <Schieber name="Das Intervall soll höchstens so breit sein" wert={breite} setze={setBreite} min={0.02} max={0.2} step={0.01} sagt={`${z(breite * 100, 0)} Prozentpunkte`} />
      <T>{`Ungünstigster Fall $p = 0{,}5$: Breite $\\approx 2 \\cdot ${zt(c)} \\cdot \\sqrt{\\frac{0{,}25}{n}} = \\frac{${zt(c)}}{\\sqrt n}$. Also $n \\ge \\left(\\frac{${zt(c)}}{${zt(breite)}}\\right)^2$, das sind mindestens ${um} Personen.`}</T>
    </Karte>
  </>;
}

export function NormalBlatt() {
  const [n, setN] = useState(20), [m, setM] = useState(172), [s, setS] = useState(8), [a, setA] = useState(164), [b, setB] = useState(180), bm = n * 0.4, bs = sigma(n, 0.4), lo = Math.min(a, b), hi = Math.max(a, b), P = phi(hi, m, s) - phi(lo, m, s);
  return <>
    <Karte titel="Aus Säulen wird eine Glocke">
      <p className="text-sm">Vergrößere n. Die Säulen der Binomialverteilung (p = 0,4) schmiegen sich immer enger an die rote Kurve.</p>
      <Schieber name="n" wert={n} setze={setN} min={5} max={200} step={5} />
      <Plot label="Binomialverteilung und Glockenkurve" hoehe={300} x={[bm - 4.2 * bs, bm + 4.2 * bs]} y={[0, dichte(0, 0, bs) * 1.2]} xName="k" yName="" kurven={[{ f: x => dichte(x, bm, bs), farbe: FARBE.d }]}>
        {ax => { const w = ax.sx(1) - ax.sx(0); return Array.from({ length: n + 1 }, (_, k) => { const y = ax.sy(pmf(n, 0.4, k)); return <rect key={k} x={ax.sx(k) - w / 2} y={y} width={w} height={Math.max(0, ax.sy(0) - y)} fill={FARBE.f} fillOpacity={0.35} style={{ stroke: "var(--surface)" }} strokeWidth={Math.min(1, w / 8)} />; }); }}
      </Plot>
    </Karte>
    <Karte titel="Wahrscheinlichkeit ist Fläche">
      <p className="text-sm">Bei Körpergrößen oder Gewichten gibt es zu jedem Wert Zwischenwerte. Darum rechnet man mit einer Dichte: Nicht die Höhe, sondern die Fläche unter der Kurve ist die Wahrscheinlichkeit.</p>
      <Plot label="Normalverteilung mit markierter Fläche" hoehe={300} x={[140, 204]} y={[0, 0.11]} xName="cm" yName="φ(x)" kurven={[{ f: x => dichte(x, m, s), farbe: FARBE.d }]} flaechen={[{ f: x => dichte(x, m, s), a: lo, b: hi, farbe: FARBE.gelb }]} punkte={[{ x: m, y: dichte(m, m, s), name: "μ", farbe: FARBE.d }]} />
      <Zeile><Schieber name="Erwartungswert μ" wert={m} setze={setM} min={160} max={184} /><Schieber name="Standardabweichung σ" wert={s} setze={setS} min={4} max={14} /></Zeile>
      <Zeile><Schieber name="von a" wert={a} setze={setA} min={140} max={204} /><Schieber name="bis b" wert={b} setze={setB} min={140} max={204} /></Zeile>
      <p className="text-center text-lg font-bold" aria-live="polite"><T>{`$P(${lo} \\le X \\le ${hi}) = \\int_{${lo}}^{${hi}} \\varphi(x)\\,dx \\approx ${zt(P, 4)}$`}</T></p>
      <p className="text-center text-sm">Links von {lo}: {z(phi(lo, m, s) * 100, 1)} %, rechts von {hi}: {z((1 - phi(hi, m, s)) * 100, 1)} %.</p>
    </Karte>
    <Merke><T>{"$\\varphi(x) = \\frac{1}{\\sigma\\sqrt{2\\pi}}\\, e^{-\\frac12\\left(\\frac{x-\\mu}{\\sigma}\\right)^2}$. Der Gipfel liegt bei μ, die Wendepunkte bei $\\mu \\pm \\sigma$. Die ganze Fläche ist 1. Ein einzelner Wert hat die Wahrscheinlichkeit 0, denn eine Linie hat keine Fläche."}</T></Merke>
    <Karte titel="Zusammenhang"><Tex tex="\text{Verteilungsfunktion } \Phi(x) = \int_{-\infty}^{x} \varphi(t)\,dt \quad\Rightarrow\quad \Phi'(x) = \varphi(x)" className="overflow-x-auto overflow-y-hidden py-1" /><p className="text-sm">Das ist der Hauptsatz aus der Analysis. Für φ gibt es keine Stammfunktion aus den bekannten Funktionen, deshalb rechnet hier der Taschenrechner.</p></Karte>
  </>;
}
