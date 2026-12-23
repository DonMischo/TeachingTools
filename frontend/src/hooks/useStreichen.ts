"use client";
import { useEffect, useRef } from "react";

/** Gemeinsame Streich-Geste: gedrückt halten und über die Felder fahren. */
export function useStreichen(setze: (i: number) => void) {
  const down = useRef(false);
  useEffect(() => {
    const up = () => { down.current = false; };
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, []);
  return {
    onPointerDown: (i: number) => (e: React.PointerEvent) => {
      if (e.button) return;
      // Touch hält den Zeiger am ersten Feld fest; ohne Freigabe »betritt« der Finger keine weiteren.
      const t = e.target as Element;
      if (t.hasPointerCapture?.(e.pointerId)) t.releasePointerCapture(e.pointerId);
      down.current = true;
      setze(i);
    },
    onPointerEnter: (i: number) => (_e: React.PointerEvent) => { if (down.current) setze(i); },
  };
}
