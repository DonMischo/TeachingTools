"use client";
/**
 * Funktionen — Term, Wertetabelle und Graph, miteinander verbunden.
 *
 * Der Kern ist die Verbindung, nicht das Zeichnen: wer über eine Tabellenzeile
 * fährt, sieht den Punkt im Koordinatensystem; wer über den Graphen fährt,
 * sieht das x/y-Paar und die zugehörige Zeile. Und »?« in der Tabelle zeigt
 * den Rechenweg — erst die Formel mit dem x, dann der eingesetzte Wert, dann
 * Schritt für Schritt bis zur Zahl, die in der Tabelle steht.
 *
 * Die Rechnung selbst liegt in @/lib/funktionen (dort auch getestet).
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { text, zahl, type Vorgabe } from "@/lib/vorgabe";
import {
  START, TEMPLATES, axisStep, evalAt, fmt, fmtPi, hasX, intersections, parseFunction, piAxisStep,
  fmtPiLatex, normalForm, numLatex, panViewport, pxToUnits, quadraticCoeffs, squareViewport,
  substitutedLatex, substitutionSteps, tableRows, toLatex, vertex, vertexForm, xAtPixel,
  zoomViewport, type Instance, type Node, type Row, type Viewport,
} from "@/lib/funktionen";
import { Tex } from "@/components/Tex";
import { exportPdf, exportPng, exportSvg } from "@/lib/svgExport";
import { SKALEN, bereich, hin, teilung, zurueck, type Skala } from "@/lib/funktionen/skala";

/* ── Zeichenfläche ─────────────────────────────────────────────────────────── */

const W = 640, H = 460, M = 34;      // Innenrand für die Achsenbeschriftung
const SNAP_PX = 14;                   // Einrastabstand zu Tabellenpunkten (viewBox)
const PLOT_W = W - 2 * M, PLOT_H = H - 2 * M;
const SAMPLES = 600;                 // Auflösung der Kurve

/**
 * y-Bereich aus den Werten, damit der Graph nicht aus dem Bild läuft.
 * `round` legt die Grenzen auf ganze Zahlen — dann trifft das Einer-Raster die
 * Ränder und man kann Kästchen zählen. Im π-Modus bleibt es krumm.
 */
function autoY(
  nodes: Node[], x0: number, x1: number, round: boolean, tight = false,
  sx: Skala = "linear", sy: Skala = "linear",
): { y0: number; y1: number } {
  // x0/x1 und das Ergebnis in Bildkoordinaten der jeweiligen Achsenteilung.
  const ys: number[] = [];
  for (const node of nodes) {
    for (let i = 0; i <= 200; i++) {
      const y = evalAt(node, zurueck(sx, x0 + ((x1 - x0) * i) / 200));
      if (y !== null && Math.abs(y) < 1e6) {
        const u = hin(sy, y);
        if (Number.isFinite(u)) ys.push(u);
      }
    }
  }
  if (!ys.length) return sy === "log" ? { y0: -2, y1: 1 } : { y0: -5, y1: 5 };
  ys.sort((a, b) => a - b);
  // Ränder kappen: eine Polstelle soll die Skala nicht allein bestimmen.
  const lo = ys[Math.floor(ys.length * 0.02)];
  const hi = ys[Math.floor(ys.length * 0.98)];
  // Die 0 gehört aufs Bild — außer auf log-Papier, wo es sie nicht gibt.
  let y0 = sy === "log" ? lo : Math.min(lo, 0), y1 = sy === "log" ? hi : Math.max(hi, 0);
  if (y1 - y0 < 1e-6) { y0 -= 1; y1 += 1; }
  // Beim quadratischen Raster bleibt der y-Bereich eng: die Luft entsteht
  // ohnehin dadurch, dass das Seitenverhältnis die x-Achse aufzieht. Sonst
  // käme beides zusammen und der Ausschnitt würde unnötig weit.
  if (!tight) {
    const pad = (y1 - y0) * 0.12;
    y0 -= pad; y1 += pad;
  }
  if (round && sy === "linear") { y0 = Math.floor(y0); y1 = Math.ceil(y1); }
  return { y0, y1 };
}

/* ── Rechenweg-Fenster ─────────────────────────────────────────────────────── */

/** Farbe für die Unbekannte und für jede Zahl, die an ihre Stelle getreten ist. */
const X_COLOR = "#8b5cf6";

/** Weitere Funktionen neben f — Name und Kurvenfarbe. f bleibt im Akzent. */
const WEITERE = ["g", "h", "k", "p", "q"];
const FARBE: Record<string, string> = {
  f: "var(--accent)", g: "#2563eb", h: "#16a34a", k: "#db2777", p: "#0891b2", q: "#9333ea",
};

/** Getippter Term, lesbarer gemacht — für Legende und PDF-Titel. */
const kurz = (src: string) => src.replace(/\^2\b/g, "²").replace(/\^3\b/g, "³").replace(/\*/g, "·");

function Rechenweg({ node, x, fmtValue, onClose }: {
  node: Node; x: number; fmtValue: (v: number) => string; onClose: () => void;
}) {
  const steps = useMemo(() => substitutionSteps(node, x, fmtValue), [node, x, fmtValue]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.55)" }}
    >
      <div
        onClick={e => e.stopPropagation()}
        className="card p-5 max-w-lg w-full max-h-[85vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3 mb-3">
          <div>
            <h2 className="font-black text-lg">Woher kommt der Wert?</h2>
            <p className="text-xs text-muted">
              <span style={{ color: X_COLOR, fontWeight: 800 }}>x</span> wird durch{" "}
              <span style={{ color: X_COLOR, fontWeight: 800 }}>{fmt(x)}</span> ersetzt.
            </p>
          </div>
          <button onClick={onClose} className="text-sm text-muted hover:text-fg">✕</button>
        </div>

        <ol className="flex flex-col gap-2">
          {steps.map((s, i) => (
            <li key={i} className="flex items-baseline gap-3">
              <span className="text-[10px] uppercase tracking-wide text-muted w-28 shrink-0 text-right">
                {s.label}
              </span>
              <Tex tex={s.tex} className={i === steps.length - 1 ? "text-2xl" : "text-lg"} />
            </li>
          ))}
        </ol>

        <p className="text-xs text-muted mt-4">
          Immer von innen nach außen: was in Klammern steht und Punkt-vor-Strich zuerst.
        </p>
      </div>
    </div>
  );
}

