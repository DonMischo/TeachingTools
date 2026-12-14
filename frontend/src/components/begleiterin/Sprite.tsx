"use client";
/**
 * Spielt eine Animation aus dem Sprite-Sheet der Begleiterin ab (Pixel bleiben scharf).
 * `blick`: in Ruhebildern schauen die Pupillen in diese Richtung (Augen folgen der Maus).
 */
import { useEffect, useRef, useState } from "react";
import { SPRITE, SPRITE_URL, mitBlick, type AnimationName, type Blick } from "@/lib/begleiterin";

export function Sprite({ animation, groesse = 128, onEnde, blick = null, className = "" }: {
  animation: AnimationName;
  groesse?: number;
  onEnde?: () => void;
  blick?: Blick | null;
  className?: string;
}) {
  const anim = SPRITE.animationen[animation];
  const [schritt, setSchritt] = useState(0);
  // Ein neuer Callback startet die Animation nicht neu; gerufen wird immer der aktuelle.
  const ende = useRef(onEnde);
  useEffect(() => { ende.current = onEnde; });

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

  const frame = mitBlick(anim.frames[Math.min(schritt, anim.frames.length - 1)], blick);
  return (
    <div aria-hidden className={className} data-frame={frame} style={{
      width: groesse, height: groesse,
      backgroundImage: `url(${SPRITE_URL})`,
      backgroundSize: `${SPRITE.frames.length * groesse}px ${groesse}px`,
      backgroundPosition: `${-frame * groesse}px 0`,
      imageRendering: "pixelated",
    }} />
  );
}

/** Nur das Gesicht in Originalgröße, für den Schalter in der Seitenleiste. */
export function Gesicht({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={className} style={{
      width: 32, height: 32,
      backgroundImage: `url(${SPRITE_URL})`,
      backgroundPosition: "-16px -10px",
      imageRendering: "pixelated",
    }} />
  );
}
