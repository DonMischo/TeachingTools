"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { wahl, type Vorgabe } from "@/lib/vorgabe";
import { SimKopf } from "@/components/SimKopf";
import { useStandMelden } from "@/hooks/useSimStand";
import { useLexiOrt } from "@/components/begleiterin/useLexiOrt";

const ROWS = 10;
const COLS = 10;
// All geometry below is in SVG viewBox units — the board is drawn once and
// scaled to fit its container, so it never overflows (no scrollbar).
const BEAD = 30; // slot width (bead diameter 26 + gap)
const BR = 13; // bead radius
const SLACK = BEAD * COLS; // a full row of travel (10× bead) like a real abacus
const TRACK_W = COLS * BEAD + SLACK;
const ROW_H = 42; // vertical space per wire
const LABEL_L = 150; // left value-label column
const LABEL_R = 185; // right contribution column
const GAP = 16;
const TX = LABEL_L + GAP; // track left edge
const VBW = TX + TRACK_W + GAP + LABEL_R; // viewBox width
const VBH = ROWS * ROW_H; // viewBox height

type Mode = "single" | "place";

function fmt(n: number) {
  return n.toLocaleString("de-DE");
}

/**
 * Linke Kanten der 10 Kugeln einer Reihe: `aktiv` Kugeln liegen links, der Rest rechts.
 * Beim Ziehen folgt Kugel `zug.i` dem Finger und schiebt ihre Nachbarn vor sich her.
 */
export function lageInReihe(aktiv: number, zug: { i: number; x: number } | null): number[] {
  const lage = Array.from({ length: COLS }, (_, i) => (i < aktiv ? i * BEAD : TRACK_W - (COLS - i) * BEAD));
  if (!zug) return lage;
  const x = Math.max(zug.i * BEAD, Math.min(zug.i * BEAD + SLACK, zug.x));
  return lage.map((eigen, j) => {
    const mit = x + (j - zug.i) * BEAD;
    return j < zug.i ? Math.min(eigen, mit) : j > zug.i ? Math.max(eigen, mit) : x;
  });
}

/**
 * `vorgabe` (TaskCrawler-Station): `{ reiter: "single" | "place" }` legt die Ansicht fest
 * (»Alle gleich« / »Stellenwert«) und blendet die Umschaltung aus.
 */
