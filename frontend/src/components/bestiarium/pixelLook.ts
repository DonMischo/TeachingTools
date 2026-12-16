"use client";
/**
 * Pixel-Fassung zum Umschalten: »neu« (Chibi-Figuren, Gebietsbauten auf den Kacheln) oder »klassisch« (die Figuren und
 * Kachelkarten von vorher). Die Wahl merkt sich Bestiarium.tsx und gibt sie hierher weiter; ein Modul statt eines
 * Kontexts, weil die Marken der 3D-Ansicht in einem eigenen React-Baum stehen.
 */
import { useSyncExternalStore } from "react";

export type PixelLook = "neu" | "klassisch";

let aktuell: PixelLook = "neu";
const hoerer = new Set<() => void>();
export function setzePixelLook(l: PixelLook) {
  if (l === aktuell) return;
  aktuell = l;
  hoerer.forEach(h => h());
}
const abonnieren = (h: () => void) => { hoerer.add(h); return () => { hoerer.delete(h); }; };
export const usePixelLook = () => useSyncExternalStore(abonnieren, () => aktuell, (): PixelLook => "neu");

/** Nur diese Gebiete wurden neu gemalt; ihre alten Kacheln liegen unter karten/klassisch/ (Stand 47fdff02). Der Himmel nicht: Er hat seither eine ganz neue Karte (schwebende Wege), das alte Bild passte nicht mehr zu ihr. */
const NEU_GEMALT = /\/karten\/(desert|rainforest|sea|ice)\.png$/;
export const kartenBild = (bild: string, look: PixelLook) =>
  look === "klassisch" ? bild.replace(NEU_GEMALT, "/karten/klassisch/$1.png") : bild;
