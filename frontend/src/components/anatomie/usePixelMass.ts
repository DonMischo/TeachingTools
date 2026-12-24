"use client";
/**
 * Scharfe, ganzzahlige Vergrößerung für Pixelbilder: ein Bildpunkt ist n Gerätepunkte groß
 * (nur auf schmalen Schirmen krumm, siehe unten).
 * `ref` kommt an das Element, dessen Breite zur Verfügung steht.
 */
import { useCallback, useEffect, useState } from "react";

export function usePixelMass(breite: number, maxStufe = 4, abzug: number | ((w: number) => number) = 0) {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [platz, setPlatz] = useState(0);
  const ref = useCallback((el: HTMLElement | null) => setElement(el), []);
  useEffect(() => {
    if (!element) return;
    const messen = () => setPlatz(element.clientWidth);
    messen();
    if (typeof ResizeObserver === "undefined") return;
    const beobachter = new ResizeObserver(messen);
    beobachter.observe(element);
    return () => beobachter.disconnect();
  }, [element]);

  const dpr = (typeof window !== "undefined" && window.devicePixelRatio) || 1;
  const frei = platz - (typeof abzug === "function" ? abzug(platz) : abzug);
  const passt = (frei * dpr) / breite, deckel = Math.floor(maxStufe * dpr);
  let n = Math.max(1, Math.min(Math.floor(passt), deckel));
  // Ginge durch das Abrunden viel Platz verloren, füllt das Bild ihn aus: ein Bild, halb so breit wie
  // das Handy, ist schlimmer als leicht ungleich große Pixel.
  if (n < 0.85 * passt && Math.floor(passt) < deckel) n = passt;
  // Passt selbst n = 1 nicht, wird das Bild auf den Platz verkleinert; ohne Messung 1:1.
  const cssBreite = frei > 0 ? Math.min((breite * n) / dpr, frei) : breite;
  return { ref, platz, cssBreite, stufe: cssBreite / breite };
}
