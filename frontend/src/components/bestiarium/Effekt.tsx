"use client";
/**
 * Ein einmaliger Pixeleffekt über einem Kasten (CC0-Bildbögen aus public/bestiarium/effekte, Nennung dort in CREDITS.md;
 * geholt mit scripts/bestiarium/effekte_holen.js). Liegt mittig über dem Elternteil (der braucht `relative`) und verschwindet.
 * Bei »weniger Bewegung« erscheint nichts.
 */
import { useEffect, useState } from "react";
import EFFEKTE from "@/lib/bestiarium/effekte.json";

export type EffektArt = keyof typeof EFFEKTE;

export function Effekt({ art, groesse = 200 }: { art: EffektArt; groesse?: number }) {
  const e = EFFEKTE[art];
  const [bild, setBild] = useState<number | null>(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let nr = 0;
    const takt = window.setInterval(() => {
      setBild(nr < e.bilder ? nr : null);
      if (nr++ >= e.bilder) window.clearInterval(takt);
    }, 1000 / e.fps);
    return () => window.clearInterval(takt);
  }, [e]);
  if (bild === null) return null;
  const mal = groesse / e.breite;
  return (
    <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2"
      style={{
        width: groesse, height: e.hoehe * mal, imageRendering: "pixelated",
        backgroundImage: `url(/bestiarium/effekte/${art}.png)`, backgroundSize: `${e.spalten * groesse}px ${e.reihen * e.hoehe * mal}px`,
        backgroundPosition: `-${(bild % e.spalten) * groesse}px -${Math.floor(bild / e.spalten) * e.hoehe * mal}px`,
      }} />
  );
}
