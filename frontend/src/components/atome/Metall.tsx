"use client";
/**
 * Metallgitter und Kochsalz nebeneinander: beide mit derselben Hand schieben,
 * dieselbe Spannung anlegen, gleich warm machen. Gerechnet wird in
 * `lib/atome/metall.ts`.
 */
import { useEffect, useRef, useState } from "react";
import { flaeche, useTakt } from "@/components/bausteine/useTakt";
import { Gluehlampe } from "@/components/bausteine/Gluehlampe";
import { wenigerBewegung } from "@/lib/bausteine/bewegung";
import {
  eingerastet, elektronOrt, fremdPlaetze, gleitkraft, ladung, lampe, leitfaehig, metall, METALLE, neueElektronen, neueProbe, platz, SCHICHTEN,
  schrittElektronen, schrittProbe, SPALTEN, zugkraft, type MetallId, type Probe,
} from "@/lib/atome/metall";
import { grund, kugel, MINUS, PLUS, schein, schrift } from "./leuchten";

/** Ausschnitt in Gitterplätzen: Platz links und rechts zum Schieben */
const B = SPALTEN + 5.6, H = SCHICHTEN + 2.6;
type Stand = { rutsch: number; riss: boolean; kraft: number; spitze: number };

function ProbeBild({ art, id, anteil, T, spannung, laufen, befehl, onStand }: {
  art: Probe["art"]; id: MetallId; anteil: number; T: number; spannung: boolean; laufen: boolean;
  /** Zähler und Ziel von außen: »eine Schicht weiter«, »neu« */
  befehl: { n: number; art: "schieben" | "neu"; zu: number };
  onStand: (s: Stand) => void;
}) {
  const leinwand = useRef<HTMLCanvasElement>(null);
  const p = useRef(neueProbe(art)), el = useRef(neueElektronen(Math.random)), zeit = useRef(0), seit = useRef(1);
  const auto = useRef<{ ziel: number; halt: number } | null>(null), griff = useRef<number | null>(null);
  const m = metall(id), leit = leitfaehig(m, anteil, T), tau = art === "metall" ? gleitkraft(m, anteil) : 1.3;

  useEffect(() => {
    if (befehl.n === 0) return;
    if (befehl.art === "neu") { p.current = neueProbe(art); auto.current = null; } else auto.current = { ziel: Math.max(-2, Math.min(2, eingerastet(p.current) + befehl.zu)), halt: 0 };
  }, [befehl, art]);
  useEffect(() => { p.current = neueProbe(art); auto.current = null; }, [art, id, anteil]);

  useTakt(dt => {
    const q = p.current;
    zeit.current += laufen ? dt : 0;
    // Selbsttätig schieben: so weit ziehen, bis es rutscht oder bricht, dann loslassen
    const a = auto.current;
    if (a && griff.current === null) {
      const oben = q.x[SCHICHTEN - 1], r = Math.sign(a.ziel - eingerastet(q));
      if (q.riss !== null) { a.halt += dt; if (a.halt > 0.5) { q.zug = null; auto.current = null; } }
      else if (r === 0) { q.zug = null; auto.current = null; }
      else q.zug = (q.zug ?? oben) + r * 1.1 * dt;
    }
    schrittProbe(q, dt, tau);
    if (laufen && art === "metall") schrittElektronen(el.current, dt * (wenigerBewegung() ? 0.4 : 1), leit, spannung, Math.random);
    seit.current += dt;
    if (seit.current > 0.15) { seit.current = 0; onStand({ rutsch: q.gerutscht, riss: q.riss !== null, kraft: Math.abs(zugkraft(q)), spitze: q.spitze }); }

    const f = flaeche(leinwand.current);
    if (!f) return;
    const { g, b, h } = f, e = b / B, X = (x: number) => (x + 2.55) * e, Y = (y: number) => h - (y + 1.05) * e;
    grund(g, b, h, art === "metall" ? "#23407c" : "#1f4a4a");
    // Wärme: jeder Platz zittert mit eigener Phase, die Weite wächst mit √T
    const weit = 0.01 + 0.065 * Math.sqrt(Math.max(0, T + 273) / 1023), t = zeit.current;
    const zitter = (s: number, r: number): [number, number] => [weit * Math.sin(t * 13 + s * 2.7 + r * 5.1), weit * Math.cos(t * 11.3 + s * 4.3 + r * 1.9)];
    const orte: { x: number; y: number; s: number; r: number }[] = [];
    for (let r = 0; r < SCHICHTEN; r++) for (let s = 0; s < SPALTEN; s++) { const o = platz(q, s, r), z = zitter(s, r); orte.push({ x: o.x + z[0], y: o.y + z[1], s, r }); }

    // Unten eingespannt, oben ein Schieber
    g.fillStyle = "#3a4560"; g.fillRect(X(-0.75), Y(-0.5), (SPALTEN + 0.5) * e, 0.3 * e);
    const obenL = platz(q, 0, SCHICHTEN - 1), obenY = Y(obenL.y + 0.5) - 0.32 * e;
    g.fillStyle = griff.current !== null || auto.current ? "#8ea2d8" : "#56658c";
    g.beginPath(); g.roundRect(X(obenL.x - 0.75), obenY, (SPALTEN + 0.5) * e, 0.32 * e, 0.1 * e); g.fill();
    schrift(g, "◀  schieben  ▶", X(obenL.x + (SPALTEN - 1) / 2), obenY - 0.32 * e, Math.max(10, 0.34 * e), "#c5d0ec", false);

    if (spannung) {
      for (const [x, zeichen, farbe] of [[-1.9, "−", MINUS], [SPALTEN + 1.35, "+", PLUS]] as const) {
        schein(g, farbe, X(x), Y(1.9), 1.5 * e, 0.4);
        g.fillStyle = "#77839f"; g.fillRect(X(x) - 0.12 * e, Y(4.3), 0.24 * e, 4.6 * e);
        schrift(g, zeichen, X(x), Y(4.75), Math.max(14, 0.75 * e), farbe);
      }
    }

    if (art === "metall") {
      const fremd = m.fremd ? fremdPlaetze(m, anteil) : [], ersetzt = new Set(fremd.filter(z => !m.fremd!.zwischen).map(z => z.schicht * SPALTEN + z.spalte));
      // Das Elektronengas: eine gemeinsame Wolke über allem
      g.globalCompositeOperation = "lighter";
      for (const o of orte) schein(g, "#2447b0", X(o.x), Y(o.y), 1.25 * e, 0.34);
      g.globalCompositeOperation = "source-over";
      for (const o of orte) {
        const f1 = ersetzt.has(o.r * SPALTEN + o.s) ? m.fremd! : null, r = 0.33 * (f1 ? 1 + (f1.radius - 1) * 1.6 : 1) * e;
        kugel(g, f1?.farbe ?? m.farbe, X(o.x), Y(o.y), r);
        if (e > 24) { schrift(g, f1?.symbol ?? m.symbol, X(o.x) - 0.05 * e, Y(o.y) + 0.04 * e, 0.27 * e, "#10131c"); schrift(g, "+", X(o.x) + 0.19 * e, Y(o.y) - 0.15 * e, 0.27 * e, "#10131c"); }
        else schrift(g, "+", X(o.x), Y(o.y), Math.max(11, 0.5 * e), "#10131c");
      }
      if (m.fremd?.zwischen) for (const z of fremd) {
        const a1 = platz(q, z.spalte, z.schicht), x = X(a1.x + z.dx), y = Y(a1.y + z.dy);
        schein(g, "#ffffff", x, y, 0.42 * e, 0.35); kugel(g, m.fremd.farbe, x, y, 0.2 * e); schrift(g, "C", x, y, Math.max(8, 0.24 * e));
      }
      // Die Elektronen als Leuchtpunkte mit kurzer Spur
      g.globalCompositeOperation = "lighter"; g.lineCap = "round";
      for (const k of el.current) {
        g.strokeStyle = "#7fc6ff"; g.lineWidth = Math.max(1, 0.05 * e); g.globalAlpha = 0.22;
        g.beginPath();
        k.spur.forEach(([u, v], i) => { const o = elektronOrt(q, u, v); if (i) g.lineTo(X(o.x), Y(o.y)); else g.moveTo(X(o.x), Y(o.y)); });
        g.stroke(); g.globalAlpha = 1;
        const o = elektronOrt(q, k.u, k.v);
        schein(g, "#8fd4ff", X(o.x), Y(o.y), 0.26 * e, 1);
      }
      g.globalCompositeOperation = "source-over";
      for (const k of el.current) { const o = elektronOrt(q, k.u, k.v); g.fillStyle = "#eafaff"; g.beginPath(); g.arc(X(o.x), Y(o.y), Math.max(1.4, 0.065 * e), 0, 7); g.fill(); }
    } else {
      g.globalCompositeOperation = "lighter";
      for (const o of orte) schein(g, ladung(o.s, o.r) > 0 ? "#8a5a10" : "#14704c", X(o.x), Y(o.y), 0.85 * e, 0.45);
      g.globalCompositeOperation = "source-over";
      for (const o of orte) {
        const na = ladung(o.s, o.r) > 0;
        // Cl⁻ ist fast doppelt so groß wie Na⁺ (181 und 102 pm)
        kugel(g, na ? PLUS : MINUS, X(o.x), Y(o.y), (na ? 0.31 : 0.54) * e);
        schrift(g, e > 24 ? (na ? "Na⁺" : "Cl⁻") : na ? "+" : "−", X(o.x), Y(o.y), e > 24 ? 0.29 * e : Math.max(10, 0.55 * e), "#10131c");
      }
      // Wo gleiche Ladungen übereinander geraten, stoßen sie sich ab
      const k = q.riss ?? [0, 1, 2, 3].find(i => Math.abs(q.x[i + 1] - q.x[i]) > 0.3);
      if (k !== undefined) {
        const s = Math.sign(q.x[k + 1] - q.x[k]) || 1, y = (platz(q, 0, k).y + platz(q, 0, k + 1).y) / 2;
        const stark = Math.min(1, (Math.abs(q.x[k + 1] - q.x[k]) - 0.3) * 4 + 0.2);
        g.globalAlpha = q.riss !== null ? 0.95 : stark;
        for (let i = 1; i < SPALTEN - 1; i += 2) schrift(g, "↕", X(i + s * 0.5 + (q.x[k] + q.x[k + 1] - s) / 2), Y(y), Math.max(12, 0.62 * e), "#ff8d7a");
        g.globalAlpha = 1;
      }
    }
  });

  const x = (ev: React.PointerEvent<HTMLCanvasElement>) => { const r = ev.currentTarget.getBoundingClientRect(); return ((ev.clientX - r.left) / r.width) * B; };
  const los = () => { if (griff.current === null) return; griff.current = null; p.current.zug = null; };
  return (
    <canvas ref={leinwand} role="img"
      aria-label={art === "metall" ? `Metallgitter ${m.name}: positive Atomrümpfe in einem Gas aus Elektronen, oben verschiebbar` : "Kochsalzgitter aus Na⁺ und Cl⁻ im Wechsel, oben verschiebbar"}
      onPointerDown={ev => { ev.currentTarget.setPointerCapture(ev.pointerId); auto.current = null; griff.current = x(ev) - p.current.x[SCHICHTEN - 1]; }}
      onPointerMove={ev => { if (griff.current !== null) p.current.zug = Math.max(-2.5, Math.min(2.5, x(ev) - griff.current)); }}
      onPointerUp={los} onPointerCancel={los}
      style={{ aspectRatio: `${B} / ${H}` }} className="w-full rounded-xl cursor-ew-resize touch-pan-y" />
  );
}

