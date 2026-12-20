"use client";
/**
 * Bedienelemente aus der Beschreibung eines Parameters (`ParamSpec`): Zahl, Farbe, Auswahl, Schalter, Text.
 * Jede Zahl kann eine Leiter hinaufsteigen: Regler → Welle → Formel → gezeichnete Kurve.
 * Eingaben gehen als `setze(key, wert)` nach oben; das Zusammenfassen vieler Ziehschritte zu einem
 * Rückgängig-Schritt macht die Sim (Gruppe je Parameter).
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { curveToFormula, describeAnim, evalAnim, isAnim, waveToFormula } from "@/lib/wondervfx/core/anim";
import type { ParamSpec } from "@/lib/wondervfx/core/catalog";
import { compile, FUNCTIONS, VARIABLES } from "@/lib/wondervfx/core/expr";
import { firstColor, GRADIENT_MAX, GRADIENT_MIN, isGradient, normalizeHex, shiftHue } from "@/lib/wondervfx/core/color";
import type { Anim, Gradient, ParamValue, WaveShape } from "@/lib/wondervfx/core/types";
import { farbe, plot } from "@/lib/wondervfx/zeichnen";
import { tr } from "@/lib/wondervfx/tr";

/** Variablen und Funktionen als Fingertipp im Formel-Editor. */
export const FORMEL_CHIPS = ["t", "i", "u", "n", "sin(", "cos(", "abs(", "noise(", "tau", "pi"];

export interface Kontext {
  setze(key: string, value: ParamValue): void;
  mathe: boolean;
  schleife: number;
  /** Lexi: ein eigenes Bedienelement (Zeichenfläche, Bewegungsleiter) wurde benutzt */
  geaendert?: (name: string) => void;
}

const fmt = (x: number, step = 0.01) => {
  const d = step >= 1 ? 0 : step >= 0.1 ? 1 : step >= 0.01 ? 2 : 3;
  return (Math.round(x * 10 ** d) / 10 ** d).toString();
};

const TEXT_KLEIN = "text-xs text-muted";
const MINI = "flex items-center gap-2 text-xs text-muted";

export function Segment<T extends string>({ wahl, werte, onWahl, klein }: {
  wahl: T | null; werte: { id: T; label: ReactNode; titel?: string }[]; onWahl: (id: T) => void; klein?: boolean;
}) {
  return (
    <div className="inline-flex flex-wrap rounded-xl border border-line p-0.5 bg-surface self-start">
      {werte.map(w => (
        <button key={w.id} type="button" title={w.titel} aria-pressed={wahl === w.id} onClick={() => onWahl(w.id)}
          className={`rounded-lg font-bold ${klein ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-sm"} ${wahl === w.id ? "bg-accent text-accent-fg" : "text-muted hover:text-fg"}`}>
          {w.label}
        </button>
      ))}
    </div>
  );
}

export function ParamZeile({ spec, wert, ctx }: { spec: ParamSpec; wert: ParamValue; ctx: Kontext }) {
  switch (spec.type) {
    case "num":
    case "int": return <ZahlZeile spec={spec} wert={wert} ctx={ctx} />;
    case "color": return <FarbZeile spec={spec} wert={wert} ctx={ctx} />;
    case "select": return <AuswahlZeile spec={spec} wert={String(wert)} ctx={ctx} />;
    case "bool": return <SchalterZeile spec={spec} wert={!!wert} ctx={ctx} />;
    case "text": return <TextZeile spec={spec} wert={String(wert)} ctx={ctx} />;
  }
}

/** Alle sichtbaren Zeilen einer Liste von Parametern (`showIf` beachtet). */
export function ParamListe({ specs, werte, ctx }: { specs: ParamSpec[]; werte: Record<string, ParamValue>; ctx: Kontext }) {
  return (
    <>
      {specs
        .filter(s => !s.showIf || s.showIf.in.includes(String(werte[s.showIf.key] ?? specs.find(x => x.key === s.showIf!.key)?.default)))
        .map(s => <ParamZeile key={s.key} spec={s} wert={werte[s.key] ?? s.default} ctx={ctx} />)}
    </>
  );
}

// ------------------------------------------------------------------ Zahlen

