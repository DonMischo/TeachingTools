"use client";
/**
 * Illustrierte Lexi: spielt eine Animation aus den 4 × 4-Bögen ab, die
 * scripts/begleiterin/illustriert.py aus den KI-Bögen schneidet (Zelle 256 px,
 * Abläufe und Dauer in lib/lexiIllustriert.json).
 *
 * Wer sie zeigt: LexiFigur.tsx, wenn im Menü »Gezeichnet« gewählt ist. Die Auslöser sind
 * dieselben wie bei der Pixel-Lexi; sie hat weniger Abläufe, ILLUSTRIERT_FUER sagt, was sie
 * statt einer Pixel-Animation spielt.
 */
import { useEffect, useRef, useState } from "react";
import LEXI from "@/lib/lexiIllustriert.json";
import type { AnimationName } from "@/lib/begleiterin";

export type IllustrierteAnimation = keyof typeof LEXI.animationen;
export const ILLUSTRIERTE_ANIMATIONEN = Object.keys(LEXI.animationen) as IllustrierteAnimation[];

/** Was die gezeichnete Lexi statt einer Pixel-Animation spielt. */
export const ILLUSTRIERT_FUER: Record<AnimationName, IllustrierteAnimation> = {
  idle: "ruhe", reden: "ruhe", zuhoeren: "ruhe", schmunzeln: "ruhe",
  lesen: "blaettern", schlafen: "schlafen",
  hallo: "hiListen", hiListen: "hiListen", erklaeren: "hiListen",
  blaettern: "blaettern", nachdenken: "umschauen", umschauen: "umschauen",
  freuen: "freuen", nicken: "freuen",
  staunen: "staunen", aufwachen: "staunen", schwindelig: "staunen",
};

/** Alle Bögen vorab laden, damit beim Wechsel nichts aufblitzt. */
function vorladen() {
  if (typeof window === "undefined") return;
  for (const a of Object.values(LEXI.animationen)) {
    const bild = new Image();
    bild.src = a.bild;
  }
}

export function LexiIllustriert({ animation, groesse = 192, schleife, onEnde, className = "" }: {
  animation: IllustrierteAnimation;
  groesse?: number;
  /** Abweichend vom Ablauf in Schleife spielen (oder nicht), z. B. Blättern beim Lesen. */
  schleife?: boolean;
  /** Nach dem letzten Bild einer Animation ohne Schleife. */
  onEnde?: () => void;
  className?: string;
}) {
  const anim = LEXI.animationen[animation];
  const wiederholen = schleife ?? anim.schleife;
  const [schritt, setSchritt] = useState(0);
  const ende = useRef(onEnde);
  useEffect(() => { ende.current = onEnde; });
  useEffect(vorladen, []);

  useEffect(() => {
    setSchritt(0);
    let s = 0;
    const t = setInterval(() => {
      if (s + 1 < anim.frames.length) s += 1;
      else if (wiederholen) s = 0;
      else {
        clearInterval(t);
        ende.current?.();
        return;
      }
      setSchritt(s);
    }, anim.ms);
    return () => clearInterval(t);
  }, [anim, wiederholen]);

  const k = anim.frames[Math.min(schritt, anim.frames.length - 1)];
  const sp = LEXI.spalten;
  return (
    <div aria-hidden className={className} data-frame={k} data-animation={animation} style={{
      width: groesse, height: groesse,
      backgroundImage: `url(${anim.bild})`,
      backgroundSize: `${sp * groesse}px ${sp * groesse}px`,
      backgroundPosition: `-${(k % sp) * groesse}px -${Math.floor(k / sp) * groesse}px`,
    }} />
  );
}