const SCHNELL: [string, number][] = [["❄️ −200 °C", -200], ["🏠 20 °C", 20], ["🔥 600 °C", 600]];
const leer: Stand = { rutsch: 0, riss: false, kraft: 0, spitze: 0 };
const komma = (x: number) => x.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export default function Metall({ onVersuch, zumLoesen }: { onVersuch?: (text: string) => void; zumLoesen: () => void }) {
  const [id, setId] = useState<MetallId>("cu");
  const [anteil, setAnteil] = useState(0);
  const [T, setT] = useState(20);
  const [spannung, setSpannung] = useState(false);
  const [laufen, setLaufen] = useState(() => !wenigerBewegung());
  const [befehl, setBefehl] = useState({ n: 0, art: "neu" as "schieben" | "neu", zu: 0 });
  const [st, setSt] = useState<{ metall: Stand; salz: Stand }>({ metall: leer, salz: leer });
  const setze = (k: "metall" | "salz") => (s: Stand) => setSt(a => (JSON.stringify(a[k]) === JSON.stringify(s) ? a : { ...a, [k]: s }));
  const m = metall(id), c = anteil / 100, leit = leitfaehig(m, c, T), noetig = gleitkraft(m, c);
  const melden = useRef(onVersuch);
  useEffect(() => { melden.current = onVersuch; });
  useEffect(() => { melden.current?.(`Gitter schieben: ${metall(id).name}`); }, [id]);
  const waehle = (i: MetallId) => { setId(i); setAnteil(metall(i).fremd?.start ?? 0); };
  const knopf = (an: boolean) => `chip ${an ? "chip-on" : ""}`;
  const Lampe = ({ glut }: { glut: number }) => (
    <svg viewBox="-34 -30 68 62" className="w-14 h-12 shrink-0 overflow-visible" role="img" aria-label={!spannung ? "Lampe ohne Spannung" : glut > 0 ? "Lampe leuchtet" : "Lampe bleibt dunkel"}><Gluehlampe x={0} y={0} glut={glut} /></svg>
  );

  return (
    <div className="flex flex-col lg:flex-row gap-4 items-start">
      <div className="w-full lg:flex-1 min-w-0 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button onClick={() => setBefehl(b => ({ n: b.n + 1, art: "schieben", zu: -1 }))} className={knopf(false)} aria-label="Eine Schicht nach links schieben">◀ schieben</button>
          <button onClick={() => setBefehl(b => ({ n: b.n + 1, art: "schieben", zu: 1 }))} className="px-3 py-1 rounded-lg bg-accent text-accent-fg text-xs font-bold">beide schieben ▶</button>
          <button onClick={() => setBefehl(b => ({ n: b.n + 1, art: "neu", zu: 0 }))} className={knopf(false)}>↺ neu</button>
          <button onClick={() => setSpannung(s => !s)} aria-pressed={spannung} className={knopf(spannung)}>⚡ Spannung {spannung ? "an" : "aus"}</button>
          <button onClick={() => setLaufen(l => !l)} className={knopf(false)}>{laufen ? "⏸ anhalten" : "▶ laufen lassen"}</button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {(["metall", "salz"] as const).map(art => {
            const s = st[art], g = !spannung ? 0 : art === "metall" ? lampe(leit) : 0;
            return (
              <section key={art} className="card p-2 flex flex-col gap-2 min-w-0">
                <div className="flex items-center justify-between gap-2 px-1">
                  <h3 className="text-sm font-bold">{art === "metall" ? `🔩 ${m.name}` : "🧂 Kochsalz"}<span className="block text-[11px] font-normal text-muted">{art === "metall" ? "Atomrümpfe + freie Elektronen" : "Na⁺ und Cl⁻ im Wechsel"}</span></h3>
                  <span className="ml-auto text-xs font-bold">{!spannung ? "" : g >= 0.35 ? "leuchtet" : g > 0 ? "glimmt" : "dunkel"}</span>
                  <Lampe glut={g} />
                </div>
                <ProbeBild art={art} id={id} anteil={c} T={T} spannung={spannung} laufen={laufen} befehl={befehl} onStand={setze(art)} />
                <p className="text-xs px-1 min-h-[3.2em]" aria-live="polite">
                  {art === "metall"
                    ? s.rutsch ? <><strong>Weitergerutscht, nicht gebrochen.</strong> Die Schichten rasten einen Platz weiter wieder ein. Die Elektronen gehören allen Rümpfen und fließen mit.</>
                      : "Zieh oben am Schieber oder drück auf »schieben«."
                    : s.riss ? <><strong>Gespalten!</strong> Auf dem Weg zum nächsten Platz geraten gleiche Ladungen übereinander, plus über plus. Sie stoßen sich ab, der Kristall springt auseinander.</>
                      : "Jedes Ion ist von Ionen der anderen Ladung umgeben. Was passiert, wenn eine Schicht verrutscht?"}
                </p>
              </section>
            );
          })}
        </div>
      </div>

      <div className="w-full lg:w-[340px] shrink-0 card p-4 flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted">Metall oder Legierung</span>
          <div className="flex flex-wrap gap-1">{METALLE.map(x => <button key={x.id} onClick={() => waehle(x.id)} aria-pressed={id === x.id} className={knopf(id === x.id)}>{x.name}</button>)}</div>
        </div>
        {m.fremd && (
          <label className="flex flex-col gap-0.5 text-xs">
            <span>{m.fremd.name}: <strong className="tabular-nums">{anteil} %</strong> der Atome</span>
            <input type="range" min={0} max={m.fremd.max} value={anteil} onChange={e => setAnteil(Number(e.target.value))} className="accent-accent" aria-label={`Anteil ${m.fremd.name}`} />
          </label>
        )}
        <p className="text-xs rounded-lg bg-accent/10 px-3 py-2">{m.text}</p>
        <label className="flex flex-col gap-0.5 text-xs">
          <span>Temperatur: <strong className="tabular-nums">{T < 0 ? `−${-T}` : T} °C</strong></span>
          <input type="range" min={-200} max={750} step={10} value={T} onChange={e => setT(Number(e.target.value))} className="accent-accent" aria-label="Temperatur" />
          <span className="flex flex-wrap gap-1 pt-1">{SCHNELL.map(([l, t]) => <button key={l} type="button" onClick={() => setT(t)} className={knopf(T === t)}>{l}</button>)}</span>
        </label>
        <table className="text-xs w-full">
          <thead><tr className="text-muted"><th /><th className="text-right font-normal">{m.name}</th><th className="text-right font-normal">Kochsalz</th></tr></thead>
          <tbody>
            <tr className="border-t border-line/50"><td className="py-1">Kraft bis zum Rutschen (Reinmetall = 1)</td><td className="text-right tabular-nums font-bold">{komma(noetig)}</td><td className="text-right">bricht</td></tr>
            <tr className="border-t border-line/50"><td className="py-1">Leitfähigkeit (Kupfer bei 20 °C = 100 %)</td><td className="text-right tabular-nums font-bold">{Math.round(leit * 100)} %</td><td className="text-right">0 %</td></tr>
          </tbody>
        </table>
        <p className="text-xs">
          {!spannung ? "Ohne Spannung sausen die Elektronen kreuz und quer, im Mittel kommt keins voran."
            : leit < 0.6 ? "Die Elektronen stoßen öfter an, an zitternden Rümpfen und an fremden Atomen. Der Strom ist kleiner."
            : "Die Elektronen treiben langsam zum Pluspol. Die Atomrümpfe bleiben, wo sie sind. Im Salz sitzt jede Ladung fest: kein Strom."}
        </p>
        <button onClick={zumLoesen} className="self-start text-xs underline">Und wenn man das Salz in Wasser gibt? 🧂</button>
        <details className="text-[11px] text-muted">
          <summary className="cursor-pointer">Was das Bild vereinfacht</summary>
          <p className="pt-1">
            Du siehst eine Scheibe von 45 Atomen und je Atom ein Elektron. In Wirklichkeit rutscht nie eine ganze Schicht auf einmal, sondern eine Störung wandert hindurch wie eine Falte durch einen Teppich. Darum sind echte Metalle viel weicher als hier gerechnet. Die Elektronen haben im Kupfer rund eine Million Meter pro Sekunde drauf, zum Pluspol treiben sie aber meist langsamer als einen Millimeter pro Sekunde; hier ist das stark übertrieben. Kraft und Leitfähigkeit kommen aus einem einfachen Modell. Für reine Metalle bei 20 °C liegen gemessene Widerstände zugrunde.
          </p>
        </details>
      </div>
    </div>
  );
}