/** Zahlenfeld, das beim Tippen nichts zurechtrückt und erst beim Verlassen prüft. */
function ZahlFeld({ wert, min, max, step, label, onWert, breit }: {
  wert: number; min: number; max: number; step: number; label: string; onWert: (v: number) => void; breit?: boolean;
}) {
  const [text, setText] = useState<string | null>(null);
  const fertig = () => {
    if (text === null) return;
    const v = Math.min(max, Math.max(min, parseFloat(text) || 0));
    setText(null);
    onWert(v);
  };
  return (
    <input className={`input py-0.5 px-1.5 text-xs text-right ${breit ? "w-20" : "w-16"}`} type="number" min={min} max={max} step={step} aria-label={label}
      value={text ?? fmt(wert, step)} onChange={e => setText(e.target.value)} onBlur={fertig}
      onKeyDown={e => { if (e.key === "Enter") fertig(); }} />
  );
}

function ZahlZeile({ spec, wert, ctx }: { spec: ParamSpec; wert: ParamValue; ctx: Kontext }) {
  const min = spec.min ?? 0, max = spec.max ?? 1, step = spec.step ?? 0.01;
  const bewegt = isAnim(wert) && typeof wert !== "number";
  const label = tr(spec.label);
  const kopf = (rechts: ReactNode) => (
    <div className="flex items-center gap-2 text-sm font-bold">
      <span title={spec.hint ? tr(spec.hint) : undefined} className="flex-1 min-w-0 truncate">{label}</span>{rechts}
    </div>
  );

  if (!bewegt) {
    const num = typeof wert === "number" ? wert : Number(spec.default);
    return (
      <div className="flex flex-col gap-1">
        {kopf(<>
          <ZahlFeld wert={num} min={min} max={max} step={step} label={`${label} (Zahl)`} onWert={v => ctx.setze(spec.key, v)} />
          {spec.unit && <span className={TEXT_KLEIN}>{spec.unit}</span>}
          {spec.anim && (
            <button type="button" className="chip" title={tr("Make it move: wave, formula, or draw it!")}
              onClick={() => { ctx.geaendert?.("bewegung"); ctx.setze(spec.key, { kind: "wave", base: num, amp: (max - min) * 0.1, speed: 0.5, phase: 0, shape: "sin" }); }}>∿</button>
          )}
        </>)}
        <input type="range" min={min} max={max} step={step} value={num} aria-label={label} onChange={e => ctx.setze(spec.key, +e.target.value)} />
      </div>
    );
  }

  const a = wert as Exclude<Anim, number>;
  const icon = a.kind === "wave" ? tr("∿ Wave") : a.kind === "expr" ? tr("ƒ Formula") : tr("✎ Drawn");
  const aktuell = () => evalAnim(a, { t: 0, i: 0, n: 1, u: 0 });
  return (
    <div className="flex flex-col gap-1.5">
      {kopf(<>
        <span className="chip chip-on">{icon}</span>
        <button type="button" className="chip" title={tr("Back to a plain number")}
          onClick={() => ctx.setze(spec.key, a.kind === "wave" ? a.base : a.kind === "curve" ? a.from : aktuell())}>✕</button>
      </>)}
      <Segment klein wahl={a.kind} onWahl={k => {
        if (k === a.kind) return;
        const cur = aktuell();
        if (k === "wave") ctx.setze(spec.key, { kind: "wave", base: cur, amp: (max - min) * 0.1, speed: 0.5, phase: 0, shape: "sin" });
        else if (k === "expr") ctx.setze(spec.key, { kind: "expr", src: a.kind === "wave" ? waveToFormula(a) : a.kind === "curve" ? curveToFormula(a).src : String(cur) });
        else ctx.setze(spec.key, standardKurve(spec));
      }} werte={[{ id: "wave", label: tr("∿ Wave") }, { id: "expr", label: tr("ƒ Formula") }, { id: "curve", label: tr("✎ Draw") }]} />
      {a.kind === "wave" && <WellenEditor spec={spec} a={a} ctx={ctx} />}
      {a.kind === "expr" && <FormelEditor spec={spec} a={a} ctx={ctx} />}
      {a.kind === "curve" && <KurvenEditor spec={spec} a={a} ctx={ctx} />}
      {ctx.mathe && <div className="text-xs font-mono rounded-lg bg-info/10 text-info px-2 py-1">= {describeAnim(a)}</div>}
    </div>
  );
}

function standardKurve(spec: ParamSpec): Anim {
  const min = spec.min ?? 0, max = spec.max ?? 1;
  const pts: [number, number][] = [];
  for (let i = 0; i <= 24; i++) { const x = i / 24; pts.push([x, 0.5 - 0.4 * Math.sin(x * Math.PI * 2)]); }
  return { kind: "curve", pts, from: min + (max - min) * 0.1, to: min + (max - min) * 0.9, period: 2, loop: true };
}

