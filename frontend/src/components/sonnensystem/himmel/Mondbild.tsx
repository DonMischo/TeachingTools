"use client";
/**
 * Der Mond, wie man ihn von der Erde aus sieht: ein echtes Foto des Vollmonds,
 * darüber die Nachtseite für den jeweiligen Phasenwinkel. Klein (ohne `foto`)
 * dient dasselbe Bild als Symbol in Kalendern und Aufgaben.
 */
import { useId } from "react";
import { foto } from "@/lib/sonnensystem/bilder";
import { rund } from "@/lib/sonnensystem/himmel";
import { MONDFOTO } from "@/lib/sonnensystem/mondkunde";

/** Seitenverhältnis des Fotos (720 × 684). */
const HOEHE_JE_BREITE = 684 / 720;

/** Umriss der Nachtseite auf einer Scheibe mit Radius R; hell ist bei 0–180° die rechte Seite. */
export function nachtPfad(winkel: number, R: number): string {
  const w = rund(winkel), zu = w <= 180, k = zu ? w : 360 - w;
  const rx = Math.abs(Math.cos((k * Math.PI) / 180)) * R;
  // Zunehmend: dunkler Rand links, dann an der Schattengrenze zurück; abnehmend gespiegelt.
  const aussen = zu ? 0 : 1, innen = k < 90 ? aussen : 1 - aussen;
  return `M0 ${-R}A${R} ${R} 0 0 ${aussen} 0 ${R}A${rx.toFixed(3)} ${R} 0 0 ${innen} 0 ${-R}Z`;
}

/** Die Mondscheibe als SVG-Gruppe um den Ursprung, zum Einsetzen in größere Zeichnungen. */
export function Mondscheibe({ winkel, r, mitFoto = true, drehung = 0, nacht = 0.93 }: {
  /** Phasenwinkel, 0° = Neumond, 180° = Vollmond */
  winkel: number;
  r: number;
  mitFoto?: boolean;
  /** Bilddrehung in Grad im Uhrzeigersinn: 180 = Blick von der Südhalbkugel */
  drehung?: number;
  /** Deckkraft der Nachtseite; etwas Erdlicht bleibt immer */
  nacht?: number;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const bild = mitFoto ? foto("mond") : undefined;
  const s = bild?.scheibe ?? { x: 0.5, y: 0.5, d: 1 };
  const B = (2 * r) / s.d, H = B * HOEHE_JE_BREITE;
  return (
    <g transform={drehung ? `rotate(${drehung})` : undefined}>
      <defs>
        <clipPath id={`m${id}`}><circle r={r} /></clipPath>
        <filter id={`w${id}`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation={r * 0.018} /></filter>
      </defs>
      <g clipPath={`url(#m${id})`}>
        <circle r={r} fill={bild ? "#000" : "#e8e4d8"} />
        {bild && (
          <image
            href={bild.datei} x={-s.x * B} y={-s.y * H} width={B} height={H} preserveAspectRatio="none"
            transform={`rotate(${-MONDFOTO.drehung})`} style={{ filter: "brightness(1.25)" }}
          />
        )}
        <path d={nachtPfad(winkel, r * 1.01)} fill="#04070f" opacity={nacht} filter={mitFoto ? `url(#w${id})` : undefined} />
      </g>
      <circle r={r} fill="none" stroke="#94a3b8" strokeOpacity={0.25} strokeWidth={Math.max(0.5, r * 0.01)} />
    </g>
  );
}

/** Eigenständiges Bild; ohne `foto` ein schlichtes Symbol. */
export function Mondbild({ winkel, className, mitFoto = false, drehung, titel }: {
  winkel: number; className?: string; mitFoto?: boolean; drehung?: number; titel?: string;
}) {
  return (
    <svg viewBox="-105 -105 210 210" className={className} role="img" aria-label={titel ?? "Mond"}>
      <Mondscheibe winkel={winkel} r={100} mitFoto={mitFoto} drehung={drehung} />
    </svg>
  );
}
