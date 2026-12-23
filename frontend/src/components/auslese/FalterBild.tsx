/** Ein Falter im Schaukasten: Kopf oben, Größe wie seine Gene, mit Nadel. */
import { useEffect, useRef } from "react";
import { spannweite, type Genom } from "@/lib/auslese/werte";
import { aussehen } from "@/lib/auslese/zucht";
import { falterBild } from "./sprites";

const KANTE = 144;

export function FalterBild({ g }: { g: Genom }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const gross = Math.round((KANTE * spannweite(aussehen(g).groesse)) / spannweite(1));
    const rand = (KANTE - gross) / 2;
    ctx.clearRect(0, 0, KANTE, KANTE);
    ctx.drawImage(falterBild(g, gross), rand, rand);
    ctx.beginPath();
    ctx.arc(KANTE / 2, KANTE / 2 - gross * 0.08, 3.5, 0, 2 * Math.PI);
    ctx.fillStyle = "#c9ced4";
    ctx.strokeStyle = "#4a4f55";
    ctx.lineWidth = 1.5;
    ctx.fill();
    ctx.stroke();
  }, [g]);
  return <canvas ref={ref} width={KANTE} height={KANTE} className="w-full h-auto" />;
}
