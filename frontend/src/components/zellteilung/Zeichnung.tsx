"use client";
/** Gezeichnete Glasstäbe (SVG): als Ersatz für die 3D-Bühne, dort genauso zum Ziehen, und für alle kleinen Bilder. */
import { useId, useRef, useState } from "react";
import { GLAS, buchstabe, geneVon, knoten, laenge, type Strang } from "@/lib/zellteilung/chromosom";
import { form, rahmen, STUECK, zellRaum, type Punkt } from "@/lib/zellteilung/form";
import { anteil, loslassen, perlen, type Griff } from "@/lib/zellteilung/griff";
import { kannTauschen, type Teilung, type Zug } from "@/lib/zellteilung/teilung";

const pfad = (p: Punkt[]) => {
  let d = `M${p[0][0].toFixed(3)} ${(-p[0][1]).toFixed(3)}`;
  for (let i = 1; i < p.length - 1; i++) d += `Q${p[i][0].toFixed(3)} ${(-p[i][1]).toFixed(3)} ${((p[i][0] + p[i + 1][0]) / 2).toFixed(3)} ${(-(p[i][1] + p[i + 1][1]) / 2).toFixed(3)}`;
  return d + `L${p[p.length - 1][0].toFixed(3)} ${(-p[p.length - 1][1]).toFixed(3)}`;
};

/** Ein Strang als Glasstab: Farbe je Stück, heller Streif, Gene als Plättchen */
export function Stab({ s, p, dick = .22, gene = true, blass }: { s: Strang; p: Punkt[]; dick?: number; gene?: boolean; blass?: boolean }) {
  const stuecke: [number, number, number][] = [];
  s.glas.forEach((g, i) => { const l = stuecke[stuecke.length - 1]; if (l && l[0] === g) l[2] = i + 1; else stuecke.push([g, i, i + 1]); });
  const zeichen = [...geneVon(s).map(g => ({ z: buchstabe(g.gen, g.dominant), i: g.stueck, hell: g.dominant })), ...(s.art === "a" ? [] : [{ z: s.art, i: laenge(s) - 1, hell: null }])];
  return (
    <g opacity={blass ? .35 : 1}>
      <path d={pfad(p)} fill="none" strokeLinecap="round" strokeWidth={dick + .05} style={{ stroke: "rgb(30 22 55 / .55)" }} />
      {stuecke.map(([g, a, b], i) => <path key={i} d={pfad(p.slice(a, b + 1))} fill="none" strokeLinecap={stuecke.length === 1 ? "round" : i === 0 || i === stuecke.length - 1 ? "round" : "butt"} strokeWidth={dick} style={{ stroke: GLAS[g] }} />)}
      <path d={pfad(p.map(([x, y]) => [x - dick * .2, y + dick * .1]))} fill="none" strokeLinecap="round" strokeWidth={dick * .2} style={{ stroke: "rgb(255 255 255 / .6)" }} />
      {gene && zeichen.map(({ z, i, hell }) => {
        const x = (p[i][0] + p[i + 1][0]) / 2, y = -(p[i][1] + p[i + 1][1]) / 2;
        return (
          <g key={z} transform={`translate(${x} ${y})`} style={{ pointerEvents: "none" }}>
            <circle r={dick * .62} strokeWidth={dick * .1} style={{ fill: hell === null ? "#5b4b86" : hell ? "#fffaf0" : "#211a35", stroke: hell ? "#211a35" : "#fffaf0" }} />
            <text textAnchor="middle" dy={dick * .3} fontSize={dick * .85} fontWeight={800} style={{ fill: hell ? "#211a35" : "#fffaf0", fontFamily: "system-ui, sans-serif" }}>{z}</text>
          </g>
        );
      })}
    </g>
  );
}

const gerade = (s: Strang, x: number): Punkt[] => Array.from({ length: laenge(s) + 1 }, (_, i) => [x, (laenge(s) / 2 - i) * STUECK]);

/** Kleines Bild eines Chromosomensatzes, nach Paaren geordnet */
export function Satz({ straenge, titel, className = "w-full h-auto" }: { straenge: Strang[]; titel: string; className?: string }) {
  const s = [...straenge].sort((a, b) => a.paar - b.paar); let x = 0;
  const wo = s.map((c, i) => (i ? (x += s[i - 1].paar === c.paar ? .34 : .52) : 0));
  const b = Math.max(1.4, x + .5);
  return (
    <svg viewBox={`${x / 2 - b / 2} -1.05 ${b} 2.1`} className={className} role="img" aria-label={titel}>
      {s.map((c, i) => <Stab key={i} s={c} p={gerade(c, wo[i])} />)}
    </svg>
  );
}

export interface ZeichnungProps { t: Teilung; onZug?: (z: Zug) => void; onZelle?: (i: number) => void; wahl?: number; zellText?: string[] }

