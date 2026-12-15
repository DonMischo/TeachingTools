"use client";
/**
 * Das Canvas eines Duells. Zeichnet in jedem Bild den neuesten Stand aus
 * `quelle()`; fremde Figuren gleiten dabei weich zur gemeldeten Lage (der Server
 * meldet nur 20-mal je Sekunde); die eigene Figur kommt aus `eigene`, ohne
 * Netzverzögerung. Ein Sprung über mehr als ein Feld — Neustart in
 * der Ecke nach einem Treffer — wird nicht animiert.
 */
import { useEffect, useRef } from "react";
import type { DuellStand } from "@/lib/knallduell/typen";
import { SPALTEN, ZEILEN, zeichne, type Pos } from "@/lib/knallduell/zeichnen";

export function Spielfeld({ quelle, eigene, klein = false, className = "" }: {
  quelle: () => { stand: DuellStand; empfangen: number } | null;
  /** vorweggerechnete Lage der eigenen Figur (useSteuerung) */
  eigene?: React.RefObject<{ key: string; x: number; y: number } | null>;
  klein?: boolean;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const holen = useRef(quelle);
  const eigeneRef = useRef(eigene);
  useEffect(() => { holen.current = quelle; eigeneRef.current = eigene; });

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const pos = new Map<string, Pos>();
    let zuletzt = performance.now();
    let id = 0;
    const bild = (jetzt: number) => {
      const dt = jetzt - zuletzt;
      zuletzt = jetzt;
      const q = holen.current();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = c.clientWidth, h = c.clientHeight;
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (q) {
        const ich = eigeneRef.current?.current;
        for (const f of q.stand.figuren) {
          if (ich && ich.key === f.key) {
            pos.set(f.key, { x: ich.x, y: ich.y });
            continue;
          }
          const p = pos.get(f.key);
          if (!p || Math.abs(p.x - f.x) + Math.abs(p.y - f.y) > 1.5) {
            pos.set(f.key, { x: f.x, y: f.y });
            continue;
          }
          // Fremde Figuren gleiten zur zuletzt gemeldeten Lage, etwas schneller als sie laufen,
          // erst die Achse fertig, auf der sie zwischen zwei Feldern steht — so schneiden sie keine Ecken.
          let weg = (dt / 1000) * Math.max(1, f.geschw) * 1.3;
          const xZuerst = Math.abs(p.x - Math.round(p.x)) > 1e-3;
          for (const achse of xZuerst ? (["x", "y"] as const) : (["y", "x"] as const)) {
            const d = Math.max(-weg, Math.min(weg, f[achse] - p[achse]));
            p[achse] += d;
            weg -= Math.abs(d);
          }
        }
        zeichne(ctx, w, h, { stand: q.stand, pos, seitEmpfang: jetzt - q.empfangen, zeit: jetzt, klein });
      } else {
        ctx.clearRect(0, 0, w, h);
      }
      id = requestAnimationFrame(bild);
    };
    id = requestAnimationFrame(bild);
    return () => cancelAnimationFrame(id);
  }, [klein]);

  return (
    <canvas ref={canvas} role="img" aria-label="Spielfeld des Duells"
      className={`block w-full ${className}`} style={{ aspectRatio: `${SPALTEN} / ${ZEILEN}` }} />
  );
}