const WELLEN: [WaveShape, string][] = [["sin", "∿"], ["tri", "⩘"], ["saw", "⟋"], ["square", "⊓"], ["bounce", "⌒"]];

function Vorschau({ f, span, lo, hi }: { f: (t: number) => number; span: number; lo: number; hi: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { if (ref.current) plot(ref.current, f, span, lo, hi); });
  return <canvas ref={ref} width={280} height={64} className="w-full h-16 rounded-lg border border-line" aria-hidden />;
}

function WellenEditor({ spec, a, ctx }: { spec: ParamSpec; a: Extract<Anim, { kind: "wave" }>; ctx: Kontext }) {
  const min = spec.min ?? 0, max = spec.max ?? 1, step = spec.step ?? 0.01;
  const mini = (name: string, key: "base" | "amp" | "speed" | "phase", lo: number, hi: number, st: number, einheit = "") => (
    <label className={MINI}>
      <span className="w-14">{name}</span>
      <input className="flex-1" type="range" min={lo} max={hi} step={st} value={a[key]} aria-label={name} onChange={e => ctx.setze(spec.key, { ...a, [key]: +e.target.value })} />
      <span className="w-14 text-right font-mono">{fmt(a[key], st)}{einheit}</span>
    </label>
  );
  return (
    <div className="flex flex-col gap-1.5">
      <Vorschau f={t => evalAnim(a, { t })} span={2 / Math.max(0.05, a.speed)} lo={min} hi={max} />
      <Segment klein wahl={a.shape} onWahl={s => ctx.setze(spec.key, { ...a, shape: s })}
        werte={WELLEN.map(([s, ic]) => ({ id: s, label: ic, titel: s }))} />
      {mini(tr("Middle"), "base", min, max, step)}
      {mini(tr("Swing"), "amp", 0, Math.max(max - min, 0.01), step)}
      {mini(tr("Speed"), "speed", 0.05, 6, 0.05, "/s")}
      {mini(tr("Start"), "phase", 0, 1, 0.01)}
    </div>
  );
}

function FormelEditor({ spec, a, ctx }: { spec: ParamSpec; a: Extract<Anim, { kind: "expr" }>; ctx: Kontext }) {
  const min = spec.min ?? 0, max = spec.max ?? 1;
  const [src, setSrc] = useState(a.src);
  const eingabe = useRef<HTMLInputElement>(null);
  useEffect(() => setSrc(a.src), [a.src]);
  const c = compile(src);
  const aendern = (s: string) => { setSrc(s); const k = compile(s); if (k.ok) ctx.setze(spec.key, { kind: "expr", src: s }); };
  const einfuegen = (v: string) => {
    const el = eingabe.current;
    const s = el?.selectionStart ?? src.length;
    const neu = src.slice(0, s) + v + src.slice(el?.selectionEnd ?? s);
    aendern(neu);
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(s + v.length, s + v.length); });
  };
  return (
    <div className="flex flex-col gap-1.5">
      <input ref={eingabe} className={`input font-mono text-sm ${c.ok ? "" : "border-bad"}`} value={src} spellCheck={false} aria-label={tr("Formula")}
        onChange={e => aendern(e.target.value)} />
      {!c.ok && <p className="text-xs font-bold text-bad" role="alert">🙈 {tr(c.error ?? "")}</p>}
      {c.ok && <Vorschau f={t => c.fn({ t, i: 0, n: 1, u: 0, age: t, life: 0, r1: 0.5, r2: 0.5, r3: 0.5, x: 0, y: 0, z: 0 })} span={Math.max(2, ctx.schleife || 4)} lo={min} hi={max} />}
      <div className="flex flex-wrap gap-1">
        {FORMEL_CHIPS.map(v => (
          <button key={v} type="button" className="chip font-mono" onClick={() => einfuegen(v)}
            title={tr(v in VARIABLES ? VARIABLES[v] : FUNCTIONS[v.replace("(", "")]?.help ?? "")}>{v}</button>
        ))}
      </div>
    </div>
  );
}

