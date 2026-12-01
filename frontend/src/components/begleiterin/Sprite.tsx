"use client";
/** Spielt eine Animation aus dem Sprite-Sheet der Begleiterin ab (Pixel bleiben scharf). */
import { useEffect, useState } from "react";
import { SPRITE, SPRITE_URL, type AnimationName } from "@/lib/begleiterin";

export function Sprite({ animation, groesse = 128, onEnde, className = "" }: {
  animation: AnimationName;
  groesse?: number;
  onEnde?: () => void;
  className?: string;
}) {
  const anim = SPRITE.animationen[animation];
  const [schritt, setSchritt] = useState(0);

  useEffect(() => {
    setSchritt(0);
    const t = setInterval(() => {
      setSchritt(s => {
        if (s + 1 < anim.frames.length) return s + 1;
        if (anim.schleife) return 0;
        clearInterval(t);
        onEnde?.();
        return s;
      });
    }, anim.ms);
    return () => clearInterval(t);
    // onEnde absichtlich nicht: ein neuer Callback soll die Animation nicht neu starten.
  }, [anim]);

  const frame = anim.frames[Math.min(schritt, anim.frames.length - 1)];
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
