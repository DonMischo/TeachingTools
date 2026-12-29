"use client";
/**
 * »Anziehung«: zwei Moleküle ganz nah. Ihre Elektronenwolken schwanken, für
 * einen Moment entsteht ein Dipol, und der Nachbar schwankt mit. Daneben die
 * gemessenen Siedepunkte. Gerechnet wird in `lib/atome/anziehung.ts`.
 */
import { useEffect, useRef, useState } from "react";
import { flaeche, useTakt } from "@/components/bausteine/useTakt";
import { wenigerBewegung } from "@/lib/bausteine/bewegung";
import { anziehung, DREI_KRAEFTE, nah, neuesPaar, orte, REIHEN, schrittNah, type Kraft, type NahPaar } from "@/lib/atome/anziehung";
import { grund, kugel, MINUS, PLUS, schein, schrift, WOLKE } from "./leuchten";

/** Breite und Höhe der Bühne in pm */
const B = 1560, H = 1000;
const KERN: Record<string, string> = { O: "#d8453a", H: "#cfd6e4", F: "#5fae4a", Cl: "#3f9c4c", Br: "#a4442c", I: "#7b3fa0" };
const kernFarbe = (s: string) => KERN[s] ?? (s.startsWith("C") ? "#59627a" : "#4a7f96");

const KRAFT: Record<Kraft, { titel: string; text: string }> = {
  london: { titel: "Van-der-Waals-Kräfte", text: "Hier zieht nur das Schwanken der Elektronenwolken. Im Mittel ist das Molekül unpolar, in jedem Augenblick ist es ein kleiner Dipol." },
  dipol: { titel: "Dipol-Dipol-Kräfte", text: "Das O zieht die Elektronen dauerhaft zu sich. Diese festen Teilladungen kommen zum Schwanken der Wolken dazu, sie ersetzen es nicht." },
  bruecke: { titel: "Wasserstoffbrücke", text: "Das H am O ist fast nackt: Es rückt ganz nah an ein freies Elektronenpaar des Nachbarn. Das ist die stärkste der drei Kräfte, und auch hier ziehen die Wolken mit." },
};
const grad = (t: number) => `${t.toLocaleString("de-DE", { minimumFractionDigits: 1 }).replace("-", "−")} °C`;
const ALLE = [...REIHEN.map(r => ({ id: r.id, titel: r.titel })), { id: "drei", titel: "⚖️ Drei Kräfte" }];

