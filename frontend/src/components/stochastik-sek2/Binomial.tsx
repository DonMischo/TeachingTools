"use client";
/** Lektionen 1 bis 5: Bernoulli-Kette, Binomialkoeffizient, Formel, Verteilung, Kenngrößen. */
import { useMemo, useState, type ReactNode } from "react";
import { Tex } from "@/components/Tex";
import Plot, { FARBE, type Achsen } from "@/components/bausteine/oberstufe/Plot";
import { Karte, Merke, Schieber, T, Wahl, Zeile } from "@/components/bausteine/oberstufe/Lernpfad";
import { zt } from "@/lib/bausteine/oberstufe/aufgabe";
import { binom, mu, pmf, sigma, zwischen } from "@/lib/stochastik-sek2/verteilung";
import { z } from "@/lib/bausteine/zahlen";

/** Säulendiagramm von B(n; p). `farbe` sagt je Säule, ob und wie sie hervorgehoben wird. */
export function Saeulen({ n, p, farbe, x, children, klick, label }: { n: number; p: number; farbe?: (k: number) => string | undefined; x?: [number, number]; children?: (ax: Achsen) => ReactNode; klick?: (k: number) => void; label: string }) {
  const [a, b] = x ?? [0, n], hoch = Math.max(...Array.from({ length: Math.floor(b) - Math.ceil(a) + 1 }, (_, i) => pmf(n, p, Math.ceil(a) + i)));
  return <Plot label={label} x={[a - 0.7, b + 0.7]} y={[0, hoch * 1.15]} xName="k" yName="P(X = k)" zieh={klick && (v => klick(Math.max(0, Math.min(n, Math.round(v)))))}>
    {ax => { const w = Math.max(1, (ax.sx(1) - ax.sx(0)) * 0.84), y0 = ax.sy(0); return <>
      {Array.from({ length: Math.floor(b) - Math.ceil(a) + 1 }, (_, i) => { const k = Math.ceil(a) + i, y = ax.sy(pmf(n, p, k)); return <rect key={k} x={ax.sx(k) - w / 2} y={y} width={w} height={Math.max(0, y0 - y)} rx={Math.min(3, w / 4)} fill={farbe?.(k) ?? FARBE.f} fillOpacity={farbe && !farbe(k) ? 0.28 : 0.85} />; })}
      {children?.(ax)}</>; }}
  </Plot>;
}

