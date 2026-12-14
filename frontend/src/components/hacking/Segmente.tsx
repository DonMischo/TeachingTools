"use client";
import { segmenteEbene, lade as ladeStand } from "@/lib/hacking/fortschritt";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  EBENEN, FARBEN, LADUNG_FUER_UMFAERBEN, NAMEN, fortschritt, neu, punkteEbene, umfaerben, virenAnzahl, vorschau, zielText, zug, MAX_PFAD, type Brett, type Zelle,
} from "@/lib/hacking/segmente";
import { neuerSeed, zufall } from "@/lib/hacking/zufall";
import { Ergebnis, type Erg, type SpielProps } from "./Konsole";

const FORM = ["◆", "●", "▲", "■"];
const STUFE = ["", "I", "II", "III", "IV", "V"];

const MITTE = 210, KERN = 46, AUSSEN = 200;
const pol = (r: number, w: number): [number, number] => [MITTE + r * Math.cos(w), MITTE + r * Math.sin(w)];
/** Ringstück: Index x (0 oben mittig), Schicht y (0 innen). */
function stueck(x: number, y: number, w: number, h: number) {
  const dick = (AUSSEN - KERN) / h, spalt = 3;
  const schritt = (Math.PI * 2) / w;
  const a0 = -Math.PI / 2 - schritt / 2 + x * schritt, a1 = a0 + schritt;
  const r0 = KERN + y * dick + spalt, r1 = KERN + (y + 1) * dick - spalt;
  const da0 = spalt / r1, da1 = spalt / r0;
  const [p1x, p1y] = pol(r1, a0 + da0), [p2x, p2y] = pol(r1, a1 - da0), [p3x, p3y] = pol(r0, a1 - da1), [p4x, p4y] = pol(r0, a0 + da1);
  const [mx, my] = pol((r0 + r1) / 2, (a0 + a1) / 2);
  const d = `M${p1x} ${p1y}A${r1} ${r1} 0 0 1 ${p2x} ${p2y}L${p3x} ${p3y}A${r0} ${r0} 0 0 0 ${p4x} ${p4y}Z`;
  return { d, mx, my, r: (r1 - r0) / 2 };
}

type Geist = { c: Zelle; i: number; dx: number; dy: number; key: number };
type Popup = { key: number; x: number; y: number; text: string; farbe: string };

function Segment({ c, g, an, ziel, wahl, i }: { c: Zelle; g: ReturnType<typeof stueck>; an: boolean; ziel: boolean; wahl: boolean; i: number }) {
  const farbe = c.art === "seg" ? FARBEN[c.farbe] : "#6b7f86";
  const kleiner = Math.min(g.r * 1.3, 26);
  return (
    <>
      <path data-i={i >= 0 ? i : undefined} d={g.d} className={wahl ? "hx-sel" : undefined} style={{
        fill: c.art === "block" ? "#10222a" : `color-mix(in srgb, ${farbe} ${(ziel ? 28 : 10) + c.stufe * 9}%, #04141a)`,
        stroke: an || ziel ? "#ffffff" : farbe, strokeWidth: an || ziel ? 3.5 : 2, opacity: c.art === "block" ? 0.7 : 1,
        filter: c.art === "seg" ? `drop-shadow(0 0 ${2 + c.stufe * 1.5}px ${farbe})` : undefined,
        strokeDasharray: c.art === "block" ? "4 3" : undefined,
      }} />
      <text data-i={i >= 0 ? i : undefined} x={g.mx} y={g.my + kleiner * 0.35} textAnchor="middle" style={{ fill: farbe, fontSize: kleiner, pointerEvents: "none" }}>
        {c.art === "block" ? "▨" : c.art === "fused" ? "⛓" : FORM[c.farbe]}
      </text>
      {c.art === "seg" && c.stufe > 1 && <text x={g.mx - g.r * 0.9} y={g.my + g.r * 0.85} style={{ fill: "#fff", fontSize: 10, fontWeight: 900, pointerEvents: "none" }}>{STUFE[c.stufe]}</text>}
      {c.virus > 0 && <text className="hx-virus" x={g.mx + g.r * 0.2} y={g.my - g.r * 0.55} style={{ fill: "#ff4d6d", fontSize: 10, fontWeight: 900, pointerEvents: "none" }}>☣{c.virus}</text>}
      {c.bombe > 0 && <text className="hx-bombe" x={g.mx + g.r * 0.2} y={g.my + g.r * 0.9} style={{ fill: "#fff", fontSize: 10, fontWeight: 900, pointerEvents: "none", animationDuration: `${0.25 + c.bombe * 0.12}s` }}>💣{c.bombe}</text>}
    </>
  );
}

