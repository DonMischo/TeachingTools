"use client";
/**
 * Zeichnet eine Szene (lib/szene.ts) statt eines Bildes — in Caputh am Beamer
 * und auf den Geräten, im TaskCrawler an Folie und Aufgabe. Mit `ziele` werden
 * Teile mit `id` anklickbar (Antwort per Klick) oder nach der Auflösung
 * grün/rot markiert.
 */
import { useMemo } from "react";
import dynamic from "next/dynamic";
import { SkizzenInhalt, SKIZZE_W, SKIZZE_H, zielHelfer, type SkizzenZiele } from "@/components/bausteine/geometrie/Skizze";
import { axisStep, evalAt, fmt, parseFunction } from "@/lib/funktionen";
import type { Szene } from "@/lib/szene";

export type { SkizzenZiele as SzenenZiele, ZielZustand } from "@/components/bausteine/geometrie/Skizze";

// Das Küstenmodell ist groß — nur laden, wenn eine Küsten-Szene vorkommt
const KuesteSzene = dynamic(() => import("./KuesteSzene").then(m => m.KuesteSzene), {
  ssr: false, loading: () => <p className="p-6 text-sm text-muted">Lade die Küste …</p>,
});

const PcSzene = dynamic(() => import("./PcSzene").then(m => m.PcSzene), { ssr: false });
import { PseSzene } from "./PseSzene";
import { DiagrammSzene } from "./DiagrammSzene";
import { VulkanSzene } from "./VulkanSzene";
import { BildSzene } from "./BildSzene";

const GW = 560, GH = 360, GR = 30;
const FARBEN = ["var(--accent)", "#2f6bd0", "#16a34a", "#c026d3"];

function Graph({ s, ziele }: { s: Extract<Szene, { art: "graph" }>; ziele?: SkizzenZiele }) {
  const [x0, x1] = s.x ?? [-5, 5];
  const [y0, y1] = s.y ?? [-5, 5];
  const X = (x: number) => GR + (x - x0) / (x1 - x0) * (GW - 2 * GR);
  const Y = (y: number) => GH - GR - (y - y0) / (y1 - y0) * (GH - 2 * GR);
  const z = zielHelfer(ziele);
  const kurven = useMemo(() => (s.terme ?? []).map((t) => {
    const p = parseFunction(t.term);
    if (!p.ok) return { t, pfade: [] as string[], fehler: p.error };
    // In Stücke teilen, wo der Graph springt oder nicht definiert ist (1/x, sqrt)
    const pfade: string[] = [];
    let akt: string[] = [];
    const n = 400;
    let vorher: number | null = null;
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n;
      const y = evalAt(p.node, x);
      const raus = y === null || y < y0 - (y1 - y0) * 2 || y > y1 + (y1 - y0) * 2;
      const sprung = y !== null && vorher !== null && Math.abs(y - vorher) > (y1 - y0);
      if (raus || sprung) {
        if (akt.length > 1) pfade.push(akt.join(" "));
        akt = [];
      }
      if (!raus) akt.push(`${X(x).toFixed(1)},${Y(y!).toFixed(1)}`);
      vorher = y;
    }
    if (akt.length > 1) pfade.push(akt.join(" "));
    return { t, pfade, fehler: null as string | null };
  }), [s.terme, x0, x1, y0, y1]); // eslint-disable-line react-hooks/exhaustive-deps

  const sx = axisStep(x1 - x0, true), sy = axisStep(y1 - y0, true);
  const linien = [];
  for (let x = Math.ceil(x0 / sx) * sx; x <= x1 + 1e-9; x += sx) linien.push(<line key={`gx${x}`} x1={X(x)} x2={X(x)} y1={Y(y0)} y2={Y(y1)} />);
  for (let y = Math.ceil(y0 / sy) * sy; y <= y1 + 1e-9; y += sy) linien.push(<line key={`gy${y}`} x1={X(x0)} x2={X(x1)} y1={Y(y)} y2={Y(y)} />);
  const ax = Math.min(Math.max(0, y0), y1), ay = Math.min(Math.max(0, x0), x1);

  return (
    <svg viewBox={`0 0 ${GW} ${GH}`} className="w-full h-auto" role="img" aria-label="Funktionsgraph">
      <g stroke="var(--border)" strokeWidth={1}>{linien}</g>
      <line x1={X(x0)} x2={X(x1)} y1={Y(ax)} y2={Y(ax)} stroke="var(--text-muted)" strokeWidth={1.5} />
      <line x1={X(ay)} x2={X(ay)} y1={Y(y0)} y2={Y(y1)} stroke="var(--text-muted)" strokeWidth={1.5} />
      <text x={X(x1) - 4} y={Y(ax) - 6} textAnchor="end" fontSize={13} fill="var(--text-muted)">x</text>
      <text x={X(ay) + 6} y={Y(y1) + 12} fontSize={13} fill="var(--text-muted)">y</text>
      {[sx, -sx].map(v => v > x0 && v < x1 && <text key={`lx${v}`} x={X(v)} y={Y(ax) + 15} textAnchor="middle" fontSize={11} fill="var(--text-muted)">{fmt(v)}</text>)}
      {[sy, -sy].map(v => v > y0 && v < y1 && <text key={`ly${v}`} x={X(ay) - 6} y={Y(v) + 4} textAnchor="end" fontSize={11} fill="var(--text-muted)">{fmt(v)}</text>)}
      {kurven.map(({ t, pfade }, i) => {
        const farbe = z.farbe(t.id, t.farbe ?? FARBEN[i % FARBEN.length]);
        const letzter = pfade[pfade.length - 1]?.split(" ").pop()?.split(",").map(Number);
        return z.gruppe(t.id, `t${i}`,
          <g>
            {z.klickbar(t.id) && pfade.map((d, j) => <polyline key={`h${j}`} points={d} fill="none" stroke="transparent" strokeWidth={24} />)}
            {pfade.map((d, j) => <polyline key={j} points={d} fill="none" stroke={farbe} strokeWidth={z.hervor(t.id) ? 5 : 3} strokeLinejoin="round" />)}
            {t.text && letzter && (
              <text x={Math.min(letzter[0], GW - 14)} y={Math.max(14, Math.min(letzter[1], GH - 8)) - 8} fontSize={15} fontWeight={700} fill={farbe}
                stroke="var(--surface)" strokeWidth={4} paintOrder="stroke">{t.text}</text>
            )}
          </g>,
        );
      })}
      {(s.punkte ?? []).map((p, i) => z.gruppe(p.id, `p${i}`,
        <g>
          {z.klickbar(p.id) && <circle cx={X(p.x)} cy={Y(p.y)} r={18} fill="transparent" />}
          <circle cx={X(p.x)} cy={Y(p.y)} r={z.hervor(p.id) ? 7 : 4.5} fill={z.farbe(p.id, "var(--text)")} />
          {p.text && <text x={X(p.x) + 8} y={Y(p.y) - 8} fontSize={14} fontWeight={700} fill="var(--text)" stroke="var(--surface)" strokeWidth={4} paintOrder="stroke">{p.text}</text>}
        </g>,
      ))}
      {kurven.filter(k => k.fehler).map((k, i) => (
        <text key={`e${i}`} x={GW / 2} y={20 + i * 16} textAnchor="middle" fontSize={12} fill="var(--red-text)">»{k.t.term}«: {k.fehler}</text>
      ))}
    </svg>
  );
}

