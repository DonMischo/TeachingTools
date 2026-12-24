"use client";
/** Zeigt ein fertiges Pixelbild scharf (ganzzahlig vergrößert). */
import { useEffect, useRef } from "react";
import type { PixelBild } from "@/lib/anatomie/typen";
import { usePixelMass } from "./usePixelMass";

/** Schreibt RGBA-Punkte 1:1 auf die Zeichenfläche (in Tests gibt es keine). */
export function male(canvas: HTMLCanvasElement | null, farben: Uint8ClampedArray, breite: number, hoehe: number) {
  const ctx = canvas?.getContext("2d");
  if (!ctx?.createImageData) return;
  const bild = ctx.createImageData(breite, hoehe);
  bild.data.set(farben);
  ctx.putImageData(bild, 0, 0);
}

export function Leinwand({ bild, name, maxStufe, className = "" }: { bild: PixelBild; name: string; maxStufe?: number; className?: string }) {
  const { ref, cssBreite } = usePixelMass(bild.breite, maxStufe);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => male(canvas.current, bild.farben, bild.breite, bild.hoehe), [bild]);
  return (
    <div ref={ref} className={`w-full min-w-0 ${className}`}>
      <canvas ref={canvas} width={bild.breite} height={bild.hoehe} role="img" aria-label={name}
        className="block mx-auto"
        style={{ width: cssBreite, height: (cssBreite * bild.hoehe) / bild.breite, imageRendering: "pixelated" }} />
    </div>
  );
}
