"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import RuheSafari from "@/components/ruhesafari/RuheSafari";
import { useAuth } from "@/contexts/AuthContext";
import { htmlZuMarkdown, notizHtml, TABELLE, umschliessen, zeilenPraefix } from "@/lib/notizenMarkdown";

// ── Widget registry ────────────────────────────────────────────────────────

type WidgetId = "clock" | "timer" | "stopwatch" | "workmode" | "notes";

type WidgetMeta = { id: WidgetId; label: string; defaultPos: { x: number; y: number } };

const WIDGETS: WidgetMeta[] = [
  { id: "clock",     label: "Uhr",         defaultPos: { x: 40,  y: 40  } },
  { id: "timer",     label: "Timer",       defaultPos: { x: 300, y: 40  } },
  { id: "stopwatch", label: "Stoppuhr",    defaultPos: { x: 600, y: 40  } },
  { id: "workmode",  label: "Arbeitsform", defaultPos: { x: 40,  y: 320 } },
  { id: "notes",     label: "Notizen",     defaultPos: { x: 300, y: 320 } },
];

// ── Persistence ────────────────────────────────────────────────────────────

/** scale: Größe des Widgets (1 = normal), an der Ecke unten rechts gezogen */
type SavedWidget = { enabled: boolean; x: number; y: number; scale?: number };
type SavedState  = Record<WidgetId, SavedWidget>;

const STORAGE_KEY = "classroom_widgets_v1";

function defaultState(): SavedState {
  return Object.fromEntries(
    WIDGETS.map(w => [w.id, { enabled: true, x: w.defaultPos.x, y: w.defaultPos.y, scale: 1 }])
  ) as SavedState;
}

function loadState(): SavedState {
  const defaults = defaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    // Merge over defaults so widgets added after a user's last visit
    // (e.g. workmode/notes) get sane positions instead of being undefined.
    if (raw) return { ...defaults, ...JSON.parse(raw) };
  } catch {}
  return defaults;
}

function saveState(s: SavedState) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch {}
}

// ── Drag hook ──────────────────────────────────────────────────────────────

function useDraggable(
  id: WidgetId,
  pos: { x: number; y: number },
  onMove: (id: WidgetId, x: number, y: number) => void,
) {
  const dragging = useRef<{ startX: number; startY: number; ox: number; oy: number } | null>(null);

  const onMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    dragging.current = { startX: e.clientX, startY: e.clientY, ox: pos.x, oy: pos.y };

    function move(ev: MouseEvent) {
      if (!dragging.current) return;
      const nx = Math.max(0, dragging.current.ox + ev.clientX - dragging.current.startX);
      const ny = Math.max(0, dragging.current.oy + ev.clientY - dragging.current.startY);
      onMove(id, nx, ny);
    }
    function up() {
      dragging.current = null;
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    }
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  }, [id, pos.x, pos.y, onMove]);

  return { onMouseDown };
}

// ── Widget shell ───────────────────────────────────────────────────────────

const SCALE_MIN = 0.5;
const SCALE_MAX = 4;

function WidgetShell({
  id, label, pos, onMove, onScale, children,
}: {
  id: WidgetId; label: string; pos: { x: number; y: number; scale?: number };
  onMove: (id: WidgetId, x: number, y: number) => void;
  onScale: (id: WidgetId, scale: number) => void;
  children: React.ReactNode;
}) {
  const { onMouseDown } = useDraggable(id, pos, onMove);
  const box = useRef<HTMLDivElement>(null);
  const scale = pos.scale ?? 1;

  // Ecke unten rechts ziehen: das ganze Widget wächst mit (Schrift, Uhr, Notizen)
  function startScale(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const el = box.current;
    if (!el) return;
    const start = { x: e.clientX, y: e.clientY, s: scale, w: el.offsetWidth, h: el.offsetHeight };
    function move(ev: MouseEvent) {
      const fx = (start.w * start.s + ev.clientX - start.x) / (start.w * start.s);
      const fy = (start.h * start.s + ev.clientY - start.y) / (start.h * start.s);
      const s = Math.min(SCALE_MAX, Math.max(SCALE_MIN, start.s * Math.max(fx, fy)));
      onScale(id, Math.round(s * 100) / 100);
    }
    function up() {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    }
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  }

  return (
    <div
      ref={box}
      className="card absolute shadow-xl select-none"
      style={{ left: pos.x, top: pos.y, minWidth: 220, transform: `scale(${scale})`, transformOrigin: "top left" }}
    >
      {/* Drag handle */}
      <div
        onMouseDown={onMouseDown}
        className="flex items-center gap-2 px-4 py-2 border-b border-line cursor-grab active:cursor-grabbing rounded-t-2xl"
        style={{ background: "var(--surface-hover)" }}
      >
        <span className="text-muted text-xs select-none">⠿</span>
        <span className="text-xs font-semibold text-muted uppercase tracking-wider">{label}</span>
      </div>
      <div className="p-4">
        {children}
      </div>
      <div
        onMouseDown={startScale}
        onDoubleClick={() => onScale(id, 1)}
        title="Ziehen zum Vergrößern/Verkleinern, Doppelklick = normale Größe"
        aria-label={`${label}: Größe ändern`}
        className="absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize text-muted text-[10px] leading-none flex items-end justify-end pr-0.5 pb-0.5 hover:text-fg"
      >
        ◢
      </div>
    </div>
  );
}