function Buehne({ id, laufen, ladungen, versuch }: { id: string; laufen: boolean; ladungen: boolean; versuch: number }) {
  const leinwand = useRef<HTMLCanvasElement>(null);
  const paar = useRef<NahPaar>(neuesPaar(id, 1.25));
  const griff = useRef<{ i: 0 | 1; dx: number; dy: number } | null>(null);
  const balken = useRef<HTMLDivElement>(null), balkenPolar = useRef<HTMLDivElement>(null), wert = useRef<HTMLElement>(null), stellen = useRef<HTMLElement>(null);
  const seit = useRef(0);
  useEffect(() => { paar.current = neuesPaar(id, 1.25); griff.current = null; }, [id, versuch]);

  useTakt(dt => {
    const P = paar.current;
    if (laufen || griff.current) schrittNah(P, dt, Math.random, true);
    // Auf der Bühne bleiben
    for (const l of P.lage) { l.x = Math.max(-B / 2 + 160, Math.min(B / 2 - 160, l.x)); l.y = Math.max(-H / 2 + 160, Math.min(H / 2 - 160, l.y)); }
    seit.current += dt;
    if (seit.current > 0.12 || dt === 0) {
      seit.current = 0;
      const a = anziehung(P), w = (x: number) => `${Math.min(100, (100 * x) / 16)}%`;
      if (balken.current) balken.current.style.width = w(a.gesamt - Math.min(a.gesamt, a.polar));
      if (balkenPolar.current) balkenPolar.current.style.width = w(Math.min(a.gesamt, a.polar));
      if (wert.current) wert.current.textContent = a.gesamt < 0.05 ? "fast nichts" : `${a.gesamt.toLocaleString("de-DE", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}-mal`;
      if (stellen.current) stellen.current.textContent = String(a.kontakte);
    }
    const f = flaeche(leinwand.current);
    if (!f) return;
    const { g, b, h } = f, m = b / B, X = (x: number) => b / 2 + x * m, Y = (y: number) => h / 2 + y * m;
    grund(g, b, h);
    const O = P.lage.map(l => orte(P.art, l)), t = P.art.teile;
    g.globalCompositeOperation = "lighter";
    // Die Wolken, zur Seite verschoben: wo mehr Elektronen sind, δ−, gegenüber δ+.
    O.forEach((o, k) => o.forEach((q, i) => {
      const [px, py] = P.p[k][i], r = t[i].r, v = 0.3 * r;
      // Wo sich die Wolken eines Moleküls überlagern, jede schwächer: sonst wird die Mitte weiß.
      const n = o.reduce((s, c) => s + Math.exp(-(((c.x - q.x) ** 2 + (c.y - q.y) ** 2) / 190 ** 2)), 0);
      schein(g, "#2c50c0", X(q.x + px * v), Y(q.y + py * v), r * 1.5 * m, 0.95 / n);
      if (ladungen) {
        const s = Math.min(1, Math.hypot(px, py)), dx = px * r * 0.55, dy = py * r * 0.55;
        schein(g, "#1f9a72", X(q.x + dx), Y(q.y + dy), r * 1.05 * m, (s * 0.95) / n ** 0.7);
        schein(g, "#b06a10", X(q.x - dx), Y(q.y - dy), r * 1.05 * m, (s * 0.95) / n ** 0.7);
      }
    }));
    g.globalCompositeOperation = "source-over";
    // Bindungen und Atomrümpfe
    g.lineCap = "round";
    O.forEach(o => {
      g.strokeStyle = "#a9b8dc"; g.lineWidth = Math.max(2, 16 * m);
      for (const [i, j] of P.art.bindungen) { g.beginPath(); g.moveTo(X(o[i].x), Y(o[i].y)); g.lineTo(X(o[j].x), Y(o[j].y)); g.stroke(); }
      o.forEach((q, i) => {
        const r = Math.max(9, (t[i].s === "H" ? 34 : 46) * m);
        kugel(g, kernFarbe(t[i].s), X(q.x), Y(q.y), r);
        schrift(g, t[i].s, X(q.x), Y(q.y), Math.max(9, Math.min(15, r * (t[i].s.length > 2 ? 0.72 : 0.95))));
      });
    });
    // Wo sie sich gerade anziehen: gepunktete Linien zwischen berührenden Abschnitten
    O[0].forEach((a, i) => O[1].forEach((c, j) => {
      const r = Math.hypot(a.x - c.x, a.y - c.y), hb = (t[i].s === "H" && t[j].s === "O") || (t[i].s === "O" && t[j].s === "H");
      if (r > (hb ? 270 : 1.25 * (t[i].r + t[j].r))) return;
      const takt = P.p[0][i][0] * P.p[1][j][0] + P.p[0][i][1] * P.p[1][j][1];
      g.globalAlpha = hb ? 0.95 : 0.3 + 0.6 * Math.max(0, Math.min(1, Math.abs(takt)));
      g.strokeStyle = hb ? "#ffffff" : "#c7d6ff"; g.lineWidth = hb ? 3 : 1.6; g.setLineDash(hb ? [7, 6] : [1.5, 6]);
      g.beginPath(); g.moveTo(X(a.x), Y(a.y)); g.lineTo(X(c.x), Y(c.y)); g.stroke();
      g.setLineDash([]); g.globalAlpha = 1;
    }));
    if (ladungen) {
      const px = Math.max(11, Math.min(17, 62 * m));
      O.forEach((o, k) => o.forEach((q, i) => {
        // Feste Teilladungen stehen immer da, die flüchtigen nur, solange sie groß sind.
        if (t[i].q) { schrift(g, t[i].q > 0 ? "δ+" : "δ−", X(q.x), Y(q.y) - Math.max(16, 78 * m), px, t[i].q > 0 ? PLUS : MINUS); return; }
        const [x, y] = P.p[k][i], s = Math.hypot(x, y);
        if (s < 0.3) return;
        g.globalAlpha = Math.min(1, (s - 0.3) * 2.2);
        for (const [v, text, farbe] of [[1, "δ−", "#c9ffe2"], [-1, "δ+", "#ffe7b0"]] as const) {
          const zx = q.x + (v * x / s) * t[i].r * 0.68, zy = q.y + (v * y / s) * t[i].r * 0.68;
          // Nicht auf einen Atomrumpf schreiben
          if (O.every(l => l.every(c => Math.hypot(c.x - zx, c.y - zy) > 80))) schrift(g, text, X(zx), Y(zy), px, farbe);
        }
        g.globalAlpha = 1;
      }));
    }
  });

  const ort = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), m = B / r.width;
    return { x: (e.clientX - r.left - r.width / 2) * m, y: (e.clientY - r.top - r.height / 2) * m };
  };
  const runter = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const p = ort(e), P = paar.current;
    let best: { i: 0 | 1; d: number } | null = null;
    ([0, 1] as const).forEach(i => orte(P.art, P.lage[i]).forEach((o, k) => {
      const d = Math.hypot(o.x - p.x, o.y - p.y);
      if (d < P.art.teile[k].r * 1.2 && (!best || d < best.d)) best = { i, d };
    }));
    if (!best) return;
    const { i } = best as { i: 0 | 1 };
    e.currentTarget.setPointerCapture(e.pointerId);
    griff.current = { i, dx: P.lage[i].x - p.x, dy: P.lage[i].y - p.y };
    P.gehalten = i;
  };
  const ziehe = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const z = griff.current;
    if (!z) return;
    const p = ort(e), l = paar.current.lage[z.i];
    l.x = p.x + z.dx; l.y = p.y + z.dy;
  };
  const los = () => { griff.current = null; paar.current.gehalten = null; };

  return (
    <>
      <canvas ref={leinwand} aria-label={`Zwei Moleküle ${nah(id).name} mit schwankenden Elektronenwolken`} role="img"
        onPointerDown={runter} onPointerMove={ziehe} onPointerUp={los} onPointerCancel={los}
        style={{ aspectRatio: `${B} / ${H}` }} className="w-full rounded-xl cursor-grab active:cursor-grabbing touch-none" />
      <div className="card p-3 flex flex-col gap-1.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
          <span>Anziehung im Bild: <strong ref={wert} className="tabular-nums">…</strong> <span className="text-muted">so stark wie bei zwei Methan-Molekülen</span></span>
          <span className="text-xs text-muted">Berührungsstellen: <strong ref={stellen} className="text-fg tabular-nums">0</strong></span>
        </div>
        <div className="flex h-3 rounded-full bg-surface-hover overflow-hidden" aria-hidden>
          <div ref={balken} className="h-full" style={{ background: WOLKE }} />
          <div ref={balkenPolar} className="h-full border-l-2 border-surface" style={{ background: PLUS }} />
        </div>
        <div className="flex flex-wrap gap-x-4 text-[11px] text-muted">
          <span><span className="inline-block w-2.5 h-2.5 rounded-sm mr-1 align-middle" style={{ background: WOLKE }} />schwankende Wolken</span>
          <span><span className="inline-block w-2.5 h-2.5 rounded-sm mr-1 align-middle" style={{ background: PLUS }} />feste Teilladungen</span>
          <span>aus einem vereinfachten Modell gerechnet, keine Messung</span>
        </div>
      </div>
    </>
  );
}