export function BernoulliBlatt() {
  const [n, setN] = useState(12), [p, setP] = useState(0.6), [kette, setKette] = useState<boolean[]>([]), [serien, setSerien] = useState<number[]>([]);
  const [zieh, setZieh] = useState<("r" | "b")[]>([]), [zurueck, setZurueck] = useState(false), rot = zurueck ? 4 : 4 - zieh.filter(x => x === "r").length, alle = zurueck ? 10 : 10 - zieh.length;
  const wirf = () => { const k = Array.from({ length: n }, () => Math.random() < p); setKette(k); setSerien(s => [...s.slice(-59), k.filter(Boolean).length]); };
  return <>
    <Karte titel="Eine Serie Freiwürfe">
      <p className="text-sm">Treffer oder Niete, sonst nichts, und jeder Wurf hat dieselbe Chance. Wirf mehrere Serien: Wie oft bekommst du genau so viele Treffer wie erwartet?</p>
      <Zeile><Schieber name="Würfe n" wert={n} setze={v => { setN(v); setKette([]); setSerien([]); }} min={5} max={20} /><Schieber name="Trefferwahrscheinlichkeit p" wert={p} setze={v => { setP(v); setKette([]); setSerien([]); }} min={0.1} max={0.9} step={0.05} /><button type="button" className="btn-primary" onClick={wirf}>🏀 Serie werfen</button></Zeile>
      <div className="flex min-h-12 flex-wrap items-center gap-1.5" aria-live="polite">{kette.length ? <>{kette.map((t, i) => <span key={`${serien.length}-${i}`} className={`flex size-9 items-center justify-center rounded-full border-2 text-lg font-black ${t ? "border-ok bg-ok/15 text-ok" : "border-line text-muted"}`} aria-label={t ? "Treffer" : "Niete"}>{t ? "●" : "×"}</span>)}<b className="ml-2">{serien[serien.length - 1]} Treffer</b></> : <span className="text-sm text-muted">Noch nichts geworfen.</span>}</div>
      {serien.length > 1 && <div className="flex h-28 items-end gap-0.5" role="img" aria-label="Treffer je Serie">{Array.from({ length: n + 1 }, (_, k) => { const h = serien.filter(s => s === k).length; return <div key={k} className="flex flex-1 flex-col items-center justify-end gap-1 text-xs text-muted"><span className="w-full rounded-t bg-accent" style={{ height: `${(h / Math.max(...Array.from({ length: n + 1 }, (_, j) => serien.filter(s => s === j).length))) * 80}px` }} />{k}</div>; })}</div>}
      <p className="text-sm">Erwartet werden im Mittel {z(n * p)} Treffer. {serien.length > 0 && <>In {serien.length} {serien.length === 1 ? "Serie" : "Serien"} waren es im Mittel {z(serien.reduce((a, b) => a + b, 0) / serien.length)}.</>}</p>
    </Karte>
    <Karte titel="Wo das Modell aufhört">
      <p className="text-sm">In der Urne liegen 4 rote und 6 blaue Kugeln. Zieh ein paar und beobachte die Wahrscheinlichkeit für »rot«.</p>
      <Zeile><Wahl label="Ziehen" wert={zurueck ? "mit" : "ohne"} setze={k => { setZurueck(k === "mit"); setZieh([]); }} von={[["ohne", "ohne Zurücklegen"], ["mit", "mit Zurücklegen"]]} /><button type="button" className="btn-secondary" disabled={alle === 0 || zieh.length >= 10} onClick={() => setZieh([...zieh, Math.random() < rot / alle ? "r" : "b"])}>Kugel ziehen</button><button type="button" className="btn-secondary" onClick={() => setZieh([])}>Von vorn</button></Zeile>
      <div className="flex min-h-8 flex-wrap gap-1.5">{zieh.map((c, i) => <span key={i} className="size-7 rounded-full border border-line" style={{ background: c === "r" ? FARBE.d : FARBE.f }} aria-label={c === "r" ? "rot" : "blau"} />)}</div>
      {alle > 0 && <p className="font-bold" aria-live="polite"><T>{`Nächster Zug: $P(\\text{rot}) = \\frac{${rot}}{${alle}} \\approx ${zt(rot / alle)}$`}</T></p>}
      <p className="text-sm">{zurueck ? "Immer gleich: Das ist eine Bernoulli-Kette." : "Sie ändert sich mit jedem Zug: keine Bernoulli-Kette. Bei einer riesigen Lieferung statt 10 Kugeln wäre der Unterschied so klein, dass man trotzdem so rechnen darf."}</p>
    </Karte>
    <Merke>Eine Bernoulli-Kette hat eine feste Zahl n von Versuchen, nur zwei Ausgänge (Treffer und Niete), und die Trefferwahrscheinlichkeit p ist jedes Mal dieselbe, unabhängig davon, was vorher war.</Merke>
  </>;
}