/** Zeichnen glätten: auf höchstens 48 Punkte, damit gemalte Kurven sanfte Bewegung geben. */
function glaette(raw: [number, number][]): [number, number][] {
  if (raw.length < 2) return raw;
  const N = Math.min(48, Math.max(8, raw.length));
  const out: [number, number][] = [];
  const x0 = raw[0][0], x1 = raw[raw.length - 1][0];
  const span = Math.max(0.05, x1 - x0);
  const at = (x: number) => {
    let lo = 0;
    while (lo < raw.length - 2 && raw[lo + 1][0] < x) lo++;
    const [ax, ay] = raw[lo], [bx, by] = raw[lo + 1];
    const t = bx === ax ? 0 : (x - ax) / (bx - ax);
    return ay + (by - ay) * Math.min(1, Math.max(0, t));
  };
  for (let i = 0; i < N; i++) out.push([x0 + (span * i) / (N - 1), at(x0 + (span * i) / (N - 1))]);
  if (out[0][0] > 0.001) out.unshift([0, out[0][1]]);
  if (out[out.length - 1][0] < 0.999) out.push([1, out[out.length - 1][1]]);
  for (let pass = 0; pass < 2; pass++) for (let i = 1; i < out.length - 1; i++) out[i][1] = (out[i - 1][1] + 2 * out[i][1] + out[i + 1][1]) / 4;
  return out;
}

function KurvenEditor({ spec, a, ctx }: { spec: ParamSpec; a: Extract<Anim, { kind: "curve" }>; ctx: Kontext }) {
  const W = 280, H = 110;
  const ref = useRef<HTMLCanvasElement>(null);
  const [malt, setMalt] = useState<[number, number][] | null>(null);
  const maltRef = useRef<[number, number][] | null>(null);
  const min = spec.min ?? 0, max = spec.max ?? 1, st = spec.step ?? 0.01;

  useEffect(() => {
    const c = ref.current, g = c?.getContext("2d");
    if (!c || !g) return;
    const fg = farbe(c, "--text");
    g.clearRect(0, 0, W, H);
    g.fillStyle = fg; g.globalAlpha = 0.05; g.fillRect(0, 0, W, H);
    g.strokeStyle = fg; g.globalAlpha = 0.12; g.lineWidth = 1;
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo((W * i) / 4, 0); g.lineTo((W * i) / 4, H); g.stroke(); g.beginPath(); g.moveTo(0, (H * i) / 4); g.lineTo(W, (H * i) / 4); g.stroke(); }
    g.globalAlpha = 1;
    const pts = malt ?? a.pts;
    g.lineWidth = 3; g.lineCap = "round"; g.lineJoin = "round";
    const v = g.createLinearGradient(0, 0, W, 0); v.addColorStop(0, farbe(c, "--accent")); v.addColorStop(1, farbe(c, "--info"));
    g.strokeStyle = v; g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x * W, (1 - y) * H) : g.moveTo(x * W, (1 - y) * H)));
    g.stroke();
    if (!malt && !pts.length) { g.fillStyle = farbe(c, "--text-muted"); g.fillText(tr("draw here ✎"), 10, 20); }
  }, [a.pts, malt]);

  const pos = (e: React.PointerEvent): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, 1 - (e.clientY - r.top) / r.height))];
  };
  const ende = () => {
    const roh = maltRef.current;
    if (!roh) return;
    maltRef.current = null; setMalt(null);
    const pts = glaette(roh);
    if (pts.length >= 2) { ctx.geaendert?.("kurve"); ctx.setze(spec.key, { ...a, pts }); }
  };
  const feld = (name: string, v: number, onv: (x: number) => void, lo: number, hi: number, s: number) => (
    <label className={MINI}><span>{name}</span><ZahlFeld wert={v} min={lo} max={hi} step={s} label={name} onWert={onv} /></label>
  );
  const verraten = curveToFormula(a, 3);
  return (
    <div className="flex flex-col gap-1.5">
      <canvas ref={ref} width={W} height={H} title={tr("Draw with your mouse or finger!")} aria-label={tr("Draw with your mouse or finger!")}
        className="w-full h-28 rounded-lg border border-line cursor-crosshair touch-none"
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); maltRef.current = [pos(e)]; setMalt([...maltRef.current]); }}
        onPointerMove={e => {
          const d = maltRef.current;
          if (!d) return;
          const p = pos(e);
          // nur vorwärts in der Zeit: Zurückgehen löscht, was vor dem Stift lag
          while (d.length > 1 && d[d.length - 1][0] >= p[0]) d.pop();
          d.push(p);
          setMalt([...d]);
        }}
        onPointerUp={ende} onPointerCancel={ende} />
      <div className="flex flex-wrap gap-3">
        {feld(tr("Top ="), a.to, x => ctx.setze(spec.key, { ...a, to: x }), min - (max - min), max + (max - min), st)}
        {feld(tr("Bottom ="), a.from, x => ctx.setze(spec.key, { ...a, from: x }), min - (max - min), max + (max - min), st)}
        {feld(tr("Takes (s)"), a.period, x => ctx.setze(spec.key, { ...a, period: Math.max(0.1, x) }), 0.1, 60, 0.1)}
        <label className={MINI}><input type="checkbox" checked={a.loop} onChange={e => ctx.setze(spec.key, { ...a, loop: e.target.checked })} /> {tr("repeat")}</label>
      </div>
      <details className="text-xs">
        <summary className="cursor-pointer font-bold">{tr("🔍 Reveal the math")}</summary>
        <p className="text-muted mt-1">{tr("Your drawing is roughly:")}</p>
        <code className="block font-mono break-all my-1">{verraten.src}</code>
        <button type="button" className="chip" onClick={() => ctx.setze(spec.key, { kind: "expr", src: verraten.src })}>{tr("Turn into a formula")}</button>
      </details>
    </div>
  );
}