export default function Abakus({ action, vorgabe }: { action?: ReactNode; vorgabe?: Vorgabe }) {
  const festerModus = wahl(vorgabe, "reiter", ["single", "place"] as const);
  // One physical abacus: how many beads are pushed to the active (left) side per row.
  const [active, setActive] = useState<number[]>(() => Array(ROWS).fill(0));
  const [mode, setMode] = useState<Mode>(festerModus ?? "single");
  useLexiOrt(mode); // Lexis Rundgänge (src/module/abacus/lexi.json)

  // Value per bead for a given row. Bottom row = ones, magnitude grows upward.
  const perBead = (row: number) => (mode === "single" ? 1 : Math.pow(10, ROWS - 1 - row));

  const contributions = active.map((a, r) => a * perBead(r));
  const total = useMemo(
    () => contributions.reduce((s, c) => s + c, 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [active, mode],
  );

  // Sitzung: jede gelegte Zahl, sobald die Kugeln 1,5 s ruhen.
  const name = mode === "single" ? "Alle gleich" : "Stellenwert";
  const { melden } = useStandMelden("abacus", `${name}: ${fmt(total)}`);
  useEffect(() => {
    if (total === 0) return;
    const t = setTimeout(() => melden.erkundet(`${name}: ${fmt(total)} gelegt`, "gelegt"), 1500);
    return () => clearTimeout(t);
  }, [total, name, melden]);

  function clickBead(row: number, index: number) {
    setActive(prev => {
      const next = [...prev];
      // Clicking an active bead pulls it (and everything after) back;
      // clicking an inactive bead pushes it (and everything before) over.
      next[row] = index < prev[row] ? index : index + 1;
      return next;
    });
  }

  // Schieben: erst ab 8 Bildschirm-Pixeln ist es ein Ziehen, darunter bleibt es ein Klick (zittrige Finger).
  const [zug, setZug] = useState<{ r: number; i: number; x: number } | null>(null);
  const griff = useRef<{ r: number; i: number; id: number; start: number; ab: number; weg: number } | null>(null);
  const gezogen = useRef(false);

  function greifen(e: React.PointerEvent<SVGGElement>, r: number, i: number) {
    if (e.button || e.isPrimary === false) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    gezogen.current = false;
    griff.current = { r, i, id: e.pointerId, start: e.clientX, ab: lageInReihe(active[r], null)[i], weg: 0 };
  }

  function schieben(e: React.PointerEvent<SVGGElement>) {
    const g = griff.current;
    if (!g || g.id !== e.pointerId) return;
    const breite = e.currentTarget.ownerSVGElement?.getBoundingClientRect().width || VBW;
    const dx = (e.clientX - g.start) * (VBW / breite);
    if (!gezogen.current && Math.abs(e.clientX - g.start) < 8) return;
    gezogen.current = true;
    const x = lageInReihe(active[g.r], { i: g.i, x: g.ab + dx })[g.i];
    g.weg = x - g.ab;
    setZug({ r: g.r, i: g.i, x });
  }

  function loslassen(e: React.PointerEvent<SVGGElement>, abgebrochen = false) {
    const g = griff.current;
    if (!g || g.id !== e.pointerId) return;
    griff.current = null;
    setZug(null);
    if (abgebrochen || Math.abs(g.weg) <= SLACK / 4) return;
    setzen(g.r, g.weg < 0 ? g.i + 1 : g.i);
  }

  function setzen(row: number, anzahl: number) {
    setActive(prev => prev.map((a, r) => (r === row ? Math.max(0, Math.min(COLS, anzahl)) : a)));
  }

  function taste(e: React.KeyboardEvent, r: number) {
    const ziel: Record<string, number> = {
      ArrowLeft: active[r] + 1, ArrowUp: active[r] + 1,
      ArrowRight: active[r] - 1, ArrowDown: active[r] - 1,
      Home: 0, End: COLS,
    };
    if (!(e.key in ziel)) return;
    e.preventDefault();
    setzen(r, ziel[e.key]);
  }

  const reset = () => setActive(Array(ROWS).fill(0));

  return (
    <div className="page">
      <SimKopf titel={<>🧮 Abakus</>}
        action={<>
          {action}
          <button
            onClick={reset}
            className="text-sm border border-line rounded-lg px-3 py-1.5 hover:border-accent"
          >
            ↺ Zurücksetzen
          </button>
        </>}>
        Schiebe die Kugeln und lies die Zahl ab. Wechsle zwischen „Alle gleich" und
        „Stellenwert" — dieselben Kugeln, zwei Zahlen.
      </SimKopf>

      {/* Mode switch */}
      {!festerModus && <div className="inline-flex self-start rounded-xl border border-line p-1 bg-surface">
        {([
          ["single", "Alle gleich", "jede Kugel = 1, zusammen bis 100"],
          ["place", "Stellenwert", "Reihen = Einer, Zehner, Hunderter …"],
        ] as const).map(([m, label, hint]) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            title={hint}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              mode === m
                ? "bg-accent text-accent-fg"
                : "text-muted hover:text-fg"
            }`}
          >
            {label}
          </button>
        ))}
      </div>}

      {/* Digit readout */}
      <div className="card px-6 py-5 flex items-baseline gap-3">
        <span className="text-xs uppercase tracking-widest text-muted">Wert</span>
        <span className="text-4xl sm:text-5xl font-black tabular-nums" style={{ color: "var(--accent)" }}>
          {fmt(total)}
        </span>
      </div>

      {/* Abacus board — one scalable SVG, fits any width without a scrollbar */}
      <div className="card p-4">
        <svg
          viewBox={`0 0 ${VBW} ${VBH}`}
          className="w-full h-auto mx-auto"
          style={{ maxWidth: `calc(60vh * ${VBW} / ${VBH})`, touchAction: "pan-y" }}
          role="group"
          aria-label="Abakus"
        >
          <defs>
            <radialGradient id="beadRed" cx="0.35" cy="0.3" r="0.75">
              <stop offset="0" stopColor="#ffffff" stopOpacity="0.6" />
              <stop offset="0.4" stopColor="#e0524a" />
              <stop offset="1" stopColor="#c33d36" />
            </radialGradient>
            <radialGradient id="beadBlue" cx="0.35" cy="0.3" r="0.75">
              <stop offset="0" stopColor="#ffffff" stopOpacity="0.6" />
              <stop offset="0.4" stopColor="#4a78d0" />
              <stop offset="1" stopColor="#3a5fb0" />
            </radialGradient>
          </defs>

          {active.map((a, r) => {
            const cy = r * ROW_H + ROW_H / 2;
            const contrib = contributions[r];
            const lage = lageInReihe(a, zug?.r === r ? zug : null);
            return (
              <g
                key={r}
                role="slider"
                tabIndex={0}
                aria-label={`Reihe ${r + 1}`}
                aria-valuemin={0}
                aria-valuemax={COLS}
                aria-valuenow={a}
                aria-valuetext={`${a} ${a === 1 ? "Kugel" : "Kugeln"} links, Wert ${fmt(contrib)}`}
                onKeyDown={e => taste(e, r)}
                className="group outline-none"
              >
                {/* Fokusring */}
                <rect
                  x={TX - 4} y={cy - ROW_H / 2 + 2} width={TRACK_W + 8} height={ROW_H - 4} rx={8}
                  fill="none" stroke="var(--accent)" strokeWidth={3}
                  className="opacity-0 group-focus-visible:opacity-100"
                />

                {/* per-bead value */}
                <text
                  x={LABEL_L} y={cy} textAnchor="end" dominantBaseline="central"
                  fontSize={18} fontWeight={600} fill="var(--text-muted)"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {fmt(perBead(r))}
                </text>

                {/* wire */}
                <line
                  x1={TX} y1={cy} x2={TX + TRACK_W} y2={cy}
                  stroke="var(--border)" strokeWidth={3} strokeLinecap="round"
                />

                {/* beads */}
                {Array.from({ length: COLS }, (_, i) => {
                  const isActive = i < a;
                  const cx = TX + lage[i] + BEAD / 2;
                  return (
                    <g
                      key={i}
                      onClick={() => { if (!gezogen.current) clickBead(r, i); }}
                      onPointerDown={e => greifen(e, r, i)}
                      onPointerMove={schieben}
                      onPointerUp={e => loslassen(e)}
                      onPointerCancel={e => loslassen(e, true)}
                      style={{
                        transform: `translateX(${cx}px)`,
                        transition: zug?.r === r ? "none" : "transform 0.22s ease-out",
                        cursor: "pointer",
                      }}
                    >
                      <circle
                        cx={0} cy={cy} r={BR}
                        fill={i < 5 ? "url(#beadRed)" : "url(#beadBlue)"}
                        stroke="#00000022" strokeWidth={1}
                        opacity={isActive ? 1 : 0.92}
                        aria-label={`Reihe ${r + 1}, Kugel ${i + 1}`}
                      />
                    </g>
                  );
                })}

                {/* row contribution */}
                <text
                  x={TX + TRACK_W + GAP} y={cy} textAnchor="start" dominantBaseline="central"
                  fontSize={18} fill={a > 0 ? "var(--text)" : "var(--text-muted)"}
                  fontWeight={a > 0 ? 600 : 400} opacity={a > 0 ? 1 : 0.5}
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {mode === "single" ? a : contrib > 0 ? `= ${fmt(contrib)}` : "0"}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <p className="text-xs text-muted">
        {mode === "single"
          ? "Jede der 100 Kugeln zählt 1 — zusammen ergeben alle 100."
          : "Jede Reihe ist eine Stelle: unten die Einer, darüber Zehner, Hunderter und so weiter."}
      </p>
    </div>
  );
}