export function WegeBlatt() {
  const [n, setN] = useState(5), [k, setK] = useState(2), kk = Math.min(k, n), [weg, setWeg] = useState<number[]>([]), H = 44, B = 52, X = (i: number, j: number) => 300 + (2 * j - i) * (B / 2), Y = (i: number) => 26 + i * H;
  const los = () => { let r = n - kk, t = kk; const w: number[] = []; while (r + t) { if (Math.random() < t / (r + t)) { w.push(1); t--; } else { w.push(0); r--; } } setWeg(w); };
  let j = 0; const pfad = weg.length === n && weg.reduce((a, b) => a + b, 0) === kk ? `M${X(0, 0)} ${Y(0)}${weg.map((s, i) => `L${X(i + 1, (j += s))} ${Y(i + 1)}`).join("")}` : "";
  return <>
    <Karte titel="Wie viele Wege führen dorthin?">
      <p className="text-sm">Jeder Schritt nach rechts unten ist ein Treffer, nach links unten eine Niete. In jedem Kreis steht, auf wie vielen Wegen man ihn erreicht. Klick unten auf ein Feld und lass dir Wege zeigen.</p>
      <svg viewBox={`0 0 600 ${Y(n) + 30}`} className="mx-auto w-full max-w-2xl" role="img" aria-label="Pascalsches Dreieck als Nagelbrett">
        <g style={{ stroke: "var(--border)" }} strokeWidth={2}>{Array.from({ length: n }, (_, i) => Array.from({ length: i + 1 }, (_, q) => <g key={`${i}-${q}`}><line x1={X(i, q)} y1={Y(i)} x2={X(i + 1, q)} y2={Y(i + 1)} /><line x1={X(i, q)} y1={Y(i)} x2={X(i + 1, q + 1)} y2={Y(i + 1)} /></g>))}</g>
        {pfad && <path d={pfad} fill="none" stroke={FARBE.gelb} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />}
        {Array.from({ length: n + 1 }, (_, i) => Array.from({ length: i + 1 }, (_, q) => { const an = i === n && q === kk; return <g key={`${i}-${q}`} onClick={i === n ? () => { setK(q); setWeg([]); } : undefined} style={{ cursor: i === n ? "pointer" : undefined }}><circle cx={X(i, q)} cy={Y(i)} r={17} fill={an ? FARBE.F : "var(--surface)"} style={{ stroke: i === n ? FARBE.F : "var(--border)" }} strokeWidth={2} /><text x={X(i, q)} y={Y(i) + 5} textAnchor="middle" fontSize={binom(i, q) > 99 ? 12 : 14} fontWeight={700} fill={an ? "#fff" : undefined} style={an ? undefined : { fill: "var(--text)" }}>{binom(i, q)}</text></g>; }))}
      </svg>
      <Zeile><Schieber name="Versuche n" wert={n} setze={v => { setN(v); setWeg([]); }} min={2} max={9} /><Schieber name="Treffer k" wert={kk} setze={v => { setK(v); setWeg([]); }} min={0} max={n} /><button type="button" className="btn-primary" onClick={los}>Einen Weg zeigen</button></Zeile>
      <p className="text-center text-lg"><Tex tex={`\\binom{${n}}{${kk}} = \\frac{${n}!}{${kk}! \\cdot ${n - kk}!} = ${binom(n, kk)}`} /></p>
      {pfad && <p className="text-center text-sm">Dieser Weg: {weg.map(s => (s ? "Treffer" : "Niete")).join(", ")}.</p>}
    </Karte>
    <Merke><T>{"$\\binom{n}{k}$ (»n über k« oder »k aus n«) zählt, auf wie viele Arten man k Plätze aus n auswählen kann. Jede Zahl ist die Summe der beiden darüber, denn man kommt von links oder von rechts. $\\binom{n}{k} = \\binom{n}{n-k}$: Treffer aussuchen ist dasselbe wie Nieten aussuchen."}</T></Merke>
  </>;
}

