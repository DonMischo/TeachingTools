/** Eine Population auf der Rinde: gleicher Ausschnitt, gleiche Plätze, gleiches Licht wie bei der Jagd. */
import { useEffect, useRef } from "react";
import { rng } from "@/lib/bausteine/rng";
import type { Genom } from "@/lib/auslese/werte";
import { lichtFuer } from "./licht";
import { falterKante, setzeFalter } from "./sprites";
import type { Rinde } from "./useRinde";

const B = 480, H = 400;

export interface Stelle { x: number; y: number; winkel: number }

/** Zwölf Plätze auf einem verwackelten Raster 4×3, in Einheiten des Bildes. */
export function gitterPlaetze(seed: number): Stelle[] {
  const z = rng(seed);
  return Array.from({ length: 12 }, (_, i) => ({
    x: ((i % 4) + 0.5 + (z() - 0.5) * 0.35) * (B / 4),
    y: (Math.floor(i / 4) + 0.5 + (z() - 0.5) * 0.35) * (H / 3),
    winkel: (2 * z() - 1) * 0.9,
  }));
}

export function RindenBild({ rinde, pop, markiert, plaetze }: {
  rinde: Rinde; pop: Genom[]; markiert: boolean; plaetze: Stelle[];
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(rinde.bild, (rinde.bild.width - B) / 2, (rinde.bild.height - H) / 2, B, H, 0, 0, B, H);
    pop.forEach((g, i) => setzeFalter(ctx, g, rinde.einheit, plaetze[i].x, plaetze[i].y, plaetze[i].winkel));
    lichtFuer(B, H)(ctx, 0);
    if (!markiert) return;
    pop.forEach((g, i) => {
      // dunkler Saum unter hellem Strich: auf heller Flechte wie in dunkler Furche sichtbar
      for (const [farbe, dicke] of [["#141008", 5], ["#f7f1e3", 2]] as const) {
        ctx.beginPath();
        ctx.arc(plaetze[i].x, plaetze[i].y, falterKante(g, rinde.einheit) * 0.6, 0, 2 * Math.PI);
        ctx.setLineDash([9, 7]);
        ctx.strokeStyle = farbe;
        ctx.lineWidth = dicke;
        ctx.stroke();
      }
      ctx.setLineDash([]);
    });
  }, [rinde, pop, markiert, plaetze]);
  return (
    <canvas ref={ref} width={B} height={H} role="img" aria-label="Zwölf Falter auf der Rinde"
      className="w-full h-auto rounded-lg" />
  );
}