// ------------------------------------------------------------------ Farben

/** Effektfarben zum Antippen: Daten des Zaubers, keine Farben der Oberfläche. */
const FARBPROBEN = ["#ffd23f", "#ff3d6e", "#7df9ff", "#9d7bff", "#5dffa0", "#ff8a3d", "#ffffff", "#ff6ec7"];

function HexFeld({ wert, label, onWert }: { wert: string; label: string; onWert: (hex: string) => void }) {
  const [text, setText] = useState(wert);
  useEffect(() => setText(wert), [wert]);
  const ok = normalizeHex(text) !== null;
  return (
    <input className={`input py-0.5 px-1.5 text-xs font-mono w-24 ${ok ? "" : "border-bad"}`} value={text} maxLength={9} spellCheck={false} placeholder="#rrggbb"
      title={tr("Type a color like #ff8800")} aria-label={label}
      onChange={e => { setText(e.target.value); const n = normalizeHex(e.target.value); if (n) onWert(n); }}
      onBlur={() => setText(normalizeHex(text) ?? wert)} />
  );
}

function FarbZeile({ spec, wert, ctx }: { spec: ParamSpec; wert: ParamValue; ctx: Kontext }) {
  const grad = isGradient(wert) ? wert : null;
  const label = tr(spec.label);
  const schlicht = firstColor(wert);

  const umschalter = spec.gradient ? (
    <Segment klein wahl={grad ? "grad" : "farbe"} onWahl={m => {
      if (m === "farbe" && grad) ctx.setze(spec.key, normalizeHex(grad.stops[0]) ?? schlicht);
      if (m === "grad" && !grad) ctx.setze(spec.key, { kind: "gradient", stops: [schlicht, shiftHue(schlicht, 70)], by: "copy", speed: 0, angle: 0 });
    }} werte={[{ id: "farbe", label: tr("🎨 Color") }, { id: "grad", label: tr("🌈 Gradient") }]} />
  ) : null;

  if (!grad) {
    return (
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2 text-sm font-bold">
          <span className="flex-1 truncate">{label}</span>
          <HexFeld wert={schlicht} label={`${label} (Hex)`} onWert={c => ctx.setze(spec.key, c)} />
          <input type="color" className="size-7 rounded cursor-pointer bg-transparent p-0" value={schlicht} aria-label={label} onChange={e => ctx.setze(spec.key, e.target.value)} />
        </div>
        <div className="flex gap-1">
          {FARBPROBEN.map(c => (
            <button key={c} type="button" title={c} aria-label={c} onClick={() => ctx.setze(spec.key, c)}
              className="size-5 rounded-full border border-line" style={{ background: c }} />
          ))}
        </div>
        {umschalter}
      </div>
    );
  }

  const stufe = (neu: Gradient) => ctx.setze(spec.key, { ...neu, stops: [...neu.stops] });
  const css = `linear-gradient(90deg, ${[...grad.stops, ...(grad.speed !== 0 || grad.by === "time" ? [grad.stops[0]] : [])].join(", ")})`;
  const regler = (name: string, v: number, lo: number, hi: number, st: number, einheit: string, setzen: (g: Gradient, x: number) => Gradient) => (
    <label className={MINI}>
      <span className="w-16">{name}</span>
      <input className="flex-1" type="range" min={lo} max={hi} step={st} value={v} aria-label={name} onChange={e => stufe(setzen(grad, +e.target.value))} />
      <span className="w-14 text-right font-mono">{fmt(v, st)}{einheit}</span>
    </label>
  );
  return (
    <div className="flex flex-col gap-1.5">
      <div className="text-sm font-bold">{label}</div>
      <div className="h-4 rounded-lg border border-line" style={{ background: css }} title={tr("The colors blend from the first to the last")} />
      <div className="flex flex-col gap-1">
        {grad.stops.map((c, i) => (
          <div key={i} className="flex items-center gap-2">
            <input type="color" className="size-7 rounded cursor-pointer bg-transparent p-0" value={c} aria-label={`${label} ${i + 1}`}
              onChange={e => stufe({ ...grad, stops: grad.stops.map((x, k) => (k === i ? e.target.value : x)) })} />
            <HexFeld wert={c} label={`${label} ${i + 1} (Hex)`} onWert={n => stufe({ ...grad, stops: grad.stops.map((x, k) => (k === i ? n : x)) })} />
            <button type="button" className="chip" disabled={grad.stops.length <= GRADIENT_MIN} title={tr("Remove this color")}
              onClick={() => stufe({ ...grad, stops: grad.stops.filter((_, k) => k !== i) })}>✕</button>
          </div>
        ))}
      </div>
      <button type="button" className="btn-secondary self-start" disabled={grad.stops.length >= GRADIENT_MAX}
        onClick={() => stufe({ ...grad, stops: [...grad.stops, shiftHue(grad.stops[grad.stops.length - 1], 50)] })}>{tr("＋ Add a color")}</button>
      {spec.gradient === "layer" ? (
        <>
          <Segment klein wahl={grad.by} onWahl={by => stufe({ ...grad, by, speed: by === "time" && grad.speed === 0 ? 0.25 : grad.speed })}
            werte={[{ id: "copy", label: tr("↔ Across the copies") }, { id: "time", label: tr("⏱ Over time") }]} />
          {regler(tr("Drift"), grad.speed, -2, 2, 0.05, "/s", (g, x) => ({ ...g, speed: x }))}
        </>
      ) : regler(tr("Direction"), grad.angle, -180, 180, 5, "°", (g, x) => ({ ...g, angle: x }))}
      {umschalter}
    </div>
  );
}

