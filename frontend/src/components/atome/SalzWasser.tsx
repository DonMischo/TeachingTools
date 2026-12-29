"use client";
/**
 * Salz löst sich in Wasser, bis die Lampe leuchtet: Wassermoleküle drehen sich
 * zum Ion, ziehen es aus dem Gitter und umhüllen es. Zucker und Ethanol als
 * Gegenprobe. Gerechnet wird in `lib/atome/loesen.ts`.
 */
import { useEffect, useRef, useState } from "react";
import { flaeche, useTakt } from "@/components/bausteine/useTakt";
import { Gluehlampe } from "@/components/bausteine/Gluehlampe";
import SimVerweis from "@/components/gelaende/SimVerweis";
import { wenigerBewegung } from "@/lib/bausteine/bewegung";
import { glut, helligkeit } from "@/lib/bausteine/leitfaehigkeit";
import { nah } from "@/lib/atome/anziehung";
import { BOX, giesseWasser, HALB, huelle, leitwert, LOESE_STOFFE, neueLoesung, OH, PORTIONEN, schrittLoesung, type Loesung, type StoffId } from "@/lib/atome/loesen";
import { grund, kugel, MINUS, PLUS, schein, schrift } from "./leuchten";

const O_ROT = "#d8453a", H_WEISS = "#e8ecf5", C_GRAU = "#59627a";
/** So lange bleibt ein Pol, bevor die Wechselspannung umkehrt (s) */
const HALBWELLE = 5;

/** Zucker, stark vereinfacht: ein Sechsring und ein Fünfring über ein O verbunden, außen OH-Gruppen. */
const ZUCKER = (() => {
  const ring = (n: number, x: number, y: number, r: number, dreh: number) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(dreh + (i * 2 * Math.PI) / n), y + r * Math.sin(dreh + (i * 2 * Math.PI) / n)] as const);
  const a = ring(6, -190, 0, 140, 0), b = ring(5, 200, 0, 122, Math.PI);
  const oh = [1, 2, 3, 4].map(i => { const w = (i * Math.PI) / 3; return [-190 + 270 * Math.cos(w), 270 * Math.sin(w), w] as const; })
    .concat([1, 2, 3].map(i => { const w = Math.PI + ((i + 0.5) * 2 * Math.PI) / 5; return [200 + 250 * Math.cos(w), 250 * Math.sin(w), w] as const; }));
  return { a, b, oh };
})();

/** Das H, das dem Ion zugewandt ist */
const nahesH = (w: { x: number; y: number; phi: number }, k: { x: number; y: number }) =>
  [1, -1].map(s => [w.x + OH * Math.cos(w.phi + s * HALB), w.y + OH * Math.sin(w.phi + s * HALB)] as const)
    .sort((a, c) => Math.hypot(a[0] - k.x, a[1] - k.y) - Math.hypot(c[0] - k.x, c[1] - k.y))[0];