export default function Segmente({ onEnde, onNochmal, onZurueck }: SpielProps) {
  const r = useRef(zufall(neuerSeed()));
  const [ebene, setEbene] = useState(0);
  const [brett, setBrett] = useState<Brett>(() => neu(r.current, EBENEN[0]));
  const [gewaehlt, setGewaehlt] = useState<number | null>(null);
  /** Der gerade gezogene Weg: Felder (Plätze auf dem Rad), beginnend beim angefassten Segment. */
  const [pfad, setPfad] = useState<number[]>([]);
  const [zeiger, setZeiger] = useState<{ x: number; y: number } | null>(null);
  const [geister, setGeister] = useState<Geist[]>([]);
  const [popups, setPopups] = useState<Popup[]>([]);
  const svgRef = useRef<SVGSVGElement>(null);
  const alt = useRef<{ pos: Map<number, number>; z: Zelle[]; ebene: unknown; punkte: number } | null>(null);
  const zahl = useRef(0);
  const [farbModus, setFarbModus] = useState<number | null>(null);
  const [best, setBest] = useState<number[]>(() => EBENEN.map(() => 0));
  const [erg, setErg] = useState<Erg | null>(null);
  // Gelöste Ebenen merkt sich der Browser: beim nächsten Besuch sind sie noch frei
  useEffect(() => {
    const g = ladeStand().segmente;
    if (g.some(p => p > 0)) setBest(EBENEN.map((_, k) => g[k] ?? 0));
  }, []);

  const e = EBENEN[ebene];
  const frei = (k: number) => k === 0 || best[k - 1] > 0;
  const lade = (k: number) => { setEbene(k); setBrett(neu(r.current, EBENEN[k])); setGewaehlt(null); setFarbModus(null); };

  const uebernehme = (n: Brett) => {
    if (n.ende === "sieg" && brett.ende !== "sieg") {
      const pkt = punkteEbene(n);
      const neuBest = best.map((p, k) => (k === ebene ? Math.max(p, pkt) : p));
      setBest(neuBest);
      segmenteEbene(ebene, pkt);
      const summe = neuBest.reduce((a, b) => a + b, 0);
      onEnde(summe, `Ebene ${ebene + 1} »${e.name}« geschafft (+${pkt}), insgesamt ${neuBest.filter(p => p > 0).length} von ${EBENEN.length}.`);
      if (neuBest.every(p => p > 0)) setErg({ ok: true, punkte: summe, text: `Alle ${EBENEN.length} Ebenen geschafft – der Kern läuft wieder.` });
    }
    setBrett(n);
  };

  const klick = (i: number) => {
    if (brett.ende) return;
    if (farbModus !== null) { uebernehme(umfaerben(brett, i, farbModus, r.current)); setFarbModus(null); return; }
    if (gewaehlt === null) { if (brett.z[i].art === "seg" || brett.z[i].art === "fused") setGewaehlt(i); return; }
    if (gewaehlt === i) { setGewaehlt(null); return; }
    uebernehme(zug(brett, [gewaehlt, i], r.current));
    setGewaehlt(null);
  };
  const abbruch = () => { setPfad([]); setZeiger(null); };
  /** Loslassen: Ein Weg aus einem Feld ist ein Klick, ein längerer Weg ist der Zug, den die Vorschau gezeigt hat. */
  const fertig = () => {
    const p = pfad; abbruch();
    if (!p.length) return;
    if (p.length === 1) { klick(p[0]); return; }
    if (farbModus === null && !brett.ende) { uebernehme(zug(brett, p, r.current)); setGewaehlt(null); }
  };
  const live = useRef(fertig);
  live.current = fertig;
  useEffect(() => {
    const up = (ev: PointerEvent) => { if (ev.button === 0) live.current(); };
    const esc = (ev: KeyboardEvent) => { if (ev.key === "Escape") { setPfad([]); setZeiger(null); } };
    window.addEventListener("pointerup", up); window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("pointerup", up); window.removeEventListener("keydown", esc); };
  }, []);
  /** Vorschau: während des Ziehens tauschen die Segmente schon die Plätze. */
  const anzeige = useMemo(() => (pfad.length > 1 ? vorschau(brett.z, pfad) : brett.z), [brett.z, pfad]);

  const mitte = (i: number) => { const g = stueck(i % e.w, Math.floor(i / e.w), e.w, e.h); return { x: g.mx, y: g.my }; };

  // Bewegung: jedes Segment trägt seine id; ändert sich sein Feld, gleitet es vom alten zum neuen Platz.
  // Neue Segmente fallen von außen herein, verschmolzene poppen auf, verschwundene fliegen zum neuen Segment.
  useLayoutEffect(() => {
    const svg = svgRef.current;
    const pos = new Map<number, number>();
    anzeige.forEach((c, i) => { if (c.id != null && c.art !== "leer") pos.set(c.id, i); });
    const vor = alt.current;
    let gemeinsam = false;
    if (vor) pos.forEach((_, id) => { if (vor.pos.has(id)) gemeinsam = true; });
    const neuesBrett = !vor || vor.ebene !== brett.ebene || !gemeinsam;
    const vorschauNur = pfad.length > 1;
    alt.current = { pos, z: anzeige, ebene: brett.ebene, punkte: brett.punkte };
    if (!svg || neuesBrett || !vor || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setGeister([]); return; }
    let ziel: number | null = null;
    pos.forEach((i, id) => {
      const el = svg.querySelector(`[data-id="${id}"]`) as SVGGElement | null;
      if (!el) return;
      const von = vor.pos.get(id);
      const nach = mitte(i);
      if (von !== undefined && von !== i) {
        const a = mitte(von);
        el.animate([{ transform: `translate(${a.x - nach.x}px, ${a.y - nach.y}px)` }, { transform: "translate(0px, 0px)" }], { duration: vorschauNur ? 200 : 420, easing: vorschauNur ? "ease-out" : "cubic-bezier(.3,1.35,.5,1)" });
      } else if (von === undefined && anzeige[i].stufe > 1) {
        ziel = i;
        el.animate([{ transform: "scale(.3)", opacity: 0.2 }, { transform: "scale(1.3)", opacity: 1, offset: 0.6 }, { transform: "scale(1)", opacity: 1 }], { duration: 480, easing: "ease-out" });
      } else if (von === undefined) {
        const dx = nach.x - MITTE, dy = nach.y - MITTE, l = Math.hypot(dx, dy) || 1;
        el.animate([{ transform: `translate(${(dx / l) * 90}px, ${(dy / l) * 90}px) scale(.7)`, opacity: 0 }, { transform: "translate(0px, 0px) scale(1)", opacity: 1 }], { duration: 520, easing: "cubic-bezier(.3,1.2,.5,1)", delay: 140 });
      } else if (vor.z[von].farbe !== anzeige[i].farbe) {
        el.animate([{ transform: "scale(1.4)" }, { transform: "scale(1)" }], { duration: 350, easing: "ease-out" });
      }
    });
    const weg: Geist[] = [];
    vor.pos.forEach((i, id) => { if (!pos.has(id)) weg.push({ c: vor.z[i], i, dx: 0, dy: 0, key: ++zahl.current }); });
    const z = ziel ?? (weg[0]?.i ?? null);
    const m = z === null ? null : mitte(z);
    for (const g of weg) { if (m) { const a = mitte(g.i); g.dx = m.x - a.x; g.dy = m.y - a.y; } }
    setGeister(weg);
    const diff = brett.punkte - vor.punkte;
    if (diff !== 0 && m) {
      const k = ++zahl.current;
      setPopups(p => [...p, { key: k, x: m.x, y: m.y, text: diff > 0 ? `+${diff}` : `${diff}`, farbe: diff > 0 ? "#46ff7a" : "#ff4d6d" }]);
      setTimeout(() => setPopups(p => p.filter(q => q.key !== k)), 1000);
    }
    const t = setTimeout(() => setGeister([]), 460);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anzeige]);

  const svgPunkt = (ev: React.PointerEvent) => {
    const svg = svgRef.current; const m = svg?.getScreenCTM();
    if (!svg || !m) return null;
    const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };
  /** Welches Feld liegt an dieser Stelle? Rechnerisch, nicht über das Bild: gleitende Segmente würden sonst falsche Felder melden. */
  const feldBei = (p: { x: number; y: number }): number | null => {
    const dx = p.x - MITTE, dy = p.y - MITTE, rad = Math.hypot(dx, dy);
    if (rad < KERN || rad >= AUSSEN) return null;
    const y = Math.floor(((rad - KERN) / (AUSSEN - KERN)) * e.h);
    const schritt = (Math.PI * 2) / e.w;
    let w = Math.atan2(dy, dx) + Math.PI / 2 + schritt / 2;
    w = ((w % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    return y * e.w + (Math.floor(w / schritt) % e.w);
  };
  const bewege = (ev: React.PointerEvent) => {
    if (!pfad.length) return;
    const p = svgPunkt(ev);
    if (!p) return;
    setZeiger(p);
    const j = feldBei(p);
    if (j === null || j === pfad[pfad.length - 1] || brett.z[j].art === "block" || brett.z[j].art === "leer") return;
    const k = pfad.indexOf(j);
    if (k >= 0) setPfad(pfad.slice(0, k + 1)); // zurück auf ein früheres Feld: der Weg ab dort wird zurückgenommen
    else if (pfad.length < MAX_PFAD) setPfad([...pfad, j]); // ein Schritt pro neu betretenem Feld
  };

  const [fort, ziel] = fortschritt(brett);
  const akku = e.zuege - brett.zuege;
  const viren = virenAnzahl(brett);
  const hatViren = e.viren > 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-1.5 flex-wrap" role="group" aria-label="Ebenen">
        {EBENEN.map((x, k) => (
          <button key={k} className={`hx-btn ${k === ebene ? "hx-feld an" : ""}`} disabled={!frei(k)} onClick={() => lade(k)} title={x.name}>
            {best[k] > 0 ? "✔" : frei(k) ? "" : "🔒"} {k + 1}
          </button>
        ))}
      </div>
      <div>
        <h3 className="hx-mono font-black hx-glow uppercase">Ebene {ebene + 1}: {e.name}</h3>
        <p className="text-sm opacity-85">{e.text}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3 hx-mono text-xs">
        <div><div className="mb-1">ZIEL: {zielText(e)} ({Math.min(fort, ziel)}/{ziel})</div><div className="hx-zeit"><i style={{ width: `${Math.min(100, (fort / ziel) * 100)}%` }} /></div></div>
        <div><div className="mb-1">AKKU: {akku} Züge</div><div className={`hx-zeit ${akku <= 4 ? "gefahr" : ""}`}><i style={{ width: `${(akku / e.zuege) * 100}%` }} /></div></div>
        {hatViren && <div><div className="mb-1">☣ VIREN {viren}/{e.virenLimit}</div><div className={`hx-zeit ${viren >= e.virenLimit - 3 ? "gefahr" : ""}`}><i style={{ width: `${(viren / e.virenLimit) * 100}%` }} /></div></div>}
      </div>

      <div className="grid gap-4 lg:grid-cols-[auto_1fr] items-start">
        <div className="hx-box p-2 self-start max-w-full">
          <svg ref={svgRef} viewBox="0 0 420 420" className="w-full" style={{ maxWidth: 460, touchAction: "none", userSelect: "none", cursor: pfad.length ? "grabbing" : undefined }} role="group" aria-label="Rad aus Segmenten"
            onPointerMove={bewege} onContextMenu={ev => { ev.preventDefault(); abbruch(); }}>
            <circle cx={MITTE} cy={MITTE} r={KERN - 8} style={{ fill: "#04141a", stroke: "#6b7f86", strokeWidth: 3 }} />
            <text x={MITTE} y={MITTE + 4} textAnchor="middle" style={{ fill: "#6b7f86", fontSize: 11, fontFamily: "monospace" }}>KERN</text>
            <g className="hx-radar" aria-hidden="true"><line x1={MITTE} y1={MITTE - KERN + 6} x2={MITTE} y2={MITTE - AUSSEN - 6} style={{ stroke: "#19f0e6", strokeWidth: 2, opacity: 0.22 }} /></g>
            {anzeige.map((c, i) => {
              if (c.art === "leer") return null;
              const g = stueck(i % e.w, Math.floor(i / e.w), e.w, e.h);
              const an = gewaehlt === i || pfad[0] === i;
              return (
                <g key={c.id ?? i} data-id={c.id} data-i={i} style={{ cursor: c.art === "block" ? "not-allowed" : "grab", transformBox: "fill-box", transformOrigin: "center" }}
                  tabIndex={c.art === "block" || brett.ende ? -1 : 0} role="button"
                  onPointerDown={ev => { if (ev.button === 0 && !brett.ende && c.art !== "block") { setPfad([i]); setZeiger(mitte(i)); (ev.target as Element).releasePointerCapture?.(ev.pointerId); } }}
                  onKeyDown={ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); klick(i); } }}
                  aria-label={c.art === "block" ? "Blockiertes Feld" : c.art === "fused" ? "Verschmolzenes Feld" : `${NAMEN[c.farbe]} Stufe ${c.stufe}, Schicht ${Math.floor(i / e.w) + 1}, Index ${(i % e.w) + 1}${c.virus ? ", Virus" : ""}${c.bombe ? ", Bombe" : ""}`}>
                  <Segment c={c} g={g} an={an} ziel={pfad.length > 1 && pfad[pfad.length - 1] === i} wahl={gewaehlt === i} i={i} />
                </g>
              );
            })}
            {geister.map(q => {
              const g = stueck(q.i % e.w, Math.floor(q.i / e.w), e.w, e.h);
              return <g key={`g${q.key}`} className="hx-geist" style={{ ["--dx" as string]: `${q.dx}px`, ["--dy" as string]: `${q.dy}px` }}><Segment c={q.c} g={g} an={false} ziel={false} wahl={false} i={-1} /></g>;
            })}
            {popups.map(q => <text key={q.key} x={q.x} y={q.y} textAnchor="middle" className="hx-steig" style={{ fill: q.farbe, fontSize: 18 }}>{q.text}</text>)}
            {pfad.length > 0 && (
              <g style={{ pointerEvents: "none" }}>
                {pfad.length > 1 && <polyline points={pfad.map(i => { const m = mitte(i); return `${m.x},${m.y}`; }).join(" ")} style={{ fill: "none", stroke: "#ffffff", strokeWidth: 4, strokeLinecap: "round", strokeLinejoin: "round", opacity: 0.9, filter: "drop-shadow(0 0 4px #19f0e6)" }} />}
                {pfad.map((i, k) => { const m = mitte(i); return <circle key={i} cx={m.x} cy={m.y} r={k === 0 ? 6 : 4} style={{ fill: "#fff", opacity: 0.95 }} />; })}
                {zeiger && (() => { const m = mitte(pfad[pfad.length - 1]); return <line x1={m.x} y1={m.y} x2={zeiger.x} y2={zeiger.y} style={{ stroke: "#19f0e6", strokeWidth: 2, strokeDasharray: "3 5", opacity: 0.7 }} />; })()}
              </g>
            )}
          </svg>
        </div>

        <div className="flex flex-col gap-3">
          <div className="hx-box p-3">
            <div className="hx-mono text-xs opacity-70 mb-2">LADUNG · {LADUNG_FUER_UMFAERBEN} = ein Segment umfärben</div>
            <div className="flex gap-2 flex-wrap">
              {FARBEN.slice(0, Math.max(e.farben, 3)).map((f, k) => {
                const l = brett.ladung[k];
                const bereit = l >= LADUNG_FUER_UMFAERBEN && !brett.ende;
                return (
                  <button key={k} className={`hx-btn ${farbModus === k ? "hx-feld an" : ""}`} style={{ ["--hx" as string]: f }} disabled={!bereit} onClick={() => setFarbModus(farbModus === k ? null : k)}>
                    {FORM[k]} {"●".repeat(l)}{"○".repeat(LADUNG_FUER_UMFAERBEN - l)}{bereit ? " → umfärben" : ""}
                  </button>
                );
              })}
            </div>
            {farbModus !== null && <p className="text-xs mt-2 hx-glow">Klicke ein Segment, das {NAMEN[farbModus]} werden soll.</p>}
          </div>
          <p className="hx-mono text-xs opacity-70" aria-live="polite">{brett.meldung || `PUNKTE ${brett.punkte} · Zieh ein Segment übers Rad: die überquerten Felder rücken nach.`}</p>
          <p className="hx-mono text-[11px] opacity-60">Zieh ein Segment übers Rad: Es wandert von Feld zu Feld, jedes überquerte rückt ein Stück nach (die Vorschau siehst du beim Ziehen). Loslassen führt den Zug aus, Rechtsklick oder Esc bricht ihn ab. Jeder Zug kostet Akku, auch ohne Reihe. Drei gleiche in einer Reihe, im Ring oder von innen nach außen, verschmelzen dort, wo dein Zug endet; Segmente fallen von außen zum Kern nach. Vier laden die Farbe auf. ▨ blockiert · ⛓ tauschbar, aber nicht verschmelzbar.</p>
        </div>
      </div>

      {brett.ende === "sieg" && !erg && (
        <div className="hx-box p-3 flex gap-3 items-center flex-wrap" role="status">
          <span className="hx-mono hx-glow font-black">EBENE GESCHAFFT +{punkteEbene(brett)}</span>
          {ebene < EBENEN.length - 1 && <button className="hx-btn" onClick={() => lade(ebene + 1)}>Nächste Ebene ▶</button>}
        </div>
      )}
      {(brett.ende === "infiziert" || brett.ende === "akku") && (
        <div className="hx-box p-3 flex gap-3 items-center flex-wrap" role="status" style={{ ["--hx" as string]: "#ff3b5c" }}>
          <span className="hx-mono hx-glow font-black">{brett.ende === "infiziert" ? "☣ SYSTEM INFIZIERT" : "🔋 AKKU LEER"}</span>
          <button className="hx-btn" onClick={() => lade(ebene)}>↻ Ebene neu</button>
        </div>
      )}
      {erg && <Ergebnis erg={erg} onNochmal={onNochmal} onZurueck={onZurueck} />}
    </div>
  );
}
