"use client";
/**
 * »Bildschirm aus«: eine schwarze Fläche über allem, mit einer Zeile Text. Sie
 * schwärzt nur TT — andere Tabs und Programme bleiben, und wer den Tab schließt,
 * ist sie los.
 */
import { useEffect } from "react";
import { createPortal } from "react-dom";

export function Schwarzbild({ text }: { text: string }) {
  useEffect(() => {
    // Ein Element im Vollbild läge über jeder Fläche der Seite.
    const raus = () => { if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {}); };
    // Spiele hören am Fenster mit: die Tasten dort abfangen, bevor sie ankommen.
    const schlucke = (e: Event) => e.stopImmediatePropagation();
    const tasten = ["keydown", "keyup", "keypress"];
    raus();
    (document.activeElement as HTMLElement | null)?.blur?.();
    document.addEventListener("fullscreenchange", raus);
    tasten.forEach(t => window.addEventListener(t, schlucke, true));
    return () => {
      document.removeEventListener("fullscreenchange", raus);
      tasten.forEach(t => window.removeEventListener(t, schlucke, true));
    };
  }, []);

  return createPortal(
    <div role="alertdialog" aria-label="Bildschirm aus"
      className="fixed inset-0 z-[2147483647] bg-black flex items-center justify-center p-8 text-center">
      {text && <p className="text-4xl font-black text-white whitespace-pre-wrap break-words max-w-3xl">{text}</p>}
    </div>,
    document.body,
  );
}