// ── Clock widget ───────────────────────────────────────────────────────────

function ClockWidget() {
  // Zeit erst im Browser: die Uhr des Servers passt nie zur ersten Anzeige
  const [time, setTime] = useState<Date | null>(null);
  useEffect(() => {
    setTime(new Date());
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="text-center">
      <div className="text-5xl font-black tabular-nums tracking-tight text-fg">
        {time ? time.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "--:--:--"}
      </div>
      <div className="text-xs text-muted mt-1">
        {time ? time.toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" }) : String.fromCharCode(160)}
      </div>
    </div>
  );
}

// ── Timer widget ───────────────────────────────────────────────────────────

/** Zahlenfeld mit zwei Stellen (05, 00): tippen ersetzt, Pfeile zählen */
function ZweiStellen({ wert, max, label, onChange }: { wert: number; max: number; label: string; onChange: (v: number) => void }) {
  return (
    <input type="text" inputMode="numeric" aria-label={label} maxLength={2}
      className="input w-12 text-center text-sm py-1 tabular-nums"
      value={String(wert).padStart(2, "0")}
      onFocus={e => e.target.select()}
      onChange={e => onChange(Math.min(max, Math.max(0, parseInt(e.target.value.replace(/\D/g, "").slice(-2)) || 0)))}
      onKeyDown={e => {
        if (e.key === "ArrowUp") { e.preventDefault(); onChange(Math.min(max, wert + 1)); }
        if (e.key === "ArrowDown") { e.preventDefault(); onChange(Math.max(0, wert - 1)); }
      }} />
  );
}

const zwei = (n: number) => String(n).padStart(2, "0");

function TimerWidget() {
  const [hours, setHours] = useState(0);
  const [minutes, setMinutes] = useState(5);
  const [seconds, setSeconds] = useState(0);
  const [remaining, setRemaining] = useState<number | null>(null); // ms
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const totalMs = remaining ?? (hours * 3600 + minutes * 60 + seconds) * 1000;
  const totalSet = (hours * 3600 + minutes * 60 + seconds) * 1000;
  const pct = totalSet > 0 ? Math.max(0, (totalMs / totalSet) * 100) : 0;

  const display = remaining != null ? remaining : totalMs;
  const hh = Math.floor(display / 3600000);
  const mm = zwei(Math.floor((display % 3600000) / 60000));
  const ss = zwei(Math.floor((display % 60000) / 1000));
  const mitStunden = hours > 0 || hh > 0;

  function start() {
    const ms = remaining ?? (hours * 3600 + minutes * 60 + seconds) * 1000;
    if (ms <= 0) return;
    setRemaining(ms);
    setRunning(true);
    setFinished(false);
    const end = Date.now() + ms;
    intervalRef.current = setInterval(() => {
      const left = end - Date.now();
      if (left <= 0) {
        setRemaining(0);
        setRunning(false);
        setFinished(true);
        clearInterval(intervalRef.current!);
      } else {
        setRemaining(left);
      }
    }, 100);
  }

  function pause() {
    setRunning(false);
    if (intervalRef.current) clearInterval(intervalRef.current);
  }

  function reset() {
    if (intervalRef.current) clearInterval(intervalRef.current);
    setRunning(false);
    setRemaining(null);
    setFinished(false);
  }

  useEffect(() => {
    if (!finished) return;
    try {
      const ctx = new AudioContext();
      const beeps = [0, 0.35, 0.7];
      beeps.forEach(delay => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain); gain.connect(ctx.destination);
        osc.type = "sine";
        osc.frequency.value = 880;
        gain.gain.setValueAtTime(0.5, ctx.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + 0.3);
        osc.start(ctx.currentTime + delay);
        osc.stop(ctx.currentTime + delay + 0.3);
      });
    } catch {}
  }, [finished]);

  useEffect(() => () => { if (intervalRef.current) clearInterval(intervalRef.current); }, []);

  // Ring dimensions
  const r = 52, cx = 64, cy = 64;
  const circumference = 2 * Math.PI * r;
  const dash = circumference * (pct / 100);

  return (
    <div className="flex flex-col items-center gap-3">
      <svg width="128" height="128" style={{ transform: "rotate(-90deg)" }}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--border)" strokeWidth="8"/>
        <circle cx={cx} cy={cy} r={r} fill="none"
          stroke={finished ? "#f87171" : "var(--accent)"}
          strokeWidth="8"
          strokeDasharray={`${dash} ${circumference}`}
          strokeLinecap="round"
          style={{ transition: "stroke-dasharray 0.1s linear" }}
        />
        <text
          x={cx} y={cy}
          textAnchor="middle" dominantBaseline="middle"
          fill="var(--text)"
          style={{ transform: "rotate(90deg)", transformOrigin: `${cx}px ${cy}px`, fontSize: mitStunden ? 19 : 24, fontWeight: 700, fontFamily: "monospace" }}
        >
          {mitStunden ? `${zwei(hh)}:` : ""}{mm}:{ss}
        </text>
      </svg>

      {!running && remaining == null && (
        <div className="flex gap-1.5 items-center">
          <ZweiStellen wert={hours} max={23} label="Stunden" onChange={setHours} />
          <span className="text-muted">:</span>
          <ZweiStellen wert={minutes} max={59} label="Minuten" onChange={setMinutes} />
          <span className="text-muted">:</span>
          <ZweiStellen wert={seconds} max={59} label="Sekunden" onChange={setSeconds} />
        </div>
      )}

      {finished && (
        <div className="text-red-400 text-sm font-bold animate-pulse">Zeit abgelaufen!</div>
      )}

      <div className="flex gap-2">
        {!running ? (
          <button onClick={start} disabled={totalMs <= 0} className="btn-primary text-sm py-1 px-4">
            {remaining != null && !finished ? "Weiter" : "Start"}
          </button>
        ) : (
          <button onClick={pause} className="btn-secondary text-sm py-1 px-4">Pause</button>
        )}
        {(running || remaining != null) && (
          <button onClick={reset} className="text-sm border border-line rounded-xl px-3 py-1 hover:bg-surface-hover">
            Reset
          </button>
        )}
      </div>
    </div>
  );
}