export function FormelBlatt() {
  const [n, setN] = useState(6), [p, setP] = useState(0.3), [k, setK] = useState(2), kk = Math.min(k, n), [q, setQ] = useState(0.1), [ziel, setZiel] = useState(0.95), noetig = Math.ceil(Math.log(1 - ziel) / Math.log(1 - q) - 1e-9);
  return <>
    <Karte titel="Drei Zutaten">
      <p className="text-sm">Wie wahrscheinlich sind genau k Treffer? Jeder passende Weg ist gleich wahrscheinlich. Also: ein Weg mal Anzahl der Wege.</p>
      <Zeile><Schieber name="n" wert={n} setze={setN} min={2} max={12} /><Schieber name="p" wert={p} setze={setP} min={0.05} max={0.95} step={0.05} /><Schieber name="k" wert={kk} setze={setK} min={0} max={n} /></Zeile>
      <div className="grid items-stretch gap-2 text-center sm:grid-cols-[1fr_auto_1fr_auto_1fr]">
        {([[`\\binom{${n}}{${kk}} = ${binom(n, kk)}`, "Wege", FARBE.F], [`${zt(p)}^{${kk}} \\approx ${zt(p ** kk, 5)}`, `${kk} Treffer`, FARBE.dd], [`${zt(1 - p)}^{${n - kk}} \\approx ${zt((1 - p) ** (n - kk), 5)}`, `${n - kk} Nieten`, FARBE.d]] as const).flatMap(([t, s, f], i) => [...(i ? [<span key={`m${i}`} className="hidden self-center text-2xl font-black sm:block">·</span>] : []), <div key={s + i} className="rounded-xl border border-line bg-page p-3" style={{ borderTop: `5px solid ${f}` }}><Tex tex={t} /><p className="mt-1 text-xs text-muted">{s}</p></div>])}
      </div>
      <p className="text-center text-lg font-bold"><T>{`$P(X = ${kk}) \\approx ${zt(pmf(n, p, kk), 4)}$`}</T></p>
      <Saeulen label="Wahrscheinlichkeit je Trefferzahl" n={n} p={p} farbe={i => (i === kk ? FARBE.gelb : undefined)} klick={setK} />
    </Karte>
    <Merke><T>{"Formel von Bernoulli: $P(X = k) = \\binom{n}{k} \\cdot p^k \\cdot (1-p)^{n-k}$"}</T></Merke>
    <Karte titel="Wie oft muss ich mindestens, damit mindestens einmal …">
      <p className="text-sm">Ein Los gewinnt mit der Wahrscheinlichkeit p. Wie viele Lose braucht man, um ziemlich sicher mindestens einmal zu gewinnen?</p>
      <Zeile><Schieber name="Gewinnwahrscheinlichkeit p" wert={q} setze={setQ} min={0.05} max={0.5} step={0.05} /><Schieber name="gewünschte Sicherheit" wert={ziel} setze={setZiel} min={0.8} max={0.99} step={0.01} sagt={`${z(ziel * 100, 0)} %`} /></Zeile>
      <Plot label="Wahrscheinlichkeit für mindestens einen Gewinn" hoehe={260} x={[0, 60]} y={[0, 1.05]} xName="Lose" yName="P(X ≥ 1)" kurven={[{ f: () => ziel, farbe: FARBE.d, gestrichelt: true, breite: 2 }]} punkte={[{ x: noetig, y: 1 - (1 - q) ** noetig, name: `n = ${noetig}` }]}>{ax => Array.from({ length: 61 }, (_, i) => <circle key={i} cx={ax.sx(i)} cy={ax.sy(1 - (1 - q) ** i)} r={3} fill={i >= noetig ? FARBE.dd : FARBE.grau} />)}</Plot>
      <T>{`$1 - ${zt(1 - q)}^n \\ge ${zt(ziel)}$ führt auf $n \\ge \\frac{\\ln(${zt(1 - ziel)})}{\\ln(${zt(1 - q)})} \\approx ${zt(Math.log(1 - ziel) / Math.log(1 - q))}$, also $n = ${noetig}$.`}</T>
    </Karte>
  </>;
}