/** Breite : Höhe je Szene — daraus die größte Breite, bei der sie noch auf den Bildschirm passt */
function verhaeltnis(s: Szene): number {
  if (s.art === "pse") return s.ausschnitt === "ganz" ? 1.9 : 1.15;
  if (s.art === "pc") return 1.33;
  if (s.art === "bild") return 1.5;
  return 1.7;
}

export function SzeneBild({ szene, ziele, className = "" }: { szene: Szene; ziele?: SkizzenZiele; className?: string }) {
  return (
    // Außen: die Breite, die die Seite will (className). Innen: Deckel, damit die
    // Höhe auf den Bildschirm passt (alle Szenen sind etwa 1,6–2 : 1).
    <div className={className}>
    <div className="rounded-xl border border-line bg-surface text-fg overflow-hidden" data-szene={szene.art}
      style={{ maxWidth: `calc((100dvh - 14rem) * ${verhaeltnis(szene)})`, marginInline: "auto" }}>
      {szene.art === "skizze" ? (
        <svg viewBox={`0 0 ${SKIZZE_W} ${SKIZZE_H}`} className="w-full h-auto" role="img" aria-label="Skizze">
          <SkizzenInhalt s={szene.skizze ?? {}} ziele={ziele} />
        </svg>
      ) : szene.art === "graph" ? (
        <Graph s={szene} ziele={ziele} />
      ) : szene.art === "kueste" ? (
        <KuesteSzene typ={szene.kueste} beschriften={szene.beschriften} ganz={szene.ganz} ziele={ziele} />
      ) : szene.art === "pse" ? (
        <PseSzene ausschnitt={szene.ausschnitt} farben={szene.farben ?? true} markiert={szene.markiert} ohneSymbole={szene.ohneSymbole} ziele={ziele} />
      ) : szene.art === "diagramm" ? (
        <DiagrammSzene typ={szene.typ} werte={szene.werte ?? []} titel={szene.titel} einheit={szene.einheit} einheit2={szene.einheit2} ziele={ziele} />
      ) : szene.art === "pc" ? (
        <PcSzene geraet={szene.geraet} schicht={szene.schicht} namen={szene.namen} ziele={ziele} />
      ) : szene.art === "vulkan" ? (
        <VulkanSzene typ={szene.typ} beschriften={szene.beschriften} ziele={ziele} />
      ) : szene.art === "bild" ? (
        <BildSzene src={szene.src} alt={szene.alt} flaechen={szene.flaechen ?? []} ziele={ziele} />
      ) : (
        <p className="p-3 text-sm text-muted">Diese Szene kennt TT nicht.</p>
      )}
    </div>
    </div>
  );
}
