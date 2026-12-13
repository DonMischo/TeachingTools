"use client";
/**
 * Lexi im gewählten Aussehen (useBegleiterin().aussehen): Pixelfigur (Sprite.tsx) oder
 * gezeichnet (LexiIllustriert.tsx). Angesprochen wird sie immer mit den Pixel-Animationen;
 * die gezeichnete spielt das Gegenstück aus ILLUSTRIERT_FUER, Zustände als Schleife.
 * Die Augen folgen der Maus (`blick`) nur bei der Pixelfigur.
 */
import { useBegleiterin } from "@/contexts/BegleiterinContext";
import { SPRITE, type AnimationName, type Blick } from "@/lib/begleiterin";
import { ILLUSTRIERT_FUER, LexiIllustriert } from "./LexiIllustriert";
import { Sprite } from "./Sprite";

/** Die gezeichnete Lexi ist ein Brustbild: etwas größer, damit das Gesicht so groß wirkt. */
const ILLUSTRIERT_ZU_PIXEL = 1.25;

export function LexiFigur({ animation, groesse = 128, onEnde, blick = null }: {
  animation: AnimationName;
  /** Größe der Pixelfigur in px. */
  groesse?: number;
  onEnde?: () => void;
  blick?: Blick | null;
}) {
  const { aussehen } = useBegleiterin();
  if (aussehen === "illustriert") {
    return (
      <LexiIllustriert animation={ILLUSTRIERT_FUER[animation]} groesse={Math.round(groesse * ILLUSTRIERT_ZU_PIXEL)}
        schleife={SPRITE.animationen[animation].schleife} onEnde={onEnde} />
    );
  }
  return <Sprite animation={animation} groesse={groesse} onEnde={onEnde} blick={blick} />;
}
