"use client";
/**
 * Bild für Bild zeichnen, solange `an` gilt; `dt` in Sekunden, höchstens 1/20 (nach einem Tabwechsel springt
 * nichts). Mit `?takt` in der Adresse läuft nichts von selbst: `window.hpTakt.bild(ms)` zeichnet ein Bild,
 * zum Prüfen in einem verdeckten Fenster, in dem der Browser keine Bilder anfordert.
 */
import { useEffect, useRef } from "react";

type Bild = (dt: number) => void;
type Pruefer = { bild: (ms?: number) => void };
const alle = new Set<Bild>();
declare global { interface Window { hpTakt?: Pruefer; /** alter Name aus »Säuren und Basen« */ hpSaeuren?: Pruefer } }

export function useTakt(bild: Bild, an = true) {
  const jetzt = useRef(bild);
  useEffect(() => { jetzt.current = bild; });
  useEffect(() => {
    if (!an) return;
    const f: Bild = dt => jetzt.current(dt);
    if (new URLSearchParams(window.location.search).has("takt")) {
      alle.add(f);
      window.hpTakt = window.hpSaeuren = { bild: (ms = 16) => alle.forEach(b => b(ms / 1000)) };
      return () => { alle.delete(f); };
    }
    let id = 0, vorher = performance.now();
    const lauf = (t: number) => {
      f(Math.min(0.05, Math.max(0, (t - vorher) / 1000)));
      vorher = t;
      id = requestAnimationFrame(lauf);
    };
    id = requestAnimationFrame(lauf);
    return () => cancelAnimationFrame(id);
  }, [an]);
}

/** Zeichenfläche auf die Größe im Layout und die Pixeldichte einstellen; gibt Kontext und CSS-Maße zurück. */
export function flaeche(c: HTMLCanvasElement | null): { g: CanvasRenderingContext2D; b: number; h: number } | null {
  const g = c?.getContext?.("2d");
  if (!c || !g) return null;
  const b = c.clientWidth, h = c.clientHeight, d = Math.min(2, window.devicePixelRatio || 1);
  if (!b || !h) return null;
  if (c.width !== Math.round(b * d) || c.height !== Math.round(h * d)) { c.width = Math.round(b * d); c.height = Math.round(h * d); }
  g.setTransform(d, 0, 0, d, 0, 0);
  return { g, b, h };
}
