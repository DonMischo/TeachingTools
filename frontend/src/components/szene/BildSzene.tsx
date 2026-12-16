"use client";
/**
 * Bild mit Klickflächen: ein hochgeladenes Bild (Pflanzenzelle, Auge,
 * Laborgeräte, Karte …), darauf Flächen mit `id`. Die Flächen sind in
 * Prozent des Bildes angegeben, damit sie bei jeder Größe sitzen.
 * Für die Lernenden sind die Flächen unsichtbar, bis sie gewählt oder
 * aufgelöst sind; im Formular (`zeigeFlaechen`) sieht man alle.
 */
import { ZIEL_FARBE, type SkizzenZiele } from "@/components/bausteine/geometrie/Skizze";

export type BildFlaeche =
  | { id: string; form: "rechteck"; x: number; y: number; w: number; h: number }
  | { id: string; form: "vieleck"; pts: [number, number][] };

export function flaechenPfad(f: BildFlaeche): string {
  if (f.form === "rechteck") return `M ${f.x} ${f.y} h ${f.w} v ${f.h} h ${-f.w} Z`;
  return f.pts.map(([x, y], i) => `${i ? "L" : "M"} ${x} ${y}`).join(" ") + " Z";
}

export function BildSzene({ src, alt = "", flaechen, ziele, zeigeFlaechen = false, onBildKlick, children }: {
  src: string; alt?: string; flaechen: BildFlaeche[]; ziele?: SkizzenZiele;
  /** Formular: alle Flächen zeigen */
  zeigeFlaechen?: boolean;
  /** Formular: Klickpunkt in Prozent (zum Zeichnen neuer Flächen) */
  onBildKlick?: (x: number, y: number) => void;
  /** Formular: Zeichnung über dem Bild (die angefangene Fläche) */
  children?: React.ReactNode;
}) {
  return (
    <div className="relative w-full" data-bild-szene>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} className="block w-full h-auto select-none" draggable={false} />
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full"
        onClick={onBildKlick ? (e) => {
          const r = e.currentTarget.getBoundingClientRect();
          onBildKlick((e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100);
        } : undefined}
        style={{ cursor: onBildKlick ? "crosshair" : undefined }}>
        {flaechen.map(f => {
          const z = ziele?.zustand[f.id];
          const farbe = (z && ZIEL_FARBE[z]) ?? (zeigeFlaechen ? "var(--accent)" : null);
          const klick = !!(z && ziele?.onKlick);
          return (
            <path key={f.id} d={flaechenPfad(f)} data-ziel={z ? f.id : undefined} data-zustand={z}
              role={klick ? "button" : undefined} aria-label={klick ? `Auswahl ${f.id}` : undefined}
              fill={farbe ?? "transparent"} fillOpacity={farbe ? 0.22 : 0}
              stroke={farbe ?? "none"} strokeWidth={farbe ? 2.5 : 0} vectorEffect="non-scaling-stroke"
              style={{ cursor: klick ? "pointer" : undefined }}
              onClick={klick ? (e) => { e.stopPropagation(); ziele!.onKlick!(f.id); } : undefined} />
          );
        })}
        {children}
      </svg>
      {zeigeFlaechen && flaechen.map(f => {
        const [x, y] = f.form === "rechteck" ? [f.x + f.w / 2, f.y + f.h / 2]
          : [f.pts.reduce((s, p) => s + p[0], 0) / f.pts.length, f.pts.reduce((s, p) => s + p[1], 0) / f.pts.length];
        return <span key={f.id} className="absolute -translate-x-1/2 -translate-y-1/2 text-[11px] font-bold bg-surface/90 rounded px-1 pointer-events-none"
          style={{ left: `${x}%`, top: `${y}%` }}>{f.id}</span>;
      })}
    </div>
  );
}