/** Die ganze Teilung, gezeichnet. Mit `onZug` lassen sich die Stäbe ziehen wie auf der Bühne. */
export function Zeichnung({ t, onZug, onZelle, wahl = -1, zellText = [] }: ZeichnungProps) {
  const id = useId(), svg = useRef<SVGSVGElement>(null), [hand, setHand] = useState<(Griff & { x: number; y: number; dx: number; dy: number }) | null>(null);
  const r = rahmen(t), punkte = form(t), raum = zellRaum(t), zieht = t.schritt === "reihen" || t.schritt === "ziehen" || t.schritt === "ziehen2", quer = t.schritt === "ziehen2";
  const ort = (e: React.PointerEvent) => { const b = svg.current!.getBoundingClientRect(), m = Math.max(r.b / (b.width || 1), r.h / (b.height || 1)); return [(e.clientX - b.left - b.width / 2) * m, -(e.clientY - b.top - b.height / 2) * m] as const; };
  const greife = (e: React.PointerEvent, faden: number, beide: boolean) => { if (!onZug) return; e.preventDefault(); e.stopPropagation(); svg.current?.setPointerCapture?.(e.pointerId); const [x, y] = ort(e); setHand({ faden, beide, x, y, dx: 0, dy: 0 }); };
  const bewege = (e: React.PointerEvent) => { if (!hand) return; const [x, y] = ort(e); setHand({ ...hand, dx: x - hand.x, dy: y - hand.y }); };
  const los = () => {
    if (!hand) return; const f = t.faeden.find(q => q.id === hand.faden)!, z = loslassen(t, hand, punkte.get(f.id)![knoten(f.strang)], hand.dx, hand.dy);
    setHand(null); if (z) onZug?.(z);
  };
  const verschoben = (fid: number): Punkt[] => {
    const p = punkte.get(fid)!, a = hand ? anteil(t, hand, t.faeden.find(f => f.id === fid)!) : 0; if (!a || !hand) return p;
    const dx = a > 0 ? hand.dx : quer ? 0 : -hand.dx, dy = a > 0 ? hand.dy : quer ? -hand.dy : 0; return p.map(([x, y]) => [x + dx, y + dy]);
  };
  return (
    <svg ref={svg} viewBox={`${-r.b / 2} ${-r.h / 2} ${r.b} ${r.h}`} className="w-full rounded-2xl border border-line select-none" role="group" aria-label="Zellteilung, gezeichnet"
      style={{ background: "radial-gradient(circle at 50% 50%, #f7ead2, #b9b0d2 62%, #57507a)", maxHeight: "66vh", touchAction: zieht && onZug ? "none" : "auto" }} onPointerMove={bewege} onPointerUp={los} onPointerCancel={() => setHand(null)}>
      <defs><radialGradient id={`${id}z`}><stop offset=".6" stopColor="#ffffff" stopOpacity=".16" /><stop offset=".9" stopColor="#9fd8ff" stopOpacity=".3" /><stop offset=".97" stopColor="#ff9ad5" stopOpacity=".55" /><stop offset="1" stopColor="#fff3b0" stopOpacity=".9" /></radialGradient></defs>
      {raum.map((z, i) => (
        <g key={i} onClick={onZelle && (() => onZelle(i))} style={{ cursor: onZelle ? "pointer" : undefined }}>
          <circle cx={z.x} cy={-z.y} r={z.r} strokeWidth={wahl === i ? .12 : .03} style={{ fill: `url(#${id}z)`, stroke: wahl === i ? "#ffb35c" : "#ffffff" }} />
          {zellText[i] && <text x={z.x} y={-z.y + z.r * .9} textAnchor="middle" fontSize={.3} fontWeight={700} style={{ fill: "#211a35", fontFamily: "system-ui, sans-serif" }}>{zellText[i]}</text>}
        </g>
      ))}
      {t.faeden.map(f => {
        const p = verschoben(f.id), tauschbar = t.schritt === "tauschen" && kannTauschen(t, f.strang.paar), greifbar = !!onZug && !f.weg && (t.schritt === "reihen" ? !t.chroms.find(c => c.id === f.chrom)!.mitte : zieht);
        return (
          <g key={f.id} style={{ cursor: greifbar ? "grab" : tauschbar ? "crosshair" : undefined }}>
            <Stab s={f.strang} p={p} blass={f.weg} />
            {greifbar && <path data-faden={f.id} d={pfad(p)} fill="none" strokeWidth={.42} strokeLinecap="round" style={{ stroke: "transparent" }} onPointerDown={e => greife(e, f.id, false)} />}
            {tauschbar && onZug && p.slice(1, -1).map(([x, y], i) => <circle key={i} cx={x} cy={-y} r={.13} style={{ fill: "transparent" }} onClick={() => onZug({ art: "tausche", paar: f.strang.paar, k: i + 1 })} />)}
          </g>
        );
      })}
      {perlen(t).map(([a, b]) => {
        const k = knoten(t.faeden.find(f => f.id === a)!.strang), p = verschoben(a)[k], q = verschoben(b)[k];
        return <circle key={a} data-perle={a} cx={(p[0] + q[0]) / 2} cy={-(p[1] + q[1]) / 2 - STUECK * -.5} r={.15} strokeWidth={.04} style={{ fill: "#fff4dc", stroke: "#8a6a2f", cursor: "grab" }} onPointerDown={e => greife(e, a, true)} />;
      })}
    </svg>
  );
}