// ------------------------------------------------------------------ Auswahl, Schalter, Text

function AuswahlZeile({ spec, wert, ctx }: { spec: ParamSpec; wert: string; ctx: Kontext }) {
  const opts = spec.options ?? [];
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm font-bold">{tr(spec.label)}</span>
      <Segment klein wahl={wert} onWahl={v => ctx.setze(spec.key, v)} werte={opts.map(o => ({ id: o.value, label: tr(o.label) }))} />
    </div>
  );
}

function SchalterZeile({ spec, wert, ctx }: { spec: ParamSpec; wert: boolean; ctx: Kontext }) {
  return (
    <label className="flex items-center gap-2 text-sm font-bold">
      <span className="flex-1">{tr(spec.label)}</span>
      <input type="checkbox" checked={wert} onChange={e => ctx.setze(spec.key, e.target.checked)} />
    </label>
  );
}

function TextZeile({ spec, wert, ctx }: { spec: ParamSpec; wert: string; ctx: Kontext }) {
  const [text, setText] = useState(wert);
  useEffect(() => setText(wert), [wert]);
  const formel = spec.key === "formula" || /^f[xyzsrh]$/.test(spec.key);
  const c = formel && text.trim() ? compile(text, spec.key === "formula" ? ["a"] : []) : null;
  const label = tr(spec.label);
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm font-bold" title={spec.hint ? tr(spec.hint) : undefined}>{label}</span>
      <input className={`input font-mono text-sm ${c && !c.ok ? "border-bad" : ""}`} value={text} spellCheck={false} aria-label={label}
        placeholder={spec.hint ? tr(spec.hint) : ""}
        onChange={e => { setText(e.target.value); const k = formel && e.target.value.trim() ? compile(e.target.value, spec.key === "formula" ? ["a"] : []) : null; if (!k || k.ok) ctx.setze(spec.key, e.target.value); }} />
      {c && !c.ok && <p className="text-xs font-bold text-bad" role="alert">🙈 {tr(c.error ?? "")}</p>}
    </div>
  );
}
