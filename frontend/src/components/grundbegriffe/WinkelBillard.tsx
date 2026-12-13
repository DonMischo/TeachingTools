"use client";
/**
 * Spiel »Winkel-Billard«: Gezielt wird mit einem Winkel in ganzen Grad
 * (0° = nach rechts, gegen den Uhrzeigersinn): auf den Tisch tippen, am
 * Regler drehen oder eintippen. Zehn Runden (`BILLARD_RUNDEN`):
 *   Bandenrunden — die Kugel muss nach mindestens 1 bzw. 2 Banden ins Loch,
 *     an jeder Bande gilt Einfallswinkel = Ausfallswinkel; ab Runde 3 stehen
 *     Hindernisse im Weg. Der 🪞 Spiegeltrick zeigt das Loch hinter den Banden.
 *   Billardrunden — eine, zwei, drei farbige Kugeln und sechs Löcher: Die
 *     Weiße stößt sie hinein, danach laufen beide Kugeln im rechten Winkel
 *     auseinander. Die 👻 Geisterkugel zeigt, wo die Weiße treffen muss.
 * Je Runde drei Fehlstöße frei (3, 2, 1 Punkte); eine Hilfe kostet einen
 * Punkt. Der Tisch ist mit three.js gezeichnet (Fallback: SVG), Ziellinien
 * und Beschriftung liegen als SVG darüber. Rekord im Browser.
 */
import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from "react";
import {
  BILLARD_LOCH_R, BILLARD_RUNDEN, KUGEL_FARBEN, KUGEL_R, LOCH_R, abstand, aufPfad, ballInDerHand, billardStoss, geisterKugeln,
  istBillard, lageZurZeit, laenge, lochListe, loesungen, polar, richtung, spiegelLoecher, stoss, tischFuer,
  type BillardStoss, type Pt, type Stoss, type Tisch,
} from "@/lib/grundbegriffe";
import { imSvg } from "./ziehen";
import { useMelden } from "@/components/mathe/MatheStand";
import BillardTisch3D, { webglDa } from "./BillardTisch3D";

const RUNDEN = BILLARD_RUNDEN.length, VERSUCHE = 3, K = 50, M = 26, TEMPO = 16, SCHLUESSEL = "hp_geometrie_billard_best";
const liesBest = () => { try { return Number(localStorage.getItem(SCHLUESSEL)) || 0; } catch { return 0; } };
const schreibBest = (n: number) => { try { localStorage.setItem(SCHLUESSEL, String(n)); } catch { /* privat */ } };
const nieAendern = () => () => {};
const KUGEL_NAMEN = ["Weiße", "Gelbe", "Blaue", "Rote", "Lila", "Orange"];

type Phase = "start" | "zielen" | "rollt" | "ergebnis" | "ende";
/** Spuren des letzten Stoßes, je Kugel (nr 0 = Weiße). */
type Spur = { nr: number; pfad: Pt[] };

const lageVon = (t: Tisch): (Pt | null)[] => [t.ball, ...(t.kugeln ?? [])];
const nrVon = (t: Tisch, i: number) => (i === 0 ? 0 : t.kugeln?.[i - 1]?.nr ?? i);

/** Spuren eines Billardstoßes: die Stücke jeder Kugel aneinandergehängt. */
function spurenVon(t: Tisch, b: BillardStoss): Spur[] {
  const je = new Map<number, Pt[]>();
  for (const m of b.bewegungen) {
    const nr = nrVon(t, m.kugel), alt = je.get(nr);
    je.set(nr, alt ? [...alt, ...m.pfad.slice(1)] : [...m.pfad]);
  }
  return [...je].map(([nr, pfad]) => ({ nr, pfad }));
}

