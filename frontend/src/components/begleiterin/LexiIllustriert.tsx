"use client";
/**
 * Illustrierte Lexi: spielt eine Animation aus den 4 × 4-Bögen ab, die
 * scripts/begleiterin/illustriert.py aus den KI-Bögen schneidet (Zelle 256 px,
 * Abläufe und Dauer in lib/lexiIllustriert.json).
 *
 * IN ARBEIT, noch nirgends eingebaut: TT zeigt die Pixel-Lexi (Sprite.tsx) mit ihren
 * Auslösern. Wann die illustrierte Lexi was spielt, kommt später.
 */
import { useEffect, useRef, useState } from "react";
import LEXI from "@/lib/lexiIllustriert.json";

export type IllustrierteAnimation = keyof typeof LEXI.animationen;
export const ILLUSTRIERTE_ANIMATIONEN = Object.keys(LEXI.animationen) as IllustrierteAnimation[];

/** Alle Bögen vorab laden, damit beim Wechsel nichts aufblitzt. */
function vorladen() {
  if (typeof window === "undefined") return;
  for (const a of Object.values(LEXI.animationen)) {
    const bild = new Image();
    bild.src = a.bild;
  }
}

export function LexiIllustriert({ animation, groesse = 192, onEnde, className = "" }: {
  animation: IllustrierteAnimation;
  groesse?: number;
  /** Nach dem letzten Bild einer Animation ohne Schleife. */
  onEnde?: () => void;
  className?: string;
}) {
  const anim = LEXI.animationen[animation];
  const [schritt, setSchritt] = useState(0);
  const ende = useRef(onEnde);
  useEffect(() => { ende.current = onEnde; });
  useEffect(vorladen, []);

  useEffect(() => {
    setSchritt(0);
    let s = 0;
    const t = setInterval(() => {
      if (s + 1 < anim.frames.length) s += 1;
      else if (anim.schleife) s = 0;
      else {
        clearInterval(t);
        ende.current?.();
        return;
      }
      setSchritt(s);
    }, anim.ms);
    return () => clearInterval(t);
  }, [anim]);

  const k = anim.frames[Math.min(schritt, anim.frames.length - 1)];
  const sp = LEXI.spalten;
  return (
    <div aria-hidden className={className} data-frame={k} style={{
      width: groesse, height: groesse,
      backgroundImage: `url(${anim.bild})`,
      backgroundSize: `${sp * groesse}px ${sp * groesse}px`,
      backgroundPosition: `-${(k % sp) * groesse}px -${Math.floor(k / sp) * groesse}px`,
    }} />
  );
}