function zeichne(g: CanvasRenderingContext2D, b: number, h: number, l: Loesung, spannung: boolean, feld: number, zeigeHuelle: boolean) {
  const m = b / BOX.b, X = (x: number) => b / 2 + x * m, Y = (y: number) => h / 2 + y * m;
  grund(g, b, h, "#143a66");
  if (l.nass) {
    const y = Y(BOX.spiegel);
    g.fillStyle = "rgba(70,140,220,0.13)"; g.fillRect(0, y, b, h - y);
    g.fillStyle = "rgba(160,210,255,0.45)"; g.fillRect(0, y, b, 1.5);
  }
  // Elektroden, mit Vorzeichen (es wechselt bei Wechselspannung)
  for (const s of [-1, 1]) {
    const x = X(s * (l.elektrode + 45)), plus = s * feld < 0;
    if (spannung) schein(g, plus ? PLUS : MINUS, x, Y(300), 900 * m, 0.35);
    g.fillStyle = "#7f8ba6"; g.fillRect(x - 40 * m, 0, 80 * m, h);
    g.fillStyle = "#aab6d0"; g.fillRect(x - 40 * m, 0, 18 * m, h);
    if (spannung) {
      const px = Math.max(13, 190 * m);
      g.fillStyle = "#0a1022"; g.beginPath(); g.arc(x - s * 4, Y(-1290), px * 0.75, 0, 7); g.fill();
      schrift(g, plus ? "+" : "−", x - s * 4, Y(-1290), px, plus ? PLUS : MINUS);
    }
  }
  if (zeigeHuelle) l.korn.forEach((k, i) => {
    const w = huelle(l, i);
    if (!k.frei || w.length < 2) return;
    schein(g, k.q > 0 ? "#a06a14" : k.q < 0 ? "#1b8a60" : "#5a6a90", X(k.x), Y(k.y), (k.q ? 620 : 800) * m, 0.5);
  });
  // Wer hält wen: gepunktet vom O oder vom H zum Ion
  g.lineWidth = Math.max(1, 14 * m); g.setLineDash([Math.max(1, 14 * m), Math.max(3, 40 * m)]); g.lineCap = "round";
  for (const w of l.wasser) {
    const k = w.an >= 0 ? l.korn[w.an] : null;
    if (!k?.q) continue;
    const [x, y] = k.q > 0 ? [w.x, w.y] : nahesH(w, k);
    g.strokeStyle = k.q > 0 ? PLUS : MINUS; g.globalAlpha = 0.75;
    g.beginPath(); g.moveTo(X(k.x), Y(k.y)); g.lineTo(X(x), Y(y)); g.stroke();
  }
  g.setLineDash([]); g.globalAlpha = 1;
  for (const w of l.wasser) {
    for (const s of [1, -1]) kugel(g, H_WEISS, X(w.x + OH * Math.cos(w.phi + s * HALB)), Y(w.y + OH * Math.sin(w.phi + s * HALB)), 64 * m);
    kugel(g, O_ROT, X(w.x), Y(w.y), 98 * m);
    // Beschriftet ist die Seite, mit der das Molekül am Ion hängt.
    const k = w.an >= 0 ? l.korn[w.an] : null;
    if (k && k.q > 0) schrift(g, "δ−", X(w.x), Y(w.y), Math.max(9, 92 * m), "#fff");
    if (k && k.q < 0) { const [x, y] = nahesH(w, k); schrift(g, "δ+", X(x), Y(y), Math.max(9, 78 * m), "#10131c"); }
  }
  const eth = nah("ethanol");
  for (const k of l.korn) {
    const cos = Math.cos(k.phi), sin = Math.sin(k.phi), P = (x: number, y: number) => [X(k.x + x * cos - y * sin), Y(k.y + x * sin + y * cos)] as const;
    g.strokeStyle = "#a9b8dc"; g.lineWidth = Math.max(1.5, 26 * m);
    if (k.art === "na" || k.art === "cl") {
      const na = k.art === "na", r = (na ? 118 : 172) * m;
      schein(g, na ? PLUS : MINUS, X(k.x), Y(k.y), r * 2, 0.45);
      kugel(g, na ? PLUS : MINUS, X(k.x), Y(k.y), r);
      schrift(g, na ? "Na⁺" : "Cl⁻", X(k.x), Y(k.y), Math.max(9, 112 * m), "#10131c");
    } else if (k.art === "ethanol") {
      const pt = eth.teile.map(t => P(t.x, t.y));
      for (const [i, j] of eth.bindungen) { g.beginPath(); g.moveTo(...pt[i]); g.lineTo(...pt[j]); g.stroke(); }
      eth.teile.forEach((t, i) => { kugel(g, t.s === "O" ? O_ROT : t.s === "H" ? H_WEISS : C_GRAU, ...pt[i], (t.s === "H" ? 60 : 92) * m); if (92 * m > 13 && t.s !== "H") schrift(g, t.s, ...pt[i], 66 * m); });
    } else {
      const { a, b: f, oh } = ZUCKER;
      for (const r of [a, f]) { g.beginPath(); r.forEach((o, i) => (i ? g.lineTo(...P(o[0], o[1])) : g.moveTo(...P(o[0], o[1])))); g.closePath(); g.stroke(); }
      g.beginPath(); g.moveTo(...P(a[0][0], 0)); g.lineTo(...P(f[0][0], 0)); g.stroke();
      for (const [x, y, w] of oh) { g.beginPath(); g.moveTo(...P(x - 120 * Math.cos(w), y - 120 * Math.sin(w))); g.lineTo(...P(x, y)); g.stroke(); }
      a.forEach((o, i) => kugel(g, i === 5 ? O_ROT : C_GRAU, ...P(o[0], o[1]), 70 * m));
      f.forEach((o, i) => kugel(g, i === 1 ? O_ROT : C_GRAU, ...P(o[0], o[1]), 70 * m));
      kugel(g, O_ROT, ...P((a[0][0] + f[0][0]) / 2, 0), 60 * m);
      for (const [x, y, w] of oh) { kugel(g, H_WEISS, ...P(x + 88 * Math.cos(w + 0.6), y + 88 * Math.sin(w + 0.6)), 52 * m); kugel(g, O_ROT, ...P(x, y), 74 * m); }
    }
  }
}

const HELL = { hell: "Die Lampe leuchtet.", schwach: "Die Lampe glimmt.", aus: "Die Lampe bleibt dunkel." };