/** Gemessene Siedepunkte einer Reihe auf einer Temperaturachse; eine Zeile anklicken wählt das Molekül. */
function Siedepunkte({ ids, id, setId }: { ids: readonly string[]; id: string; setId: (id: string) => void }) {
  const T = ids.map(x => nah(x).siede), von = Math.min(...T, 0) - 15, bis = Math.max(...T, 30) + 15;
  const x = (t: number) => `${((t - von) / (bis - von)) * 100}%`;
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-muted">Siedepunkte, <strong>gemessen</strong> (bei Normaldruck). Antippen wählt den Stoff.</span>
      {ids.map(k => {
        const m = nah(k), an = k === id;
        return (
          <button key={k} onClick={() => setId(k)} aria-pressed={an} title={`${m.name} ${m.formel}: ${m.elektronen} Elektronen, siedet bei ${grad(m.siede)}`}
            className={`grid grid-cols-[6.5rem_1fr_4.6rem] items-center gap-2 rounded-lg border px-2 py-1 text-left text-xs ${an ? "border-accent bg-accent/15 font-bold" : "border-transparent hover:border-line"}`}>
            <span className="truncate">{m.name.replace(/ \(.*\)/, "")}</span>
            <span className="relative h-3" aria-hidden>
              <span className="absolute inset-x-0 top-1/2 h-px bg-line" />
              <span className="absolute inset-y-0 w-px bg-muted" style={{ left: x(20) }} />
              <span className="absolute top-1/2 w-2.5 h-2.5 rounded-full -translate-x-1/2 -translate-y-1/2 bg-accent ring-2 ring-surface" style={{ left: x(m.siede) }} />
            </span>
            <span className="text-right tabular-nums whitespace-nowrap">{grad(m.siede)}</span>
          </button>
        );
      })}
      <span className="text-[11px] text-muted">Der senkrechte Strich steht bei 20 °C: Was links davon siedet, ist im Zimmer ein Gas.</span>
    </div>
  );
}

