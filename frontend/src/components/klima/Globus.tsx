"use client";
/**
 * Globus mit Marken aus HTML (tippbar, vorlesbar). Ohne WebGL erscheint dieselbe Karte flach:
 * Marken, Maske und Antippen gehen dort genauso.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Ort } from "@/lib/karten/gradnetz";
import { B, H } from "@/lib/klima/raster";
import { GlobusSzene } from "./globusSzene";
import { useTakt } from "./useTakt";

export type Marke = Ort & { id: string; /** sichtbarer Inhalt, z. B. ein Zeichen */ zeichen: ReactNode; name: string; farbe?: string; an?: boolean; /** Name steht neben dem Zeichen */ mitName?: boolean };
type Props = {
  /** Temperatur je Breitengürtel: zeichnet das Eis */ eis?: readonly number[] | null;
  maske?: Uint8Array | null; land?: Uint8Array | null;
  marken?: readonly Marke[]; onMarke?: (id: string) => void; onOrt?: (o: Ort) => void;
  /** wechselt der Blick, fliegt die Kamera hin */ blick?: Ort | null;
  bogen?: [Ort, Ort] | null; drehen?: boolean; licht?: number;
  /** Beschreibung für Vorleseprogramme */ label: string; className?: string; children?: ReactNode;
};
const LEER: readonly Marke[] = [];

export function Globus({ eis = null, maske = null, land = null, marken = LEER, onMarke, onOrt, blick = null, bogen = null, drehen = false, licht = 1, label, className = "h-[26rem]", children }: Props) {
  const flaeche = useRef<HTMLCanvasElement>(null), szene = useRef<GlobusSzene | null>(null), schilder = useRef(new Map<string, HTMLElement>());
  const klick = useRef(onOrt), start = useRef(blick), marker = useRef(marken);
  const [flach, setFlach] = useState(false);
  useEffect(() => { klick.current = onOrt; marker.current = marken; });

  useEffect(() => {
    let s: GlobusSzene;
    try { s = new GlobusSzene(flaeche.current!, { klick: o => klick.current?.(o) }, start.current ?? undefined); }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ob es WebGL gibt, zeigt erst der Versuch
    catch { setFlach(true); return; }
    szene.current = s;
    return () => { s.entsorge(); szene.current = null; };
  }, []);
  useEffect(() => { szene.current?.setzeEis(eis); }, [eis]);
  useEffect(() => { szene.current?.setzeMaske(maske, land); }, [maske, land]);
  useEffect(() => { szene.current?.setzeLicht(licht); }, [licht]);
  useEffect(() => { szene.current?.drehen(drehen); }, [drehen]);
  const [bb, bl] = [blick?.breite, blick?.laenge];
  useEffect(() => { if (bb !== undefined && bl !== undefined) szene.current?.blicke({ breite: bb, laenge: bl }); }, [bb, bl]);
  const b = bogen?.flatMap(o => [o.breite, o.laenge]).join(" ") ?? "";
  useEffect(() => {
    const z = b ? b.split(" ").map(Number) : null;
    szene.current?.setzeBogen(z && { breite: z[0], laenge: z[1] }, z && { breite: z[2], laenge: z[3] });
  }, [b]);

  useTakt(dt => {
    const s = szene.current;
    if (!s) return;
    s.bild(dt);
    for (const m of marker.current) {
      const el = schilder.current.get(m.id);
      if (!el) continue;
      const l = s.lage(m);
      el.style.transform = `translate(${l.x}px, ${l.y}px) translate(-50%, -50%)`;
      el.style.visibility = l.vorn ? "visible" : "hidden";
    }
  }, !flach);

  const flachKlick = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    onOrt?.({ breite: 90 - ((e.clientY - r.top) / (r.height || 1)) * 180, laenge: ((e.clientX - r.left) / (r.width || 1)) * 360 - 180 });
  };
  const schild = (m: Marke) => (
    <button key={m.id} type="button" onClick={e => { e.stopPropagation(); onMarke?.(m.id); }} aria-pressed={!!m.an} aria-label={m.name} title={m.name}
      ref={el => { if (el) schilder.current.set(m.id, el); else schilder.current.delete(m.id); }}
      className={`absolute left-0 top-0 flex items-center gap-1 rounded-full border-2 bg-black/70 px-1.5 py-0.5 text-sm font-bold text-white shadow-lg ${m.an ? "z-20 ring-2 ring-white" : "z-10"}`}
      style={{ borderColor: m.farbe ?? "#ffffff", ...(flach ? { left: `${((m.laenge + 180) / 360) * 100}%`, top: `${((90 - m.breite) / 180) * 100}%`, transform: "translate(-50%,-50%)" } : { visibility: "hidden" as const }) }}>
      <span aria-hidden>{m.zeichen}</span>{(m.mitName || m.an) && <span className="whitespace-nowrap text-xs">{m.name}</span>}
    </button>
  );
  return (
    <div className={`relative w-full overflow-hidden rounded-2xl ${className}`} style={{ background: "radial-gradient(ellipse at 50% 45%, #14264d, #070d1f 72%)" }} role="group" aria-label={label}>
      {flach ? (
        <div className="absolute inset-x-0 top-1/2 aspect-[2/1] -translate-y-1/2 bg-cover" style={{ backgroundImage: "url(/sonnensystem/texturen/erde.webp)", backgroundSize: "100% 100%" }} onClick={flachKlick} data-testid="karte-flach">
          {eis && <FlachesEis t={eis} />}
          {maske && land && <FlacheMaske maske={maske} land={land} />}
          {marken.map(schild)}
        </div>
      ) : (
        <>
          <canvas ref={flaeche} className="absolute inset-0 h-full w-full touch-none cursor-grab active:cursor-grabbing" aria-hidden />
          {marken.map(schild)}
        </>
      )}
      {children}
    </div>
  );
}

function FlachesEis({ t }: { t: readonly number[] }) {
  const s = t.map((v, i) => `rgba(240,248,255,${(0.92 / (1 + Math.exp((v + 9) / 2.2))).toFixed(2)}) ${(((90 - (Math.asin(-1 + (2 * i + 1) / t.length) * 180) / Math.PI) / 180) * 100).toFixed(1)}%`).reverse();
  return <div className="pointer-events-none absolute inset-0" style={{ background: `linear-gradient(to bottom, ${s.join(", ")})` }} />;
}
function FlacheMaske({ maske, land }: { maske: Uint8Array; land: Uint8Array }) {
  const c = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = c.current?.getContext("2d");
    if (!g) return;
    const d = g.createImageData(B, H);
    for (let i = 0; i < maske.length; i++) d.data.set(maske[i] ? [255, 210, 80, 60] : land[i] ? [5, 8, 20, 205] : [5, 8, 20, 90], i * 4);
    g.putImageData(d, 0, 0);
  }, [maske, land]);
  return <canvas ref={c} width={B} height={H} className="pointer-events-none absolute inset-0 h-full w-full" />;
}
