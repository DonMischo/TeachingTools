"use client";
/** Gemeinsames der Ohr-Blätter: Bühne für ein Pixelbild, Takt nur bei sichtbarer Seite, Bilder merken. */
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { male } from "@/components/anatomie/Leinwand";
import { usePixelMass } from "@/components/anatomie/usePixelMass";
import { treffer } from "@/lib/anatomie/bild";
import type { PixelBild, TeilImBild } from "@/lib/anatomie/typen";

const fertig = new Map<string, PixelBild>();
/** Zeichnet jedes Standbild nur einmal. */
export function gemerkt(schluessel: string, zeichne: () => PixelBild): PixelBild {
  let bild = fertig.get(schluessel);
  if (!bild) fertig.set(schluessel, bild = zeichne());
  return bild;
}

export const wenigBewegung = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Ruft etwa 15-mal je Sekunde `tick(s)`, solange das Element an `ref` zu sehen ist. */
export function useTakt(tick: (sekunden: number) => void, aktiv = true) {
  const [element, ref] = useState<HTMLElement | null>(null);
  const [imBild, setImBild] = useState(true);
  const letzter = useRef(tick);
  useEffect(() => { letzter.current = tick; });
  useEffect(() => {
    if (!element || typeof IntersectionObserver === "undefined") return;
    const beobachter = new IntersectionObserver(e => setImBild(e[e.length - 1].isIntersecting));
    beobachter.observe(element);
    return () => beobachter.disconnect();
  }, [element]);
  useEffect(() => {
    if (!aktiv || !imBild) return;
    let nr = 0, zuvor: number | null = null;
    const bild = (jetzt: number) => {
      nr = requestAnimationFrame(bild);
      if (document.hidden || !window.innerWidth) { zuvor = null; return; }
      if (zuvor === null) { zuvor = jetzt; return; }
      if (jetzt - zuvor < 62) return;
      letzter.current(Math.min(0.2, (jetzt - zuvor) / 1000));
      zuvor = jetzt;
    };
    nr = requestAnimationFrame(bild);
    return () => cancelAnimationFrame(nr);
  }, [aktiv, imBild]);
  return ref;
}

/** Ein Pixelbild auf dunklem Grund, ganzzahlig vergrößert; Tippen sagt, welches Teil dort liegt. */
export function Buehne({ bild, name, onTipp, maxStufe = 3, children }: {
  bild: PixelBild; name: string; onTipp?: (t: TeilImBild | null) => void; maxStufe?: number;
  /** Steht genau so breit wie das Bild darunter (Skala). */
  children?: ReactNode;
}) {
  const { ref, cssBreite } = usePixelMass(bild.breite, maxStufe);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => male(canvas.current, bild.farben, bild.breite, bild.hoehe), [bild]);
  const tipp = (e: MouseEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    const mass = r.width / bild.breite || 1;
    const id = treffer(bild, Math.floor((e.clientX - r.left) / mass), Math.floor((e.clientY - r.top) / mass), Math.max(2, Math.round(10 / mass)));
    onTipp?.(id ? bild.teile[id - 1] : null);
  };
  return (
    <div ref={ref} className="w-full min-w-0">
      <div className="rounded-2xl overflow-hidden flex justify-center" style={{ background: "#1b2233" }}>
        <canvas ref={canvas} width={bild.breite} height={bild.hoehe} role="img" aria-label={name}
          onClick={onTipp && tipp} className={`block ${onTipp ? "cursor-crosshair" : ""}`}
          style={{ width: cssBreite, height: (cssBreite * bild.hoehe) / bild.breite, imageRendering: "pixelated" }} />
      </div>
      {children && <div className="mx-auto" style={{ width: cssBreite }}>{children}</div>}
    </div>
  );
}