export default function Anziehung({ onVersuch }: { onVersuch?: (text: string) => void }) {
  const [reihe, setReihe] = useState("alkane");
  const [id, setId] = useState("pentan");
  const [laufen, setLaufen] = useState(() => !wenigerBewegung());
  const [ladungen, setLadungen] = useState(true);
  const [versuch, setVersuch] = useState(0);
  const m = nah(id), R = REIHEN.find(r => r.id === reihe);
  const melden = useRef(onVersuch);
  useEffect(() => { melden.current = onVersuch; });
  useEffect(() => { melden.current?.(`Anziehung: ${nah(id).name}`); }, [id]);
  const waehle = (r: string) => { setReihe(r); setId(REIHEN.find(x => x.id === r)?.ids.at(-1) ?? DREI_KRAEFTE[0]); };
  const knopf = (an: boolean) => `chip ${an ? "chip-on" : ""}`;

  return (
    <div className="flex flex-col lg:flex-row gap-4 items-start">
      <div className="w-full lg:flex-1 min-w-0 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button onClick={() => setLaufen(l => !l)} className={knopf(false)}>{laufen ? "⏸ anhalten" : "▶ Wolken schwanken lassen"}</button>
          <button onClick={() => setLadungen(l => !l)} aria-pressed={ladungen} className={knopf(ladungen)}>δ Teilladungen</button>
          <button onClick={() => setVersuch(v => v + 1)} className={knopf(false)}>↔ auseinander und los</button>
          <span className="text-xs text-muted">Zieh ein Molekül weg und lass es los.</span>
        </div>
        <Buehne id={id} laufen={laufen} ladungen={ladungen} versuch={versuch} />
      </div>

      <div className="w-full lg:w-[380px] shrink-0 card p-4 flex flex-col gap-3">
        <div className="flex flex-wrap gap-1">
          {ALLE.map(r => <button key={r.id} onClick={() => waehle(r.id)} aria-pressed={reihe === r.id} className={knopf(reihe === r.id)}>{r.titel}</button>)}
        </div>
        <p className="text-sm font-bold">{R?.frage ?? "Drei Stoffe mit fast gleich vielen Elektronen (24 bis 26). Trotzdem liegen zwischen ihren Siedepunkten 120 Grad. Welche Kraft kommt jeweils dazu?"}</p>
        <Siedepunkte ids={R?.ids ?? DREI_KRAEFTE} id={id} setId={setId} />
        <div className="rounded-lg bg-accent/10 px-3 py-2 text-xs flex flex-col gap-1">
          <strong>{m.name} {m.formel} · {m.elektronen} Elektronen · {KRAFT[m.kraft].titel}</strong>
          <span>{KRAFT[m.kraft].text}</span>
        </div>
        <details key={reihe} className="text-xs">
          <summary className="cursor-pointer font-bold">Auflösung</summary>
          <p className="pt-1">{R?.antwort ?? "Propan hat nur schwankende Wolken. Beim Ethanal kommen feste Dipole dazu, beim Ethanol eine Wasserstoffbrücke. Van-der-Waals-Kräfte wirken in allen dreien."}</p>
          <p className="pt-1">Beim Sieden gewinnt die Wärmebewegung gegen die Anziehung zwischen den Molekülen. Die Bindungen im Molekül bleiben dabei heil.</p>
        </details>
        <details className="text-[11px] text-muted">
          <summary className="cursor-pointer">Was das Bild vereinfacht</summary>
          <p className="pt-1">
            In Wirklichkeit schwanken die Wolken rund eine Billiarde Mal in der Sekunde, hier siehst du es in extremer Zeitlupe. CH₂- und CH₃-Gruppen sind zu je einer Kugel zusammengefasst, und die Moleküle liegen flach im Bild. Der Balken vergleicht nur zwei Moleküle im Modell. In der Flüssigkeit hat jedes Molekül viele Nachbarn, darum lässt sich der Siedepunkt daraus nicht ablesen.
          </p>
        </details>
      </div>
    </div>
  );
}
