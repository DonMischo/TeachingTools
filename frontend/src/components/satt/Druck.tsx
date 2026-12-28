"use client";
/** Ein Blatt aus der Presse. Neues Motiv, neuer Druck; ohne WebGL steht dasselbe Motiv glatt eingefärbt da. */
import { useEffect, useRef } from "react";
import { baueauf, type Presse } from "@/lib/satt/druck";
import type { G } from "@/lib/satt/schnitt";

type Props = {
  mass: readonly [number, number]; name: string; male: (g: G, takt: number) => void;
  /** Ändert sich der Schlüssel, wird neu gedruckt. */ schluessel: string;
  walze?: boolean; duerre?: boolean; grob?: number; className?: string;
};

export function Druck({ mass, name, male, schluessel, walze = false, duerre = false, grob = 1, className = "" }: Props) {
  const leinwand = useRef<HTMLCanvasElement>(null), presse = useRef<Presse | null>(null);
  const motiv = useRef({ male, walze, duerre });
  useEffect(() => { motiv.current = { male, walze, duerre }; });
  const [b, h] = mass;
  useEffect(() => {
    presse.current = leinwand.current ? baueauf(leinwand.current, [b, h], grob) : null;
    return () => { presse.current?.beende(); presse.current = null; };
  }, [b, h, grob]);
  useEffect(() => { const m = motiv.current; presse.current?.drucke(m.male, m); }, [schluessel, b, h, grob]);
  return <canvas ref={leinwand} role="img" aria-label={name} className={`block w-full ${className}`} style={{ aspectRatio: `${b} / ${h}` }} />;
}