/** Quadratischer Knopf für die Ansichtssteuerung. */
function ZoomBtn({ onClick, title, children }: {
  onClick: () => void; title: string; children: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      aria-label={title}
      className="w-7 h-7 rounded-lg border border-line hover:border-accent
        text-sm leading-none flex items-center justify-center"
    >
      {children}
    </button>
  );
}

/* ── Werkzeug ──────────────────────────────────────────────────────────────── */

/**
 * `vorgabe` (TaskCrawler-Station): { term: "x^2 - 4", von?, bis?, schritt?, pi? }.
 * Der Term steht dann fest (keine Vorlagen, kein Umschalten der Form);
 * Bereich und Ansicht bleiben einstellbar, sofern nicht vorgegeben.
 */
export default function Funktionen({ action, vorgabe, kopf = true }: {
  action?: ReactNode; vorgabe?: Vorgabe;
  /** false: Überschrift steht schon im umgebenden Werkzeug (Reiter) */
  kopf?: boolean;
}) {
  const festerTerm = text(vorgabe, "term");
  const anfang = {
    src: festerTerm ?? START.src,
    from: zahl(vorgabe, "von") ?? START.from,
    to: zahl(vorgabe, "bis") ?? START.to,
    step: zahl(vorgabe, "schritt") ?? START.step,
    pi: vorgabe?.pi === true ? true : festerTerm ? false : START.pi,
  };
  const bereichFest = festerTerm !== undefined && (zahl(vorgabe, "von") !== undefined || zahl(vorgabe, "bis") !== undefined);
  const [src, setSrc] = useState(anfang.src);
  const [from, setFrom] = useState(anfang.from);
  const [to, setTo] = useState(anfang.to);
  const [step, setStep] = useState(anfang.step);
  // Bei Winkelfunktionen zählen von/bis/Schritt in Vielfachen von π.
  const [pi, setPi] = useState(anfang.pi);
  const [tpl, setTpl] = useState<string | null>(null);
  const [hoverX, setHoverX] = useState<number | null>(null);   // vom Graphen
  const [hoverS, setHoverS] = useState<number | null>(null);   // eingerasteter Schnittpunkt
  const [hoverRow, setHoverRow] = useState<number | null>(null); // von der Tabelle
  const [wegX, setWegX] = useState<number | null>(null);
  // Weitere Funktionen (g, h, …) und welche davon in der Wertetabelle stehen.
  const [weitere, setWeitere] = useState<{ name: string; src: string }[]>([]);
  const [inTabelle, setInTabelle] = useState<string[]>(["f"]);
  const [tabelleOffen, setTabelleOffen] = useState(true);
  const [schritteOffen, setSchritteOffen] = useState(true);
  // null = automatisch einpassen. Sobald jemand zoomt, steht hier sein Ausschnitt.
  const [zoom, setZoom] = useState<Viewport | null>(null);
  // Achsenteilung (Funktionspapier): linear, quadratisch oder logarithmisch.
  const [skalaX, setSkalaX] = useState<Skala>("linear");
  const [skalaY, setSkalaY] = useState<Skala>("linear");
  const linear = skalaX === "linear" && skalaY === "linear";
  const svgRef = useRef<SVGSVGElement | null>(null);
  // Läuft ein Ziehen? Merkt sich Startpunkt und Ausschnitt von damals, damit
  // die Verschiebung nicht von Zwischenschritten abhängt und nicht driftet.
  const drag = useRef<{ x: number; y: number; view: Viewport; moved: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);
  // Nach einem echten Ziehen darf der Klick am Ende keinen Rechenweg öffnen.
  const swallowClick = useRef(false);

  /** π-Modus: die Eingabefelder rechnen in π, die Funktion in Bogenmaß. */
  const unit = pi ? Math.PI : 1;
  /** x-Werte beschriften — im π-Modus als Bruchteil von π. */
  const fmtX = (v: number) => (pi ? fmtPi(v) : fmt(v));
  /** Dasselbe für den Formelsatz: dort wird der Bruch wirklich gesetzt. */
  const texX = (v: number) => (pi ? fmtPiLatex(v) : numLatex(v));

  /** Vorlage anwenden. Nochmal auf dieselbe klicken würfelt neue Parameter. */
  function useTemplate(key: string) {
    const t = TEMPLATES.find(x => x.key === key);
    if (!t) return;
    const inst: Instance = t.build();
    setSrc(inst.src);
    setFrom(inst.from);
    setTo(inst.to);
    setStep(inst.step);
    setPi(inst.pi);
    setTpl(key);
    setHoverRow(null);
    setHoverX(null); setHoverS(null);
  }

  const parsed = useMemo(() => parseFunction(src), [src]);
  const node = parsed.ok ? parsed.node : null;

  /** Alle Funktionen, f zuerst. `node` ist null, solange der Term nicht stimmt. */
  const funcs = useMemo(() => [
    { name: "f", src, parsed, node },
    ...weitere.map(w => {
      const r = parseFunction(w.src);
      return { name: w.name, src: w.src, parsed: r, node: r.ok ? r.node : null };
    }),
  ], [src, parsed, node, weitere]);
  const drawn = funcs.filter((f): f is typeof f & { node: Node } => f.node !== null);
  const selected = drawn.filter(f => inTabelle.includes(f.name));
  // Genau eine Funktion in der Tabelle: volle Tabelle mit Punkt und Rechnung.
  // Mehrere: nur die Werte nebeneinander.
  const single = selected.length === 1 ? selected[0] : null;
  const act = single?.node ?? selected[0]?.node ?? node;

  const rows: Row[] = useMemo(
    () => (act ? tableRows(act, from * unit, to * unit, step * unit) : []),
    [act, from, to, step, unit],
  );

  const baseView: Viewport = useMemo(() => {
    // Etwas Luft links und rechts, damit die Randpunkte nicht am Rahmen kleben.
    const [a, b] = bereich(skalaX, from * unit, to * unit);
    const pad = skalaX === "linear" ? Math.max((b - a) * 0.1, 0.5 * unit) : (b - a) * 0.05;
    const x0 = a - pad, x1 = b + pad;
    const roh: Viewport = drawn.length
      ? { x0, x1, ...autoY(drawn.map(f => f.node), x0, x1, !pi, !pi && linear, skalaX, skalaY) }
      : { x0, x1, ...(skalaY === "log" ? { y0: -2, y1: 1 } : { y0: -5, y1: 5 }) };
    // Ungestreckt sind die Kästchen quadratisch: ein Schritt nach rechts ist
    // so lang wie ein Schritt nach oben. Wer das nicht will, dehnt eine Achse
    // einzeln — dann gilt es bewusst nicht mehr.
    //
    // Im π-Modus nicht: dort ist ein x-Schritt ein Bruchteil von π und ein
    // y-Schritt eine 1 — die sind nicht vergleichbar, Quadrate hätten keine
    // Bedeutung.
    return pi || !linear ? roh : squareViewport(roh, PLOT_W, PLOT_H);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [funcs, from, to, unit, pi, skalaX, skalaY]);

  const view = zoom ?? baseView;

  // Neue Funktion oder neuer Bereich: wieder automatisch einpassen. Ohne das
  // bliebe der alte Ausschnitt stehen und die neue Kurve läge daneben.
  useEffect(() => { setZoom(null); }, [src, from, to, pi, skalaX, skalaY]);

  /** Beide Achsen oder nur eine skalieren. Faktor < 1 heißt hineinzoomen. */
  const scale = (fx: number, fy: number) =>
    setZoom(v => zoomViewport(v ?? baseView, fx, fy));

  // Mausrad über der Zeichenfläche zoomt, wie in den üblichen Funktionenplottern.
  // Als nicht-passiver Listener, sonst darf preventDefault die Seite nicht
  // am Mitscrollen hindern.
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const f = e.deltaY > 0 ? 1.15 : 1 / 1.15;
      setZoom(v => zoomViewport(v ?? baseView, f, f));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [baseView]);

  // Werte → viewBox. NaN, wo es den Wert auf log-Papier nicht gibt.
  const sx = (x: number) => M + ((hin(skalaX, x) - view.x0) / (view.x1 - view.x0)) * (W - 2 * M);
  const sy = (y: number) => H - M - ((hin(skalaY, y) - view.y0) / (view.y1 - view.y0)) * (H - 2 * M);
  // Wo die Achsen liegen: bei 0 — auf log-Papier gibt es keine 0, dann am Rand.
  const achseY = skalaY === "log" ? H - M : sy(0);
  const achseX = skalaX === "log" ? M : sx(0);

  /** Eine Kurve, an Lücken und Polstellen in Teilstücke zerlegt. */
  const pathsOf = (node: Node) => {
    const out: string[] = [];
    let cur: string[] = [];
    let prevY: number | null = null;
    for (let i = 0; i <= SAMPLES; i++) {
      const x = zurueck(skalaX, view.x0 + ((view.x1 - view.x0) * i) / SAMPLES);
      const w = evalAt(node, x);
      const u = w === null ? NaN : hin(skalaY, w);
      const y = Number.isFinite(u) ? u : null;            // Bildkoordinate
      const inside = y !== null && y > view.y0 - (view.y1 - view.y0) && y < view.y1 + (view.y1 - view.y0);
      // Ein Sprung über die halbe Höhe ist eine Polstelle, keine Linie.
      const jump = prevY !== null && y !== null && Math.abs(y - prevY) > (view.y1 - view.y0) * 0.9;
      if (!inside || jump) {
        if (cur.length > 1) out.push(cur.join(" "));
        cur = [];
      }
      if (w !== null && inside) cur.push(`${cur.length ? "L" : "M"}${sx(x).toFixed(2)},${sy(w).toFixed(2)}`);
      prevY = y;
    }
    if (cur.length > 1) out.push(cur.join(" "));
    return out;
  };
  const curves = useMemo(
    () => drawn.map(f => ({ name: f.name, paths: pathsOf(f.node) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [funcs, view],
  );

  /** Schnittpunkte je Paar, im sichtbaren Ausschnitt, von links nach rechts. */
  const schnitte = useMemo(() => {
    const out: { x: number; y: number; a: string; b: string }[] = [];
    for (let i = 0; i < drawn.length; i++) {
      for (let j = i + 1; j < drawn.length; j++) {
        const xa = zurueck(skalaX, view.x0), xb = zurueck(skalaX, view.x1);
        for (const p of intersections(drawn[i].node, drawn[j].node, xa, xb)) {
          const u = hin(skalaY, p.y);
          if (u >= view.y0 && u <= view.y1) out.push({ ...p, a: drawn[i].name, b: drawn[j].name });
        }
      }
    }
    return out.sort((p, q) => p.x - q.x);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [funcs, view]);

  // Einer-Raster, wo es lesbar bleibt — bei π-Achsen Vielfache von π.
  //
  // Stehen beide Achsen im selben Maßstab, bekommen sie auch dieselbe Teilung:
  // sonst wären die Maßstäbe zwar gleich, die Kästchen aber trotzdem länglich
  // (etwa 5er-Schritte quer, 1er-Schritte hoch).
  const spanX = view.x1 - view.x0, spanY = view.y1 - view.y0;
  const gleicherMassstab = !pi && linear && Math.abs(spanX / PLOT_W - spanY / PLOT_H) < 1e-9;
  const gemeinsam = axisStep(Math.max(spanX, spanY), true);
  const xStep = pi ? piAxisStep(spanX) : gleicherMassstab ? gemeinsam : axisStep(spanX, true);
  const yStep = gleicherMassstab ? gemeinsam : axisStep(spanY, !pi);
  const ticks = (a: number, b: number, s: number) => {
    const out: number[] = [];
    for (let t = Math.ceil(a / s) * s; t <= b + 1e-9; t += s) out.push(Math.round(t * 1e6) / 1e6);
    return out;
  };
  // Teilstriche als Werte; linear wie bisher, sonst nach Funktionspapier.
  const xTeilung = skalaX === "linear"
    ? { raster: ticks(view.x0, view.x1, xStep), zahlen: ticks(view.x0, view.x1, xStep) }
    : teilung(skalaX, view.x0, view.x1, PLOT_W / spanX);
  const yTeilung = skalaY === "linear"
    ? { raster: ticks(view.y0, view.y1, yStep), zahlen: ticks(view.y0, view.y1, yStep) }
    : teilung(skalaY, view.y0, view.y1, PLOT_H / spanY);

  function onDown(e: React.PointerEvent<SVGSVGElement>) {
    if (e.button !== 0) return;
    const svg = svgRef.current;
    if (!svg) return;
    svg.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, view, moved: false };
    swallowClick.current = false;
    setDragging(true);
    setHoverX(null); setHoverS(null);
  }

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const svg = svgRef.current;
    if (!svg || !act) return;
    const r = svg.getBoundingClientRect();
    if (!(r.width > 0)) return;                       // noch nicht gelayoutet

    const d = drag.current;
    if (d) {
      const dxPx = e.clientX - d.x, dyPx = e.clientY - d.y;
      if (Math.abs(dxPx) + Math.abs(dyPx) > 3) d.moved = true;
      const dxU = pxToUnits(dxPx, r.width, W, PLOT_W, d.view.x1 - d.view.x0);
      const dyU = pxToUnits(dyPx, r.height, H, PLOT_H, d.view.y1 - d.view.y0);
      // Der Inhalt folgt dem Zeiger: nach rechts ziehen schiebt das Fenster
      // nach links, nach unten ziehen schiebt es nach oben.
      setZoom(panViewport(d.view, -dxU, dyU));
      return;
    }

    const px = ((e.clientX - r.left) / r.width) * W;  // Bildschirm → viewBox
    const py = ((e.clientY - r.top) / r.height) * H;
    // Schnittpunkte zuerst: liegt einer im Einrastabstand, gewinnt er auch
    // gegen einen näheren Tabellenpunkt — ihn genau zu treffen ist der Zweck.
    let sBest = SNAP_PX, sHit: number | null = null;
    schnitte.forEach((p, i) => {
      const dist = Math.hypot(sx(p.x) - px, sy(p.y) - py);
      if (dist < sBest) { sBest = dist; sHit = i; }
    });
    setHoverS(sHit);
    if (sHit !== null) { setHoverX(schnitte[sHit].x); return; }
    // Nah an einem Tabellenpunkt rastet der Zeiger dort ein — so trifft man
    // die glatten Werte, statt x = 1,97 zu erwischen.
    let snap: number | null = null;
    let best = SNAP_PX;
    const punkte = single
      ? rows
      : selected.flatMap(f => rows.map(r => ({ x: r.x, y: evalAt(f.node, r.x) })));
    for (const p of punkte) {
      if (p.y === null) continue;
      const dist = Math.hypot(sx(p.x) - px, sy(p.y) - py);
      if (dist < best) { best = dist; snap = p.x; }
    }
    if (snap !== null || skalaX === "linear") { setHoverX(snap ?? xAtPixel(px, view.x0, view.x1, W, M)); return; }
    const u = xAtPixel(px, view.x0, view.x1, W, M);
    setHoverX(u === null ? null : Number(zurueck(skalaX, u).toPrecision(4)));
  }

  function onUp(e: React.PointerEvent<SVGSVGElement>) {
    const svg = svgRef.current;
    if (svg?.hasPointerCapture(e.pointerId)) svg.releasePointerCapture(e.pointerId);
    swallowClick.current = drag.current?.moved ?? false;
    drag.current = null;
    setDragging(false);
  }

  // Stelle, die hervorgehoben wird: Tabelle hat Vorrang vor dem Graphen.
  // Markiert wird sie auf jeder Funktion, die in der Tabelle steht.
  const markX = hoverRow != null && rows[hoverRow] ? rows[hoverRow].x : hoverX;
  const markFuncs = selected.length ? selected : drawn.slice(0, 1);
  const sMark = hoverRow == null && hoverS != null ? schnitte[hoverS] : undefined;
  const marks = sMark
    ? [{ x: sMark.x, y: sMark.y }]
    : markX == null ? [] : markFuncs.map(f => ({ x: markX, y: evalAt(f.node, markX) }));

  /** Die Zeilen der quer gelegten Tabelle: je Größe eine. */
  const TABELLE: { key: string; label: string; zelle: (r: Row) => ReactNode }[] = [
    { key: "x", label: "x", zelle: r => <span className="font-bold" style={{ color: X_COLOR }}>{fmtX(r.x)}</span> },
    { key: "y", label: `${single?.name ?? "f"}(x)`, zelle: r => (r.y === null ? "—" : fmt(r.y)) },
    {
      key: "punkt", label: "Punkt",
      // Dieselbe Schreibweise wie am Graphen — so ist die Tabellenspalte und
      // der Punkt im Koordinatensystem als dasselbe zu erkennen.
      // Auch gesetzt: sonst stößt der Trennstrich mit einem π-Bruch zusammen
      // (»P(−3π/2/0,707)«). Gestapelt ist der Bruch klar vom Trenner zu
      // unterscheiden.
      zelle: r => r.y === null ? "—" : (
        <Tex tex={`P(\\textcolor{${X_COLOR}}{${texX(r.x)}} / ${numLatex(r.y)})`} />
      ),
    },
    {
      key: "rechnung", label: "Rechnung",
      // Der Term mit eingesetztem x, in derselben Farbe wie die x-Zeile:
      // es ist überall dieselbe Zahl.
      zelle: r => (act ? <Tex tex={substitutedLatex(act, r.x, texX)} /> : null),
    },
    {
      key: "weg", label: "",
      zelle: r => r.y === null ? null : (
        <button
          onClick={() => setWegX(r.x)}
          title={`Rechenweg für x = ${fmtX(r.x)}`}
          aria-label={`Rechenweg für x = ${fmtX(r.x)}`}
          className="text-xs w-5 h-5 rounded-full border border-line hover:border-accent hover:text-accent"
        >
          ?
        </button>
      ),
    },
  ];

  // Quadratisch? Dann lässt sich zwischen den beiden Formen umschalten. Die
  // Koeffizienten kommen aus Stützstellen, also geht das auch bei einem selbst
  // getippten Term, nicht nur bei der Vorlage.
  const quad = useMemo(() => (node ? quadraticCoeffs(node) : null), [node]);
  const formen = useMemo(() => {
    if (!quad) return null;
    return { nf: normalForm(quad), spf: vertexForm(quad) };
  }, [quad]);
  const vertexOf = useMemo(() => (quad ? vertex(quad) : { d: 0, e: 0 }), [quad]);

  const reset = () => {
    setSrc(anfang.src); setFrom(anfang.from); setTo(anfang.to);
    setStep(anfang.step); setPi(anfang.pi); setTpl(null); setZoom(null);
    setWeitere([]); setInTabelle(["f"]); setSkalaX("linear"); setSkalaY("linear");
  };

  const setTerm = (name: string, term: string) =>
    name === "f" ? setSrc(term) : setWeitere(ws => ws.map(w => (w.name === name ? { ...w, src: term } : w)));

  /** Vorlage für eine Funktion. Bei f samt Bereich wie bisher; bei g, h … nur
   *  der Term — der Bereich gehört allen gemeinsam. */
  const vorlage = (name: string, key: string) => {
    if (name === "f") return useTemplate(key);
    const t = TEMPLATES.find(x => x.key === key);
    if (!t) return;
    setTerm(name, t.build().src);
    setTpl(key);
  };

  const neueFunktion = () => {
    const name = WEITERE.find(n => !weitere.some(w => w.name === n));
    if (name) setWeitere(ws => [...ws, { name, src: "" }]);
  };
  const entferne = (name: string) => {
    setWeitere(ws => ws.filter(w => w.name !== name));
    setInTabelle(t => t.filter(n => n !== name));
  };
  const umschalten = (name: string) =>
    setInTabelle(t => (t.includes(name) ? t.filter(n => n !== name) : [...t, name]));

  // Einzelne Zeilen der Tabelle bei mehreren Funktionen: x und je Funktion die Werte.
  const mehrfach = selected.length > 1;
  const exportName = "funktionen";
  const exportTitel = drawn.map(f => `${f.name}(x) = ${kurz(f.src)}`).join("     ");
  const [exportLaeuft, setExportLaeuft] = useState(false);
  const exportiere = async (art: "svg" | "png" | "pdf") => {
    const svg = svgRef.current;
    if (!svg) return;
    setExportLaeuft(true);
    try {
      if (art === "svg") exportSvg(svg, exportName);
      else if (art === "png") await exportPng(svg, exportName);
      else await exportPdf(svg, exportName, exportTitel);
    } finally {
      setExportLaeuft(false);
    }
  };

  return (
    <div className="flex flex-col gap-5 p-6 max-w-seite mx-auto w-full">
      <div className={`flex items-start gap-3 flex-wrap ${kopf ? "justify-between" : "justify-end"}`}>
        {kopf && <div>
          <h1 className="text-2xl font-black tracking-tight">📈 Funktionen</h1>
          <p className="text-muted text-sm mt-1">
            Term eingeben, Wertetabelle und Graph entstehen mitsammen. Über die Tabelle fahren
            zeigt den Punkt, über den Graphen fahren zeigt das Wertepaar — und »?« zeigt, wie
            der Wert ausgerechnet wird.
          </p>
        </div>}
        <div className="flex items-center gap-2">
          {action}
          <button onClick={reset}
            className="text-sm border border-line rounded-lg px-3 py-1.5 hover:border-accent">
            ↺ Zurücksetzen
          </button>
        </div>
      </div>

      {/* Terme links, Koordinatensystem rechts und groß; die Wertetabelle darunter. */}
      <div className="grid gap-5 items-start lg:grid-cols-[minmax(16rem,22rem)_minmax(0,1fr)]">
        {/* Term */}
        <div className="flex flex-col gap-2">
          {/* Eine Zeile je Funktion: Name, Eingabe, Vorlage (und ✕ bei g, h …). */}
          {funcs.map(f => (
            <div key={f.name} className="flex flex-col gap-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono font-bold text-lg"
                  style={f.name !== "f" || weitere.length ? { color: FARBE[f.name] } : undefined}>
                  {f.name}(x) =
                </span>
                <input
                  value={f.src}
                  onChange={e => setTerm(f.name, e.target.value)}
                  readOnly={f.name === "f" && festerTerm !== undefined}
                  spellCheck={false}
                  autoFocus={f.name !== "f" && f.src === ""}
                  placeholder={f.name === "f" ? undefined : "z. B. x^2 - 1"}
                  aria-label={f.name === "f" ? "Funktionsterm" : `Funktionsterm ${f.name}`}
                  className="flex-1 min-w-40 bg-page border border-line rounded-lg px-3 py-2 font-mono text-lg"
                />
                {/* Wert bleibt leer: so löst auch dieselbe Vorlage nochmal aus und würfelt neu. */}
                {festerTerm === undefined && (
                  <select
                    value=""
                    onChange={e => vorlage(f.name, e.target.value)}
                    aria-label={`Vorlage für ${f.name}`}
                    title="Vorlage einsetzen — dieselbe nochmal wählen würfelt neue Zahlen"
                    className="sm:ml-auto bg-page border border-line rounded-lg px-2 py-2.5 text-sm hover:border-accent"
                  >
                    <option value="" disabled>Vorlage …</option>
                    {TEMPLATES.map(t => <option key={t.key} value={t.key}>{t.label}</option>)}
                  </select>
                )}
                {f.name !== "f" ? (
                  <button onClick={() => entferne(f.name)} title={`${f.name} entfernen`} aria-label={`${f.name} entfernen`}
                    className="text-sm text-muted hover:text-bad px-2">✕</button>
                ) : weitere.length > 0 && (
                  // Platzhalter in ✕-Breite, damit Feld und Menü mit g, h … bündig stehen
                  <span aria-hidden className="text-sm px-2 invisible">✕</span>
                )}
              </div>
              {f.src.trim() === "" && f.name !== "f" ? null
                : !f.parsed.ok
                  ? <p className="text-sm text-red-500">{f.parsed.error}</p>
                  : !hasX(f.parsed.node)
                    ? <p className="text-sm text-amber-500">In dem Term steht kein x — der Graph ist eine waagerechte Linie.</p>
                    : null}
            </div>
          ))}
          {festerTerm === undefined && weitere.length < WEITERE.length && (
            <button onClick={neueFunktion} className="self-start text-xs px-2.5 py-1 rounded-lg border border-dashed border-line hover:border-accent">
              ＋ weitere Funktion ({WEITERE.find(n => !weitere.some(w => w.name === n))}(x))
            </button>
          )}

          {/* Die Terme, wie sie in einem Heft stünden — alle nebeneinander. Die
              Eingabe bleibt Text: getippt wird »x^2«, gesetzt erscheint es hochgestellt. */}
          {drawn.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {drawn.map(f => (
                <div key={f.name} className="rounded-xl bg-page border border-line px-4 py-3 overflow-x-auto"
                  style={weitere.length ? { borderColor: FARBE[f.name] } : undefined}>
                  <Tex tex={`${f.name}(x) = ${toLatex(f.node)}`} className="text-2xl" />
                </div>
              ))}
            </div>
          )}
          {formen && festerTerm === undefined && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs text-muted mr-0.5">Form</span>
              {([["nf", "Normalform", formen.nf], ["spf", "Scheitelpunktform", formen.spf]] as const).map(
                ([key, label, term]) => (
                  <button
                    key={key}
                    onClick={() => setSrc(term)}
                    title={`f(x) = ${term}`}
                    className={`text-xs px-2.5 py-1 rounded-lg border transition-colors ${
                      src.trim() === term
                        ? "border-accent bg-accent/10 font-bold"
                        : "border-line hover:border-accent"
                    }`}
                  >
                    {label}
                  </button>
                ),
              )}
              <span className="text-xs text-muted ml-1">
                Scheitelpunkt ({fmt(vertexOf.d)} | {fmt(vertexOf.e)})
              </span>
            </div>
          )}

          {/* Auch hier feste Höhe — sonst springt die Seite beim Vorlagenwechsel. */}
          {festerTerm === undefined && <p className="text-xs text-muted min-h-8">
            {tpl
              ? <>💡 {TEMPLATES.find(t => t.key === tpl)!.hint} <span className="opacity-70">Dieselbe Vorlage nochmal wählen: neue Zahlen.</span></>
              : "Eine Vorlage wählen (Menü neben dem Term) — dieselbe nochmal wählen würfelt neue Zahlen."}
          </p>}
        </div>

        <div className="min-w-0">
          {/* Koordinatensystem */}
          <div className="card p-3">
            {/* Ausschnitt. Beide Achsen zusammen — oder jede für sich, wenn eine
                Kurve flach liegt oder aus dem Bild läuft. */}
            <div className="flex items-center gap-1.5 flex-wrap mb-2">
              <span className="text-xs text-muted mr-0.5">Ansicht</span>
              <ZoomBtn onClick={() => scale(1 / 1.4, 1 / 1.4)} title="Hineinzoomen">＋</ZoomBtn>
              <ZoomBtn onClick={() => scale(1.4, 1.4)} title="Herauszoomen">−</ZoomBtn>
              <span className="text-xs text-muted ml-1.5">x</span>
              <ZoomBtn onClick={() => scale(1 / 1.4, 1)} title="x-Achse dehnen">＋</ZoomBtn>
              <ZoomBtn onClick={() => scale(1.4, 1)} title="x-Achse stauchen">−</ZoomBtn>
              <span className="text-xs text-muted ml-1.5">y</span>
              <ZoomBtn onClick={() => scale(1, 1 / 1.4)} title="y-Achse dehnen">＋</ZoomBtn>
              <ZoomBtn onClick={() => scale(1, 1.4)} title="y-Achse stauchen">−</ZoomBtn>
              <button
                onClick={() => setZoom(null)}
                disabled={!zoom}
                title="Wieder automatisch einpassen"
                className="text-xs px-2 py-1 rounded-lg border border-line hover:border-accent disabled:opacity-40 ml-1"
              >
                Passend
              </button>
              {/* Funktionspapier: Achsen quadratisch oder logarithmisch geteilt. */}
              {([["x", skalaX, setSkalaX], ["y", skalaY, setSkalaY]] as const).map(([achse, wert, setze]) => (
                <label key={achse} className="flex items-center gap-1 text-xs text-muted ml-2">
                  {achse}-Achse
                  <select value={wert} onChange={e => setze(e.target.value as Skala)}
                    aria-label={`Teilung der ${achse}-Achse`}
                    className="bg-page border border-line rounded-lg px-1.5 py-1 text-xs text-fg hover:border-accent">
                    {SKALEN.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                  </select>
                </label>
              ))}
            </div>
            <svg
              ref={svgRef}
              viewBox={`0 0 ${W} ${H}`}
              className="w-full h-auto mx-auto"
              // Höhe ≤ 78vh über die Breite — max-h würde das Bild einrücken und die Zeigerumrechnung verschieben
              style={{ maxWidth: `calc(78vh * ${W} / ${H})`, touchAction: "none", cursor: dragging ? "grabbing" : "grab" }}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              onPointerLeave={() => { if (!drag.current) { setHoverX(null); setHoverS(null); } }}
              role="img"
              aria-label={`Graph von ${drawn.map(f => `${f.name}(x) = ${f.src}`).join(", ") || `f(x) = ${src}`}`}
            >
              {/* Raster */}
              <g stroke="var(--border)" strokeWidth={1} opacity={0.4}>
                {xTeilung.raster.map(t => (
                  <line key={`gx${t}`} x1={sx(t)} y1={M} x2={sx(t)} y2={H - M} />
                ))}
                {yTeilung.raster.map(t => (
                  <line key={`gy${t}`} x1={M} y1={sy(t)} x2={W - M} y2={sy(t)} />
                ))}
              </g>

              {/* Achsen */}
              <g stroke="var(--text)" strokeWidth={1.8}>
                <line x1={M} y1={achseY} x2={W - M} y2={achseY} />
                <line x1={achseX} y1={M} x2={achseX} y2={H - M} />
              </g>
              <g fill="var(--text-muted)" fontSize={11} style={{ fontVariantNumeric: "tabular-nums" }}>
                {xTeilung.zahlen.filter(t => Math.abs(t) > 1e-9).map(t => (
                  <text key={`tx${t}`} x={sx(t)} y={achseY + 15} textAnchor="middle">{fmtX(t)}</text>
                ))}
                {yTeilung.zahlen.filter(t => Math.abs(t) > 1e-9).map(t => (
                  <text key={`ty${t}`} x={achseX - 6} y={sy(t) + 4} textAnchor="end">{fmt(t)}</text>
                ))}
                <text x={W - M + 4} y={achseY + 4} fontWeight={700}>x</text>
                <text x={achseX + 5} y={M - 6} fontWeight={700}>y</text>
              </g>

              {/* Kurven — am Rand der Zeichenfläche abgeschnitten */}
              <defs>
                <clipPath id="funktionen-flaeche"><rect x={M} y={M} width={PLOT_W} height={PLOT_H} /></clipPath>
              </defs>
              <g clipPath="url(#funktionen-flaeche)">
                {curves.map(c => c.paths.map((d, i) => (
                  <path key={`${c.name}${i}`} d={d} fill="none" stroke={FARBE[c.name]} strokeWidth={2.5}
                    strokeLinecap="round" strokeLinejoin="round" />
                )))}
              </g>

              {/* Legende — bei mehreren Kurven, samt Schnittpunkten; so steht alles auch im Export */}
              {drawn.length > 1 && (() => {
                const zeilen = [
                  ...drawn.map(f => ({ t: `${f.name}(x) = ${kurz(f.src)}`, c: FARBE[f.name] })),
                  ...schnitte.map((p, i) => ({ t: `S${i + 1}(${fmtX(p.x)} | ${fmt(p.y)})`, c: "var(--text)" })),
                ];
                return (
                  <g transform={`translate(${M + 6}, ${M + 6})`} fontSize={12} fontWeight={700}>
                    <rect width={Math.max(...zeilen.map(z => 16 + 7 * z.t.length))} height={zeilen.length * 16 + 8}
                      rx={6} fill="var(--surface)" stroke="var(--border)" opacity={0.92} />
                    {zeilen.map((z, i) => (
                      <text key={i} x={8} y={17 + i * 16} fill={z.c}>{z.t}</text>
                    ))}
                  </g>
                );
              })()}

              {/* Schnittpunkte */}
              {schnitte.map((p, i) => (
                <g key={`s${i}`}>
                  <circle cx={sx(p.x)} cy={sy(p.y)} r={6} fill="var(--surface)" stroke="var(--text)" strokeWidth={2.2} />
                  <circle cx={sx(p.x)} cy={sy(p.y)} r={2} fill="var(--text)" />
                  <text x={sx(p.x) + 8} y={sy(p.y) + 17} fontSize={11.5} fontWeight={800} fill="var(--text)"
                    stroke="var(--surface)" strokeWidth={3.5} paintOrder="stroke">
                    S{i + 1}
                  </text>
                </g>
              ))}

              {/* Tabellenpunkte — sie sind die Brücke zur Wertetabelle */}
              {single && rows.map((r, i) =>
                r.y === null || !Number.isFinite(sx(r.x) + sy(r.y)) ? null : (
                  <circle
                    key={`p${i}`}
                    cx={sx(r.x)} cy={sy(r.y)}
                    r={hoverRow === i ? 7 : 4}
                    fill={hoverRow === i ? "#f59e0b" : FARBE[single.name]}
                    stroke="var(--surface)" strokeWidth={1.5}
                    style={{ cursor: "pointer" }}
                    onPointerEnter={() => setHoverRow(i)}
                    onPointerLeave={() => setHoverRow(null)}
                    onClick={() => { if (!swallowClick.current) setWegX(r.x); }}
                  />
                ),
              )}

              {/* Fadenkreuz */}
              {marks.map(marked => marked.y !== null && Number.isFinite(sx(marked.x) + sy(marked.y)) && (
                <g key={marked.y}>
                  <line x1={sx(marked.x)} y1={sy(marked.y)} x2={sx(marked.x)} y2={achseY}
                    stroke="#f59e0b" strokeWidth={1.2} strokeDasharray="4 3" />
                  <line x1={sx(marked.x)} y1={sy(marked.y)} x2={achseX} y2={sy(marked.y)}
                    stroke="#f59e0b" strokeWidth={1.2} strokeDasharray="4 3" />
                  <circle cx={sx(marked.x)} cy={sy(marked.y)} r={6} fill="#f59e0b" />
                  <g transform={`translate(${Math.min(sx(marked.x) + 10, W - 118)}, ${Math.max(sy(marked.y) - 26, M + 4)})`}>
                    <rect width={108} height={22} rx={5} fill="var(--bg)" stroke="#f59e0b" strokeWidth={1} />
                    <text x={54} y={15} textAnchor="middle" fontSize={12} fontWeight={700} fill="var(--text)">
                      ({fmtX(marked.x)} | {fmt(marked.y)})
                    </text>
                  </g>
                </g>
              ))}
            </svg>

            {/* Bewusst unveränderlich. Vorher stand hier abwechselnd der Hinweis
                oder die Punktangabe — zwei Texte verschiedener Länge, die je nach
                Spaltenbreite unterschiedlich oft umbrachen. Dadurch wuchs und
                schrumpfte die Seite bei jedem Überfahren der Tabelle. Die
                Koordinaten stehen ohnehin am Punkt selbst, im SVG, wo sie nichts
                umwerfen können. */}
            <p className="text-xs text-muted mt-1">
              Über den Graphen oder die Tabelle fahren zeigt den Punkt samt Koordinaten.
              Anklicken zeigt den Rechenweg. Mausrad zoomt, Ziehen verschiebt den Ausschnitt.
            </p>
            {drawn.length > 1 && (
              <div className="text-sm mt-2 flex flex-wrap gap-x-4 gap-y-1">
                <span className="font-bold">Schnittpunkte:</span>
                {schnitte.length ? schnitte.map((p, i) => (
                  <span key={i} style={{ fontVariantNumeric: "tabular-nums" }}>
                    S{i + 1}({fmtX(p.x)} | {fmt(p.y)}){" "}
                    <span className="text-muted text-xs">
                      <span style={{ color: FARBE[p.a] }}>{p.a}</span> ∩ <span style={{ color: FARBE[p.b] }}>{p.b}</span>
                    </span>
                  </span>
                )) : <span className="text-muted">keine im sichtbaren Ausschnitt</span>}
              </div>
            )}
            <div className="flex items-center gap-1.5 mt-2">
              <span className="text-xs text-muted mr-0.5">Exportieren</span>
              {(["svg", "png", "pdf"] as const).map(art => (
                <button key={art} onClick={() => exportiere(art)} disabled={exportLaeuft}
                  className="text-xs px-2.5 py-1 rounded-lg border border-line hover:border-accent disabled:opacity-40 uppercase">
                  {art}
                </button>
              ))}
            </div>
          </div>

        </div>

      </div>

      {/* Wertetabelle — quer gelegt und unter dem Diagramm: eine Zeile je
          Größe, eine Spalte je Stelle. So liest sie sich wie an der Tafel,
          und bei vielen Stellen wird waagerecht gescrollt statt in die Länge
          gezogen. Die Beschriftungsspalte bleibt dabei stehen. */}
      <div className="card p-3">
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() => setTabelleOffen(o => !o)}
            aria-expanded={tabelleOffen}
            className="text-xs font-bold uppercase tracking-wide text-muted hover:text-fg"
          >
            {tabelleOffen ? "▾" : "▸"} Wertetabelle
          </button>
          {tabelleOffen && funcs.length > 1 && (
            <div className="flex items-center gap-3 flex-wrap text-sm">
              <span className="text-xs text-muted">In der Tabelle:</span>
              {funcs.map(f => (
                <label key={f.name} className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={inTabelle.includes(f.name)} disabled={!f.node}
                    onChange={() => umschalten(f.name)} className="accent-accent" />
                  <span className="font-mono font-bold" style={{ color: FARBE[f.name] }}>{f.name}(x)</span>
                </label>
              ))}
            </div>
          )}
          {tabelleOffen && !mehrfach && (
            <button
              onClick={() => setSchritteOffen(o => !o)}
              aria-expanded={schritteOffen}
              className="text-xs text-muted hover:text-fg"
            >
              {schritteOffen ? "▾" : "▸"} Rechenschritte
            </button>
          )}
        </div>

        {/* Intervall: von, bis, Schritt — bestimmt die Stellen der Tabelle. */}
        {tabelleOffen && (
          <div className="flex items-end gap-4 flex-wrap mt-2">
            <div className="grid grid-cols-3 gap-3 max-w-md">
            {([["von", from, setFrom], ["bis", to, setTo], ["Schritt", step, setStep]] as const).map(
              ([label, val, set]) => (
                <label key={label} className="flex flex-col gap-1">
                  <span className="text-xs text-muted">
                    {label}{pi ? " · π" : ""}
                  </span>
                  <input
                    type="number" value={val} disabled={bereichFest}
                    step={pi ? 0.25 : label === "Schritt" ? 0.5 : 1}
                    min={label === "Schritt" ? 0.05 : undefined}
                    onChange={e => {
                      const v = Number(e.target.value);
                      if (Number.isFinite(v)) set(label === "Schritt" ? Math.max(0.05, v) : v);
                    }}
                    className="bg-page border border-line rounded-lg px-2 py-1.5 text-sm"
                  />
                </label>
              ),
            )}
            </div>

            <label className="flex items-center gap-2 text-sm cursor-pointer pb-1.5">
              <input type="checkbox" checked={pi} onChange={e => setPi(e.target.checked)} disabled={festerTerm !== undefined} className="accent-accent" />
              in π rechnen
            </label>
          </div>
        )}

        {!tabelleOffen ? null : !selected.length ? (
          <p className="text-xs text-muted mt-2">Keine Funktion für die Tabelle gewählt.</p>
        ) : rows.length && mehrfach ? (
          <div className="overflow-x-auto mt-2">
            <table className="text-sm border-collapse" style={{ fontVariantNumeric: "tabular-nums" }}>
              <tbody>
                {[{ name: "x" }, ...selected].map(z => (
                  <tr key={z.name} className="border-t border-line first:border-t-0">
                    <th scope="row" className="sticky left-0 z-10 bg-surface text-left font-bold pr-3 py-1 whitespace-nowrap font-mono"
                      style={{ color: z.name === "x" ? X_COLOR : FARBE[z.name] }}>
                      {z.name === "x" ? "x" : `${z.name}(x)`}
                    </th>
                    {rows.map((r, i) => {
                      const y = "node" in z ? evalAt(z.node, r.x) : null;
                      return (
                        <td key={i}
                          onPointerEnter={() => setHoverRow(i)}
                          onPointerLeave={() => setHoverRow(null)}
                          className="px-2 py-1 border-l border-line whitespace-nowrap cursor-pointer text-center"
                          style={hoverRow === i || hoverX === r.x ? { background: "rgba(245,158,11,0.15)" } : undefined}
                        >
                          {z.name === "x"
                            ? <span className="font-bold" style={{ color: X_COLOR }}>{fmtX(r.x)}</span>
                            : y === null ? "—" : fmt(y)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : rows.length ? (
          <div className="overflow-x-auto mt-2">
            <table className="text-sm border-collapse" style={{ fontVariantNumeric: "tabular-nums" }}>
              <tbody>
                {TABELLE.filter(z => schritteOffen || (z.key !== "rechnung" && z.key !== "weg")).map(zeile => (
                  <tr key={zeile.key} className="border-t border-line first:border-t-0">
                    <th
                      scope="row"
                      className="sticky left-0 z-10 bg-surface text-left font-bold
                        pr-3 py-1 whitespace-nowrap text-muted"
                      style={zeile.key === "x" ? { color: X_COLOR } : undefined}
                    >
                      {zeile.label}
                    </th>
                    {rows.map((r, i) => (
                      <td
                        key={i}
                        onPointerEnter={() => setHoverRow(i)}
                        onPointerLeave={() => setHoverRow(null)}
                        className="px-2 py-1 border-l border-line whitespace-nowrap cursor-pointer text-center"
                        style={hoverRow === i || hoverX === r.x ? { background: "rgba(245,158,11,0.15)" } : undefined}
                      >
                        {zeile.zelle(r)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-muted mt-2">
            Kein Bereich — »von« muss kleiner als »bis« sein.
          </p>
        )}

        {tabelleOffen && rows.some(r => r.y === null) && (
          <p className="text-xs text-muted mt-2">
            — heißt: dort ist die Funktion nicht definiert.
          </p>
        )}
      </div>

      {wegX !== null && act && (
        <Rechenweg node={act} x={wegX} fmtValue={texX} onClose={() => setWegX(null)} />
      )}
    </div>
  );
}