// ── Stopwatch widget ───────────────────────────────────────────────────────

function StopwatchWidget() {
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [laps, setLaps] = useState<number[]>([]);
  const startRef = useRef<number>(0);
  const baseRef = useRef<number>(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  function fmt(ms: number) {
    const m = Math.floor(ms / 60000).toString().padStart(2, "0");
    const s = Math.floor((ms % 60000) / 1000).toString().padStart(2, "0");
    const cs = Math.floor((ms % 1000) / 10).toString().padStart(2, "0");
    return `${m}:${s}.${cs}`;
  }

  function start() {
    startRef.current = Date.now();
    setRunning(true);
    intervalRef.current = setInterval(() => {
      setElapsed(baseRef.current + (Date.now() - startRef.current));
    }, 50);
  }

  function pause() {
    setRunning(false);
    baseRef.current += Date.now() - startRef.current;
    if (intervalRef.current) clearInterval(intervalRef.current);
  }

  function reset() {
    setRunning(false);
    if (intervalRef.current) clearInterval(intervalRef.current);
    baseRef.current = 0;
    setElapsed(0);
    setLaps([]);
  }

  function lap() {
    setLaps(prev => [elapsed, ...prev]);
  }

  useEffect(() => () => { if (intervalRef.current) clearInterval(intervalRef.current); }, []);

  return (
    <div className="flex flex-col items-center gap-3 min-w-[200px]">
      <div className="text-4xl font-black tabular-nums tracking-tight">{fmt(elapsed)}</div>
      <div className="flex gap-2">
        {!running ? (
          <button onClick={start} className="btn-primary text-sm py-1 px-4">Start</button>
        ) : (
          <>
            <button onClick={pause} className="btn-secondary text-sm py-1 px-3">Pause</button>
            <button onClick={lap} className="text-sm border border-line rounded-xl px-3 py-1 hover:bg-surface-hover">Runde</button>
          </>
        )}
        {(elapsed > 0 && !running) && (
          <button onClick={reset} className="text-sm border border-line rounded-xl px-3 py-1 hover:bg-surface-hover">Reset</button>
        )}
      </div>
      {laps.length > 0 && (
        <div className="w-full max-h-32 overflow-y-auto flex flex-col gap-0.5 mt-1">
          {laps.map((l, i) => (
            <div key={i} className="flex justify-between text-xs text-muted px-1">
              <span>Runde {laps.length - i}</span>
              <span className="font-mono">{fmt(l)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Workmode widget ────────────────────────────────────────────────────────

type WorkMode = "einzel" | "partner" | "gruppe" | "plenum";
const WORK_MODES: { id: WorkMode; label: string }[] = [
  { id: "einzel",  label: "Einzelarbeit" },
  { id: "partner", label: "Partnerarbeit" },
  { id: "gruppe",  label: "Gruppenarbeit" },
  { id: "plenum",  label: "Plenum" },
];

// Figuren im Streifen /begleiterin/mitschueler.png (64 × 64 je Figur, 0 = Lexi),
// erzeugt von scripts/begleiterin/arbeitsform.py
const MITSCHUELER = 10;
type Platz = { x: number; y: number; gespiegelt?: boolean; lexi?: boolean };
/** Aufstellung je Arbeitsform in einem Feld 128 × 96, hinten zuerst */
const AUFSTELLUNG: Record<WorkMode, Platz[]> = {
  einzel:  [{ x: 32, y: 24, lexi: true }],
  partner: [{ x: 4, y: 24, lexi: true }, { x: 60, y: 24, gespiegelt: true }],
  gruppe:  [{ x: 16, y: 0 }, { x: 48, y: 0, gespiegelt: true }, { x: 0, y: 32, lexi: true }, { x: 64, y: 32, gespiegelt: true }],
  plenum:  [{ x: 0, y: 32 }, { x: 64, y: 32, gespiegelt: true }, { x: 32, y: 30, lexi: true }],
};

function mische(): number[] {
  const n = Array.from({ length: MITSCHUELER }, (_, i) => i + 1);
  for (let i = n.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [n[i], n[j]] = [n[j], n[i]];
  }
  return n;
}

/** Lexi und zufällig gewählte Mitschüler·innen in der Aufstellung der Arbeitsform. */
function ArbeitsformBild({ mode, breite, wer }: { mode: WorkMode; breite: number; wer: number[] }) {
  const k = breite / 128;
  let naechste = 0;
  return (
    <div aria-hidden className="relative" style={{ width: breite, height: 96 * k }}>
      {mode === "plenum" && (
        <div className="absolute" style={{
          left: 10 * k, top: 4 * k, width: 108 * k, height: 42 * k, background: "#2f6048",
          border: `${2 * k}px solid #8b5e34`, boxSizing: "border-box",
        }} />
      )}
      {AUFSTELLUNG[mode].map((p, i) => {
        const figur = p.lexi ? 0 : (wer[naechste++ % wer.length] ?? 1);
        return (
          <div key={i} className="absolute" style={{
            left: p.x * k, top: p.y * k, width: 64 * k, height: 64 * k,
            backgroundImage: "url(/begleiterin/mitschueler.png)",
            backgroundSize: `${(MITSCHUELER + 1) * 64 * k}px ${64 * k}px`,
            backgroundPosition: `${-figur * 64 * k}px 0`,
            imageRendering: "pixelated",
            transform: p.gespiegelt ? "scaleX(-1)" : undefined,
          }} />
        );
      })}
    </div>
  );
}

const WORKMODE_KEY = "classroom_workmode_v1";

function WorkModeWidget() {
  const [mode, setMode] = useState<WorkMode | null>(null);
  // Wer neben Lexi steht, wird bei jeder Wahl neu gemischt (erst im Browser: Zufall passt nicht zum Server)
  const [wer, setWer] = useState<number[]>([1, 2, 3]);
  useEffect(() => { setWer(mische()); }, []);
  useEffect(() => {
    try { setMode((localStorage.getItem(WORKMODE_KEY) as WorkMode) || null); } catch {}
  }, []);

  function select(m: WorkMode) {
    setMode(m);
    setWer(mische());
    try { localStorage.setItem(WORKMODE_KEY, m); } catch {}
  }

  const active = WORK_MODES.find(m => m.id === mode);

  return (
    <div className="flex flex-col items-center gap-3 min-w-[220px]">
      {active && (
        <div className="text-center flex flex-col items-center">
          <ArbeitsformBild mode={active.id} breite={192} wer={wer} />
          <div className="text-sm font-semibold mt-1">{active.label}</div>
        </div>
      )}
      <div className="grid grid-cols-4 gap-2">
        {WORK_MODES.map(m => (
          <button key={m.id} onClick={() => select(m.id)} title={m.label}
            aria-label={m.label} aria-pressed={mode === m.id}
            className={`w-14 h-12 rounded-xl border flex items-center justify-center transition-colors ${
              mode === m.id ? "border-accent bg-accent/10" : "border-line hover:border-muted"
            }`}>
            <ArbeitsformBild mode={m.id} breite={48} wer={wer} />
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Notes widget (Markdown) ────────────────────────────────────────────────

const NOTES_KEY = "classroom_notes_v1";      // alt: Tiptap-HTML
const NOTES_MD_KEY = "classroom_notes_md_v1";

const NOTIZ_STIL = [
  "text-sm leading-relaxed min-h-[100px] max-h-[320px] overflow-y-auto rounded-lg border border-line p-2 bg-page select-text",
  "[&_p]:my-1 [&_h1]:text-lg [&_h1]:font-bold [&_h2]:text-base [&_h2]:font-semibold [&_h3]:font-semibold",
  "[&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li.aufgabe]:list-none [&_li.aufgabe]:-ml-5 [&_li.erledigt]:text-muted [&_li.erledigt]:line-through",
  "[&_table]:border-collapse [&_table]:my-1 [&_th]:border [&_th]:border-line [&_th]:px-2 [&_th]:py-0.5 [&_th]:bg-surface-hover",
  "[&_td]:border [&_td]:border-line [&_td]:px-2 [&_td]:py-0.5 [&_code]:font-mono [&_code]:bg-surface-hover [&_code]:px-1 [&_code]:rounded",
  "[&_pre]:bg-surface-hover [&_pre]:p-2 [&_pre]:rounded [&_blockquote]:border-l-2 [&_blockquote]:border-line [&_blockquote]:pl-2 [&_blockquote]:italic",
  "[&_a]:text-accent [&_a]:underline [&_hr]:border-line",
].join(" ");

function loadNotes(): string {
  try {
    const md = localStorage.getItem(NOTES_MD_KEY);
    if (md != null) return md;
    const alt = localStorage.getItem(NOTES_KEY);
    return alt ? htmlZuMarkdown(alt) : "";
  } catch { return ""; }
}

type Auswahl = { text: string; von: number; bis: number };

function NotesWidget() {
  const [text, setText] = useState("");
  const [edit, setEdit] = useState(false);
  useEffect(() => {
    const t = loadNotes();
    setText(t);
    setEdit(t === "");
  }, []);
  const feld = useRef<HTMLTextAreaElement>(null);

  function save(t: string) {
    setText(t);
    try { localStorage.setItem(NOTES_MD_KEY, t); } catch {}
  }

  // Formatieren wirkt auf die Markierung im Textfeld
  function apply(f: (t: string, von: number, bis: number) => Auswahl) {
    const el = feld.current;
    if (!el) return;
    const r = f(text, el.selectionStart, el.selectionEnd);
    save(r.text);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(r.von, r.bis); });
  }
  const wrap = (vor: string) => apply((t, a, b) => umschliessen(t, a, b, vor));
  const prefix = (p: string | ((i: number) => string)) => apply((t, a, b) => zeilenPraefix(t, a, b, p));
  const insert = (s: string) => apply((t, a, b) => ({ text: t.slice(0, a) + s + t.slice(b), von: a + s.length, bis: a + s.length }));

  const knopf = (titel: string, inhalt: React.ReactNode, onClick: () => void) => (
    <button key={titel} type="button" title={titel} aria-label={titel} onMouseDown={e => e.preventDefault()} onClick={onClick}
      className="min-w-7 h-7 px-1 rounded-sm border border-line text-xs text-muted hover:text-fg flex items-center justify-center">{inhalt}</button>
  );

  return (
    <div className="flex flex-col gap-2 min-w-[280px]">
      <div className="flex flex-wrap gap-1 items-center" role="toolbar" aria-label="Formatierung">
        {edit && <>
          {knopf("Fett", <b>B</b>, () => wrap("**"))}
          {knopf("Kursiv", <i>I</i>, () => wrap("*"))}
          {knopf("Durchgestrichen", <s>S</s>, () => wrap("~~"))}
          {knopf("Überschrift", "H", () => prefix("## "))}
          {knopf("Aufzählung", "•", () => prefix("- "))}
          {knopf("Nummerierte Liste", "1.", () => prefix(i => `${i + 1}. `))}
          {knopf("Aufgabenliste", "☐", () => prefix("- [ ] "))}
          {knopf("Tabelle einfügen", "▦", () => insert(TABELLE))}
          {knopf("Code", "</>", () => wrap("`"))}
        </>}
        <span className="flex-1" />
        <button type="button" onClick={() => setEdit(e => !e)} className="text-xs text-muted hover:text-fg px-1">
          {edit ? "👁 Ansicht" : "✎ Bearbeiten"}
        </button>
      </div>
      {edit
        ? <textarea ref={feld} value={text} onChange={e => save(e.target.value)} aria-label="Notizen (Markdown)"
            placeholder="Markdown: **fett**, *kursiv*, - Liste, | Tabelle |"
            className="input font-mono text-sm min-h-[140px] min-w-[260px] resize select-text" />
        : <div className={NOTIZ_STIL} onDoubleClick={() => setEdit(true)} title="Doppelklick zum Bearbeiten"
            dangerouslySetInnerHTML={{ __html: text.trim() ? notizHtml(text) : '<p class="text-muted">Noch keine Notizen.</p>' }} />}
    </div>
  );
}

// ── Page ───────────────────────────────────────────────────────────────────

type Hintergrund = "schlicht" | "ruhe-safari";
const HINTERGRUND_KEY = "classroom_hintergrund_v1";

export default function ClassroomPage() {
  const router = useRouter();
  const { auth } = useAuth();
  const [hintergrund, setHintergrund] = useState<Hintergrund>("schlicht");
  // im Effekt laden: der Server kennt den Browser-Speicher nicht
  useEffect(() => {
    try { if (localStorage.getItem(HINTERGRUND_KEY) === "ruhe-safari") setHintergrund("ruhe-safari"); } catch {}
  }, []);
  function waehleHintergrund(h: Hintergrund) {
    setHintergrund(h);
    try { localStorage.setItem(HINTERGRUND_KEY, h); } catch {}
  }
  const [widgets, setWidgets] = useState<SavedState>(defaultState);
  useEffect(() => { setWidgets(loadState()); }, []);
  const [showPanel, setShowPanel] = useState(false);

  const move = useCallback((id: WidgetId, x: number, y: number) => {
    setWidgets(prev => {
      const next = { ...prev, [id]: { ...prev[id], x, y } };
      saveState(next);
      return next;
    });
  }, []);

  const scale = useCallback((id: WidgetId, value: number) => {
    setWidgets(prev => {
      const next = { ...prev, [id]: { ...prev[id], scale: value } };
      saveState(next);
      return next;
    });
  }, []);

  function toggle(id: WidgetId) {
    setWidgets(prev => {
      const next = { ...prev, [id]: { ...prev[id], enabled: !prev[id].enabled } };
      saveState(next);
      return next;
    });
  }

  return (
    <div className="relative w-full h-[calc(100vh-4rem)] overflow-hidden bg-page">

      {/* Hintergrund: Ruhe-Safari-Szene hinter den Widgets (gleiche Einstellungen wie /tools/ruhe-safari) */}
      {hintergrund === "ruhe-safari" && (
        <RuheSafari hintergrund konto={`${auth?.user_type ?? "gast"}-${auth?.teacher?.id ?? auth?.student?.id ?? 0}`} teacherId={auth?.teacher?.id} />
      )}

      {/* Back button */}
      <button
        onClick={() => router.push("/tools")}
        className="absolute top-4 left-4 z-50 text-sm text-muted hover:text-fg transition-colors"
      >
        ← Tools
      </button>

      {/* Toggle panel button */}
      <button
        onClick={() => setShowPanel(v => !v)}
        className="absolute top-4 right-4 z-50 rounded-lg border border-line text-fg text-xs py-1.5 px-3 hover:bg-surface-hover transition-colors"
      >
        ⚙ Widgets
      </button>

      {/* Widget selector panel */}
      {showPanel && (
        <div className="card absolute top-12 right-4 z-50 shadow-xl p-4 flex flex-col gap-2 min-w-[180px]">
          <div className="text-xs font-semibold text-muted uppercase tracking-wider mb-1">Widgets</div>
          {WIDGETS.map(w => (
            <label key={w.id} className="flex items-center gap-3 cursor-pointer group">
              <div
                onClick={() => toggle(w.id)}
                className={`w-9 h-5 rounded-full transition-colors relative cursor-pointer ${widgets[w.id].enabled ? "bg-accent" : "bg-line"}`}
              >
                <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${widgets[w.id].enabled ? "translate-x-4" : "translate-x-0.5"}`} />
              </div>
              <span className="text-sm">{w.label}</span>
            </label>
          ))}
          <div className="text-xs font-semibold text-muted uppercase tracking-wider mt-2 mb-1">Hintergrund</div>
          <div className="flex gap-1.5">
            {([["schlicht", "Schlicht"], ["ruhe-safari", "🦒 Ruhe-Safari"]] as const).map(([h, text]) => (
              <button key={h} type="button" aria-pressed={hintergrund === h} onClick={() => waehleHintergrund(h)}
                className={`chip ${hintergrund === h ? "chip-on" : ""}`}>{text}</button>
            ))}
          </div>
          <div className="border-t border-line mt-1 pt-2">
            <button
              onClick={() => {
                const reset = defaultState();
                setWidgets(reset);
                saveState(reset);
              }}
              className="text-xs text-muted hover:text-fg"
            >
              Positionen und Größen zurücksetzen
            </button>
          </div>
        </div>
      )}

      {/* Widgets */}
      {widgets.clock.enabled && (
        <WidgetShell id="clock" label="Uhr" pos={widgets.clock} onMove={move} onScale={scale}>
          <ClockWidget />
        </WidgetShell>
      )}
      {widgets.timer.enabled && (
        <WidgetShell id="timer" label="Timer" pos={widgets.timer} onMove={move} onScale={scale}>
          <TimerWidget />
        </WidgetShell>
      )}
      {widgets.stopwatch.enabled && (
        <WidgetShell id="stopwatch" label="Stoppuhr" pos={widgets.stopwatch} onMove={move} onScale={scale}>
          <StopwatchWidget />
        </WidgetShell>
      )}
      {widgets.workmode.enabled && (
        <WidgetShell id="workmode" label="Arbeitsform" pos={widgets.workmode} onMove={move} onScale={scale}>
          <WorkModeWidget />
        </WidgetShell>
      )}
      {widgets.notes.enabled && (
        <WidgetShell id="notes" label="Notizen" pos={widgets.notes} onMove={move} onScale={scale}>
          <NotesWidget />
        </WidgetShell>
      )}

      {/* Empty state */}
      {WIDGETS.every(w => !widgets[w.id].enabled) && (
        <div className="absolute inset-0 flex items-center justify-center text-muted text-sm">
          Keine Widgets aktiv — über ⚙ Widgets aktivieren.
        </div>
      )}
    </div>
  );
}