const ARTEN = { gleich: "$X = k$", hoechstens: "$X \\le k$", mindestens: "$X \\ge k$", zwischen: "$a \\le X \\le b$" } as const;
type Art = keyof typeof ARTEN;
export function VerteilungBlatt() {
  const [n, setN] = useState(20), [p, setP] = useState(0.4), [art, setArt] = useState<Art>("hoechstens"), [k, setK] = useState(6), [b, setB] = useState(10), kk = Math.min(k, n), bb = Math.min(b, n);
  const [von, bis] = art === "gleich" ? [kk, kk] : art === "hoechstens" ? [0, kk] : art === "mindestens" ? [kk, n] : [Math.min(kk, bb), Math.max(kk, bb)], P = zwischen(n, p, von, bis);
  return <>
    <Karte titel="Alle Trefferzahlen auf einmal">
      <p className="text-sm">Jede Säule ist eine Wahrscheinlichkeit, zusammen sind sie 1. Klick auf eine Säule. Verändere n und p: Wohin wandert der Berg, wann wird er breiter?</p>
      <Zeile><Schieber name="n" wert={n} setze={setN} min={5} max={60} /><Schieber name="p" wert={p} setze={setP} min={0.05} max={0.95} step={0.05} /></Zeile>
      <Wahl label="Bereich" wert={art} setze={setArt} von={(Object.keys(ARTEN) as Art[]).map(a => [a, ARTEN[a]] as const)} />
      <Saeulen label="Binomialverteilung" n={n} p={p} farbe={i => (i >= von && i <= bis ? FARBE.gelb : undefined)} klick={setK} />
      <Zeile><Schieber name={art === "zwischen" ? "a" : "k"} wert={kk} setze={setK} min={0} max={n} />{art === "zwischen" && <Schieber name="b" wert={bb} setze={setB} min={0} max={n} />}</Zeile>
      <p className="text-center text-lg font-bold" aria-live="polite"><T>{`$P(${art === "gleich" ? `X = ${kk}` : art === "hoechstens" ? `X \\le ${kk}` : art === "mindestens" ? `X \\ge ${kk}` : `${von} \\le X \\le ${bis}`}) \\approx ${zt(P, 4)}$`}</T></p>
      {art === "mindestens" && kk > 0 && <p className="text-center text-sm"><T>{`$= 1 - P(X \\le ${kk - 1}) \\approx 1 - ${zt(1 - P, 4)}$`}</T></p>}
      {art === "zwischen" && von > 0 && <p className="text-center text-sm"><T>{`$= P(X \\le ${bis}) - P(X \\le ${von - 1}) \\approx ${zt(zwischen(n, p, 0, bis), 4)} - ${zt(zwischen(n, p, 0, von - 1), 4)}$`}</T></p>}
    </Karte>
    <Merke>Taschenrechner summieren nur von unten. Darum: »mindestens k« ist 1 minus »höchstens k − 1«, und »von a bis b« ist »höchstens b« minus »höchstens a − 1«. Achte auf die Eins.</Merke>
  </>;
}

export function KennBlatt() {
  const [n, setN] = useState(50), [p, setP] = useState(0.5), [c, setC] = useState(1), m = mu(n, p), s = sigma(n, p), a = Math.ceil(m - c * s - 1e-9), b = Math.floor(m + c * s + 1e-9), P = zwischen(n, p, a, b);
  const sicht = useMemo<[number, number]>(() => [Math.max(0, Math.floor(m - 5 * s)), Math.min(n, Math.ceil(m + 5 * s))], [m, s, n]);
  return <>
    <Karte titel="Wo ist die Mitte, wie breit ist der Berg?">
      <p className="text-sm">Vervierfache n von 50 auf 200. Wird auch σ viermal so groß? Und bei welchem p ist die Streuung am größten?</p>
      <Zeile><Schieber name="n" wert={n} setze={setN} min={10} max={400} step={10} /><Schieber name="p" wert={p} setze={setP} min={0.05} max={0.95} step={0.05} /><Schieber name="Umgebung in σ" wert={c} setze={setC} min={0.5} max={3} step={0.5} /></Zeile>
      <Saeulen label="Binomialverteilung mit Erwartungswert und Sigma-Umgebung" n={n} p={p} x={sicht} farbe={i => (i >= a && i <= b ? FARBE.f : undefined)}>
        {ax => <><line x1={ax.sx(m)} x2={ax.sx(m)} y1={0} y2={ax.sy(0)} stroke={FARBE.d} strokeWidth={3} /><path d={`M${ax.sx(m - c * s)} ${ax.sy(0) - 8}H${ax.sx(m + c * s)}m-8 -5l8 5l-8 5M${ax.sx(m - c * s) + 8} ${ax.sy(0) - 13}l-8 5l8 5`} fill="none" stroke={FARBE.gelb} strokeWidth={3} /></>}
      </Saeulen>
      <div className="grid gap-2 text-center sm:grid-cols-3"><p><T>{`$\\mu = n \\cdot p = ${zt(m)}$`}</T></p><p><T>{`$\\sigma = \\sqrt{n p (1-p)} \\approx ${zt(s)}$`}</T></p><p className="font-bold">{z(P * 100, 1)} % liegen von {a} bis {b}</p></div>
    </Karte>
    <Merke><T>{"$\\mu = n \\cdot p$ sagt, wo der Berg steht. $\\sigma = \\sqrt{n \\cdot p \\cdot (1-p)}$ sagt, wie breit er ist. σ wächst nur mit der Wurzel aus n: viermal so viele Versuche, doppelte Streuung. Im Verhältnis zu n wird der Berg also schmaler."}</T></Merke>
  </>;
}