export default function SalzWasser({ onVersuch, zumMetall }: { onVersuch?: (text: string) => void; zumMetall: () => void }) {
  const [stoff, setStoff] = useState<StoffId>("nacl");
  const [portion, setPortion] = useState<1 | 2 | 3>(2);
  const [spannung, setSpannung] = useState(true);
  const [zeigeHuelle, setZeigeHuelle] = useState(true);
  const [laufen, setLaufen] = useState(true);
  const [nass, setNass] = useState(false);
  const [frei, setFrei] = useState(0);
  const [zahl, setZahl] = useState(0);
  const leinwand = useRef<HTMLCanvasElement>(null), l = useRef<Loesung>(neueLoesung("nacl", 2)), uhr = useRef(0), seit = useRef(0);
  const melden = useRef(onVersuch);
  useEffect(() => { melden.current = onVersuch; });
  const name = LOESE_STOFFE.find(s => s.id === stoff)!.name;
  const neu = (s: StoffId, p: 1 | 2 | 3) => { l.current = neueLoesung(s, p); setStoff(s); setPortion(p); setNass(false); setFrei(0); setZahl(l.current.korn.length); uhr.current = 0; };
  useEffect(() => { setZahl(l.current.korn.length); }, []);

  useTakt(dt => {
    // Hier bewegt sich erst etwas, wenn jemand Wasser dazugibt; mit weniger Bewegung geht es dann ruhiger zu.
    const tempo = wenigerBewegung() ? 0.6 : 1, d = laufen ? dt * tempo : 0;
    uhr.current += spannung ? d : 0;
    // Langsame Wechselspannung: weich umkehren
    const feld = spannung ? Math.max(-1, Math.min(1, 6 * Math.sin((Math.PI * uhr.current) / HALBWELLE))) || 1 : 0;
    if (d) schrittLoesung(l.current, d, l.current.nass ? feld : 0);
    seit.current += dt;
    if (seit.current > 0.2) { seit.current = 0; setFrei(l.current.korn.filter(k => k.frei).length); }
    const f = flaeche(leinwand.current);
    if (f) zeichne(f.g, f.b, f.h, l.current, spannung, feld, zeigeHuelle);
  });

  const ionen = stoff === "nacl" ? frei : 0, licht = spannung ? glut(leitwert(l.current)) : 0, fertig = nass && zahl > 0 && frei === zahl;
  const gemeldet = useRef("");
  useEffect(() => {
    const t = `Lösen: ${name}${fertig ? ", ganz gelöst" : ""}`;
    if ((fertig || nass) && gemeldet.current !== t) { gemeldet.current = t; melden.current?.(t); }
  }, [fertig, nass, name]);
  const knopf = (an: boolean) => `chip ${an ? "chip-on" : ""}`;

  const text = !nass
    ? stoff === "nacl" ? "Trockenes Salz berührt beide Elektroden. Es besteht nur aus Ionen, trotzdem bleibt die Lampe dunkel: Im Gitter kann sich keins bewegen."
      : stoff === "zucker" ? "Trockener Zucker: ganze Moleküle ohne Ladung. Die Lampe bleibt dunkel."
      : stoff === "ethanol" ? "Reiner Alkohol besteht aus ungeladenen Molekülen. Die Lampe bleibt dunkel."
      : "Noch ist das Gefäß leer."
    : stoff === "nacl"
      ? fertig ? `Alles gelöst: ${ionen} Ionen, jedes in seiner Hülle aus Wasser. Sie wandern zum jeweils anderen Pol, und das ist der Strom.`
        : ionen === 0 ? "Schau auf die Ränder: Zum Na⁺ dreht sich das O (δ−), zum Cl⁻ ein H (δ+)."
        : `Ion für Ion geht in Lösung, zuerst die an Ecken und Kanten. ${ionen} von ${zahl} schwimmen schon frei.`
      : stoff === "wasser" ? "Reines Wasser hat fast keine Ionen, hier ist die Lampe aus. Leitungswasser enthält gelöste Salze und leitet deshalb ein wenig."
      : fertig ? `${stoff === "zucker" ? "Der Zucker" : "Der Alkohol"} ist gelöst, aber es sind ganze Moleküle ohne Ladung. Die Spannung bewegt sie nicht, die Lampe bleibt dunkel.`
        : "Das Wasser hält sich an den OH-Gruppen fest und zieht ganze Moleküle heraus.";

  return (
    <div className="flex flex-col lg:flex-row gap-4 items-start">
      <div className="w-full lg:flex-1 min-w-0 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {!nass
            ? <button onClick={() => { giesseWasser(l.current, Math.random); setNass(true); }} className="px-3 py-1 rounded-lg bg-accent text-accent-fg text-xs font-bold">💧 Wasser dazu</button>
            : <button onClick={() => neu(stoff, portion)} className={knopf(false)}>↺ wieder trocken</button>}
          <button onClick={() => setSpannung(s => !s)} aria-pressed={spannung} className={knopf(spannung)}>⚡ Spannung {spannung ? "an" : "aus"}</button>
          <button onClick={() => setZeigeHuelle(z => !z)} aria-pressed={zeigeHuelle} className={knopf(zeigeHuelle)}>🫧 Wasserhüllen</button>
          <button onClick={() => setLaufen(x => !x)} className={knopf(false)}>{laufen ? "⏸ anhalten" : "▶ weiter"}</button>
        </div>
        <div className="relative">
          <canvas ref={leinwand} role="img" aria-label={`${name}${nass ? " in Wasser" : ", trocken"} zwischen zwei Elektroden`} style={{ aspectRatio: `${BOX.b} / ${BOX.h}` }} className="w-full rounded-xl" />
          <svg viewBox="-90 -42 180 100" className="absolute left-1/2 -translate-x-1/2 top-0 w-[23%] overflow-visible pointer-events-none" role="img" aria-label={HELL[helligkeit(licht)]}>
            <path d="M -90 18 H -9 M 9 18 H 90" stroke="#8d9ba5" strokeWidth={3} fill="none" /><Gluehlampe x={0} y={0} glut={licht} />
          </svg>
        </div>
        <p className="text-sm min-h-[3em]" aria-live="polite">{text} <strong>{!spannung ? "Spannung ist aus." : HELL[helligkeit(licht)]}</strong></p>
      </div>

      <div className="w-full lg:w-[340px] shrink-0 card p-4 flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted">Was kommt ins Wasser?</span>
          <div className="flex flex-wrap gap-1">{LOESE_STOFFE.map(s => <button key={s.id} onClick={() => neu(s.id, portion)} aria-pressed={stoff === s.id} className={knopf(stoff === s.id)}>{s.icon} {s.name}</button>)}</div>
        </div>
        {stoff !== "wasser" && (
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted">Wie viel?</span>
            <div className="flex flex-wrap gap-1">{(["wenig", "mehr", "viel"] as const).map((t, i) => <button key={t} onClick={() => neu(stoff, (i + 1) as 1 | 2 | 3)} aria-pressed={portion === i + 1} className={knopf(portion === i + 1)}>{t}{stoff === "nacl" ? ` (${4 * PORTIONEN[i]} Ionen)` : ""}</button>)}</div>
          </div>
        )}
        <table className="text-xs w-full">
          <tbody>
            <tr><td className="py-1">gelöste Teilchen</td><td className="text-right tabular-nums font-bold">{frei} von {zahl}</td></tr>
            <tr className="border-t border-line/50"><td className="py-1">davon geladen und beweglich</td><td className="text-right tabular-nums font-bold">{ionen}</td></tr>
          </tbody>
        </table>
        <div className="rounded-lg bg-accent/10 px-3 py-2 text-xs flex flex-col gap-1">
          <strong>Zwei Arten von Strom</strong>
          <span>Im Metall wandern nur die Elektronen, die Rümpfe bleiben stehen. In der Salzlösung wandern die Ionen selbst, beide Sorten in entgegengesetzte Richtungen.</span>
          <button onClick={zumMetall} className="self-start underline">🔩 Vergleiche mit dem Metall</button>
        </div>
        <SimVerweis href="/simulationen/saeuren" text="🧪 Leitfähigkeit von Säuren und Laugen" />
        <details className="text-[11px] text-muted">
          <summary className="cursor-pointer">Was das Bild vereinfacht</summary>
          <p className="pt-1">
            Das Bild ist eine flache Scheibe, und der Zucker ist nur angedeutet. Im Raum sitzen um Na⁺ und Cl⁻ meist rund sechs Wassermoleküle, und sie tauschen ständig ihre Plätze. Das Gezerre ist stark verlangsamt, das Wandern der Ionen stark übertrieben. Die Spannung wechselt hier alle fünf Sekunden die Richtung, im Versuch 50-mal in der Sekunde hin und zurück: Bei Gleichspannung würde sich das Salzwasser an den Elektroden zersetzen. Beim Lösen von Kochsalz ist die Energie fast ausgeglichen; dass es sich löst, liegt vor allem daran, dass die Ionen danach viel mehr Bewegungsmöglichkeiten haben.
          </p>
        </details>
      </div>
    </div>
  );
}
