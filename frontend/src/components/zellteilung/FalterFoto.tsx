"use client";
/** Ein Falter zwischen zwei Glasplättchen, gemalt vom selben Maler wie in »Tarnung« */
import { useEffect, useRef } from "react";
import { malFalter } from "@/lib/auslese/falter";
import type { Genom } from "@/lib/zellteilung/chromosom";
import { aussehen, beschreibe, geschlecht, merkmale } from "@/lib/zellteilung/zucht";

const KANTE = 132, gemalt = new Map<string, HTMLCanvasElement | null>();
function bild(g: Genom): HTMLCanvasElement | null {
  const a = aussehen(g), s = JSON.stringify(a); if (gemalt.has(s)) return gemalt.get(s)!;
  const c = document.createElement("canvas"); c.width = c.height = KANTE; const x = c.getContext("2d"); if (!x) return null;
  const d = x.createImageData(KANTE, KANTE); d.data.set(malFalter(a, KANTE, 7)); x.putImageData(d, 0, 0); gemalt.set(s, c); return c;
}
export const falterName = (g: Genom) => `${geschlecht(g) === "m" ? "Männchen" : "Weibchen"}, ${beschreibe(merkmale(g))}`;

export function FalterFoto({ g, className = "w-full h-auto" }: { g: Genom; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const x = ref.current?.getContext("2d"), b = bild(g); if (!x || !b) return;
    const k = merkmale(g).gross ? KANTE : KANTE * .66; x.clearRect(0, 0, KANTE, KANTE); x.drawImage(b, (KANTE - k) / 2, (KANTE - k) / 2, k, k);
  }, [g]);
  return (
    <span className="relative block rounded-lg overflow-hidden" style={{ background: "linear-gradient(135deg, #fbf3e2, #cfc6e2)", boxShadow: "inset 0 0 0 2px rgb(255 255 255 / .7), inset 0 0 14px rgb(87 80 122 / .45)" }}>
      <canvas ref={ref} width={KANTE} height={KANTE} className={className} role="img" aria-label={falterName(g)} />
      <span aria-hidden="true" className="absolute right-1 top-0 text-base font-bold" style={{ color: "#211a35" }}>{geschlecht(g) === "m" ? "♂" : "♀"}</span>
    </span>
  );
}