export default function WinkelBillard() {
  const [phase, setPhase] = useState<Phase>("start");
  const [runde, setRunde] = useState(0);
  const [tisch, setTisch] = useState<Tisch>(() => tischFuer(0));
  const [versuch, setVersuch] = useState(0);
  const [winkel, setWinkel] = useState(30);
  const [hilfe, setHilfe] = useState(false);
  const [punkte, setPunkte] = useState(0);
  const [rundenPunkte, setRundenPunkte] = useState<number[]>([]);
  const [spuren, setSpuren] = useState<Spur[] | null>(null);
  const [pos, setPos] = useState<(Pt | null)[] | null>(null);
  const [meldung, setMeldung] = useState("");
  const [best, setBest] = useState(0);
  const [glAus, setGlAus] = useState(false);
  const mitGL = useSyncExternalStore(nieAendern, webglDa, () => false) && !glAus;
  const svg = useRef<SVGSVGElement>(null);
  const anim = useRef(0);
  const melden = useMelden();

  useEffect(() => { setBest(liesBest()); return () => cancelAnimationFrame(anim.current); }, []);

  const billard = istBillard(tisch);

  const starte = () => {
    setRunde(0); setPunkte(0); setRundenPunkte([]); setVersuch(0); setHilfe(false); setSpuren(null); setPos(null); setMeldung("");
    setTisch(tischFuer(0)); setWinkel(30); setPhase("zielen");
  };

  const rundeGeschafft = (text: string, notiz: string) => {
    const p = Math.max(0, VERSUCHE - versuch - (hilfe ? 1 : 0));
    setPunkte(x => x + p); setRundenPunkte(r => [...r, p]);
    melden.notiert(`Winkel-Billard Tisch ${runde + 1}: ${notiz}, +${p}`);
    setMeldung(`${text} +${p} Punkt${p === 1 ? "" : "e"}`);
    setPhase("ergebnis");
  };

  /** Fehlstoß: Kugeln zurück auf ihre Plätze; nach dem dritten zeigt das Spiel eine Lösung. */
  const fehlstoss = (grund: string) => {
    if (versuch + 1 >= VERSUCHE) {
      const l = loesungen(tisch);
      setRundenPunkte(r => [...r, 0]);
      setMeldung(l.length
        ? `${grund} Keine Stöße mehr — so wäre es gegangen: ${l.slice(0, 3).map(g => `${g}°`).join(", ")}${l.length > 3 ? " …" : ""}`
        : `${grund} Keine Stöße mehr.`);
      setSpuren(l.length ? (billard ? spurenVon(tisch, billardStoss(tisch, l[0])) : [{ nr: 0, pfad: stoss(tisch, l[0]).pfad }]) : null);
      setPhase("ergebnis");
    } else {
      setVersuch(v => v + 1);
      setMeldung(`${grund}${billard ? " Die Kugeln liegen wieder wie vorher." : ""} Noch ${VERSUCHE - versuch - 1} ${VERSUCHE - versuch - 1 === 1 ? "Stoß" : "Stöße"}.`);
      setPhase("zielen");
    }
  };

  const ausgangBande = (s: Stoss) => {
    setPos(s.versenkt ? [null] : null); // versenkt: Kugel bleibt im Loch, sonst zurück auf den Platz
    if (s.versenkt) {
      rundeGeschafft(`🎉 Versenkt mit ${s.banden} Bande${s.banden === 1 ? "" : "n"}!`, `versenkt mit ${s.banden} Banden`);
      return;
    }
    fehlstoss(s.zuFrueh ? `Ins Loch — aber erst nach ${s.banden} Bande${s.banden === 1 ? "" : "n"}, verlangt sind ${tisch.pflicht}.` : `Daneben (${s.banden} Banden).`);
  };

  const ausgangBillard = (b: BillardStoss) => {
    setPos(null);
    if (b.weisseVersenkt) { fehlstoss("Foul: Die Weiße ist ins Loch gefallen."); return; }
    if (!b.versenkt.length) { fehlstoss(b.getroffen ? "Getroffen, aber keine Kugel ist gefallen." : "Keine Kugel getroffen."); return; }
    const namen = b.versenkt.map(i => KUGEL_NAMEN[nrVon(tisch, i)] ?? "Kugel").join(" und ");
    const rest = (tisch.kugeln ?? []).flatMap((k, i) => { const p = b.lage[i + 1]; return p ? [{ nr: k.nr, x: p.x, y: p.y }] : []; });
    if (!rest.length) {
      setPos(b.lage); // die Weiße bleibt liegen, wo sie ausgerollt ist
      rundeGeschafft(`🎉 ${namen} versenkt — der Tisch ist leer!`, "alle Kugeln versenkt");
      return;
    }
    const weiter = ballInDerHand({ ...tisch, ball: b.lage[0]!, kugeln: rest });
    setTisch(weiter.tisch);
    setMeldung(`🎱 ${namen} versenkt! Noch ${rest.length} Kugel${rest.length === 1 ? "" : "n"}.${weiter.versetzt ? " Ball in der Hand: Von dort ging es nicht weiter, die Weiße liegt neu." : " Weiter von da, wo die Weiße liegt."}`);
    setPhase("zielen");
  };

  const schiesse = () => {
    if (phase !== "zielen") return;
    setMeldung(""); setPhase("rollt");
    const raf = typeof requestAnimationFrame === "function";
    const t0 = raf ? performance.now() : 0;
    if (billard) {
      const b = billardStoss(tisch, winkel);
      setSpuren(spurenVon(tisch, b));
      if (!raf) { ausgangBillard(b); return; }
      const schritt = (t: number) => {
        const T = (t - t0) / 1000;
        if (T >= b.dauer) { ausgangBillard(b); return; }
        setPos(lageZurZeit(tisch, b, T));
        anim.current = requestAnimationFrame(schritt);
      };
      anim.current = requestAnimationFrame(schritt);
      return;
    }
    const s = stoss(tisch, winkel);
    setSpuren([{ nr: 0, pfad: s.pfad }]);
    if (!raf) { ausgangBande(s); return; }
    const L = laenge(s.pfad);
    const schritt = (t: number) => {
      const w = (t - t0) / 1000 * TEMPO;
      if (w >= L) { ausgangBande(s); return; }
      setPos([aufPfad(s.pfad, w)]);
      anim.current = requestAnimationFrame(schritt);
    };
    anim.current = requestAnimationFrame(schritt);
  };

  const weiter = () => {
    const n = runde + 1;
    if (n >= RUNDEN) {
      setPhase("ende");
      melden.gespielt("billard", punkte, `Winkel-Billard: ${punkte} Punkte`);
      if (punkte > best) { setBest(punkte); schreibBest(punkte); }
      return;
    }
    setRunde(n); setTisch(tischFuer(n)); setVersuch(0); setHilfe(false); setSpuren(null); setPos(null); setMeldung(""); setPhase("zielen");
  };

  if (phase === "start" || phase === "ende") {
    return (
      <div className="card p-6 flex flex-col items-center gap-3 text-center">
        <div className="text-4xl">🎱</div>
        <h3 className="text-xl font-black">Winkel-Billard</h3>
        <p className="max-w-xl text-muted">
          Stoße die Kugel unter dem richtigen <strong>Winkel</strong> ins Loch — aber erst über die <strong>Bande</strong>!
          An jeder Bande prallt sie ab wie ein Lichtstrahl am Spiegel: Einfallswinkel = Ausfallswinkel.
          Ab Runde 3 stehen <strong>Hindernisse</strong> im Weg, in den letzten drei Runden liegen <strong>farbige Kugeln</strong> auf
          dem Tisch: Die Weiße stößt sie in die sechs Löcher, wie beim echten Billard.
          {" "}{RUNDEN} Runden mit je {VERSUCHE} Fehlstößen frei (3, 2 oder 1 Punkt). 🪞 Spiegeltrick und 👻 Geisterkugel helfen, kosten aber einen Punkt.
        </p>
        {phase === "ende" && <p className="text-lg font-black">Ergebnis: {punkte} von {RUNDEN * VERSUCHE} Punkten {punkte >= best && punkte > 0 ? "🏆 neuer Rekord!" : ""}</p>}
        {phase === "ende" && <p className="text-sm text-muted">Runden: {rundenPunkte.join(" · ")}</p>}
        {best > 0 && <p className="text-sm text-muted">Dein Rekord: {best}</p>}
        <button className="btn btn-primary" onClick={starte}>{phase === "ende" ? "Nochmal" : "Los geht's"}</button>
      </div>
    );
  }

  const { w, h } = tisch;
  const X = (p: Pt) => ({ x: p.x * K, y: (h - p.y) * K });
  const zielen = phase === "zielen";
  const lochR = billard ? BILLARD_LOCH_R : LOCH_R;
  const spiegel = hilfe && !billard ? spiegelLoecher(tisch) : [];
  const geister = hilfe && billard && zielen ? geisterKugeln(tisch) : [];
  const xs = [0, w, ...spiegel.map(p => p.x)], ys = [0, h, ...spiegel.map(p => p.y)];
  const vb = { x: Math.min(...xs) * K - M, y: (h - Math.max(...ys)) * K - M, w: (Math.max(...xs) - Math.min(...xs)) * K + 2 * M, h: (Math.max(...ys) - Math.min(...ys)) * K + 2 * M };

  // Kugeln jetzt: während des Rollens aus der Animation, sonst vom Tisch
  const lage = pos ?? lageVon(tisch);
  const kugeln3D = lage.map((p, i) => ({ nr: nrVon(tisch, i), p }));

  // Vorschau: erste Bahn bis zur Bande (mit Hilfe eine weitere); beim Billard bis zur ersten Berührung mit Geisterkugel
  let vorschau: Pt[] = [], beruehrung: { geist: Pt; kugel: Pt } | null = null;
  if (zielen && billard) {
    const b = billardStoss(tisch, winkel), erste = b.bewegungen.find(m => m.kugel === 0);
    if (erste) {
      vorschau = erste.pfad.slice(0, hilfe ? 3 : 2);
      const ziel = erste.trifft !== undefined ? lageVon(tisch)[erste.trifft] : null;
      if (erste.ende === "stoss" && ziel && erste.pfad.length <= vorschau.length) beruehrung = { geist: erste.pfad[erste.pfad.length - 1], kugel: ziel };
    }
  } else if (zielen) {
    vorschau = stoss({ ...tisch, loch: { x: -99, y: -99 } }, winkel).pfad.slice(0, hilfe ? 3 : 2);
  }
  const b = X(tisch.ball), ref = X(polar(tisch.ball, 1.6, 0)), bog = X(polar(tisch.ball, 1.1, winkel));
  const linie = (pfad: Pt[]) => pfad.map(p => { const q = X(p); return `${q.x},${q.y}`; }).join(" ");

  const tippe = (e: PointerEvent<SVGSVGElement>) => {
    if (!zielen || !svg.current) return;
    const p = imSvg(svg.current, e.clientX, e.clientY);
    const m = { x: p.x / K, y: h - p.y / K };
    if (abstand(m, tisch.ball) < 0.3) return;
    setWinkel(Math.round(richtung(tisch.ball, m)) % 360);
  };

  const anteil = (v: number, von: number, ganz: number) => `${((v - von) / ganz) * 100}%`;
  const kugelnUebrig = tisch.kugeln?.length ?? 0;

  return (
    <div className="card p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-4 font-black">
        <span>Runde {runde + 1}/{RUNDEN}</span>
        <span>⭐ {punkte}</span>
        {billard
          ? <span>✘ Fehlstöße {versuch}/{VERSUCHE}</span>
          : <span>🎱 Stoß {Math.min(versuch + 1, VERSUCHE)}/{VERSUCHE}</span>}
        <span className="rounded-lg px-2 py-0.5 bg-surface-hover">
          {billard
            ? `Versenke ${kugelnUebrig === 1 ? "die farbige Kugel" : `alle ${kugelnUebrig} farbigen Kugeln`}`
            : `mindestens ${tisch.pflicht} Bande${tisch.pflicht > 1 ? "n" : ""}${tisch.klotze.length ? ` · ${tisch.klotze.length} Hindernis${tisch.klotze.length > 1 ? "se" : ""}` : ""}`}
        </span>
        <span className="flex-1" />
        {best > 0 && <span className="text-sm text-muted">Rekord {best}</span>}
      </div>

      <div className="relative mx-auto w-full" style={{ aspectRatio: `${vb.w} / ${vb.h}`, maxWidth: `calc(62vh * ${vb.w / vb.h})` }}>
        {mitGL && (
          <div className="absolute rounded-[18px] overflow-hidden" style={{
            left: anteil(-M, vb.x, vb.w), top: anteil(-M, vb.y, vb.h),
            width: `${((w * K + 2 * M) / vb.w) * 100}%`, height: `${((h * K + 2 * M) / vb.h) * 100}%`,
          }}>
            <BillardTisch3D tisch={tisch} kugeln={kugeln3D} rand={M / K} lochR={lochR} onFehler={() => setGlAus(true)} />
          </div>
        )}
        <svg ref={svg} viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} className="absolute inset-0 w-full h-full rounded-xl select-none" role="img" aria-label="Billardtisch"
          onPointerDown={tippe} onPointerMove={e => { if (e.buttons) tippe(e); }} style={{ touchAction: "none", cursor: zielen ? "crosshair" : undefined }}>
          {!mitGL && (
            <>
              <rect x={-M} y={-M} width={w * K + 2 * M} height={h * K + 2 * M} rx={18} style={{ fill: "#78350f" }} />
              <rect x={0} y={0} width={w * K} height={h * K} style={{ fill: "#15803d" }} />
              {tisch.klotze.map((k, i) => <rect key={i} x={k.x0 * K} y={(h - k.y1) * K} width={(k.x1 - k.x0) * K} height={(k.y1 - k.y0) * K} rx={4} style={{ fill: "#78350f" }} />)}
              {lochListe(tisch).map((l, i) => <circle key={i} cx={X(l).x} cy={X(l).y} r={lochR * K} style={{ fill: "#111827" }} />)}
            </>
          )}
          {spiegel.map((p, i) => {
            const q = X(p);
            return (
              <g key={i} opacity={0.75}>
                <rect x={i < 2 ? 0 : i === 2 ? -w * K : w * K} y={i === 0 ? h * K : i === 1 ? -h * K : 0} width={w * K} height={h * K} fill="none" style={{ stroke: "#86efac" }} strokeDasharray="8 6" strokeWidth={2} />
                <circle cx={q.x} cy={q.y} r={LOCH_R * K} style={{ fill: "#111827", stroke: "#86efac" }} strokeWidth={2} strokeDasharray="4 3" />
                <text x={q.x} y={q.y - LOCH_R * K - 6} textAnchor="middle" fontSize={14} fontWeight={800} style={{ fill: "#166534" }}>Loch′</text>
              </g>
            );
          })}
          {spuren?.map(s => (
            <polyline key={s.nr} points={linie(s.pfad)} fill="none" style={{ stroke: s.nr ? KUGEL_FARBEN[s.nr] : "#fef3c7" }}
              strokeWidth={2} strokeDasharray="3 5" opacity={phase === "rollt" ? 0.3 : 0.75} pointerEvents="none" />
          ))}
          {geister.map(g => {
            const o = X(lageVon(tisch)[g.kugel]!), q = X(g.geist), l = X(g.loch);
            return (
              <g key={g.kugel} pointerEvents="none">
                <line x1={q.x} y1={q.y} x2={l.x} y2={l.y} style={{ stroke: KUGEL_FARBEN[nrVon(tisch, g.kugel)] }} strokeWidth={2} strokeDasharray="6 5" />
                <line x1={b.x} y1={b.y} x2={q.x} y2={q.y} style={{ stroke: "#e0f2fe" }} strokeWidth={1.5} strokeDasharray="3 5" opacity={0.8} />
                <circle cx={q.x} cy={q.y} r={KUGEL_R * K} fill="none" style={{ stroke: "#ffffff" }} strokeWidth={2} strokeDasharray="4 3" />
                <text x={q.x} y={q.y - KUGEL_R * K - 5} textAnchor="middle" fontSize={13}>👻</text>
                <circle cx={o.x} cy={o.y} r={KUGEL_R * K + 4} fill="none" style={{ stroke: KUGEL_FARBEN[nrVon(tisch, g.kugel)] }} strokeWidth={2} />
              </g>
            );
          })}
          {zielen && (
            <g pointerEvents="none">
              <polyline points={linie(vorschau)} fill="none" style={{ stroke: "#ffffff" }} strokeWidth={2.5} strokeDasharray="10 7" />
              {beruehrung && (() => {
                const q = X(beruehrung.geist), o = X(beruehrung.kugel);
                const nx = beruehrung.kugel.x - beruehrung.geist.x, ny = beruehrung.kugel.y - beruehrung.geist.y, nl = Math.hypot(nx, ny) || 1;
                const weit = X({ x: beruehrung.kugel.x + (nx / nl) * 2.5, y: beruehrung.kugel.y + (ny / nl) * 2.5 });
                return (
                  <>
                    <circle cx={q.x} cy={q.y} r={KUGEL_R * K} fill="none" style={{ stroke: "#ffffff" }} strokeWidth={2} />
                    {hilfe && <line x1={o.x} y1={o.y} x2={weit.x} y2={weit.y} style={{ stroke: "#fde68a" }} strokeWidth={2} strokeDasharray="5 4" />}
                  </>
                );
              })()}
              <line x1={b.x} y1={b.y} x2={ref.x} y2={ref.y} style={{ stroke: "#fde68a" }} strokeWidth={1.5} strokeDasharray="4 4" />
              <path d={`M ${b.x + 1.1 * K} ${b.y} A ${1.1 * K} ${1.1 * K} 0 ${winkel > 180 ? 1 : 0} 0 ${bog.x} ${bog.y}`} fill="none" style={{ stroke: "#fde68a" }} strokeWidth={2.5} />
              <text x={X(polar(tisch.ball, 1.65, winkel / 2)).x} y={X(polar(tisch.ball, 1.65, winkel / 2)).y} textAnchor="middle" dominantBaseline="central" fontSize={17} fontWeight={900}
                style={{ fill: "#fef9c3", stroke: "#14532d", strokeWidth: 4, paintOrder: "stroke" }}>{winkel}°</text>
            </g>
          )}
          {!mitGL && lage.map((p, i) => {
            if (!p) return null;
            const q = X(p), nr = nrVon(tisch, i);
            return (
              <g key={nr}>
                <circle cx={q.x} cy={q.y} r={KUGEL_R * K} style={{ fill: KUGEL_FARBEN[nr], stroke: "#334155" }} strokeWidth={1.5} />
                {nr > 0 && <text x={q.x} y={q.y} textAnchor="middle" dominantBaseline="central" fontSize={10} fontWeight={900} style={{ fill: "#ffffff" }}>{nr}</text>}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 font-bold">Winkel
          <button className="btn" onClick={() => setWinkel(g => (g + 359) % 360)} disabled={!zielen} aria-label="1 Grad weniger">−</button>
          <input type="range" min={0} max={359} value={winkel} onChange={e => setWinkel(Number(e.target.value))} disabled={!zielen} aria-label="Stoßwinkel" className="w-48" />
          <button className="btn" onClick={() => setWinkel(g => (g + 1) % 360)} disabled={!zielen} aria-label="1 Grad mehr">+</button>
          <input className="input w-20" inputMode="numeric" value={winkel} disabled={!zielen} aria-label="Stoßwinkel in Grad"
            onChange={e => { const n = Number(e.target.value); if (Number.isFinite(n)) setWinkel(((Math.round(n) % 360) + 360) % 360); }}
            onKeyDown={e => { if (e.key === "Enter") schiesse(); }} />°
        </label>
        <button className="btn btn-primary" onClick={schiesse} disabled={!zielen}>🎱 Stoß!</button>
        <button className="btn" onClick={() => setHilfe(true)} disabled={!zielen || hilfe}>{billard ? "👻 Geisterkugel (−1)" : "🪞 Spiegeltrick (−1)"}</button>
        {phase === "ergebnis" && <button className="btn btn-primary" onClick={weiter}>{runde + 1 >= RUNDEN ? "🏁 Auswertung" : "➡ Nächste Runde"}</button>}
      </div>
      {meldung && <p className="font-bold">{meldung}</p>}
      {hilfe && zielen && !billard && <p className="text-sm text-muted">Spiegeltrick: Ziele auf ein gespiegeltes Loch′ — die Kugel prallt an der Bande genau so ab, dass sie im echten Loch landet. Bei zwei Banden spiegelt man zweimal.</p>}
      {hilfe && zielen && billard && <p className="text-sm text-muted">Geisterkugel: Damit eine farbige Kugel ins Loch rollt, muss die Weiße sie genau dort berühren, wo die 👻 Geisterkugel liegt — auf der Verlängerung der Linie Loch → Kugel. Nach dem Treffen laufen die beiden Kugeln im rechten Winkel auseinander.</p>}
      {billard && zielen && !hilfe && versuch === 0 && kugelnUebrig === (BILLARD_RUNDEN[runde]?.kugeln ?? 0) && (
        <p className="text-sm text-muted">Die Weiße stößt die farbigen Kugeln an. Der weiße Kreis zeigt, wo sie die erste Kugel berührt: Die getroffene Kugel rollt auf der Linie durch beide Mittelpunkte weiter.</p>
      )}
    </div>
  );
}
